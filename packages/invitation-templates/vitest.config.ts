import { defineProject } from 'vitest/config';

export default defineProject({
  test: {
    name: 'invitation-templates',
    include: ['tests/**/*.test.{ts,tsx}'],
    benchmark: { include: ['tests/**/*.bench.{ts,tsx}'] },
    environment: 'node',
    css: { modules: { classNameStrategy: 'non-scoped' } },
  },
});
