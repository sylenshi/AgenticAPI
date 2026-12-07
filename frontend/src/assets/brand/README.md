# 品牌素材

首页、导航栏和浏览器标签页使用同一款玻璃「A」标识。

| 素材 | 用途 |
| --- | --- |
| `src/assets/illustrations/agentic-orbit.webp` | 首页首屏主视觉，由 `views/home/HeroArtwork.vue` 加载 |
| `src/assets/images/agenticapi-mark.png` | 顶栏与标签页图标，从主视觉裁切缩放至 96 × 96 |

Vite 为两份运行时素材生成带内容哈希的 URL。标签页图标由 `index.html` 引用。

本目录的 `logo.png` 和 `logosmall.png` 保留为上一版用户提供的原始素材。`src/assets/images/logo-mark.png`、`src/assets/images/logo-icon.png` 和 `public/favicon.png` 是上一版的优化副本。
