import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd())
  const minioTarget = env.VITE_MINIO_PROXY_TARGET || 'http://localhost:9000'

  return {
    plugins: [react()],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url))
      }
    },
    server: {
      port: 5173,
      host: true,
      proxy: {
        '/api': {
          target: 'http://localhost:8080',
          changeOrigin: true
        },
        // 日记图片走 MinIO 桶：前端用 /images/xxx 访问，这里代理并改写桶名前缀
        '/images': {
          target: minioTarget,
          changeOrigin: true,
          rewrite: (p) => p.replace(/^\/images/, '/habitforge-images')
        }
      }
    }
  }
})
