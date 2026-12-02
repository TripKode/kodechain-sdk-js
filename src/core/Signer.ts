import type { Wallet } from '../accounts/Wallet';
import { crypto, deriveAddressHex, hexToBytes, utf8Bytes } from '../utils';
import { TransactionSigningPayload, transactionSigningMessage } from '../utils/transactionSigning';

/**
 * Signer class for transaction signing and verification
 */
export class Signer {
    private wallet?: Wallet;

    /**
     * Set the wallet to be used for signing
     */
    setWallet(wallet: Wallet): void {
        this.wallet = wallet;
    }

    /**
     * Sign a transaction
     */
    async signTransaction(transaction: TransactionSigningPayload, wallet: Wallet | undefined = this.wallet): Promise<string> {
        if (!wallet) {
            throw new Error('No wallet provided to signer. Registration or login required.');
        }

        return wallet.sign(transactionSigningMessage(transaction));
    }

    /**
     * Sign a message
     */
    async signMessage(message: string): Promise<string> {
        if (!this.wallet) {
            throw new Error('No wallet provided to signer. Registration or login required.');
        }

        return this.wallet.sign(message);
    }

    /**
     * Verify a signature against a public key
     */
    async verify(message: string | Uint8Array, signature: string | Uint8Array, publicKey: string | Uint8Array): Promise<boolean> {
        const msgBytes = typeof message === 'string' ? utf8Bytes(message) : message;
        const sigBytes = typeof signature === 'string'
            ? hexToBytes(signature)
            : signature;
        const pubBytes = typeof publicKey === 'string'
            ? hexToBytes(publicKey)
            : publicKey;

        return crypto.ml_dsa65.verify(sigBytes, msgBytes, pubBytes);
    }

    /**
     * "Recover" address (simply derivation from public key in ML-DSA)
     */
    async recoverAddress(_message: string, _signature: string, publicKey: string): Promise<string> {
        return deriveAddressHex(hexToBytes(publicKey));
    }

    getWallet(): Wallet | undefined {
        return this.wallet;
    }

    clearWallet(): void {
        this.wallet = undefined;
    }
}
