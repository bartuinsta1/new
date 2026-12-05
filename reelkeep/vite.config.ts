import { defineConfig } from 'vite';

// base './' so the same build runs on the web and from file:// inside the desktop app.
// One JS file (physics is loaded lazily but stays in the same bundle) so the
// single-file build can inline it.
export default defineConfig({
  base: './',
  // Blender models; imported with ?inline so they live inside the JS bundle
  assetsInclude: ['**/*.glb'],
  build: {
    chunkSizeWarningLimit: 6000,
    rollupOptions: { output: { inlineDynamicImports: true } },
  },
});
