/**
 * Validator Manager
 */

import { KodeChainClient } from '../core';
import type { Validator, RegisterValidatorOptions } from '../types';
import { utf8Bytes, validateAddress, validateRequired } from '../utils';

export interface ValidatorRegistrationResponse {
    success: boolean;
    message?: string;
    validator?: Validator;
    error?: string;
}

export interface ValidatorOperationResponse {
    success: boolean;
    message?: string;
    address?: string;
    error?: string;
}

export class ValidatorManager {
    private client: KodeChainClient;

    constructor(client: KodeChainClient) {
        this.client = client;
    }

    /**
     * List all validators
     */
    async list(): Promise<Validator[]> {
        const response = await this.client
            .getProvider()
            .get<{ validators: Validator[] }>('/api/validator/list');

        return response.validators;
    }

    /**
     * Validators with on-chain stake: merges the registry (stake_amount,
     * is_active, consensus) with the smart-account buckets (KDC balance +
     * KDC_STAKED lock — the physical on-chain lock). This is the table the
     * explorer renders: what the contract says vs what the chain holds.
     */
    async getWithStake(): Promise<Array<Validator & {
        onchainKDC: string;
        onchainStaked: string;
        stakeMatch: boolean;
    }>> {
        const validators = await this.list();
        return Promise.all(
            validators.map(async (v: any) => {
                let onchainKDC = '0';
                let onchainStaked = '0';
                try {
                    const acc = await this.client.smartAccounts.getAccount(v.address);
                    const balances = acc?.account?.balances || acc?.balances || {};
                    onchainKDC = String(balances.KDC?.amount ?? '0');
                    onchainStaked = String(balances.KDC_STAKED?.amount ?? '0');
                } catch {
                    /* account not synced on this node — keep zeros */
                }
                const registered = String(v.stake_amount ?? v.total_stake ?? '0');
                return {
                    ...v,
                    onchainKDC,
                    onchainStaked,
                    stakeMatch: onchainStaked === registered,
                };
            })
        );
    }

    /**
     * Get a specific validator
     */
    async get(address: string): Promise<Validator> {
        validateAddress(address);
        const response = await this.client.getProvider().get<{ validator: Validator }>(`/api/validator/${address}`);
        return response.validator;
    }

    /**
     * Register a new validator
     */
    async register(options: RegisterValidatorOptions): Promise<ValidatorRegistrationResponse> {
        validateRequired(options.address, 'address');
        validateRequired(options.name, 'name');
        validateRequired(options.stakeAmount, 'stakeAmount');
        validateAddress(options.address);
        const wallet = options.wallet ?? this.client.getSigner().getWallet();
        if (!wallet) throw new Error('A signing wallet is required to register a validator.');
        if (wallet.address.toLowerCase() !== options.address.toLowerCase()) {
            throw new Error('The registration address must match the signing wallet.');
        }
        const nodeId = options.nodeId || options.address;
        if (nodeId.toLowerCase() !== options.address.toLowerCase()) {
            throw new Error('nodeId must match the validator wallet address.');
        }
        const message = `KODECHAIN-VALIDATOR-REGISTRATION|${options.address.toLowerCase()}|${nodeId.toLowerCase()}|${options.stakeAmount}`;
        const signature = await wallet.sign(utf8Bytes(message));

        return this.client.getProvider().post<ValidatorRegistrationResponse>('/api/validator/register', {
            validator_address: options.address,
            validator_name: options.name,
            consensus_type: options.consensusType,
            stake_amount: options.stakeAmount,
            description: options.description || '',
            http_url: options.httpUrl || '',
            node_id: nodeId,
            public_key: stripHexPrefix(wallet.getPublicKey()),
            signature: stripHexPrefix(signature),
        });
    }

    /**
     * Activate a validator
     */
    async activate(address: string): Promise<ValidatorOperationResponse> {
        validateAddress(address);
        return this.client
            .getProvider()
            .post<ValidatorOperationResponse>('/api/validator/activate', {
                validator_address: address
            });
    }

    /**
     * Deactivate a validator
     */
    async deactivate(address: string): Promise<ValidatorOperationResponse> {
        validateAddress(address);
        return this.client
            .getProvider()
            .post<ValidatorOperationResponse>('/api/validator/deactivate', {
                validator_address: address
            });
    }

    /** Request a stake withdrawal with the wallet's owner signature. */
    async unstake(address: string, wallet = this.client.getSigner().getWallet()): Promise<ValidatorOperationResponse> {
        validateAddress(address);
        if (!wallet || wallet.address.toLowerCase() !== address.toLowerCase()) {
            throw new Error('A signing wallet matching the validator address is required.');
        }
        const nodeId = address;
        const message = `KODECHAIN-VALIDATOR-UNSTAKE|${address.toLowerCase()}|${nodeId.toLowerCase()}`;
        const signature = await wallet.sign(utf8Bytes(message));
        return this.client.getProvider().post<ValidatorOperationResponse>('/api/validator/unstake', {
            validator_address: address,
            node_id: nodeId,
            public_key: stripHexPrefix(wallet.getPublicKey()),
            signature: stripHexPrefix(signature),
        });
    }

    /**
     * Load validator pool from genesis
     */
    async loadPool(): Promise<any> {
        return this.client.getProvider().post('/api/validator/load-pool');
    }

    /**
     * Get validator pool info
     */
    async getPool(): Promise<any> {
        return this.client.getProvider().get('/api/validator/pool');
    }

    /**
     * Get bootstrap node info
     */
    async getBootstrap(): Promise<any> {
        return this.client.getProvider().get('/api/validator/bootstrap');
    }

    /**
     * Activate bootstrap node
     */
    async activateBootstrap(): Promise<any> {
        return this.client.getProvider().post('/api/validator/bootstrap/activate');
    }

    /**
     * Get active validators
     */
    async getActive(): Promise<Validator[]> {
        const response = await this.client.getProvider().get<{ validators: Validator[] }>('/api/staking/validators/active');
        return response.validators;
    }

    /**
     * Get validators by consensus type
     */
    async getByConsensus(consensusType: 'DPOS' | 'PBFT'): Promise<Validator[]> {
        const response = await this.client.getProvider().get<{ validators: Validator[] }>(`/api/staking/validators/active?consensus_type=${consensusType}`);
        return response.validators;
    }

    /**
     * Get passive delegation statistics
     */
    async getPassiveDelegationStats(): Promise<any> {
        return this.client.getProvider().get('/api/passive-delegation/stats');
    }

    /**
     * Create a passive delegation
     */
    async createPassiveDelegation(delegatorAddress: string, validatorAddress: string, amount: string): Promise<any> {
        return this.client.getProvider().post('/api/passive-delegation/create', {
            delegator_address: delegatorAddress,
            validator_address: validatorAddress,
            stake_amount: amount
        });
    }

    /**
     * Get distribution of rewards
     */
    async getRewards(): Promise<any> {
        throw new Error('Validator reward listing is not exposed by the current engine API.');
    }

    /**
     * Trigger reward distribution (privileged)
     */
    async distributeRewards(): Promise<any> {
        throw new Error('Validator reward distribution is not exposed by the current engine API.');
    }

    /**
     * Get top validators by stake
     */
    async getTopByStake(limit: number = 10): Promise<Validator[]> {
        const validators = await this.list();
        return validators
            .sort((a, b) => Number(BigInt(b.stake_amount || '0') - BigInt(a.stake_amount || '0')))
            .slice(0, limit);
    }
}

function stripHexPrefix(value: string): string {
    return value.replace(/^0x/i, '');
}
