import { defineConfig } from 'vite';

export default defineConfig({
  // Electron loads dist/index.html with file://, so bundle assets must be relative.
  base: './',
});
