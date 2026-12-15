import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist', 'node_modules', '.demo-workspace'] },
  js.configs.recommended,
  ...tseslint.configs.strict,
  {
    languageOptions: { globals: globals.node },
    rules: {
      // stdout carries JSON-RPC frames only: console.log/info would corrupt the stdio transport
      'no-console': ['error', { allow: ['error', 'warn'] }],
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', ignoreRestSiblings: true }],
      'no-restricted-imports': [
        'error',
        {
          paths: [
            { name: '@modelcontextprotocol/sdk', message: 'MCP v1 SDK: use @modelcontextprotocol/server (v2, spec 2026-07-28).' },
          ],
          patterns: [
            { group: ['@modelcontextprotocol/sdk/*'], message: 'MCP v1 SDK: use @modelcontextprotocol/server (v2).' },
          ],
        },
      ],
      'no-restricted-syntax': [
        'error',
        {
          selector: "CallExpression[callee.property.name='write'][callee.object.object.name='process'][callee.object.property.name='stdout']",
          message: 'Never write to stdout in an MCP stdio server: use the stderr logger.',
        },
      ],
    },
  },
  {
    // The CLI talks to a human on the terminal; it is not the stdio server
    files: ['src/agent/cli.ts', 'scripts/**/*.ts'],
    rules: { 'no-console': 'off', 'no-restricted-syntax': 'off' },
  },
);