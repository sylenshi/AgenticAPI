/** 读取根元素上的 CSS 设计令牌值（供不接受 var() 的 SVG 属性等场景使用） */
export function cssVar(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim()
}
