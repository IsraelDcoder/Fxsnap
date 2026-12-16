const crypto = require('crypto');

function signPayload(secret, payload) {
  const encodedPayload = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signature = crypto.createHmac('sha256', secret).update(encodedPayload).digest('base64url');
  return `${encodedPayload}.${signature}`;
}

function decodePayload(secret, token) {
  const [payload, signature] = String(token || '').split('.');
  if (!payload || !signature) return null;
  const expected = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  if (signature.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) return null;
  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString());
    if (decoded.exp <= Date.now()) return null;
    return decoded;
  } catch { return null; }
}

function createAuth(secret, deviceId, ttlMs = 30 * 24 * 60 * 60 * 1000) {
  const issuedAt = Date.now();
  return signPayload(secret, { sub: deviceId, iat: issuedAt, exp: issuedAt + ttlMs });
}

function decodeAuth(secret, token) {
  const decoded = decodePayload(secret, token);
  if (!decoded || typeof decoded.sub !== 'string') return null;
  return decoded;
}

function verifyAuth(secret, token) {
  return decodeAuth(secret, token)?.sub || null;
}

module.exports = {
  createAuth,
  decodeAuth,
  verifyAuth,
};
