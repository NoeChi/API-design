import { execSync } from 'node:child_process';
import { writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert';

const dir = mkdtempSync(join(tmpdir(), 'lint-routes-'));
const goodFile = join(dir, 'good.js');
const badFile = join(dir, 'bad.js');

writeFileSync(
    goodFile,
    "app.get('/posts', h);\napp.post('/posts', h);\napp.post('/posts/:id\\\\:publish', h);\n"
);
writeFileSync(
    badFile,
    "app.get('/getPosts', h);\napp.post('/createUser', h);\n"
);

function run(file) {
    try {
        const out = execSync(`node scripts/lint-routes.js ${file}`, { encoding: 'utf8' });
        return { code: 0, out };
    } catch (e) {
        return { code: e.status, out: (e.stdout || '') + (e.stderr || '') };
    }
}

const good = run(goodFile);
assert.strictEqual(good.code, 0, `good file expected exit 0, got ${good.code}\n${good.out}`);

const bad = run(badFile);
assert.notStrictEqual(bad.code, 0, 'bad file expected non-zero exit');
assert.match(bad.out.toLowerCase(), /verb|naming/);

console.log('all tests passed');
