// ESLint repère les erreurs courantes et le code douteux (npm run lint) : les règles recommandées de JavaScript, de
// TypeScript et de Vue. La mise en forme (espaces, retours à la ligne, guillemets) est l'affaire de Prettier : ses
// règles de style sont donc coupées ici (eslint-config-prettier).

import js from '@eslint/js'
import prettier from 'eslint-config-prettier'
import { defineConfig } from 'eslint/config'
import vue from 'eslint-plugin-vue'
import globals from 'globals'
import tseslint from 'typescript-eslint'

export default defineConfig(
  { ignores: ['dist/', 'node_modules/', 'data/'] },
  js.configs.recommended,
  tseslint.configs.recommended,
  vue.configs['flat/recommended'],
  {
    // Comme TypeScript (noUnusedLocals) : un nom qui commence par « _ » est inutilisé exprès, et l'on peut écarter un
    // champ d'un objet en gardant le reste (`const { distance: _distance, ...city } = row`).
    rules: {
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_', destructuredArrayIgnorePattern: '^_', ignoreRestSiblings: true },
      ],
    },
  },
  {
    // Les composants : leur code est du TypeScript.
    files: ['**/*.vue'],
    languageOptions: { parserOptions: { parser: tseslint.parser } },
  },
  {
    // L'interface tourne dans le navigateur ; le serveur et les scripts, dans Node.js.
    files: ['src/ui/**', 'src/*.ts', 'src/*.vue'],
    languageOptions: { globals: globals.browser },
  },
  {
    files: ['server/**', 'scripts/**', '*.js', '*.ts'],
    languageOptions: { globals: globals.node },
  },
  prettier,
)
