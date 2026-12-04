// What this file does in E-Reclaim:
// Configures Vite (the fast React bundler/dev server) so it works properly inside Docker on Windows.

import { defineConfig } from 'vite' // Helper for Vite config autocomplete & validation
import react from '@vitejs/plugin-react' // Enables JSX & fast React refresh

export default defineConfig({
  plugins: [react()], // Turns on React support
  server: {
    host: '0.0.0.0', // Listen on all addresses so Chrome on Windows can reach inside container
    port: 5173, // Match the '5173:5173' port in docker-compose.yml
    watch: {
      usePolling: true // Checks file changes reliably across Windows <-> WSL2 Docker bind mounts
    }
  }
})
