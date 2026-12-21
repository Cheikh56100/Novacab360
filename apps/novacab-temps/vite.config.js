import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const isUnifiedDev = env.VITE_BASE_PATH === '/temps/';
  return {
    plugins: [react()],
    // Standalone mode opens directly at http://localhost:5179/.
    // The unified portal explicitly supplies /temps/ and proxies HMR through 5175.
    base: env.VITE_BASE_PATH || '/',
    server: {
      host: '0.0.0.0',
      port: 5179,
      strictPort: true,
      ...(isUnifiedDev
        ? { hmr: { path: '/temps/__vite_hmr', clientPort: 5175 } }
        : {}),
    },
  };
});
