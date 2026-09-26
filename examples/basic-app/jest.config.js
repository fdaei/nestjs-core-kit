/** @type {import('jest').Config} */
module.exports = {
  displayName: 'basic-app',
  testEnvironment: 'node',
  rootDir: '.',
  roots: ['<rootDir>/test'],
  testRegex: '\\.spec\\.ts$',
  transform: { '^.+\\.ts$': ['ts-jest', { tsconfig: '<rootDir>/tsconfig.json' }] },
  moduleNameMapper: { '^@my-org/nest-core$': '<rootDir>/../../packages/nest-core/src' },
  setupFiles: ['reflect-metadata'],
};
