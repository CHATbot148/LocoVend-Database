const test = require('node:test');
const assert = require('node:assert/strict');
const {
  parseDirectNeonUrl,
  normalizeAdminEmail,
  assertEmptyCounts
} = require('../scripts/bootstrap-admin');

test('bootstrap accepts a direct Neon URL and rejects pooled or unrelated hosts', () => {
  assert.equal(
    parseDirectNeonUrl('postgresql://user:pass@ep-main.us-east-2.aws.neon.tech/locovend').hostname,
    'ep-main.us-east-2.aws.neon.tech'
  );
  assert.throws(
    () => parseDirectNeonUrl('postgresql://user:pass@ep-main-pooler.us-east-2.aws.neon.tech/locovend'),
    /direct, non-pooled/
  );
  assert.throws(
    () => parseDirectNeonUrl('postgresql://user:pass@localhost/locovend'),
    /Neon host/
  );
});

test('bootstrap normalizes and validates the confirmed first-admin address', () => {
  assert.equal(normalizeAdminEmail(' Admin@Example.com '), 'admin@example.com');
  assert.throws(() => normalizeAdminEmail('not an email'), /valid superadmin email/);
});

test('bootstrap only allows an empty database', () => {
  assert.doesNotThrow(() => assertEmptyCounts({ admins: 0, users: 0 }));
  assert.throws(() => assertEmptyCounts({ admins: 0, users: 1 }), /not empty/);
});
