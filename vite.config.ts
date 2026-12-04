import { defineConfig } from 'vite-plus'

export default defineConfig({
  pack: [
    {
      entry: { main: 'src/worker/main.ts' },
      outDir: 'dist/worker',
      format: ['esm'],
      platform: 'node',
      target: 'node20',
      sourcemap: false,
      dts: false,
      clean: true,
    },
    {
      entry: { 'panel.bundle': 'src/panel/app.ts' },
      outDir: 'panel',
      format: ['iife'],
      platform: 'browser',
      target: 'es2022',
      deps: {
        alwaysBundle: ['lightweight-charts', 'fancy-canvas'],
        onlyBundle: ['lightweight-charts', 'fancy-canvas'],
      },
      sourcemap: false,
      dts: false,
      clean: false,
    },
  ],
})
