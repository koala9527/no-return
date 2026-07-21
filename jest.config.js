/** @type {import('ts-jest').JestConfigWithTsJest} */
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  // src/ is added to roots once implementation begins (jest errors on a missing root).
  roots: ['<rootDir>/tests'],
  testMatch: ['**/*_test.ts'],
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
  },
  collectCoverageFrom: ['src/**/*.ts', '!src/**/*.d.ts'],
  clearMocks: true,
  // Enforce once src/ exists (technical-preferences: 70% for gameplay systems):
  // coverageThreshold: { global: { branches: 70, functions: 70, lines: 70, statements: 70 } },
};
