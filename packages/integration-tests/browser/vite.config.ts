import { defineConfig } from 'vite';

// Cross-origin isolation switches the @jsquash codecs to their multithreaded
// wasm builds. Most sites are not isolated, so that is the default here; set
// WEBCVT_ISOLATED=1 to run the same suite against the threaded builds.
const headers: Record<string, string> = process.env.WEBCVT_ISOLATED
  ? {
      'Cross-Origin-Embedder-Policy': 'require-corp',
      'Cross-Origin-Opener-Policy': 'same-origin',
    }
  : {};

export default defineConfig({
  root: import.meta.dirname,
  build: { target: 'es2022', minify: false },
  // The @jsquash multithreaded builds ship workers that use dynamic import().
  worker: { format: 'es' },
  preview: { port: 4174, strictPort: true, headers },
});
