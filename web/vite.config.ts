import { defineConfig } from "vite";

// Relative base so the build works on GitHub Pages under /Money-Value/ and locally.
export default defineConfig({
  base: "./",
  build: { target: "es2022", sourcemap: false },
});
