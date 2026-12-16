import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import netlify from "@netlify/vite-plugin";

export default defineConfig({
  plugins: [
    react(),
    netlify({
      // Local edge emulation needs a Deno build this machine cannot start, and this app has no edge functions.
      edgeFunctions: { enabled: false },
    }),
  ],
});
