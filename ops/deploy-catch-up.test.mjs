import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const SCRIPT = fileURLToPath(new URL('./deploy-catch-up.sh', import.meta.url));
const OLD = 'a'.repeat(40);
const NEW = 'b'.repeat(40);
const NEWER = 'c'.repeat(40);

/** A server with fake git, docker, curl and timeout commands; `run` is one cron tick. */
const makeServer = () => {
  const dir = mkdtempSync(join(tmpdir(), 'deploy-catch-up-'));
  const calls = join(dir, 'calls');
  const stub = (name, body) => {
    writeFileSync(join(dir, name), `#!/bin/bash\n${body}\n`);
    chmodSync(join(dir, name), 0o755);
  };
  stub('timeout', 'shift; "$@"');
  stub('git', '[[ -n $BRANCH_SHA ]] || exit 128; printf "%s\\trefs/heads/production\\n" "$BRANCH_SHA"');
  stub('docker', 'echo "$IMAGE"');
  stub('curl', `echo "$* | $(cat)" >> "${calls}"; exit "$CURL_EXIT"`);
  writeFileSync(join(dir, 'token'), 'secret-token\n');

  const run = ({ branch, image, curlExit = 0 }) =>
    spawnSync('bash', [SCRIPT], {
      encoding: 'utf8',
      env: {
        PATH: `${dir}:${process.env.PATH}`,
        HOME: dir,
        APP_UUID: 'app1',
        TOKEN_FILE: join(dir, 'token'),
        STATE_FILE: join(dir, 'state', 'state'),
        BRANCH_SHA: branch,
        IMAGE: image,
        CURL_EXIT: String(curlExit),
      },
    });
  const deploys = () => (existsSync(calls) ? readFileSync(calls, 'utf8').trim().split('\n') : []);
  return { run, deploys };
};

test('does nothing when the running commit is up to date', () => {
  const { run, deploys } = makeServer();
  for (let tick = 0; tick < 3; tick += 1) {
    assert.equal(run({ branch: NEW, image: `app1_web:${NEW}` }).status, 0);
  }
  assert.equal(deploys().length, 0);
});

test('gives the webhook one round, then deploys without showing the token in the arguments', () => {
  const { run, deploys } = makeServer();
  const behind = { branch: NEW, image: `app1_web:${OLD}` };
  run(behind);
  assert.equal(deploys().length, 0);
  assert.equal(run(behind).status, 0);
  assert.equal(deploys().length, 1);
  const [args, config] = deploys()[0].split(' | ');
  assert.match(args, /POST http:\/\/127\.0\.0\.1:8000\/api\/v1\/deploy\?uuid=app1/);
  assert.doesNotMatch(args, /secret-token/);
  assert.equal(config, 'header = "Authorization: Bearer secret-token"');
});

test('stops after three attempts, and starts again for a newer commit', () => {
  const { run, deploys } = makeServer();
  const image = `app1_web:${OLD}`;
  for (let tick = 0; tick < 6; tick += 1) {
    run({ branch: NEW, image, curlExit: 22 });
  }
  assert.equal(deploys().length, 3);
  run({ branch: NEWER, image });
  run({ branch: NEWER, image });
  assert.equal(deploys().length, 4);
});

test('never deploys when GitHub is unreachable or the running commit is unknown', () => {
  const { run, deploys } = makeServer();
  for (let tick = 0; tick < 3; tick += 1) {
    assert.notEqual(run({ branch: '', image: `app1_web:${OLD}` }).status, 0);
    assert.notEqual(run({ branch: NEW, image: '' }).status, 0);
    assert.notEqual(run({ branch: NEW, image: 'app1_web:latest' }).status, 0);
  }
  assert.equal(deploys().length, 0);
});
