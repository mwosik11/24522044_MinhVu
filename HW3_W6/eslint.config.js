import js from '@eslint/js';
import globals from 'globals';
import jsxA11y from 'eslint-plugin-jsx-a11y-x';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist', 'node_modules', 'coverage', 'playwright-report', 'test-results', '.lighthouseci'] },
  js.configs.recommended,
  ...tseslint.configs.strict,
  reactHooks.configs.flat['recommended-latest'],
  {
    files: ['src/**/*.tsx', 'tests/**/*.tsx'],
    ...jsxA11y.configs.strict,
  },
  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: { globals: globals.browser },
    plugins: { 'react-refresh': reactRefresh },
    rules: {
      'react-refresh/only-export-components': ['error', { allowConstantExport: true }],
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/no-unused-vars': ['error', { ignoreRestSiblings: true, argsIgnorePattern: '^_' }],
      'no-console': ['error', { allow: ['error', 'warn'] }],
      'no-restricted-imports': [
        'error',
        {
          paths: [
            { name: 'react-dom', importNames: ['render', 'hydrate'], message: 'Removed in React 19: use createRoot / hydrateRoot.' },
            { name: '@sentry/browser', message: 'Import from @sentry/react so the React integrations stay in sync.' },
            { name: 'gridfs-stream', message: 'Deprecated: never store media in GridFS.' },
          ],
        },
      ],
      'no-restricted-syntax': [
        'error',
        { selector: "JSXAttribute[name.name='dangerouslySetInnerHTML']", message: 'No raw HTML injection (XSS).' },
        { selector: 'Literal[value=/herokuapp\\.com/]', message: 'Dead Heroku endpoint.' },
        {
          selector: "Property[key.name='tracesSampleRate'] > Literal[value=1]",
          message: 'Hard-coded 100% tracing in production burns the Sentry quota: read it from env.',
        },
      ],
    },
  },
  {
    files: ['e2e/**/*.ts', 'scripts/**/*.ts', '*.config.{ts,js,cjs}', 'lighthouserc.cjs'],
    languageOptions: { globals: globals.node },
    rules: { 'no-console': 'off' },
  },
);