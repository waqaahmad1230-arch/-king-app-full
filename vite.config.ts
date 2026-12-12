import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: [
        { find: /^@\/types\/(.*)/, replacement: path.resolve(process.cwd(), 'src/types/$1') },
        { find: /^@\/components\/(.*)/, replacement: path.resolve(process.cwd(), 'src/components/$1') },
        { find: /^@\/utils\/(.*)/, replacement: path.resolve(process.cwd(), 'src/utils/$1') },
        { find: /^@\/services\/(.*)/, replacement: path.resolve(process.cwd(), 'src/services/$1') },
        { find: /^@\/(.*)/, replacement: path.resolve(process.cwd(), 'src/$1') },
        { find: '@', replacement: path.resolve(process.cwd(), 'src') },
      ],
    },
    server: {
      host: '0.0.0.0',
      port: 3000,
      allowedHosts: true as true,
      hmr: false,
    },
    preview: {
      host: '0.0.0.0',
      port: 3000,
      allowedHosts: true as true,
    },
  };
});
