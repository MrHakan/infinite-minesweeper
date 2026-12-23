import test from 'node:test';
import assert from 'node:assert/strict';
import { SHAREABLE_RUNS, creditReplays, trimReplays } from '../src/leaderboard.js';
import { MAX_SHARE_CODE_LENGTH, WorldState, isMine, makeResult, createShareCode, verifyShareCode } from '../src/core.js';

const entry = (id, user, replay, updatedAt) => ({ id, user, replay, updatedAt });

test('a reposted replay is credited to whoever posted it first', () => {
  const ranked = creditReplays([
    entry(3, 'copycat', 'a', '2026-12-05T00:00:00Z'),
    entry(2, 'original', 'a', '2026-12-01T00:00:00Z'),
    entry(4, 'other', 'b', '2026-12-06T00:00:00Z')
  ]);
  assert.deepEqual(ranked.map(e => e.user), ['original', 'other']);
});

test('editing an old comment to hold a newer replay does not take credit', () => {
  // The lower id is the older comment, edited after the original was posted.
  const ranked = creditReplays([
    entry(1, 'copycat', 'a', '2026-12-05T00:00:00Z'),
    entry(9, 'original', 'a', '2026-12-04T00:00:00Z')
  ]);
  assert.deepEqual(ranked.map(e => e.user), ['original']);
});

test('comments updated in the same second fall back to posting order', () => {
  const at = '2026-12-05T00:00:00Z';
  assert.deepEqual(creditReplays([entry(8, 'late', 'a', at), entry(7, 'early', 'a', at)]).map(e => e.user), ['early']);
});

test('verified replays share an id even when the same payload is re-encoded', async () => {
  const seed = 777, world = new WorldState(seed);
  world.reveal(0, 0);
  let mine = null;
  for (let y = -9; y <= 9 && !mine; y++) for (let x = -9; x <= 9 && !mine; x++) {
    if (isMine(x, y, seed) && world.canInteract(x, y)) mine = { x, y };
  }
  const actions = [{ t: 'r', x: 0, y: 0, dt: 0 }, { t: 'r', ...mine, dt: 5000 }];
  const code = await createShareCode(seed, actions, makeResult(world, 5000, actions.length));
  const payload = JSON.parse(Buffer.from(code.slice(4), 'base64url').toString());
  const respaced = `IM1.${Buffer.from(JSON.stringify(payload, null, 1)).toString('base64url')}`;
  const first = await verifyShareCode(code), second = await verifyShareCode(respaced);
  assert.notEqual(code, respaced);
  assert.ok(first.valid && second.valid && first.id);
  assert.equal(first.id, second.id);
});

test('archived replays are limited to listed runs and a storage budget', () => {
  const small = trimReplays(Array.from({ length: 20 }, (_, i) => ({ score: i, code: 'IM1.x' })));
  assert.equal(small.length, 20);
  assert.equal(small.filter(r => r.code).length, SHAREABLE_RUNS);
  assert.deepEqual(small[19], { score: 19 });

  const large = trimReplays(Array.from({ length: 6 }, () => ({ code: 'x'.repeat(MAX_SHARE_CODE_LENGTH) })));
  assert.equal(large.filter(r => r.code).length, 4);
  assert.ok(!('code' in trimReplays([{ code: 'x'.repeat(MAX_SHARE_CODE_LENGTH + 1) }])[0]));
  assert.deepEqual(trimReplays([{ score: 1 }, null]), [{ score: 1 }, null]);
});
