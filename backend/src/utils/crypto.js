const crypto = require('crypto');

function hashToken(token) {
  return crypto.createHash('sha256').update(String(token)).digest('hex');
}

function generateRandomToken(bytes = 32) {
  return crypto.randomBytes(bytes).toString('hex');
}

function generateId() {
  return crypto.randomUUID();
}

module.exports = {
  hashToken,
  generateRandomToken,
  generateId,
};
