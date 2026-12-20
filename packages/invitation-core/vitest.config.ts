import { defineProject } from 'vitest/config';

export default defineProject({
  test: {
    name: 'invitation-core',
    include: ['tests/**/*.test.ts'],
    benchmark: { include: ['tests/**/*.bench.ts'] },
    environment: 'node',
  },
});
