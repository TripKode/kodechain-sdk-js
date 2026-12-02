import { generateQuantumHash } from './crypto';
import { bytesToHex, utf8Bytes } from './bytes';

/** Fields covered by the engine's KODECHAIN-TX-SIGN-V1 authorization. */
export interface TransactionSigningPayload {
    network: string;
    chainId: number | bigint;
    consensusType: string;
    from: string;
    to: string;
    amountProton: string;
    nonce: number | bigint;
    type: string;
    data?: Uint8Array;
    gasLimit: number | bigint;
    gasPrice: number | bigint;
}

function uint32be(value: number): Uint8Array {
    if (!Number.isSafeInteger(value) || value < 0 || value > 0xffffffff) {
        throw new RangeError('Transaction signing field exceeds uint32 length');
    }
    return new Uint8Array([value >>> 24, value >>> 16, value >>> 8, value]);
}

/** Exact byte layout of security.TransactionSigningMessage in the Go engine. */
export function transactionSigningMessage(tx: TransactionSigningPayload): Uint8Array {
    const fields = [
        utf8Bytes(tx.network.trim().toLowerCase()),
        utf8Bytes(String(tx.chainId)),
        utf8Bytes(tx.consensusType.trim().toUpperCase()),
        utf8Bytes(tx.from.trim().toLowerCase()),
        utf8Bytes(tx.to.trim().toLowerCase()),
        utf8Bytes(tx.amountProton.trim()),
        utf8Bytes(String(tx.nonce)),
        utf8Bytes(tx.type.trim().toUpperCase()),
        tx.data ?? new Uint8Array(),
        utf8Bytes(String(tx.gasLimit)),
        utf8Bytes(String(tx.gasPrice)),
    ];
    const prefix = utf8Bytes('KODECHAIN-TX-SIGN-V1\0');
    const size = fields.reduce((sum, field) => sum + 4 + field.length, prefix.length);
    const message = new Uint8Array(size);
    message.set(prefix, 0);
    let offset = prefix.length;
    for (const field of fields) {
        message.set(uint32be(field.length), offset);
        offset += 4;
        message.set(field, offset);
        offset += field.length;
    }
    return message;
}

/** Engine transaction hash: QSH of the same canonical signing message, without 0x. */
export function transactionHash(tx: TransactionSigningPayload): string {
    return bytesToHex(generateQuantumHash(transactionSigningMessage(tx)));
}
