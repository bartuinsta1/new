import { defineConfig } from 'vite';

// base './' so the same build runs on the web and from file:// inside the desktop app
export default defineConfig({
  base: './',
});
