import js from '@eslint/js'
import jsxA11y from 'eslint-plugin-jsx-a11y'
import react from 'eslint-plugin-react'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import { defineConfig, globalIgnores } from 'eslint/config'
import globals from 'globals'
import tseslint from 'typescript-eslint'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
      jsxA11y.flatConfigs.recommended,
    ],
    plugins: { react },
    languageOptions: {
      ecmaVersion: 2023,
      globals: globals.browser,
    },
    rules: {
      // Stable identity for reconciliation: every list item needs key={entity._id}
      'react/jsx-key': 'error',
      'react/no-array-index-key': 'error',
      // XSS: never inject raw HTML
      'react/no-danger': 'error',
      // Semantic HTML over ARIA roles (e.g. <output> instead of role="status")
      'jsx-a11y/prefer-tag-over-role': 'error',
      // Debug logs must not ship; warn/error are allowed for real diagnostics
      'no-console': ['error', { allow: ['warn', 'error'] }],
      // Allow intentionally unused variables when prefixed with _
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
    },
  },
])