import { defineConfig } from "vite";

export default defineConfig({
  root: "demo",
  server: {
    port: 5180,
    strictPort: true,
  },
  build: {
    outDir: "../dist",
    emptyOutDir: true,
  },
});
