/**
 * Contract factory for deployment and attachment
 */

import { KodeChainClient } from '../core';
import { Contract } from './Contract';
import { DeployOptions, ABI } from '../types';
import { ContractDeploymentError } from '../errors';
import {
    validateRequired,
    validateAddress,
    validateBytecode,
    CONSTANTS,
} from '../utils';

export class ContractFactory {
    private client: KodeChainClient;

    constructor(client: KodeChainClient) {
        this.client = client;
    }

    /**
     * Deploy a new contract
     */
    async deploy(options: DeployOptions): Promise<Contract> {
        const bytecode = options.bytecode!;
        const creator = options.creator!;

        validateRequired(bytecode, 'bytecode');
        validateRequired(creator, 'creator');
        validateBytecode(bytecode);
        validateAddress(creator);
        if (options.consensus === 'PBFT') {
            throw new Error('Contract deployment is currently supported on DPOS only.');
        }
        if ((options.constructorArgs?.length ?? 0) > 0 || options.initParams || (options.value && BigInt(options.value) !== 0n)) {
            throw new Error('The engine deployment endpoint does not execute constructor arguments or payable value.');
        }

        const deployData = {
            bytecode,
            abi: options.abi ? JSON.stringify(options.abi) : undefined,
            creator,
            name: options.name,
            version: options.version,
            gasLimit: options.gasLimit || CONSTANTS.DEFAULT_GAS_LIMIT,
            gasPrice: options.gasPrice || CONSTANTS.DEFAULT_GAS_PRICE,
        };

        try {
            const receipt = await this.client
                .getProvider()
                .post<{ success: boolean; contractAddress?: string; transactionHash?: string; gasUsed?: number }>(
                    '/api/contract/deploy', deployData
                );

            if (!receipt.success || !receipt.contractAddress) {
                throw new ContractDeploymentError('Contract deployment failed', {
                    receipt,
                });
            }

            return new Contract(receipt.contractAddress, this.client, options.abi);
        } catch (error) {
            if (error instanceof ContractDeploymentError) {
                throw error;
            }
            throw new ContractDeploymentError(
                error instanceof Error ? error.message : 'Unknown deployment error',
                { originalError: error }
            );
        }
    }

    /**
     * Attach to an existing contract
     */
    async attach(address: string, abi?: ABI): Promise<Contract> {
        validateAddress(address);

        // Verify contract exists
        try {
            await this.client.getProvider().get(`/api/contract/${address}`);
        } catch (error) {
            throw new ContractDeploymentError(`Contract not found at address ${address}`, {
                address,
                originalError: error,
            });
        }

        return new Contract(address, this.client, abi);
    }

    /**
     * Estimate gas for contract deployment
     */
    async estimateDeployGas(options: DeployOptions): Promise<number> {
        const bytecode = options.bytecode!;
        validateRequired(bytecode, 'bytecode');
        validateBytecode(bytecode);

        if (options.consensus === 'PBFT') {
            throw new Error('Contract deployment gas estimation is currently DPOS only.');
        }
        const response = await this.client.gas.estimateGas({
            consensusType: 'DPOS',
            value: '0',
            data: bytecode,
        });
        return response.safeGasLimit;
    }
}
