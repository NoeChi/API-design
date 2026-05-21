#!/usr/bin/env node
// Lint Express / Fastify-style route definitions for api-design skill compliance.
// Usage: node lint-routes.js <file>...
// Exits 0 if no violations, 1 if violations.

import { readFileSync } from 'node:fs';

const VERB_PATTERN = /^(get|create|update|delete|list|fetch|remove|find)[A-Z]/;
const ROUTE_RE = /\.(get|post|put|patch|delete)\(\s*['"`]([^'"`]+)['"`]/g;

if (process.argv.length < 3) {
    console.error('Usage: lint-routes.js <file>...');
    process.exit(2);
}

let violations = 0;
for (const file of process.argv.slice(2)) {
    const src = readFileSync(file, 'utf8');
    let m;
    while ((m = ROUTE_RE.exec(src)) !== null) {
        const [, method, url] = m;
        for (const seg of url.split('/').filter(Boolean)) {
            const base = seg.split(':')[0];
            if (VERB_PATTERN.test(base)) {
                console.log(
                    `${file}: ${method.toUpperCase()} ${url}: naming: ` +
                    `segment '${seg}' looks like a verb ` +
                    `(use noun + HTTP method or custom method ':verb')`
                );
                violations++;
            }
        }
    }
}
process.exit(violations > 0 ? 1 : 0);
