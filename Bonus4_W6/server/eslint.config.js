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
      'no-console': ['error', { allow: ['error', 'warn', 'info'] }],
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', ignoreRestSiblings: true }],
      'no-restricted-imports': [
        'error',
        {
          paths: [
            { name: 'body-parser', message: 'Express 5 ships express.json(); no separate body-parser.' },
            { name: 'gridfs-stream', message: 'Deprecated: never store media in GridFS.' },
            { name: 'file-type', message: 'Signature sniffing is implemented and tested in src/security/magicBytes.ts.' },
          ],
        },
      ],
      'no-restricted-syntax': [
        'error',
        {
          selector: "MemberExpression[object.name='file'][property.name='mimetype']",
          message: 'Never trust the client-declared mimetype: use sniffImage() on the buffer.',
        },
        {
          selector: "CallExpression[callee.name='cors'][arguments.length=0]",
          message: 'cors() without options reflects every origin. Use the allowlist in security/cors.ts.',
        },
      ],
    },
  },
  {
    // The upload route compares the declared type against the sniffed one, on purpose
    files: ['src/routes/evidence.ts'],
    rules: { 'no-restricted-syntax': 'off' },
  },
);