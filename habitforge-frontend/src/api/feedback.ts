/**
 * 全局提示桥。
 *
 * antd v5 起静态的 `message.error()` 拿不到 ConfigProvider 的上下文（主题、语言、挂载点），
 * 只能在 App 树里用 `App.useApp()`。请求层在模块作用域，拿不到 hook，
 * 所以这里放一个可注入的实例：AppLayout 挂载时注入，请求层直接调用。
 */
type ToastFn = (content: string) => void

interface ToastBridge {
  success: ToastFn
  error: ToastFn
  warning: ToastFn
}

let bridge: ToastBridge | null = null

export const setToastBridge = (b: ToastBridge): void => {
  bridge = b
}

export const toast = {
  success: (content: string): void => bridge?.success(content),
  error: (content: string): void => bridge?.error(content),
  warning: (content: string): void => bridge?.warning(content)
}
