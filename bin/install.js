#!/usr/bin/env node
import { cpSync, existsSync, mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createInterface } from 'node:readline/promises';
import { stdin, stdout } from 'node:process';

const here = dirname(fileURLToPath(import.meta.url));
const src = join(here, '..');
const dest = join(homedir(), '.claude', 'skills', 'api-design');

async function confirm(msg) {
    const rl = createInterface({ input: stdin, output: stdout });
    const ans = (await rl.question(`${msg} [y/N] `)).trim().toLowerCase();
    rl.close();
    return ans === 'y' || ans === 'yes';
}

async function main() {
    console.log(`Installing api-design skill to: ${dest}`);
    if (existsSync(dest)) {
        if (!(await confirm('Destination already exists. Overwrite?'))) {
            console.log('Aborted.');
            process.exit(1);
        }
    }
    mkdirSync(dest, { recursive: true });
    const items = [
        'SKILL.md',
        'references',
        'examples',
        'checklists',
        'scripts',
        '.claude-plugin',
        'README.md',
        'LICENSE',
    ];
    for (const item of items) {
        const s = join(src, item);
        const d = join(dest, item);
        if (existsSync(s)) cpSync(s, d, { recursive: true });
    }
    console.log('Done. Restart Claude Code to load the skill.');
}

main().catch((e) => {
    console.error(e);
    process.exit(1);
});
