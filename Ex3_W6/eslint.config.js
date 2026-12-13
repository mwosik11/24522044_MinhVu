import js from '@eslint/js'
import jsxA11y from 'eslint-plugin-jsx-a11y'
import react from 'eslint-plugin-react'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import { defineConfig, globalIgnores } from 'eslint/config'
import globals from 'globals'
import tseslint from 'typescript-eslint'

export default defineConfig([
  globalIgnores(['dist', 'coverage', 'test-results', 'playwright-report', 'blob-report']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommendedTypeChecked,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
      jsxA11y.flatConfigs.strict,
    ],
    plugins: { react },
    languageOptions: {
      ecmaVersion: 2023,
      globals: { ...globals.browser, ...globals.node },
      parserOptions: {
        // Type-aware linting: every .ts/.tsx file must belong to a tsconfig
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      // Stable identity for reconciliation: every list item needs key={entity.id}
      'react/jsx-key': 'error',
      'react/no-array-index-key': 'error',
      // XSS: never inject raw HTML
      'react/no-danger': 'error',
      // Semantic HTML over ARIA roles (e.g. <output> instead of role="status")
      'jsx-a11y/prefer-tag-over-role': 'error',
      // Strict typing contract: no escape hatches, no forgotten promises
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-floating-promises': 'error',
      '@typescript-eslint/switch-exhaustiveness-check': 'error',
      '@typescript-eslint/consistent-type-imports': 'error',
      // AGENTS.md forbidden patterns, enforced mechanically
      'no-restricted-imports': [
        'error',
        {
          paths: [
            { name: 'gridfs-stream', message: 'GridFS is forbidden: use presigned R2/S3 uploads.' },
            { name: 'multer-gridfs-storage', message: 'GridFS is forbidden: use presigned R2/S3 uploads.' },
            { name: 'firebase', message: 'Firebase v8 namespaced SDK is forbidden: import from firebase/app etc.' },
            { name: 'form-data', message: 'Use the native browser FormData.' },
            {
              name: 'react-dom',
              importNames: ['render', 'hydrate'],
              message: 'Legacy mounting is forbidden: use createRoot from react-dom/client.',
            },
          ],
          patterns: [{ group: ['firebase/compat/*'], message: 'Firebase compat (v8) API is forbidden.' }],
        },
      ],
      'no-restricted-syntax': [
        'error',
        {
          selector: 'Literal[value=/herokuapp\\.com/]',
          message: 'Heroku URLs are dead: never ship them.',
        },
        {
          selector: 'TemplateElement[value.raw=/herokuapp\\.com/]',
          message: 'Heroku URLs are dead: never ship them.',
        },
      ],
      // Debug logs must not ship; warn/error are allowed for real diagnostics
      'no-console': ['error', { allow: ['warn', 'error'] }],
      // Allow intentionally unused variables when prefixed with _
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
    },
  },
  {
    // Plain JS config files are linted without type information
    files: ['**/*.js'],
    extends: [js.configs.recommended],
    languageOptions: { globals: globals.node },
  },
])