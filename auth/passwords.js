const crypto = require('crypto');
const { promisify } = require('util');

const scrypt = promisify(crypto.scrypt);
const KEY_LENGTH = 64;
const SCRYPT_OPTIONS = {
  N: 32768,
  r: 8,
  p: 1,
  maxmem: 128 * 1024 * 1024
};

async function hashPassword(password) {
  if (typeof password !== 'string' || password.length === 0) {
    throw new TypeError('Password must be a non-empty string.');
  }

  const salt = crypto.randomBytes(16);
  const derivedKey = await scrypt(password, salt, KEY_LENGTH, SCRYPT_OPTIONS);
  return {
    passwordHash: derivedKey.toString('hex'),
    passwordSalt: salt.toString('hex')
  };
}

async function verifyPassword(password, credentials) {
  if (
    typeof password !== 'string' ||
    !credentials ||
    typeof credentials.passwordHash !== 'string' ||
    typeof credentials.passwordSalt !== 'string' ||
    !/^[a-f0-9]{128}$/i.test(credentials.passwordHash) ||
    !/^[a-f0-9]{32}$/i.test(credentials.passwordSalt)
  ) {
    return false;
  }

  const expected = Buffer.from(credentials.passwordHash, 'hex');
  const salt = Buffer.from(credentials.passwordSalt, 'hex');
  const actual = await scrypt(password, salt, KEY_LENGTH, SCRYPT_OPTIONS);
  return crypto.timingSafeEqual(actual, expected);
}

module.exports = { hashPassword, verifyPassword };
