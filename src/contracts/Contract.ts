/**
 * Contract instance class
 */

import EventEmitter from 'eventemitter3';
import { KodeChainClient } from '../core';
import {
    ABI,
    CallOptions,
    ContractState,
    ContractInfo,
} from '../types';
import { validateRequired, validateAddress, ABICoder } from '../utils';

export interface ContractCallResult {
    success: boolean;
    contract_address: string;
    caller: string;
    function?: string;
    execution: {
        success: boolean;
        gas_used: number;
        gas_remaining: number;
        return_data: string;
        error?: string;
    };
    transaction?: { hash: string };
    timestamp: string;
}

export class Contract extends EventEmitter {
    public readonly address: string;
    public readonly abi?: ABI;
    private client: KodeChainClient;

    constructor(address: string, client: KodeChainClient, abi?: ABI) {
        super();
        validateAddress(address);
        this.address = address;
        this.client = client;
        this.abi = abi;
    }

    /**
     * Call a contract function (modifies state)
     */
    async call(
        functionName: string,
        params: any[] = [],
        options?: CallOptions
    ): Promise<ContractCallResult> {
        validateRequired(options?.caller, 'caller');
        if (options?.consensus === 'PBFT') {
            throw new Error('The engine contract call endpoint currently executes on DPOS only.');
        }
        const value = options?.value ? Number(options.value) : 0;
        if (!Number.isSafeInteger(value) || value < 0) {
            throw new Error('Contract call value must be a non-negative safe integer in proton');
        }

        const data = {
            contract_address: this.address,
            function: functionName,
            parameters: ABICoder.encodeParameters(params),
            caller: options!.caller,
            value,
            gas_limit: options?.gasLimit,
            gas_price: options?.gasPrice,
        };

        return this.client
            .getProvider()
            .post<ContractCallResult>('/api/contract/call', data);
    }

    /**
     * Read a view/pure function (does not modify state)
     */
    async view(functionName: string, params: any[] = []): Promise<any> {
        void functionName;
        void params;
        throw new Error('The engine does not expose a static/read-only contract call endpoint.');
    }

    /**
     * Get contract state
     */
    async getState(): Promise<ContractState> {
        const response = await this.client.getProvider().get<{ state: ContractState }>(
            `/api/contract/state/${this.address}`
        );
        return response.state;
    }

    /**
     * Get contract information
     */
    async getInfo(): Promise<ContractInfo> {
        const response = await this.client.getProvider().get<{ contract: ContractInfo }>(
            `/api/contract/${this.address}`
        );
        return response.contract;
    }
}
