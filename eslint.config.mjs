// @ts-check
import js from '@eslint/js';
import nextPlugin from '@next/eslint-plugin-next';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

/**
 * Architectural boundaries are enforced here, not just documented:
 *   invitation-core      → no React, no Next.js, no other workspace packages
 *   invitation-react     → may use core; no Next.js, no templates, no fixtures
 *   invitation-templates → may use core + react adapter; no Next.js, no fixtures (outside tests)
 */
const restrict = (patterns, message) => ({
  'no-restricted-imports': ['error', { patterns: [{ group: patterns, message }] }],
});

export default tseslint.config(
  {
    ignores: [
      '**/node_modules/**',
      '**/.next/**',
      '**/.open-next/**',
      '**/.wrangler/**',
      '**/.turbo/**',
      '**/coverage/**',
      '**/next-env.d.ts',
      'apps/web/test-results/**',
      'apps/web/playwright-report/**',
      'reports/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.strictTypeChecked,
  ...tseslint.configs.stylisticTypeChecked,
  {
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/consistent-type-imports': ['error', { fixStyle: 'inline-type-imports' }],
      '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
      '@typescript-eslint/consistent-type-definitions': 'off',
      'no-console': ['error', { allow: ['warn', 'error'] }],
      eqeqeq: ['error', 'always'],
    },
  },
  {
    files: ['**/*.{js,mjs,cjs}'],
    ...tseslint.configs.disableTypeChecked,
    languageOptions: {
      ...tseslint.configs.disableTypeChecked.languageOptions,
      globals: { ...globals.node },
    },
  },
  {
    files: ['scripts/**/*.{js,mjs}', 'packages/*/scripts/**/*.{js,mjs}'],
    rules: { 'no-console': 'off' },
  },
  {
    files: ['**/tests/**', '**/e2e/**', '**/*.test.{ts,tsx}', '**/*.bench.{ts,tsx}'],
    rules: {
      '@typescript-eslint/no-non-null-assertion': 'off',
      '@typescript-eslint/require-await': 'off',
    },
  },
  {
    files: ['**/*.tsx'],
    plugins: { 'react-hooks': reactHooks, 'jsx-a11y': jsxA11y },
    rules: {
      ...reactHooks.configs.recommended.rules,
      ...jsxA11y.flatConfigs.strict.rules,
    },
  },
  {
    files: ['packages/invitation-core/**'],
    rules: restrict(
      ['react', 'react/*', 'react-dom', 'react-dom/*', 'next', 'next/*', '@everlune/*'],
      'invitation-core must stay framework-independent and must not depend on other workspace packages.',
    ),
  },
  {
    files: ['packages/invitation-react/**'],
    rules: restrict(
      [
        'next',
        'next/*',
        '@everlune/invitation-templates',
        '@everlune/invitation-templates/*',
        '@everlune/fixtures',
      ],
      'The React adapter must not depend on Next.js, concrete templates or fixtures.',
    ),
  },
  {
    files: ['packages/invitation-templates/src/**'],
    rules: restrict(
      ['next', 'next/*', '@everlune/fixtures'],
      'Templates must not depend on Next.js or fixtures; use the React adapter primitives.',
    ),
  },
  {
    files: ['apps/web/**/*.{ts,tsx}'],
    plugins: { '@next/next': nextPlugin },
    rules: {
      ...nextPlugin.configs.recommended.rules,
      ...nextPlugin.configs['core-web-vitals'].rules,
    },
  },
);
