#!/usr/bin/env node
'use strict';

const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const kind = process.argv[2] || 'patch';
if (!['patch', 'minor', 'major'].includes(kind)) {
    fail('usage: node scripts/release.cjs [patch|minor|major]');
}

function run(command, args, options = {}) {
    const result = spawnSync(command, args, {
        cwd: root,
        encoding: 'utf8',
        stdio: options.capture ? ['inherit', 'pipe', 'inherit'] : 'inherit',
    });
    if (result.error) fail(result.error.message);
    if (result.status !== 0) process.exit(result.status ?? 1);
    return result.stdout?.trim() ?? '';
}

function runNpm(args) {
    const npmCli = process.env.npm_execpath;
    if (!npmCli) fail('Run this script through npm run release[:patch|:minor|:major].');
    run(process.execPath, [npmCli, ...args]);
}

function fail(message) {
    console.error(message);
    process.exit(1);
}

console.log('==> check npm authentication');
runNpm(['whoami', '--registry=https://registry.npmjs.org']);

console.log('==> tests');
runNpm(['test', '--', '--runInBand']);
console.log('==> build');
runNpm(['run', 'build']);

console.log(`==> bump ${kind}`);
runNpm(['version', kind, '--no-git-tag-version']);
const version = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version;

console.log(`==> publish @kodechain/sdk-ts@${version} from this machine`);
runNpm(['publish', '--access', 'public']);
console.log(`Published @kodechain/sdk-ts@${version} to npm.`);
