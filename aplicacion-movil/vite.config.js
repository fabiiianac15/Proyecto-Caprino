import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

// Configuración de Vite para la app móvil (Capacitor empaqueta la carpeta dist/)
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
    port: 5174,
    host: true,
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
})
