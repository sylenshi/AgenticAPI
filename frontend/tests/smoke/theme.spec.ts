import { describe, expect, it, vi } from 'vitest'

vi.mock('@vicons/ionicons5', () => ({
  DesktopOutline: { name: 'DesktopOutline' },
  GiftOutline: { name: 'GiftOutline' },
  GridOutline: { name: 'GridOutline' },
  HardwareChipOutline: { name: 'HardwareChipOutline' },
  KeyOutline: { name: 'KeyOutline' },
  PeopleOutline: { name: 'PeopleOutline' },
  SettingsOutline: { name: 'SettingsOutline' },
  SwapVerticalOutline: { name: 'SwapVerticalOutline' },
}))

import { naiveConfigProviderProps, themeOverrides } from '@/theme/naive'
import { dashItems } from '@/constants/nav'

describe('Naive UI theme baseline', () => {
  it('uses the approved brand, density, and feedback tokens', () => {
    expect(themeOverrides.common).toMatchObject({
      primaryColor: '#165dff',
      primaryColorHover: '#4080ff',
      primaryColorPressed: '#0e42d2',
      bodyColor: '#f5f7fa',
      cardColor: '#ffffff',
      borderColor: '#e5e6eb',
      borderRadius: '5px',
      fontWeightStrong: '600',
    })
    expect(themeOverrides.Button).toMatchObject({
      heightTiny: '24px',
      heightSmall: '28px',
      heightMedium: '32px',
      borderRadiusMedium: '5px',
    })
    expect(themeOverrides.DataTable).toMatchObject({
      fontSizeSmall: '13px',
      lineHeight: '20px',
      thPaddingSmall: '6px 12px',
      tdPaddingSmall: '4px 12px',
      tdColorHover: '#edf4ff',
    })
    expect(themeOverrides.Message).toMatchObject({
      fontSize: '13px',
      borderRadius: '8px',
      maxWidth: '380px',
    })
    expect(themeOverrides.Dropdown).toMatchObject({
      borderRadius: '6px',
      optionColorHover: '#f4f8ff',
    })
    expect(themeOverrides.Avatar).toMatchObject({ borderRadius: '50%' })
    expect(themeOverrides.Tooltip).toMatchObject({ color: '#1d2129' })
    expect(themeOverrides.Switch).toMatchObject({ railColorActive: '#165dff' })
    expect(themeOverrides.Divider).toMatchObject({ color: '#e5e6eb' })
    expect(themeOverrides.Radio).toMatchObject({
      buttonHeightSmall: '28px',
      buttonBorderRadius: '5px',
      buttonColorActive: '#165dff',
    })
    expect(themeOverrides.Progress).toMatchObject({
      railHeight: '4px',
      fillColor: '#165dff',
      fillColorWarning: '#ff7d00',
      fillColorError: '#f53f3f',
    })
    expect(themeOverrides.DatePicker).toMatchObject({
      itemBorderRadius: '5px',
      panelBorderRadius: '8px',
      itemColorActive: '#165dff',
    })
  })

  it('shares locale and theme configuration with the discrete API', () => {
    expect(naiveConfigProviderProps.locale).toBeDefined()
    expect(naiveConfigProviderProps.dateLocale).toBeDefined()
    expect(naiveConfigProviderProps.themeOverrides).toBe(themeOverrides)
  })

  it('stores dashboard icons as explicit components instead of strings', () => {
    expect(dashItems).toHaveLength(8)
    for (const item of dashItems) {
      expect(typeof item.icon).not.toBe('string')
      expect(item.icon).toBeTruthy()
    }
  })
})
