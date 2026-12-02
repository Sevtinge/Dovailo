import {defineConfig, loadEnv} from 'vite'
import vue from '@vitejs/plugin-vue'
import path from 'path'
import AutoImport from 'unplugin-auto-import/vite'
import Components from 'unplugin-vue-components/vite'
import {ElementPlusResolver} from 'unplugin-vue-components/resolvers'
import {VitePWA} from 'vite-plugin-pwa';

export default defineConfig(({mode}) => {
    const env = loadEnv(mode, process.cwd(), 'VITE')
    const pwaName = env.VITE_PWA_NAME || 'Dovailo'
    const devProxyTarget = env.VITE_BASE_URL?.startsWith('http')
        ? new URL(env.VITE_BASE_URL).origin
        : 'http://127.0.0.1:8787'
    return {
        server: {
            host: true,
            port: 3001,
            hmr: true,
            proxy: {
                '/static': { target: devProxyTarget, changeOrigin: true },
                '/attachments': { target: devProxyTarget, changeOrigin: true },
                '/oss': { target: devProxyTarget, changeOrigin: true },
            },
        },
        base: env.VITE_STATIC_URL || '/',
        plugins: [vue(),
            {
                name: 'html-pwa-name',
                transformIndexHtml(html) {
                    return html
                        .replace(/(<meta name="application-name" content=")[^"]*(">)/, `$1${pwaName}$2`)
                        .replace(/(<meta name="apple-mobile-web-app-title" content=")[^"]*(">)/, `$1${pwaName}$2`)
                }
            },
            VitePWA({
                injectRegister: 'script-defer',
                manifest: {
                    id: '/',
                    start_url: '/',
                    scope: '/',
                    display: 'standalone',
                    orientation: 'any',
                    name: pwaName,
                    short_name: pwaName,
                    background_color: '#FFFFFF',
                    theme_color: '#FFFFFF',
                    icons: [
                        {
                            src: 'mail-pwa.png',
                            sizes: '192x192',
                            type: 'image/png',
                            purpose: 'any',
                        },
                        {
                            src: 'mail-pwa-512.png',
                            sizes: '512x512',
                            type: 'image/png',
                            purpose: 'any',
                        },
                        {
                            src: 'mail-pwa-maskable.png',
                            sizes: '512x512',
                            type: 'image/png',
                            purpose: 'maskable',
                        }
                    ],
                },
                workbox: {
                    // Web Push 的 push / notificationclick 处理，见 public/push-sw.js
                    importScripts: ['push-sw.js'],
                    disableDevLogs: true,
                    globPatterns: [],
                    runtimeCaching: [],
                    navigateFallback: null,
                    cleanupOutdatedCaches: true,
                }
            }),
            AutoImport({
                resolvers: [ElementPlusResolver()],
            }),
            Components({
                resolvers: [ElementPlusResolver()],
            })
        ],
        resolve: {
            alias: {
                '@': path.resolve(__dirname, 'src')
            }
        },
        build: {
            target: 'es2022',
            outDir: env.VITE_OUT_DIR || 'dist',
            emptyOutDir: true,
            assetsInclude: ['**/*.json']
        }
    }
})
