import {defineConfig} from 'eslint/config';
import tseslint from 'typescript-eslint';
import hooks from 'eslint-plugin-react-hooks';

export default defineConfig({
  files: ['src/**/*.{ts,tsx}', 'tests/**/*.{ts,tsx}'],
  extends: [tseslint.configs.recommendedTypeChecked],
  languageOptions: {
    parserOptions: {projectService: true, tsconfigRootDir: import.meta.dirname},
  },
  plugins: {'react-hooks': hooks},
  rules: {
    '@typescript-eslint/no-unused-vars': ['error', {ignoreRestSiblings: true}],
    'react-hooks/rules-of-hooks': 'error',
    'react-hooks/exhaustive-deps': 'error',
  },
});
