const test = require('node:test');
const assert = require('node:assert/strict');
const { hashPassword, verifyPassword } = require('../auth/passwords');

test('password verification accepts the matching password and rejects another', async () => {
  const credentials = await hashPassword('a long test password');

  assert.equal(await verifyPassword('a long test password', credentials), true);
  assert.equal(await verifyPassword('a different password', credentials), false);
});

test('password hashes use a fresh salt and malformed credentials are rejected', async () => {
  const first = await hashPassword('same password');
  const second = await hashPassword('same password');

  assert.notEqual(first.passwordSalt, second.passwordSalt);
  assert.notEqual(first.passwordHash, second.passwordHash);
  assert.equal(await verifyPassword('same password', { passwordHash: 'invalid', passwordSalt: 'invalid' }), false);
  await assert.rejects(() => hashPassword(''), /non-empty string/);
});
