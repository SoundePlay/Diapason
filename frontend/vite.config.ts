import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// API base URL is injected at build time (Coolify env var) or defaults to
// same-origin /api in production behind Traefik, and to the local Go
// server in dev.
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      "/api": "http://localhost:8080",
      "/audio": "http://localhost:8080",
    },
  },
});
