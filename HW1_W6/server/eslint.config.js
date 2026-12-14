import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist', 'node_modules'] },
  js.configs.recommended,
  ...tseslint.configs.strict,
  {
    languageOptions: { globals: globals.node },
    rules: {
      // stdout is for real output only; diagnostics go to console.error/warn
      'no-console': ['error', { allow: ['error', 'warn', 'info'] }],
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/no-explicit-any': 'error',
      // Express error handlers must declare 4 params even when `next` is unused
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
      // Forbidden legacy packages (see AGENTS.md)
      'no-restricted-imports': [
        'error',
        {
          paths: [
            { name: 'gridfs-stream', message: 'GridFS is retired: use signed direct uploads.' },
            { name: 'multer-gridfs-storage', message: 'GridFS is retired: use signed direct uploads.' },
          ],
        },
      ],
    },
  },
);