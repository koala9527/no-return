import { defineConfig } from 'vite';
import { resolve } from 'node:path';

/**
 * Vite 配置 — 《无归》Phaser 3 引擎 bootstrap。
 *
 * - 别名 `@` → `src/`,与 tsconfig.json 的 paths 对齐。
 * - 输出 `dist/`(已在 .gitignore)。
 * - target es2020 与 tsconfig 一致。
 */
export default defineConfig({
  resolve: {
    alias: {
      '@': resolve(__dirname, 'src'),
    },
  },
  server: {
    port: 5173,
    // Development and acceptance stay in the terminal; the user opens a page explicitly.
    open: false,
  },
  build: {
    outDir: 'dist',
    target: 'es2020',
    sourcemap: true,
    assetsInlineLimit: 0,
  },
});
