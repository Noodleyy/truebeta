import js from '@eslint/js'
import jsxA11y from 'eslint-plugin-jsx-a11y-x'
import reactHooks from 'eslint-plugin-react-hooks'
import { defineConfig, globalIgnores } from 'eslint/config'
import globals from 'globals'
import tseslint from 'typescript-eslint'

export default defineConfig(
  globalIgnores(['.claude', 'dist', 'coverage', 'playwright-report', 'test-results']),
  js.configs.recommended,
  { files: ['**/*.js'], languageOptions: { globals: globals.node } },
  {
    files: ['**/*.{ts,tsx}'],
    extends: [tseslint.configs.recommendedTypeChecked],
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
  },
  {
    // All access to stored data goes through src/data/ (ADR 0003).
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/data/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: ['dexie', 'dexie-react-hooks'],
          patterns: [{ group: ['**/data/db.ts'], message: 'Use the functions in src/data/.' }],
        },
      ],
    },
  },
  { files: ['src/test/**'], rules: { 'no-restricted-imports': 'off' } },
  {
    // React only lives in src/: Playwright's `use` is not a hook.
    files: ['src/**/*.{ts,tsx}'],
    // reactHooks includes the React Compiler rules.
    extends: [reactHooks.configs.flat.recommended, jsxA11y.configs.recommended],
  },
)
