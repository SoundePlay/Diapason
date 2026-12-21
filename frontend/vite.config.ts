import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Static site: `npm run build` produces dist/ (Cloudflare Pages output dir).
export default defineConfig({
  plugins: [react()],
});
