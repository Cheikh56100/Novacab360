import { defineConfig, loadEnv } from 'vite';


export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const base = env.VITE_BASE_PATH || '/compta/';
  return {
    
    base,
    server: {
      host: '0.0.0.0',
      port: 5173,
      strictPort: true,
      hmr: { path: '/compta/__vite_hmr', clientPort: 5175 },
    },
  };
});
