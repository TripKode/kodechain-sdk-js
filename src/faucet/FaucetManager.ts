/**
 * Testnet/localnet KDC faucet.
 */

import { KodeChainClient } from '../core';
import { validateAddress } from '../utils';

export interface FaucetResponse {
    success: boolean;
    message?: string;
    transactionHash?: string;
    amount?: string;
    error?: string;
}

export class FaucetManager {
    private client: KodeChainClient;

    constructor(client: KodeChainClient) {
        this.client = client;
    }

    /**
     * Request testnet funds for an address.
     * The transaction is mined by DPOS consensus; funds arrive in ~15s.
     */
    async requestFunds(address: string): Promise<FaucetResponse> {
        validateAddress(address);
        const network = this.client.getNetwork();
        if (network === 'mainnet') throw new Error('The faucet is disabled on mainnet.');
        return this.client.getProvider().post<FaucetResponse>(`/api/${network}/faucet`, {
            recipientAddress: address,
        });
    }

    async getStatus(address?: string): Promise<Record<string, unknown>> {
        const network = this.client.getNetwork();
        if (network === 'mainnet') throw new Error('The faucet is disabled on mainnet.');
        const response = await this.client.getProvider().get<{ faucet: Record<string, unknown>; cooldown?: unknown }>(
            `/api/${network}/faucet/status`,
            address ? { params: { address } } : undefined
        );
        return response;
    }
}
