module.exports = {
  testEnvironment: 'node',
  testMatch: ['**/tests/**/*.test.js'],
  setupFilesAfterEnv: ['<rootDir>/tests/setup.js'],
  // mongodb-memory-server may need to download its binary on a fresh machine.
  testTimeout: 1800000,
  clearMocks: true,
  verbose: true,
};
