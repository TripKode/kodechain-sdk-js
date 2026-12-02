import { KodeChainClient } from './KodeChainClient';

/**
 * Manager for advanced Smart Account features, including critical records,
 * billing, and cross-chain transfers.
 */
export class SmartAccountManager {
    constructor(private client: KodeChainClient) { }

    /**
     * Creates a new smart account on the node
     */
    async createAccount(address: string): Promise<any> {
        return this.client.getProvider().post('/api/smart-accounts', { address });
    }

    /**
     * Gets basic account information and stats
     */
    async getAccount(address: string): Promise<any> {
        return this.client.getProvider().get(`/api/smart-accounts/${address}`);
    }

    /**
     * Gets billing information for a smart account
     */
    async getBillingInfo(address: string): Promise<any> {
        const response = await this.client.getProvider().get<{ billingInfo: any }>(`/api/smart-accounts/${address}/billing`);
        return response.billingInfo;
    }

    /**
     * Adds a critical audit record to the account (stored on PBFT chain)
     */
    async addCriticalRecord(address: string, recordType: string, content: string): Promise<any> {
        return this.client.transactions.createCriticalRecord({
            from: address,
            recordType,
            record: content,
        });
    }

    /**
     * Retrieves the history of audit records for an account
     */
    async getRecordHistory(address: string, options?: { limit?: number; offset?: number; type?: string }): Promise<any> {
        const queryParams = new URLSearchParams();
        if (options?.limit) queryParams.append('limit', options.limit.toString());
        if (options?.offset) queryParams.append('offset', options.offset.toString());
        if (options?.type) queryParams.append('type', options.type);

        const queryString = queryParams.toString();
        const url = `/api/smart-accounts/${address}/records/history${queryString ? '?' + queryString : ''}`;

        return this.client.getProvider().get(url);
    }

    /**
     * Transfers funds between PBFT and DPOS chains
     */
    async transferBetweenChains(address: string, amount: number | bigint, direction: 'to_dpos' | 'from_dpos'): Promise<any> {
        const numericAmount = Number(amount);
        if (!Number.isSafeInteger(numericAmount) || numericAmount <= 0) {
            throw new Error('Cross-chain amount must be a positive safe integer in proton');
        }
        return this.client.getProvider().post(`/api/smart-accounts/${address}/transfer`, {
            amount: numericAmount,
            direction
        });
    }

    /**
     * Checks account status and blocking reason
     */
    async getAccountStatus(address: string): Promise<any> {
        const response = await this.client.getProvider().get<{ status: any }>(`/api/smart-accounts/${address}/status`);
        return response.status;
    }

    /**
     * List all smart accounts
     */
    async list(options?: { limit?: number; offset?: number; filter?: string }): Promise<any> {
        const params = {
            offset: options?.offset || 0,
            limit: options?.limit || 50,
            filter: options?.filter,
        };
        return this.client.getProvider().get('/api/smart-accounts/all', { params });
    }

    /**
     * Check if an address is a smart account
     */
    async isSmartAccount(address: string): Promise<boolean> {
        try {
            await this.getAccount(address);
            return true;
        } catch {
            return false;
        }
    }

    /**
     * Get billing summary for all accounts
     */
    async getBillingSummary(): Promise<any> {
        throw new Error('The engine does not expose a global smart-account billing summary endpoint.');
    }

    /**
     * Get all blocked accounts
     */
    async getBlockedAccounts(): Promise<any> {
        throw new Error('The engine does not expose a blocked smart-account listing endpoint.');
    }

    /**
     * Get payment history for an account
     */
    async getPaymentHistory(address: string): Promise<any> {
        const response = await this.getBillingInfo(address);
        return response.paymentHistory ?? [];
    }
}
