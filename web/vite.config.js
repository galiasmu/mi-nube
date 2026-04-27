import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      // En desarrollo, redirige /api al servidor Node
      "/api": {
        target: "http://localhost:3000",
        changeOrigin: true,
      },
    },
  },
  build: {
    // Sale a ../dist (o sea web/dist), que es donde el server hace express.static
    outDir: "dist",
    emptyOutDir: true,
  },
});
