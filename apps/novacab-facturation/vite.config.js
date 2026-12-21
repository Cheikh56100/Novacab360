import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const base = env.VITE_BASE_PATH || '/facturation/';
  return {
    plugins: [react()],
    base,
    server: {
      host: '0.0.0.0',
      port: 5180,
      strictPort: true,
      hmr: { path: '/facturation/__vite_hmr', clientPort: 5175 },
    },
  };
});
