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
  },
  plugins: {
    /**
     * 走原生 HTTP 通道。
     *
     * WebView 的页面源是 https://localhost，请求后端属于跨域；服务端 CORS 没放行这个来源时
     * 预检直接 403（实测 43.167.210.80:8081 就是如此）。开启后 Capacitor 的 WebViewLocalServer
     * 在网络层拦截请求、用原生连接发出，不受浏览器同源策略约束，也就不需要改服务端配置。
     */
    CapacitorHttp: {
      enabled: true
    }
  }
}

export default config
