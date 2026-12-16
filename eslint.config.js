import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
  globalIgnores(['dist', 'public/mockServiceWorker.js']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      globals: globals.browser,
    },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/types/**'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: 'TSTypeAliasDeclaration, TSInterfaceDeclaration, TSTypeLiteral',
          message: 'Define application types in src/types/<feature> and import them here.',
        },
      ],
    },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/assets/icons/**', 'src/types/assets/icons.ts'],
    rules: {
      'no-restricted-imports': ['error', {
        paths: [{
          name: 'lucide-react',
          message: 'Import icons from src/assets/icons and icon types from src/types/assets/icons.',
        }],
        patterns: ['lucide-react/*'],
      }],
    },
  },
])
