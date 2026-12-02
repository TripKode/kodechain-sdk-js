/**
 * Contract-related types
 */

import { ConsensusType } from './core';

export interface ABIParameter {
    name: string;
    type: string;
    indexed?: boolean; // For events
}

export interface ABIEntry {
    type: 'function' | 'event' | 'constructor';
    name?: string;
    inputs?: ABIParameter[];
    outputs?: ABIParameter[];
    stateMutability?: 'pure' | 'view' | 'nonpayable' | 'payable';
}

export type ABI = ABIEntry[];

export interface DeployOptions {
    bytecode?: string; // Optional if provided separately
    abi?: any;
    creator?: string;
    constructorArgs?: any[];
    name?: string;
    version?: string;
    description?: string;
    initParams?: string;
    value?: string;
    gasLimit?: number;
    gasPrice?: number;
    consensus?: ConsensusType;
}

export interface CallOptions {
    caller?: string;
    value?: string;
    gasLimit?: number;
    gasPrice?: number;
    consensus?: ConsensusType;
}

export interface ContractMetadata {
    name?: string;
    version?: string;
    creator?: string;
    deployedAt?: number | string;
    bytecodeHash?: string;
}

export interface ContractState {
    storage?: string | Record<string, string>;
    balance?: string | number;
    nonce?: number;
    [key: string]: unknown;
}

export interface ContractInfo {
    address: string;
    creator?: string;
    deployedAt?: number | string;
    name?: string;
    version?: string;
    type?: string;
    description?: string;
    consensus?: ConsensusType;
    is_active?: boolean;
    functions?: any[];
    events?: any[];
}

export interface ContractEvent {
    eventName: string;
    blockNumber: number;
    transactionHash: string;
    args: any[];
    raw: {
        data: string;
        topics: string[];
    };
}
