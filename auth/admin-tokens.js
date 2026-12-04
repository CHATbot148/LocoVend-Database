const crypto = require('crypto');

const TOKEN_LIFETIME_SECONDS = 8 * 60 * 60;

function toBase64Url(value) {
  return Buffer.from(value)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function fromBase64Url(value) {
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/');
  return Buffer.from(base64 + '='.repeat((4 - base64.length % 4) % 4), 'base64');
}

function requireSecret(secret) {
  if (typeof secret !== 'string' || Buffer.byteLength(secret) < 32) {
    throw new Error('ADMIN_SESSION_SECRET must contain at least 32 bytes.');
  }
}

function createAdminToken(admin, secret, now = Date.now()) {
  requireSecret(secret);
  const claims = {
    sub: String(admin.id),
    email: String(admin.email).toLowerCase(),
    exp: Math.floor(now / 1000) + TOKEN_LIFETIME_SECONDS,
    jti: crypto.randomBytes(16).toString('hex')
  };
  const encodedClaims = toBase64Url(JSON.stringify(claims));
  const signature = toBase64Url(
    crypto.createHmac('sha256', secret).update(encodedClaims).digest()
  );
  return `${encodedClaims}.${signature}`;
}

function verifyAdminToken(token, secret, now = Date.now()) {
  try {
    requireSecret(secret);
    if (typeof token !== 'string') return null;

    const parts = token.split('.');
    if (parts.length !== 2 || !parts[0] || !parts[1]) return null;

    const expected = crypto.createHmac('sha256', secret).update(parts[0]).digest();
    const received = fromBase64Url(parts[1]);
    if (received.length !== expected.length || !crypto.timingSafeEqual(received, expected)) {
      return null;
    }

    const claims = JSON.parse(fromBase64Url(parts[0]).toString('utf8'));
    if (
      !claims ||
      typeof claims.sub !== 'string' ||
      typeof claims.email !== 'string' ||
      !Number.isInteger(claims.exp) ||
      claims.exp <= Math.floor(now / 1000)
    ) {
      return null;
    }
    return claims;
  } catch {
    return null;
  }
}

module.exports = { createAdminToken, verifyAdminToken, TOKEN_LIFETIME_SECONDS };
