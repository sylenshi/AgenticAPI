<!-- 访客模式注意事项弹窗（方案B：确认后后端创建临时访客账号，令牌24小时有效，数据按账号隔离） -->
<script setup lang="ts">
import {ref} from 'vue'
import { NModal, NButton } from 'naive-ui'
import { Message } from '@/utils/message'
import {useUserStore} from '@/stores/user'
import {getErrorMessage} from '@/api/request'

// v-model:show 由父组件控制
// 【注意】defineModel 必须带 'show' 参数才能对应父组件的 v-model:show，
// 不带参数时绑的是默认的 modelValue，和父组件对不上会导致弹窗永远打不开
const show = defineModel<boolean>('show', {default: false})

const userStore = useUserStore()
const loading = ref(false)

// 确认进入访客模式：调后端创建临时访客账号，成功后走正常登录态（令牌自动带上）
async function confirmGuest() {
  loading.value = true
  try {
    const info = await userStore.guestAction()
    show.value = false
    Message.success(`已进入访客模式（${info.nickname || info.username}，24 小时内有效）`)
  } catch (err) {
    Message.error(getErrorMessage(err, '访客模式开启失败，请稍后重试'))
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <n-modal
    v-model:show="show"
    preset="card"
    title="注意事项"
    :style="{ width: '420px', maxWidth: 'calc(100vw - 32px)' }"
    :mask-closable="false"
  >
    <div class="guest-tips">
      <p>访客账号可能会被定期清理。</p>
      <p>数据不会跨会话保留。</p>
      <p>如需完整功能和数据持久化，请注册正式账号。</p>
    </div>

    <!-- 卡片 preset 的 footer 是普通插槽，按钮右对齐保持原弹窗布局 -->
    <template #footer>
      <div class="guest-actions">
        <n-button :disabled="loading" @click="show = false">取消</n-button>
        <n-button type="primary" :loading="loading" @click="confirmGuest">继续以访客浏览</n-button>
      </div>
    </template>
  </n-modal>
</template>

<style scoped>
.guest-tips p {
  margin: 0 0 10px;
  line-height: 1.7;
  color: var(--color-text-secondary);
}

.guest-tips p:last-child {
  margin-bottom: 0;
}

.guest-actions {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
</style>
