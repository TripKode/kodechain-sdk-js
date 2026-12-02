import vector from '../../fixtures/transaction-signing-v1.json';
import { bytesToHex, hexToBytes, transactionHash, transactionSigningMessage } from '../../../src/utils';

describe('engine transaction signing v1 compatibility vector', () => {
    const payload = {
        network: vector.network,
        chainId: vector.chainId,
        consensusType: vector.consensusType,
        from: vector.from,
        to: vector.to,
        amountProton: vector.amountProton,
        nonce: vector.nonce,
        type: vector.type,
        data: hexToBytes(vector.dataHex),
        gasLimit: vector.gasLimit,
        gasPrice: vector.gasPrice,
    };

    it('uses the same length-prefixed signing message as the engine', () => {
        expect(bytesToHex(transactionSigningMessage(payload))).toBe(vector.messageHex);
    });

    it('calculates the engine transaction hash from the signed message', () => {
        expect(transactionHash(payload)).toBe(vector.hash);
    });
});
