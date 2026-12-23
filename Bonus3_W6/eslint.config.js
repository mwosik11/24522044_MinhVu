import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist', 'node_modules', 'artifacts', 'playwright-report', 'test-results'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    languageOptions: { globals: { ...globals.node } },
    rules: {
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_', ignoreRestSiblings: true }],
      // stdout is reserved for tool output (and stdio MCP); diagnostics go to stderr
      'no-console': ['error', { allow: ['error', 'warn'] }],
      'no-restricted-imports': ['error', { paths: [
        { name: '@modelcontextprotocol/sdk', message: 'Retired v1 SDK: use @modelcontextprotocol/server / client v2.' },
      ] }],
      'no-restricted-syntax': ['error', {
        selector: "CallExpression[callee.property.name='tool'][callee.object.name='server']",
        message: 'Deprecated v1 server.tool(): use server.registerTool().',
      }],
    },
  },
  { files: ['src/github/githubClient.ts', 'tests/**/*.ts'], rules: { '@typescript-eslint/no-explicit-any': 'off' } },
  { files: ['preview-app/**/*.js'], languageOptions: { globals: { ...globals.browser } } },
);
