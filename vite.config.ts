import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  root: "frontend",
  build: {
    outDir: "../dist/frontend",
    emptyOutDir: true
  },
  server: {
    open: true,
    port: 5173,
    proxy: {
      "/health": "http://localhost:3001",
      "/query": "http://localhost:3001",
      "/documents": "http://localhost:3001"
    }
  }
});