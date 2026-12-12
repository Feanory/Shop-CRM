// Run with `npm run test:hooks` (node:test, no dependencies).
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { findBlockReason } from './block-test-edits.mjs';

const hookPath = fileURLToPath(new URL('./block-test-edits.mjs', import.meta.url));

const edit = (filePath) => ({ tool_name: 'Edit', tool_input: { file_path: filePath } });
const bash = (command) => ({ tool_name: 'Bash', tool_input: { command } });

describe('findBlockReason', () => {
  it('blocks edits to unit, integration and component tests', () => {
    assert.ok(findBlockReason(edit('/repo/apps/api/src/sales/sales.service.test.ts')));
    assert.ok(findBlockReason(edit('/repo/apps/api/src/sales/sales.int.test.ts')));
    assert.ok(findBlockReason(edit('/repo/apps/web/src/pages/CheckoutPage.test.tsx')));
    assert.ok(findBlockReason({ tool_name: 'Write', tool_input: { file_path: '/repo/x.spec.mjs' } }));
  });

  it('blocks edits to shared test helpers', () => {
    assert.ok(findBlockReason(edit('/repo/apps/web/src/test/render.tsx')));
    assert.ok(findBlockReason(edit('/repo/apps/api/src/test/test-database.ts')));
  });

  it('allows edits to source files', () => {
    assert.equal(findBlockReason(edit('/repo/apps/api/src/sales/sales.service.ts')), null);
    assert.equal(findBlockReason(edit('/repo/apps/web/src/utils/testimonials.ts')), null);
  });

  it('blocks shell commands that write to tests', () => {
    assert.ok(findBlockReason(bash("sed -i '' 's/2/3/' apps/api/src/sales/sale-totals.test.ts")));
    assert.ok(findBlockReason(bash('echo x > apps/web/src/utils/money.test.ts')));
    assert.ok(findBlockReason(bash('git checkout -- apps/api/src/sales/sales.int.test.ts')));
    assert.ok(findBlockReason(bash('rm apps/web/src/test/render.tsx')));
  });

  it('allows shell commands that only read or run tests', () => {
    assert.equal(findBlockReason(bash('npx vitest run apps/api/src/sales/sale-totals.test.ts')), null);
    assert.equal(findBlockReason(bash('cat apps/web/src/utils/money.test.ts')), null);
    assert.equal(findBlockReason(bash('npm test -w api')), null);
    assert.equal(findBlockReason(bash('npx vitest run src/sales/sale-totals.test.ts 2>&1 | tail -20')), null);
    assert.equal(findBlockReason(bash('npx vitest run src/sales/sale-totals.test.ts > /dev/null')), null);
    assert.equal(findBlockReason(bash('echo ok > /tmp/out.txt')), null);
  });

  it('allows writing a source file and running its test in one command', () => {
    assert.equal(
      findBlockReason(
        bash(
          "cat > src/auth/roles.guard.ts <<'EOF'\nexport const x = 1;\nEOF\nnpx vitest run src/auth/roles.guard.test.ts",
        ),
      ),
      null,
    );
    assert.equal(findBlockReason(bash("sed -i '' 's/a/b/' src/a.ts && npx vitest run src/a.test.ts")), null);
    assert.equal(findBlockReason(bash('node -e "[1].map((x) => x)" && npx vitest run src/a.test.ts')), null);
    assert.equal(findBlockReason(bash('cp src/a.ts src/b.ts; npx vitest run src/b.test.ts | tail -5')), null);
  });

  it('still blocks a write to a test when another part of the command is harmless', () => {
    assert.ok(findBlockReason(bash("cd apps/api && sed -i '' 's/2/3/' src/a.test.ts")));
    assert.ok(findBlockReason(bash('npx vitest run src/a.test.ts; echo x > src/b.test.ts')));
    assert.ok(findBlockReason(bash("cat > src/a.test.ts <<'EOF'\nit('x', () => {});\nEOF")));
  });

  it('ignores other tools', () => {
    assert.equal(findBlockReason({ tool_name: 'Read', tool_input: { file_path: '/repo/a.test.ts' } }), null);
  });
});

describe('hook process', () => {
  const run = (input) => {
    try {
      execFileSync('node', [hookPath], { input: JSON.stringify(input), stdio: 'pipe' });
      return { code: 0, stderr: '' };
    } catch (error) {
      return { code: error.status, stderr: error.stderr.toString() };
    }
  };

  it('exits 2 with a message when blocking', () => {
    const result = run(edit('/repo/apps/api/src/sales/sales.service.test.ts'));
    assert.equal(result.code, 2);
    assert.match(result.stderr, /may not edit tests/);
  });

  it('exits 0 when allowing', () => {
    assert.equal(run(edit('/repo/apps/api/src/sales/sales.service.ts')).code, 0);
  });
});
