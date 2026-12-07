<!-- 控制台-概览：用户基本信息、资料修改、余额与兑换码入口 -->

<template>
  <div class="overview-page">
    <header class="page-head workspace-head">
      <h2>账户概览</h2>
    </header>

    <!-- 账户资产卡片 -->
    <div class="stat-cards account-summary">
      <div class="stat-card stat-feature">
        <div class="stat-label">账户余额（元）</div>
        <div class="stat-value" :title="info?.balance">{{ formatAmount(info?.balance, 2, '0.00') }}</div>
        <n-button type="primary" size="small" class="balance-action" @click="goRedeem">
          <template #icon><GiftOutline/></template>
          去兑换
        </n-button>
      </div>
      <div class="stat-card">
        <div class="stat-label">累计消费（元）</div>
        <div class="stat-value" :title="info?.usedQuota">{{ formatAmount(info?.usedQuota, 2, '0.00') }}</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">用户分组</div>
        <div class="stat-value group-value">
          {{ info?.userGroup || '-' }}
          <n-tag v-if="info?.isAdmin" type="info" size="small">管理员</n-tag>
          <n-tag v-else-if="info?.isGuest" size="small">访客</n-tag>
        </div>
      </div>
    </div>

    <!-- 基本信息卡片 -->
    <section class="page-card">
      <h3 class="card-title">基本信息</h3>
      <dl class="detail-grid account-details">
        <div><dt>用户名</dt><dd>{{ info?.username }}{{ info?.isGuest ? '（访客）' : '' }}</dd></div>
        <div><dt>分组</dt><dd>{{ info?.userGroup }}</dd></div>
        <div><dt>注册时间</dt><dd>{{ formatTime(info?.createTime) }}</dd></div>
        <div><dt>最后登录</dt><dd>{{ formatTime(info?.lastLoginTime) }}</dd></div>
      </dl>

      <!-- 资料修改 -->
      <n-divider/>
      <h3 class="card-title">修改资料</h3>
      <n-form :model="profileForm" label-placement="top" class="profile-form">
        <div class="profile-form-row">
          <n-form-item label="昵称" class="profile-form-item">
            <n-input v-model:value="profileForm.nickname" placeholder="设置一个昵称" :maxlength="50" clearable/>
          </n-form-item>
          <n-form-item label="手机号" class="profile-form-item">
            <n-input v-model:value="profileForm.phone" placeholder="选填" :maxlength="20" clearable/>
          </n-form-item>
        </div>
        <n-button type="primary" :loading="saving" @click="handleSaveProfile">
          {{ saving ? '保存中…' : '保存资料' }}
        </n-button>
      </n-form>
    </section>

  </div>
</template>

<script setup lang="ts">
import {computed, onMounted, reactive, ref} from 'vue'
import {NButton, NDivider, NForm, NFormItem, NInput, NTag} from 'naive-ui'
import {GiftOutline} from '@vicons/ionicons5'
import { Message } from '@/utils/message'
import {useRouter} from 'vue-router'
import {useUserStore} from '@/stores/user'
import {updateProfile} from '@/api/user'
import {getErrorMessage} from '@/api/request'
import {formatAmount} from '@/utils/format'

const userStore = useUserStore()
const info = computed(() => userStore.userInfo)

// 资料编辑表单（进入页面时用当前资料回填）
const profileForm = reactive({
  nickname: '',
  phone: '',
})
const saving = ref(false)

const formatTime = (time: string | null | undefined) =>
  time ? time.replace('T', ' ').slice(0, 19) : '-'

async function handleSaveProfile() {
  saving.value = true
  try {
    const res = await updateProfile({
      nickname: profileForm.nickname.trim(),
      phone: profileForm.phone.trim(),
    })
    // 用服务端返回的最新资料刷新 store，导航栏显示的昵称会立即跟着变
    userStore.userInfo = res.data
    Message.success('资料更新成功')
  } catch (err) {
    Message.error(getErrorMessage(err, '资料更新失败'))
  } finally {
    saving.value = false
  }
}

// 兑换码充值：跳转兑换页（站内唯一兑换入口）
const router = useRouter()

function goRedeem() {
  router.push('/dashboard/redemptioncodes')
}

onMounted(() => {
  profileForm.nickname = info.value?.nickname ?? ''
  profileForm.phone = info.value?.phone ?? ''
  // 刷新页面直接进入控制台时，守卫已确保 userInfo 加载完成，这里兜底再拉一次
  if (!info.value && userStore.token) {
    userStore.fetchUserInfo()
  }
})
</script>

<style scoped>
.account-summary {
  grid-template-columns: 1.35fr 1fr 1fr;
}

.balance-action {
  margin-top: var(--space-3);
}

.account-details {
  max-width: 620px;
}

.overview-page {
  padding: var(--space-5) var(--space-6);
}

.card-title {
  margin: 0 0 var(--space-3);
  font-size: var(--text-base);
  font-weight: var(--font-semibold);
  color: var(--color-text);
}

.page-card + .page-card {
  margin-top: var(--space-4);
}

.group-value {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  font-size: var(--text-lg);
}

/* 资料表单：两列排布 */
.profile-form-row {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 320px));
  gap: 0 var(--space-5);
}


@media (max-width: 768px) {
  .profile-form-row {
    grid-template-columns: 1fr;
  }
}
</style>
