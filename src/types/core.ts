/**
 * Core blockchain types
 */

export type ConsensusType = 'DPOS' | 'PBFT';
export type NetworkName = 'mainnet' | 'testnet' | 'localnet';

export interface ClientConfig {
    nodeUrl: string;
    /**
     * FASE 4 — Failover multi-RPC: lista de endpoints del clúster. Ante un
     * error de conectividad en el nodo actual (VM apagada, SIM celular
     * caída), las peticiones rotan de forma transparente al siguiente nodo
     * vivo de la lista. `nodeUrl` también acepta URLs separadas por coma.
     * Si se provee, gana sobre `nodeUrl`; si no, se usa [nodeUrl].
     */
    nodeUrls?: string[];
    /** Network whose genesis and chain IDs the client is targeting. Defaults to testnet. */
    network?: NetworkName;
    defaultConsensus?: ConsensusType;
    timeout?: number;
    retries?: number;
    headers?: Record<string, string>;
}

export interface NodeInfo {
    node_id: string;
    port: string | number;
    uptime: string;
    smart_accounts: number;
    mempool_stats: Record<string, unknown>;
    p2p_stats: Record<string, unknown>;
    timestamp: string;
}

export interface HealthStatus {
    status: 'healthy' | 'degraded' | 'unhealthy';
    checks: Record<string, string>;
    timestamp: string;
}

export interface Block {
    index: number;
    hash: string;
    previousHash: string;
    timestamp: string;
    transactions: Array<Record<string, unknown>>;
    validator: string;
    validatorAddress?: string;
    validatorNodeId?: string;
    validatorPublicKey?: string;
    type: string;
    consensusType?: ConsensusType;
}
