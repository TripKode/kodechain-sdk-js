import { KodeChainClient } from './KodeChainClient';
import { validateAddress, validateRequired } from '../utils';
import { DeployOptions, CallOptions, ContractInfo } from '../types';

export class DVMManager {
    private client: KodeChainClient;

    constructor(client: KodeChainClient) {
        this.client = client;
    }

    /**
     * List all contracts
     */
    async list(): Promise<ContractInfo[]> {
        const response = await this.client.getProvider().get<{ contracts: ContractInfo[] }>('/api/contracts');
        return response.contracts;
    }

    /**
     * Get contract information
     */
    async getInfo(address: string): Promise<ContractInfo> {
        validateAddress(address);
        const response = await this.client.getProvider().get<{ contract: ContractInfo }>(`/api/contract/${address}`);
        return response.contract;
    }

    /**
     * Get contract state
     */
    async getState(address: string): Promise<any> {
        validateAddress(address);
        const response = await this.client.getProvider().get<{ state: any }>(`/api/contract/state/${address}`);
        return response.state;
    }

    /**
     * Deploy a new contract
     */
    async deploy(bytecode: string, abi?: any, options: DeployOptions = {}): Promise<any> {
        validateRequired(bytecode, 'bytecode');

        const wallet = this.client.auth.isAuthenticated() ? this.client.auth.getWallet() : undefined;
        const creator = options.creator || wallet?.address;
        validateRequired(creator, 'creator');
        if (options.consensus === 'PBFT') throw new Error('Contract deployment is currently supported on DPOS only.');
        if ((options.constructorArgs?.length ?? 0) > 0 || options.initParams || (options.value && BigInt(options.value) !== 0n)) {
            throw new Error('The engine deployment endpoint does not execute constructor arguments or payable value.');
        }

        return this.client.getProvider().post('/api/contract/deploy', {
            creator,
            bytecode,
            abi: abi ? JSON.stringify(abi) : undefined,
            name: options.name,
            version: options.version,
            gasLimit: options.gasLimit ?? 8_000_000,
            gasPrice: options.gasPrice ?? 20_000_000_000,
        });
    }

    /**
     * Call a contract function
     */
    async call(address: string, functionName: string, params?: string, options: CallOptions = {}): Promise<any> {
        validateAddress(address);

        const wallet = this.client.auth.isAuthenticated() ? this.client.auth.getWallet() : undefined;
        if (!wallet && !options.caller) {
            throw new Error('Authentication required for contract calls.');
        }
        if (options.consensus === 'PBFT') throw new Error('The engine contract call endpoint currently executes on DPOS only.');

        return this.client.getProvider().post('/api/contract/call', {
            contract_address: address,
            caller: options.caller || wallet?.address,
            function: functionName,
            parameters: params,
            value: options.value,
            gas_limit: options.gasLimit,
            gas_price: options.gasPrice,
        });
    }

    /**
     * Static call (query) - read-only execution
     */
    async query(address: string, functionName: string, params?: string): Promise<any> {
        void address;
        void functionName;
        void params;
        throw new Error('The engine does not expose a static/read-only contract call endpoint.');
    }
}
