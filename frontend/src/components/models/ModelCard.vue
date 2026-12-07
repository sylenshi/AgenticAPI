<template>
  <article class="model-card" :class="{ 'is-pin': model.isPin }">
    <div class="model-card-head">
      <div class="model-icon-box">
        <LobeIcon :name="model.icon" :fallback="model.name" :size="22"/>
      </div>
      <h2 class="model-name" :title="model.name">{{ model.name }}</h2>
      <div class="model-actions">
        <n-tooltip v-if="probeVisible" placement="top">
          <template #trigger>
            <n-button quaternary size="tiny" :loading="testing" :class="probeIconClass"
                      :aria-label="`探测模型 ${model.name}`" @click="handleProbe">
              <template #icon>
                <FlashOutline/>
              </template>
            </n-button>
          </template>
          {{ probeTooltip }}
        </n-tooltip>
        <n-tooltip placement="top">
          <template #trigger>
            <n-button quaternary size="tiny" :aria-label="`复制模型名称 ${model.name}`"
                      @click="copyText(model.name, '模型名称已复制')">
              <template #icon>
                <CopyOutline/>
              </template>
            </n-button>
          </template>
          复制模型名
        </n-tooltip>
      </div>
    </div>

    <dl class="model-price" :class="{ 'model-price-single': model.isRequestMode }">
      <div v-if="model.isRequestMode" class="price-item">
        <dt>每次请求</dt>
        <dd>¥{{ model.perRequestPrice }}</dd>
      </div>
      <template v-else>
        <div class="price-item">
          <dt>输入</dt>
          <dd>¥{{ model.inputPrice }}</dd>
        </div>
        <div class="price-item">
          <dt>缓存</dt>
          <dd>¥{{ model.cachePrice }}</dd>
        </div>
        <div class="price-item">
          <dt>输出</dt>
          <dd>¥{{ model.outputPrice }}</dd>
        </div>
      </template>
    </dl>

    <div class="model-card-foot">
      <div class="model-tags">
        <n-tag :type="groupTagColor(model.modelGroup)" size="small" :bordered="false">
          {{ groupTagName(model.modelGroup) }}
        </n-tag>
        <n-tag v-if="model.supportVision" type="info" size="small" :bordered="false">视觉</n-tag>
        <n-tag v-if="!model.status" type="error" size="small" :bordered="false">停用</n-tag>
        <n-tag v-for="label in labels.slice(0, 2)" :key="label" class="model-label-tag" size="small"
               :bordered="false" :title="label">
          {{ label }}
        </n-tag>
        <n-tag v-if="labels.length > 2" size="small" :bordered="false" :title="labels.slice(2).join('、')">
          +{{ labels.length - 2 }}
        </n-tag>
      </div>
      <n-button class="model-detail-link" quaternary size="tiny" icon-placement="right"
                :aria-label="`更多详情：${model.name}`"
                @click="emit('detail', model)">
        详情
        <template #icon><ChevronForwardOutline/></template>
      </n-button>
    </div>
  </article>
</template>

<script setup lang="ts">
import {computed, ref} from 'vue'
import {NButton, NTag, NTooltip} from 'naive-ui'
import {ChevronForwardOutline, CopyOutline, FlashOutline} from '@vicons/ionicons5'
import { Message } from '@/utils/message'
import LobeIcon from '@/components/common/LobeIcon.vue'
import {testModel} from '@/api/models'
import {getErrorMessage} from '@/api/request'
import {useUserStore} from '@/stores/user'
import {copyText} from '@/utils/feedback'
import {groupTagColor, groupTagName, splitLabel} from '@/utils/model'
import type {modelInfoSchema} from '@/types'

const props = defineProps<{
  model: modelInfoSchema
}>()

const emit = defineEmits<{ detail: [model: modelInfoSchema] }>()
const labels = computed(() => splitLabel(props.model.label))

/** ═══════════ 拨测（卡片右上角闪电按钮） ═══════════ */

const userStore = useUserStore()

// 闪电按钮可见性：模型启用 + 未登录也展示（点击唤起登录框，保证入口不被埋掉）；
// 仅"已登录但分组无权限"时隐藏——vip 全部可拨，free（含访客）只能拨 free 分组模型
const probeVisible = computed(() =>
    !!props.model.status
    && (!userStore.isLoggedIn
        || userStore.userInfo?.userGroup === 'vip'
        || props.model.modelGroup === 'free'))

// 实际能否执行拨测（点击时的闸门：需登录且分组有权限）
const canProbe = computed(() =>
    userStore.isLoggedIn
    && !!props.model.status
    && (userStore.userInfo?.userGroup === 'vip' || props.model.modelGroup === 'free'))

const testing = ref(false)
// 拨测结果短暂高亮图标（ok 绿 / fail 红），2.5s 后回落为中性色
const probeState = ref<'' | 'ok' | 'fail'>('')
let probeTimer: number | undefined

const probeTooltip = computed(() => {
  if (!userStore.isLoggedIn) return '测试模型连接（需登录）'
  if (testing.value) return '拨测中…'
  if (probeState.value === 'ok') return '拨测成功'
  if (probeState.value === 'fail') return '拨测失败，点我重试'
  return '测试模型连接'
})

const probeIconClass = computed(() => ({
  'probe-ok': probeState.value === 'ok',
  'probe-fail': probeState.value === 'fail',
}))

async function handleProbe() {
  if (testing.value || !props.model.name) return
  // 未登录：唤起登录弹窗，登录成功后可再点一次拨测
  if (!userStore.isLoggedIn) {
    Message.info('拨测需要先登录')
    userStore.openAuthDialog('login')
    return
  }
  if (!canProbe.value) return
  testing.value = true
  probeState.value = ''
  try {
    const res = await testModel(props.model.name)
    const latency = (res.data as { latencyMs?: number } | undefined)?.latencyMs
    probeState.value = 'ok'
    const sec = latency != null ? ` · ${(latency / 1000).toFixed(1)}s` : ''
    Message.success(`拨测成功${sec}，${props.model.name} 可正常调用`)
  } catch (err) {
    probeState.value = 'fail'
    Message.error(getErrorMessage(err, '拨测失败，请稍后重试'))
  } finally {
    testing.value = false
    window.clearTimeout(probeTimer)
    probeTimer = window.setTimeout(() => {
      probeState.value = ''
    }, 2500)
  }
}
</script>

<style scoped>
.model-card {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  min-width: 0;
  background-color: var(--color-white);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-panel);
  padding: var(--space-3);
  transition: border-color var(--transition-base), box-shadow var(--transition-base);
}

/* 悬停只提亮描边与轻阴影，不改变卡片位置 */
.model-card:hover {
  border-color: var(--color-primary-light);
  box-shadow: var(--shadow-sm);
}

.model-card.is-pin {
  border-color: transparent;
  background:
    radial-gradient(ellipse at top left, #fff4d9, var(--color-white) 78%) padding-box,
    linear-gradient(145deg, var(--color-gold), #ecd49c 46%, var(--color-panel-border) 86%) border-box;
  box-shadow: 0 3px 12px #79530c0e;
}

.model-card.is-pin:is(:hover, :focus-within) {
  box-shadow: 0 5px 16px #79530c22;
}

.model-card-head {
  display: flex;
  align-items: center;
  gap: var(--space-2);
}

.model-icon-box {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  flex-shrink: 0;
  border-radius: var(--radius-md);
  background-color: var(--color-gray-50);
  border: 1px solid var(--color-border-subtle);
}

.model-name {
  flex: 1;
  min-width: 0;
  margin: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: var(--text-base);
  font-weight: var(--font-semibold);
  color: var(--color-text);
  line-height: 1.35;
}

.model-actions {
  display: flex;
  align-items: center;
  flex-shrink: 0;
  margin-right: -4px;
  color: var(--color-text-muted);
}

/* 拨测按钮结果反馈：成功短暂变绿、失败短暂变红（默认继承中性文字色） */
.model-actions .probe-ok {
  color: var(--color-success);
}

.model-actions .probe-fail {
  color: var(--color-error);
}

.model-price {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  align-content: center;
  gap: var(--space-2);
  margin: 0;
  padding: var(--space-2);
  border-radius: var(--radius-md);
  background: linear-gradient(115deg, var(--color-primary-lighter), var(--color-panel-tint));
}

.model-price-single {
  grid-template-columns: minmax(0, 1fr);
}

.price-item + .price-item {
  border-left: 1px solid var(--color-panel-border);
  padding-left: var(--space-2);
}

.price-item dt {
  color: var(--color-text-secondary);
  font-size: var(--text-xs);
  line-height: 1.3;
}

.price-item dd {
  margin: 2px 0 0;
  color: var(--color-primary-dark);
  font-family: var(--font-mono);
  font-size: var(--text-lg);
  font-weight: var(--font-bold);
  font-variant-numeric: tabular-nums;
  line-height: 1.25;
  overflow-wrap: anywhere;
}

.model-card-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-1);
  margin-top: auto;
}

.model-tags {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: var(--space-1);
}

.model-tags :deep(.n-tag) {
  flex-shrink: 0;
  height: 20px;
  padding-inline: 4px;
  font-size: var(--text-2xs);
}

.model-tags :deep(.model-label-tag) {
  min-width: 0;
  flex-shrink: 1;
}

.model-label-tag :deep(.n-tag__content) {
  overflow: hidden;
  text-overflow: ellipsis;
}

.model-detail-link {
  flex-shrink: 0;
  margin-right: -4px;
  color: var(--color-primary-dark);
}
</style>
