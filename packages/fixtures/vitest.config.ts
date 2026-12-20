import { defineProject } from 'vitest/config';

export default defineProject({
  test: { name: 'fixtures', include: ['tests/**/*.test.ts'], environment: 'node' },
});
