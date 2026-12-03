import react from '@vitejs/plugin-react';
import laravel from 'laravel-vite-plugin';
import path from 'node:path';
import process from 'node:process';
import { defineConfig, loadEnv } from 'vite';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, process.cwd(), '');
    const devPort = Number(env.VITE_PORT || 5174);

    return {
        plugins: [
            laravel({
                input: ['resources/css/app.css', 'resources/js/app.tsx'],
                ssr: 'resources/js/ssr.jsx',
                refresh: true,
            }),
            react(),
            tailwindcss(),
        ],
        resolve: {
            alias: {
                'ziggy-js': path.resolve(process.cwd(), 'vendor/tightenco/ziggy'),
            },
        },
        server: {
            host: '127.0.0.1',
            port: Number.isFinite(devPort) ? devPort : 5174,
            strictPort: false,
            cors: true,
        },
        ssr: {
            noExternal: true,
        },
        esbuild: {
            jsx: 'automatic',
        },
    };
});
