import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

const appProxy = (port) => ({
  target: `http://127.0.0.1:${port}`,
  changeOrigin: true,
  ws: true,
});

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    plugins: [react()],
    base: env.VITE_BASE_PATH || '/',
    server: {
      host: '0.0.0.0',
      port: 5175,
      strictPort: true,
      proxy: {
        '/compta': appProxy(5173),
        '/process': appProxy(5174),
        '/suivi-avis': appProxy(5177),
        '/temps': appProxy(5179),
        '/facturation': appProxy(5180),
      },
    },
  };
});
