/** Signed transaction intake for the KodeChain engine. */

import type { Wallet } from '../accounts/Wallet';
import { KodeChainClient } from '../core';
import { ConsensusType, TransactionSubmission } from '../types';
import { bytesToHex, crypto, generateQuantumHashHex, transactionHash, utf8Bytes, validateAddress } from '../utils';
import { TransactionSigningPayload } from '../utils/transactionSigning';

export interface CreateTransferRequest {
    from?: string;
    to: string;
    /** Exact amount in proton as a positive decimal string (1 KDC = 1e18). */
    amountProton: string;
    gasPrice?: number;
    gasLimit?: number;
    nonce?: number;
    wallet?: Wallet;
}

export interface CreateCriticalRecordRequest {
    from?: string;
    record: string;
    detail?: string;
    recordType?: string;
    gasPrice?: number;
    gasLimit?: number;
    nonce?: number;
    wallet?: Wallet;
}

export type SubmitResponse = TransactionSubmission;

interface SignedTransactionInput {
    wallet?: Wallet;
    from: string;
    to: string;
    amountProton: string;
    type: 'TRANSFER' | 'ADD_CRITICAL_RECORD';
    consensusType: ConsensusType;
    data?: Uint8Array;
    gasPrice?: number;
    gasLimit?: number;
    nonce?: number;
}

export class TransactionsManager {
    constructor(private client: KodeChainClient) {}

    /** Submit a native KDC transfer through the engine's signed intake. */
    async createTransfer(req: CreateTransferRequest): Promise<SubmitResponse> {
        const wallet = this.resolveWallet(req.wallet, req.from);
        validateAddress(req.to);
        this.validateProtonAmount(req.amountProton);
        return this.submitSigned({
            wallet,
            from: wallet.address,
            to: req.to,
            amountProton: req.amountProton,
            type: 'TRANSFER',
            consensusType: 'DPOS',
            gasLimit: req.gasLimit ?? 21_000,
            gasPrice: req.gasPrice ?? 1_000_000_000,
            nonce: req.nonce,
        });
    }

    /** Submit a PBFT critical record with the exact payload covered by the signature. */
    async createCriticalRecord(req: CreateCriticalRecordRequest): Promise<SubmitResponse> {
        const wallet = this.resolveWallet(req.wallet, req.from);
        const content = req.detail ? `${req.record}\n${req.detail}` : req.record;
        if (!content.trim()) throw new Error('Critical record content is required');

        const data = utf8Bytes(JSON.stringify({
            accountAddress: wallet.address,
            recordType: req.recordType ?? 'document',
            content,
            recordId: `sdk-${Date.now()}-${bytesToHex(crypto.randomBytes(8))}`,
            recordHash: generateQuantumHashHex(content),
            cost: 0,
        }));

        return this.submitSigned({
            wallet,
            from: wallet.address,
            to: wallet.address,
            amountProton: '1',
            type: 'ADD_CRITICAL_RECORD',
            consensusType: 'PBFT',
            data,
            gasLimit: req.gasLimit ?? 85_000,
            gasPrice: req.gasPrice ?? 1_000_000_000,
            nonce: req.nonce,
        });
    }

    /** Shared signed path used by Wallet, TransactionBuilder, and AuthManager sessions. */
    async submitSigned(input: SignedTransactionInput): Promise<SubmitResponse> {
        const wallet = this.resolveWallet(input.wallet, input.from);
        const expectedConsensus = input.type === 'TRANSFER' ? 'DPOS' : 'PBFT';
        if (input.consensusType !== expectedConsensus) {
            throw new Error(`${input.type} transactions must use ${expectedConsensus}`);
        }
        validateAddress(input.to);
        this.validateProtonAmount(input.amountProton);
        const gasLimit = this.uint64Number(input.gasLimit ?? 21_000, 'gasLimit');
        const gasPrice = this.uint64Number(input.gasPrice ?? 1_000_000_000, 'gasPrice');
        if (gasLimit === 0 || gasPrice === 0) throw new Error('gasLimit and gasPrice must be positive');

        const nonce = input.nonce ?? await this.client.getAccountNonce(wallet.address);
        this.uint64Number(nonce, 'nonce');
        const signingPayload: TransactionSigningPayload = {
            network: this.client.getNetwork(),
            chainId: this.client.getChainId(input.consensusType),
            consensusType: input.consensusType,
            from: wallet.address,
            to: input.to,
            amountProton: input.amountProton,
            nonce,
            type: input.type,
            data: input.data,
            gasLimit,
            gasPrice,
        };
        const [signature, publicKey] = await Promise.all([
            this.client.getSigner().signTransaction(signingPayload, wallet),
            Promise.resolve(wallet.getPublicKey()),
        ]);

        const body: Record<string, unknown> = {
            type: input.type,
            from: wallet.address,
            to: input.to,
            amount_proton: input.amountProton,
            network: this.client.getNetwork(),
            chain_id: signingPayload.chainId,
            consensus_type: input.consensusType,
            nonce,
            public_key: publicKey,
            signature,
            gas_limit: gasLimit,
            gas_price: gasPrice,
        };
        if (input.data?.length) body.data_hex = `0x${bytesToHex(input.data)}`;

        const response = await this.client.getProvider().post<SubmitResponse>(
            '/api/transaction/create',
            body,
            { headers: { 'X-Consensus-Type': input.consensusType } }
        );
        if (!response.success || !response.transaction?.hash) {
            throw new Error(response.error || 'Transaction was not accepted by the node');
        }

        // Ensure the engine and SDK agree about the submitted signed fields.
        const expectedHash = transactionHash(signingPayload);
        if (response.transaction.hash.toLowerCase().replace(/^0x/, '') !== expectedHash.toLowerCase()) {
            throw new Error('Node returned a transaction hash that does not match the signed payload');
        }
        return response;
    }

    private resolveWallet(wallet?: Wallet, from?: string): Wallet {
        const active = wallet ?? this.client.getSigner().getWallet();
        if (!active) throw new Error('A wallet with a private key is required to sign transactions');
        if (from && from.toLowerCase() !== active.address.toLowerCase()) {
            throw new Error('The requested sender does not match the signing wallet');
        }
        return active;
    }

    private validateProtonAmount(value: string): void {
        if (!/^[0-9]+$/.test(value) || BigInt(value) <= 0n) {
            throw new Error('amountProton must be a positive integer string');
        }
    }

    private uint64Number(value: number, field: string): number {
        if (!Number.isSafeInteger(value) || value < 0) {
            throw new Error(`${field} must be a non-negative safe integer`);
        }
        return value;
    }
}
