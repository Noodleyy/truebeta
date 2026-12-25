import js from '@eslint/js'
import jsxA11y from 'eslint-plugin-jsx-a11y-x'
import reactHooks from 'eslint-plugin-react-hooks'
import { defineConfig, globalIgnores } from 'eslint/config'
import { readdirSync } from 'node:fs'
import globals from 'globals'
import tseslint from 'typescript-eslint'

/** An import of one of these folders of src/, from a file somewhere beside them. */
const upTo = (folders) => String.raw`^(\./)?(\.\./)+(${folders.join('|')})/`

/**
 * One entry per layer and per feature (ADR 0007). A later entry replaces the options of a rule
 * instead of adding to them, so each one lists everything that its files may not import.
 */
function importRules() {
  const features = readdirSync(new URL('src/features', import.meta.url))
  // All access to stored data goes through src/data/ (ADR 0003).
  const database = {
    paths: ['dexie', 'dexie-react-hooks'],
    patterns: [{ group: ['**/data/db.ts'], message: 'Use the functions in src/data/.' }],
  }
  const layer = (files, forbidden, { paths, patterns } = database) => {
    const message = 'Imports only go down the layers, never between features (ADR 0007).'
    const regex = forbidden.length > 0 && upTo(forbidden)
    return {
      files: [`src/${files}/**/*.{ts,tsx}`],
      rules: {
        'no-restricted-imports': [
          'error',
          { paths, patterns: [...patterns, ...(regex ? [{ regex, message }] : [])] },
        ],
        // The rule above does not look at `import()`, in code or in a type.
        'no-restricted-syntax': regex
          ? [
              'error',
              {
                selector: `:matches(ImportExpression > Literal, TSImportType Literal)[value=/${regex.replaceAll('/', '\\u002F')}/]`,
                message,
              },
            ]
          : 'off',
      },
    }
  }
  const above = ['app', 'features']
  return [
    // First, for a file that is in no layer. Each layer below replaces it.
    layer('**', []),
    layer('data', [...above, 'domain-ui', 'ui'], { paths: [], patterns: [] }),
    layer('ui', [...above, 'domain-ui']),
    layer('domain-ui', above),
    ...features.map((feature) => {
      const others = features.filter((other) => other !== feature)
      // As `../home/` from a neighbour, or as `../../features/home/`.
      return layer(`features/${feature}`, ['app', `(features/)?(${others.join('|')})`])
    }),
    layer('app', []),
    { files: ['src/test/**'], rules: { 'no-restricted-imports': 'off' } },
  ]
}

export default defineConfig(
  globalIgnores(['.claude', 'dist', 'coverage', 'playwright-report', 'test-results']),
  js.configs.recommended,
  { files: ['**/*.js'], languageOptions: { globals: globals.node } },
  // Runs in the browser as it is (index.html).
  {
    files: ['public/**/*.js'],
    languageOptions: { globals: globals.browser, sourceType: 'script' },
  },
  {
    files: ['**/*.{ts,tsx}'],
    extends: [tseslint.configs.recommendedTypeChecked],
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
  },
  ...importRules(),
  {
    // React only lives in src/: Playwright's `use` is not a hook.
    files: ['src/**/*.{ts,tsx}'],
    // reactHooks includes the React Compiler rules.
    extends: [reactHooks.configs.flat.recommended, jsxA11y.configs.recommended],
  },
)
