import {defineConfig} from 'vitest/config';

export default defineConfig({
  test: {
    // Maintained units live directly in tests/. Browser integration has its own config.
    dir: 'tests',
    include: ['*.{test,spec}.?(c|m)[jt]s?(x)'],
  },
});
