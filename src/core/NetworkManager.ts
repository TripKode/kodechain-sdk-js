/**
 * Network Manager
 */

import { KodeChainClient } from '../core';

export interface NodeStatus {
    node_id: string;
    port: string | number;
    uptime: string;
    smart_accounts: number;
    mempool_stats: Record<string, unknown>;
    p2p_stats: Record<string, unknown>;
    timestamp: string;
}

export interface PeerInfo {
    node_id: string;
    address: string;
    port: number;
    http_port: number;
    last_seen: string;
}

export class NetworkManager {
    private client: KodeChainClient;

    constructor(client: KodeChainClient) {
        this.client = client;
    }

    /**
     * Get node status
     */
    async getStatus(): Promise<NodeStatus> {
        const response = await this.client.getProvider().get<{ status: NodeStatus }>('/api/node/status');
        return response.status;
    }

    /**
     * Get node health
     */
    async getHealth(): Promise<any> {
        const response = await this.client.getProvider().get<{ health: any }>('/api/node/health');
        return response.health;
    }

    /**
     * Get P2P peers (contacts)
     */
    async getPeers(): Promise<PeerInfo[]> {
        const response = await this.client
            .getProvider()
            .get<{ success: boolean; contacts: PeerInfo[] }>('/api/p2p/contacts');

        return response.contacts;
    }

    /**
     * Get P2P stats
     */
    async getP2PStats(): Promise<any> {
        return this.client.getProvider().get('/api/p2p/stats');
    }

    /**
     * Get network status
     */
    async getNetworkStatus(): Promise<any> {
        return this.client.getProvider().get('/api/network/status');
    }

    /**
     * Get local enode
     */
    async getEnode(): Promise<string> {
        const response = await this.client
            .getProvider()
            .get<{ enode: string }>('/api/network/enode');
        return response.enode;
    }

    /**
     * Get routing table
     */
    async getRoutingTable(): Promise<any> {
        return this.client.getProvider().get('/api/network/routing');
    }

    /**
     * Add a P2P contact manually
     */
    async addContact(contact: { node_id: string; address: string; port: number; http_port?: number }): Promise<any> {
        return this.client.getProvider().post('/api/p2p/add-contact', contact);
    }
}
