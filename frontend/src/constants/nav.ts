// 全局导航常量
import type { Component } from 'vue'
import {
  DesktopOutline,
  GiftOutline,
  GridOutline,
  HardwareChipOutline,
  KeyOutline,
  PeopleOutline,
  SettingsOutline,
  SwapVerticalOutline,
} from '@vicons/ionicons5'

// 顶部主导航项
export interface navItem {
    id: string
    label: string
    to: string
}

// 控制台侧边导航项（icon 为显式组件引用，不再依赖全局字符串图标注册）
export interface dashItem {
    id: number
    name: string
    to: string
    icon: Component
}

export const navItems: navItem[] = [
    {id: '001', label: '首页', to: '/home'},
    {id: '002', label: '模型广场', to: '/models'},
    {id: '003', label: '模型工坊', to: '/studio'},
    {id: '004', label: '监控面板', to: '/monitor'},
    {id: '005', label: '控制台', to: '/dashboard'},
]

export const dashItems: dashItem[] = [
    {id: 1, name: '概览', to: '/dashboard/overview', icon: GridOutline},
    {id: 2, name: '密钥', to: '/dashboard/keys', icon: KeyOutline},
    {id: 3, name: '渠道', to: '/dashboard/channels', icon: SwapVerticalOutline},
    {id: 4, name: '运营', to: '/dashboard/operations', icon: DesktopOutline},
    {id: 5, name: '用户', to: '/dashboard/userlist', icon: PeopleOutline},
    {id: 6, name: '兑换', to: '/dashboard/redemptioncodes', icon: GiftOutline},
    {id: 7, name: '设置', to: '/dashboard/settings', icon: SettingsOutline},
    {id: 8, name: 'Agent', to: '/dashboard/agent', icon: HardwareChipOutline},
]
