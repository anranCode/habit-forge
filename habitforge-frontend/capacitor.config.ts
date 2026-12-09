import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'com.habitforge.app',
  appName: 'HabitForge',
  webDir: 'dist',
  android: {
    // 后端通常是 http://内网IP:8081，WebView 里混着 https://localhost 加载，
    // 不开这个的话 XHR 会被当作混合内容拦掉
    allowMixedContent: true
  },
  server: {
    androidScheme: 'https',
    // 允许明文流量：内网后端没有 HTTPS，Android 9+ 默认禁止 cleartext
    cleartext: true
  }
}

export default config
