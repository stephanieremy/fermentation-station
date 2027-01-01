module.exports = {
  preset: 'jest-expo',
  rootDir: '../..',
  testMatch: ['<rootDir>/apps/mobile/__tests__/**/*.test.ts?(x)'],
  collectCoverageFrom: [
    'apps/mobile/src/**/*.{ts,tsx}',
    'packages/domain/src/**/*.{ts,tsx}',
    '!**/*.d.ts',
  ],
  coverageDirectory: '<rootDir>/coverage',
  coverageReporters: ['text', 'lcov'],
};
