import { readFileSync, writeFileSync } from 'node:fs';
import { defineConfig } from 'tsup';

export default defineConfig({
  entry: ['src/index.ts'],
  format: ['esm', 'cjs'],
  dts: true,
  clean: true,
  minify: true,
  treeshake: true,
  external: ['react', 'react-dom'],
  async onSuccess() {
    for (const file of ['dist/index.js', 'dist/index.cjs']) {
      const content = readFileSync(file, 'utf8');
      if (!content.startsWith('"use client"')) {
        writeFileSync(file, `"use client";\n${content}`, 'utf8');
      }
    }
  },
});
