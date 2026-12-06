import { createDiscreteApi } from 'naive-ui'
import { naiveConfigProviderProps } from '@/theme/naive'

/**
 * 全局命令式反馈单例。
 * router、store、工具函数和尚未迁移的页面统一走这里，保证主题与中文配置同源。
 */
const { message, dialog, notification } = createDiscreteApi(
  ['message', 'dialog', 'notification'],
  { configProviderProps: naiveConfigProviderProps },
)

/** 保持 Arco Message 的调用形状，现有调用点只需替换 import */
export const Message = message
export { dialog, notification }
