const test = require('node:test');
const assert = require('node:assert/strict');
const {
  createAdminToken,
  verifyAdminToken,
  TOKEN_LIFETIME_SECONDS
} = require('../auth/admin-tokens');

const secret = 'a sufficiently long test-only admin session secret';

test('admin tokens validate for the matching secret and expire after their lifetime', () => {
  const now = Date.UTC(2026, 0, 1);
  const token = createAdminToken(
    { id: 'adm_123', email: 'ADMIN@example.com' },
    secret,
    now
  );

  const claims = verifyAdminToken(token, secret, now);
  assert.equal(claims.sub, 'adm_123');
  assert.equal(claims.email, 'admin@example.com');
  assert.equal(claims.exp, Math.floor(now / 1000) + TOKEN_LIFETIME_SECONDS);
  assert.match(claims.jti, /^[a-f0-9]{32}$/);
  assert.equal(verifyAdminToken(token, 'another sufficiently long secret value', now), null);
  assert.equal(
    verifyAdminToken(token, secret, now + TOKEN_LIFETIME_SECONDS * 1000),
    null
  );
});

test('admin tokens reject malformed values and short secrets', () => {
  assert.equal(verifyAdminToken('malformed', secret), null);
  assert.throws(() => createAdminToken({ id: 'adm_123', email: 'admin@example.com' }, 'short'));
});
