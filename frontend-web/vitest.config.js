import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['pruebas/**/*.test.js'],
    coverage: { include: ['src/utilidades/**', 'src/componentes/genealogia/parentesco.js'] },
  },
});
