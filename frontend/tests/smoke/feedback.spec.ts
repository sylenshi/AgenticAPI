import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'

const mocks = vi.hoisted(() => ({
  message: {
    success: vi.fn(),
    error: vi.fn(),
  },
  dialog: {
    create: vi.fn(),
  },
}))

vi.mock('@/utils/message', () => ({
  Message: mocks.message,
  dialog: mocks.dialog,
  notification: {},
}))
vi.mock('@/api/request', () => ({
  getErrorMessage: (error: unknown, fallback: string) =>
    error instanceof Error ? error.message : fallback,
}))

import { confirmDialog, copyText, errToast } from '@/utils/feedback'

function captureDialog() {
  let options: Record<string, (...args: unknown[]) => unknown>
  mocks.dialog.create.mockImplementation((value) => {
    options = value
    return {}
  })
  const promise = confirmDialog('确认执行该操作吗？', '操作确认', '确认', true)
  return { promise, options: options! }
}

describe('global feedback helpers', () => {
  beforeEach(() => {
    mocks.dialog.create.mockReset()
    mocks.message.success.mockReset()
    mocks.message.error.mockReset()
  })

  it('resolves true only when the positive action is clicked', async () => {
    const { promise, options } = captureDialog()
    expect(options).toMatchObject({
      title: '操作确认',
      content: '确认执行该操作吗？',
      positiveText: '确认',
      negativeText: '取消',
      type: 'error',
      maskClosable: true,
      closeOnEsc: true,
    })

    options.onPositiveClick()
    await expect(promise).resolves.toBe(true)
  })

  it.each(['onNegativeClick', 'onMaskClick', 'onEsc', 'onClose'] as const)(
    'resolves false through %s',
    async (callback) => {
      const { promise, options } = captureDialog()
      options[callback]()
      await expect(promise).resolves.toBe(false)
    },
  )

  it('reports clipboard success and failure', async () => {
    copyText('token')
    await flushPromises()
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith('token')
    expect(mocks.message.success).toHaveBeenCalledWith('已复制')

    vi.mocked(navigator.clipboard.writeText).mockRejectedValueOnce(new Error('denied'))
    copyText('token')
    await flushPromises()
    expect(mocks.message.error).toHaveBeenCalledWith('复制失败，请手动复制')
  })

  it('converts unknown errors to the shared error message', () => {
    errToast(new Error('密码错误'), '登录失败')
    expect(mocks.message.error).toHaveBeenCalledWith('密码错误')
  })
})
