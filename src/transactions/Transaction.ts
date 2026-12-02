/**
 * Transaction class
 */

import { KodeChainClient } from '../core';
import {
    Transaction as ITransaction,
    TransactionInclusion,
    TransactionSubmission,
    TransactionStatusInfo,
} from '../types';
import { CONSTANTS } from '../utils';
import { NetworkError } from '../errors';

export class Transaction implements ITransaction {
    public hash: string;
    public from: string;
    public to: string;
    public value: string;
    public data: string;
    public gasLimit: number;
    public gasPrice: number;
    public consensus: 'DPOS' | 'PBFT';
    public nonce?: number;
    public timestamp?: number;

    private client: KodeChainClient;

    constructor(txData: ITransaction, client: KodeChainClient) {
        this.hash = txData.hash;
        this.from = txData.from;
        this.to = txData.to;
        this.value = txData.value;
        this.data = txData.data;
        this.gasLimit = txData.gasLimit;
        this.gasPrice = txData.gasPrice;
        this.consensus = txData.consensus;
        this.nonce = txData.nonce;
        this.timestamp = txData.timestamp;
        this.client = client;
    }

    /**
     * Send the transaction
     */
    async send(): Promise<TransactionSubmission> {
        if (this.consensus !== 'DPOS') {
            throw new Error('TransactionBuilder supports signed native transfers on DPOS; use createCriticalRecord for PBFT.');
        }
        if (this.data && this.data !== '0x') {
            throw new Error('Custom transfer data is not supported by the engine transaction builder.');
        }
        const response = await this.client.transactions.createTransfer({
            from: this.from,
            to: this.to,
            amountProton: this.value,
            gasLimit: this.gasLimit,
            gasPrice: this.gasPrice,
        });
        this.hash = response.transaction!.hash;
        return response;
    }

    /**
     * Wait for transaction confirmation
     */
    async wait(confirmations: number = CONSTANTS.DEFAULT_CONFIRMATIONS, timeoutMs = CONSTANTS.TRANSACTION_TIMEOUT): Promise<TransactionInclusion> {
        if (!this.hash) {
            throw new Error('Transaction not sent yet');
        }

        const startedAt = Date.now();
        while (Date.now() - startedAt < timeoutMs) {
            const status = await this.getStatus();

            if (status.status === 'failed' || status.status === 'reverted') {
                throw new Error(`Transaction ${status.status}: ${this.hash}`);
            }

            if (status.status === 'confirmed' && (status.confirmations ?? 0) >= confirmations) {
                return {
                    status: 'confirmed',
                    transactionHash: this.hash,
                    blockNumber: status.blockNumber!,
                    blockHash: status.blockHash!,
                    confirmations: status.confirmations,
                    consensus: this.consensus,
                };
            }
            await this.delay(1000);
        }
        throw new Error(`Timed out waiting for transaction inclusion: ${this.hash}`);
    }

    /**
     * Get transaction status
     */
    async getStatus(): Promise<TransactionStatusInfo> {
        if (!this.hash) {
            return {
                status: 'pending',
                confirmations: 0,
            };
        }

        try {
            const pending = await this.client.getProvider().get<{
                success: boolean;
                transaction?: { hash: string };
            }>('/api/transaction/get', { params: { hash: this.hash } });
            if (pending.success && pending.transaction) {
                return { status: 'pending', confirmations: 0 };
            }
        } catch (error) {
            // The engine's lookup searches mempool only; continue with block history.
            if (!(error instanceof NetworkError) || error.details?.status !== 404) throw error;
        }

        const found = await this.client.explorer.findTransaction(this.hash, [this.consensus]);
        if (!found) return { status: 'unknown', confirmations: 0 };
        const height = await this.client.getBlockHeight(this.consensus);
        return {
            status: 'confirmed',
            confirmations: Math.max(0, height - found.block),
            blockNumber: found.block,
            blockHash: found.blockHash,
        };
    }

    /**
     * Get transaction receipt
     */
    async getReceipt(): Promise<never> {
        if (!this.hash) {
            throw new Error('Transaction not sent yet');
        }

        throw new Error('The engine does not expose transaction receipts. Use wait() to obtain block inclusion details.');
    }

    private delay(ms: number): Promise<void> {
        return new Promise((resolve) => setTimeout(resolve, ms));
    }
}
