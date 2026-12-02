/**
 * Gas Manager for handling gas payments and billing
 */

import { KodeChainClient } from '../core';
import type { Transaction } from '../transactions/Transaction';
import {
    GasConfig,
    GasEstimation,
    BillingInfo,
} from '../types';
import { GasEstimationError } from '../errors';
import { validateAddress, validateAmount } from '../utils';

export interface GasEstimateRequest {
    from?: string;
    to?: string;
    value?: string;
    data?: string;
    consensusType?: 'DPOS' | 'PBFT';
}

export class GasManager {
    private client: KodeChainClient;

    constructor(client: KodeChainClient) {
        this.client = client;
    }

    /**
     * Get current gas configuration
     */
    async getConfig(): Promise<GasConfig> {
        return this.client.getProvider().get<GasConfig>('/api/gas/config');
    }

    /**
     * Update gas configuration (Admin only)
     */
    async updateConfig(config: GasConfig): Promise<void> {
        await this.client.getProvider().post('/api/gas/config', config);
    }

    /**
     * Estimate gas for a transaction
     */
    async estimateGas(tx: Partial<Transaction> | GasEstimateRequest): Promise<GasEstimation> {
        try {
            const response = await this.client
                .getProvider()
                .post<GasEstimation>('/api/gas/estimate', {
                    from: tx.from,
                    to: tx.to,
                    value: tx.value,
                    data: tx.data,
                    consensusType: ('consensusType' in tx ? tx.consensusType : ('consensus' in tx ? tx.consensus : undefined)) ?? this.client.getConfig().defaultConsensus,
                });
            return response;
        } catch (error) {
            throw new GasEstimationError(
                error instanceof Error ? error.message : 'Gas estimation failed',
                { originalError: error }
            );
        }
    }

    /**
     * Get billing information for an address (PBFT)
     */
    async getBilling(address: string): Promise<BillingInfo> {
        validateAddress(address);
        const response = await this.client.getProvider().get<{ billingInfo: BillingInfo }>(
            `/api/smart-accounts/${address}/billing`
        );
        return response.billingInfo;
    }

    /**
     * Pay outstanding billing debt
     */
    async payBilling(address: string, amount: string, transactionHash: string): Promise<{ success: boolean; message?: string }> {
        validateAddress(address);
        validateAmount(amount);
        if (!/^(0x)?[0-9a-f]{64}$/i.test(transactionHash)) {
            throw new Error('transactionHash must be a 32-byte hexadecimal transaction hash');
        }

        if (!/^\d+$/.test(amount) || BigInt(amount) > BigInt(Number.MAX_SAFE_INTEGER)) {
            throw new Error('Billing amount must be a non-negative safe integer in proton');
        }
        return this.client.getProvider().post<{ success: boolean; message?: string }>(`/api/smart-accounts/${address}/payments`, {
            amount: Number(amount),
            transactionHash,
        });
    }

    /**
     * Get billing history
     */
    async getBillingHistory(address: string): Promise<BillingInfo['paymentHistory']> {
        validateAddress(address);
        const response = await this.getBilling(address);
        return response.paymentHistory;
    }

    /**
     * Get gas statistics for an address
     */
    async getGasStats(address: string): Promise<never> {
        validateAddress(address);
        void address;
        throw new Error('Per-account gas statistics are not exposed by the current engine API.');
    }

    /**
     * Get global gas metrics
     */
    async getGlobalGasMetrics(): Promise<never> {
        throw new Error('Global gas metrics are not exposed by the current engine API.');
    }
}
