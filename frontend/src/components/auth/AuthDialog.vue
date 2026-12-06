<!-- 全局登录/注册弹窗：由导航栏按钮和路由守卫触发，状态放在 user store 里统一管理 -->
<script setup lang="ts">
import { ref, reactive, watch } from 'vue'
import { useRouter } from 'vue-router'
import { storeToRefs } from 'pinia'
import { NModal, NForm, NFormItem, NInput, NButton } from 'naive-ui'
import type { FormInst, FormRules } from 'naive-ui'
import { Message } from '@/utils/message'
import { useUserStore } from '@/stores/user'
import { getErrorMessage } from '@/api/request'

const router = useRouter()
const userStore = useUserStore()
// 弹窗显隐和模式（login / register）都来自 store，其他地方（如路由守卫）也能控制这个弹窗
const {authDialogVisible: visible, authDialogMode: mode} = storeToRefs(userStore)

// 表单实例（用于触发校验、重置校验状态）
const formRef = ref<FormInst>()

// 双模式共用的表单数据（注册多一个确认密码）
const form = reactive({
    username: '',
    password: '',
    confirmPassword: '',
})

// 校验规则：与后端 UserLoginSchema 的字段约束保持一致，前端先拦一道，省一次无效请求
// Naive 表单基于 async-validator：min/max 限制长度，validator 返回 Error 即校验失败
const rules: FormRules = {
    username: [
        {required: true, message: '请输入用户名'},
        {min: 2, max: 50, message: '用户名长度需在 2-50 个字符之间'},
    ],
    password: [
        {required: true, message: '请输入密码'},
        {min: 6, max: 100, message: '密码长度需在 6-100 个字符之间'},
    ],
    confirmPassword: [
        {required: true, message: '请再次输入密码'},
        {
            validator: () => {
                if (mode.value === 'register' && form.confirmPassword !== form.password) {
                    return new Error('两次输入的密码不一致')
                }
            },
        },
    ],
}

// 切换登录/注册模式或关闭弹窗时，清空表单和校验提示
// Naive 没有 resetFields，这里组合出同等效果：字段值手动还原 + restoreValidation 清校验状态
function resetFields() {
    form.username = ''
    form.password = ''
    form.confirmPassword = ''
    formRef.value?.restoreValidation()
}

watch([visible, mode], () => {
    resetFields()
})

// 切换模式（弹窗底部的文字链接）
function switchMode(next: 'login' | 'register') {
    mode.value = next
}

// 提交（登录 / 注册共用）：先过表单校验，再调 store 的 action
const submitting = ref(false)

async function handleSubmit() {
    const valid = await formRef.value?.validate().then(() => true).catch(() => false)
    if (!valid) return

    submitting.value = true
    try {
        const payload = {username: form.username, password: form.password}
        const info = mode.value === 'login'
            ? await userStore.loginAction(payload)
            : await userStore.registerAction(payload)

        Message.success(mode.value === 'login' ? `欢迎回来，${info.username}` : `注册成功，欢迎加入`)

        // 登录成功后，跳回用户最初想访问的页面（路由守卫拦截未登录时记录的）
        const target = userStore.consumeRedirectAfterLogin()
        userStore.closeAuthDialog()
        if (target) {
            router.push(target)
        }
    } catch (err) {
        // 失败场景：用户名已存在、密码错误等，后端返回的 message 已被拦截器提取
        Message.error(getErrorMessage(err, mode.value === 'login' ? '登录失败' : '注册失败'))
    } finally {
        submitting.value = false
    }
}
</script>

<template>
  <n-modal
    v-model:show="visible"
    preset="card"
    :title="mode === 'login' ? '登录' : '注册'"
    :style="{ width: '400px', maxWidth: 'calc(100vw - 32px)' }"
    :mask-closable="false"
  >
    <n-form
      ref="formRef"
      :model="form"
      :rules="rules"
      label-placement="top"
      @keyup.enter="handleSubmit"
    >
      <n-form-item path="username" label="用户名">
        <n-input
          v-model:value="form.username"
          placeholder="2-50 个字符"
          clearable
          :input-props="{ autocomplete: 'username' }"
        />
      </n-form-item>

      <n-form-item path="password" label="密码">
        <n-input
          v-model:value="form.password"
          type="password"
          show-password-on="click"
          placeholder="6-100 个字符"
          :input-props="{ autocomplete: mode === 'login' ? 'current-password' : 'new-password' }"
        />
      </n-form-item>

      <!-- 确认密码只在注册模式显示 -->
      <n-form-item v-if="mode === 'register'" path="confirmPassword" label="确认密码">
        <n-input
          v-model:value="form.confirmPassword"
          type="password"
          show-password-on="click"
          placeholder="再次输入密码"
        />
      </n-form-item>

      <n-button
        type="primary"
        block
        :loading="submitting"
        @click="handleSubmit"
      >
        {{ mode === 'login' ? '登录' : '注册' }}
      </n-button>

      <!-- 模式切换入口 -->
      <div class="auth-switch">
        <template v-if="mode === 'login'">
          还没有账号？
          <a class="auth-switch-link" @click="switchMode('register')">去注册</a>
        </template>
        <template v-else>
          已有账号？
          <a class="auth-switch-link" @click="switchMode('login')">去登录</a>
        </template>
      </div>
    </n-form>
  </n-modal>
</template>

<style scoped>
.auth-switch {
  margin-top: var(--space-3);
  text-align: center;
  font-size: var(--text-sm);
  color: var(--color-text-secondary);
}

.auth-switch-link {
  color: var(--color-primary);
  cursor: pointer;
}

.auth-switch-link:hover {
  color: var(--color-primary-light);
}
</style>
