import { KodeChainClient } from '../../src/core/KodeChainClient';
import { ConsensusType, NetworkName } from '../../src/types';

/** Opt-in contract check: set KODECHAIN_NODE_URL to make failures fail CI. */
const nodeUrl = process.env.KODECHAIN_NODE_URL;
const liveTest = nodeUrl ? it : it.skip;

describe('Live engine API contract', () => {
    liveTest('reports healthy status and a readable block height', async () => {
        const network = (process.env.KODECHAIN_NETWORK || 'testnet') as NetworkName;
        const consensus = (process.env.KODECHAIN_CONSENSUS || 'DPOS') as ConsensusType;
        const client = new KodeChainClient({ nodeUrl: nodeUrl!, network, defaultConsensus: consensus });

        await client.connect();
        expect(client.isConnected()).toBe(true);

        const health = await client.getHealth();
        expect(health.status).toBe('healthy');

        const node = await client.getNodeInfo();
        expect(node.node_id).toBeTruthy();

        const height = await client.getBlockHeight(consensus);
        expect(Number.isSafeInteger(height)).toBe(true);
        expect(height).toBeGreaterThanOrEqual(0);
    }, 30_000);
});
