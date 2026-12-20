import { defineProject } from 'vitest/config';

export default defineProject({
  test: {
    name: 'invitation-react',
    include: ['tests/**/*.test.{ts,tsx}'],
    environment: 'node',
    css: { modules: { classNameStrategy: 'non-scoped' } },
  },
});
