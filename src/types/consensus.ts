/**
 * Consensus-related types
 */

import { ConsensusType } from './core';

export interface Validator {
    address: string;
    name: string;
    node_id: string;
    consensus_type: ConsensusType;
    stake_amount: string;
    is_active: boolean;
    registered_at: string;
    total_delegates: number;
    total_stake: string;
    validator_rank: number;
    description: string;
    http_url: string;
    public_key?: string;
}

export interface Delegation {
    delegator: string;
    validator: string;
    amount: string;
    type: 'active' | 'passive';
    createdAt: number;
    rewards: string;
}

export interface DelegationStats {
    totalDelegations: number;
    activeDelegations: number;
    passiveDelegations: number;
    totalDelegatedStake: string;
    averageStake: string;
    topValidators: Validator[];
}

export interface RegisterValidatorOptions {
    address: string;
    name: string;
    consensusType: ConsensusType;
    stakeAmount: string;
    commission?: number;
    description?: string;
    httpUrl?: string;
    nodeId?: string;
    wallet?: import('../accounts/Wallet').Wallet;
}
