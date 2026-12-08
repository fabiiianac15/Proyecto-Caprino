import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
      '@componentes': path.resolve(import.meta.dirname, './src/componentes'),
      '@paginas': path.resolve(import.meta.dirname, './src/paginas'),
      '@servicios': path.resolve(import.meta.dirname, './src/servicios'),
      '@utilidades': path.resolve(import.meta.dirname, './src/utilidades'),
      '@contextos': path.resolve(import.meta.dirname, './src/contextos'),
      '@hooks': path.resolve(import.meta.dirname, './src/hooks'),
    },
  },
  server: {
    port: 5173,
    host: true,
    open: true,
    proxy: {
      '/uploads': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      },
    },
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
    rolldownOptions: {
      output: {
        // Librerías grandes en archivos aparte: el navegador las guarda en caché
        // y no las vuelve a descargar cuando solo cambia el código de Capriva.
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined;
          if (/node_modules\/(react|react-dom|react-router|react-router-dom|scheduler)\//.test(id)) return 'vendor';
          if (id.includes('@tanstack')) return 'query';
          return undefined;
        },
      },
    },
  },
})
