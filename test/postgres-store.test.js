const test = require('node:test');
const assert = require('node:assert/strict');
const { COLLECTIONS, normalizeCollections } = require('../db/postgres-store');

function emptyState() {
  return Object.fromEntries(
    COLLECTIONS.map(collection => [collection.key, []])
  );
}

test('normalizes records with stable IDs and preserves collection order', () => {
  const state = emptyState();
  state.users = [{ id: 'user-b' }, { id: 'user-a' }];

  const normalized = normalizeCollections(state);

  assert.deepEqual(normalized.get('users'), [
    { id: 'user-b', position: 0, record: { id: 'user-b' } },
    { id: 'user-a', position: 1, record: { id: 'user-a' } }
  ]);
});

test('rejects unknown collections rather than silently dropping data', () => {
  const state = emptyState();
  state.unrecognized = [{ id: 'record-1' }];

  assert.throws(() => normalizeCollections(state), /unsupported collections/);
});

test('rejects collection records without stable IDs', () => {
  const state = emptyState();
  state.vendors = [{ name: 'Vendor without ID' }];

  assert.throws(() => normalizeCollections(state), /without a stable id/);
});

test('rejects duplicate IDs within a collection', () => {
  const state = emptyState();
  state.users = [{ id: 'same-id' }, { id: 'same-id' }];

  assert.throws(() => normalizeCollections(state), /duplicate ids/);
});

test('requires deleted-user markers to remain strings', () => {
  const state = emptyState();
  state.deletedUserEmails = [{ email: 'user@example.com' }];

  assert.throws(() => normalizeCollections(state), /must contain strings/);
});
