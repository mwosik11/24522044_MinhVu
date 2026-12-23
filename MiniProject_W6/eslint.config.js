import js from '@eslint/js';
import globals from 'globals';
import jsxA11y from 'eslint-plugin-jsx-a11y-x';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import tseslint from 'typescript-eslint';

/** Integrity guardrails from the rubric, enforced in every workspace. */
const banned = {
  paths: [
    { name: 'gridfs-stream', message: 'Deprecated: media goes browser → R2 through presigned URLs.' },
    { name: 'multer', message: 'Zero RAM media: the API never receives file bytes (presigned uploads only).' },
    { name: '@modelcontextprotocol/sdk', message: 'Use the MCP v2 SDK (@modelcontextprotocol/server / client).' }
  ]
};

export default tseslint.config(
  { ignores: ['**/node_modules/**', '**/dist/**', '**/dist-e2e/**', 'playwright-report/**', 'test-results/**', '**/.lighthouse/**'] },
  js.configs.recommended,
  ...tseslint.configs.strict,
  {
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_', ignoreRestSiblings: true }],
      'no-console': ['error', { allow: ['warn', 'error'] }],
      'no-restricted-imports': ['error', banned],
      'no-restricted-syntax': [
        'error',
        { selector: "Literal[value=/herokuapp\\.com/]", message: 'Dead Heroku URLs are banned (integrity penalty).' },
        { selector: "CallExpression[callee.object.name='ReactDOM'][callee.property.name='render']", message: 'Use React 19 createRoot.' }
      ]
    }
  },
  {
    files: ['apps/api/**/*.ts', 'packages/**/*.ts', 'tests/**/*.{ts,mjs}', '*.config.{ts,js}', '**/*.config.ts'],
    languageOptions: { globals: globals.node }
  },
  {
    files: ['apps/web/**/*.{ts,tsx}'],
    languageOptions: { globals: globals.browser },
    plugins: { 'react-refresh': reactRefresh },
    rules: { 'react-refresh/only-export-components': ['error', { allowConstantExport: true }] }
  },
  reactHooks.configs.flat['recommended-latest'],
  { files: ['apps/web/src/**/*.tsx'], ...jsxA11y.configs.strict },
  {
    files: ['apps/web/src/**/*.tsx'],
    rules: {
      'no-restricted-syntax': [
        'error',
        { selector: "JSXAttribute[name.name='dangerouslySetInnerHTML']", message: 'No raw HTML injection (XSS).' },
        { selector: "JSXAttribute[name.name='style']", message: 'Use CSS Modules / tokens, not inline styles.' }
      ]
    }
  },
  {
    files: ['**/tests/**/*.{ts,tsx}', 'tests/**/*.{ts,mjs}'],
    rules: { '@typescript-eslint/no-non-null-assertion': 'off', 'no-console': 'off' }
  }
);
