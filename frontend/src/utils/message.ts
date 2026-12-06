import { createDiscreteApi } from 'naive-ui'
import { naiveConfigProviderProps } from '@/theme/naive'

/**
 * 全局命令式反馈单例。
 * router、store、工具函数和页面统一走这里，保证主题与中文配置同源。
 */
const { message, dialog, notification } = createDiscreteApi(
  ['message', 'dialog', 'notification'],
  { configProviderProps: naiveConfigProviderProps },
)

/** 统一 Message 导出，供页面、router 和 store 复用 */
export const Message = message
export { dialog, notification }
