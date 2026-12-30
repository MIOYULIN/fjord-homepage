# diorama-homepage

[English](README.md) | 简体中文

这是一个以低饱和写实风景为方向的个人网站。首页是全屏 Three.js 场景，
从晨雾峡湾出发，在沿岸五个观景点穿雾前往不同地貌和独立内容页。

中央水面和山口留空，五处文字散在岸线、山坡和林缘。第一次点文字走到观景点，
再点当地文字进入内容，其他四处仍可换站。每个机位都按横竖屏分别排字。
支持触摸、指针、Tab 和 Enter，也可用方向键、滑动或滚轮换站。
昼夜、风声、暂停和全屏收在一个小控件里，按设备能力显示。

| 观景点 | 内容页 | 目标地貌 | 阅读方式 |
| --- | --- | --- | --- |
| 潮声岬角 | 项目 `work.html` | 潮汐海岸 | 选题名换读一份项目，小图可放大 |
| 向阳山坡 | 关于 `about.html` | 山间草甸 | 沿坡错落排开的一段自述 |
| 断崖石径 | 经历 `journey.html` | 岩层峡谷 | 交替排在两壁的几段经历 |
| 松林深处 | 笔记 `notes.html` | 雾中林地 | 按日期和题名展开一篇或多篇笔记 |
| 雪岭山口 | 联系 `contact.html` | 冰川湖泊 | 有回信地址、落款与附言的湖边短笺 |

站间移动约 1320 ms。岸线转折、小径和林隙引导视线。进入内容时，镜头向前穿入
渐浓的雾气，视野完全遮蔽时切换地貌，再从雾中浮现；返回沿原路反向穿雾。
过渡约 1720 ms，不含准备时间，低帧率时可能延长。场景分片构建，细线和百分比随实际阶段推进。
开启减少动态效果时跳过过渡。无脚本或无 WebGL2 时，同一批链接直达五个独立页面。
项目的原生单选和笔记的折叠阅读不依赖脚本；回信地址使用 `mailto:`。

## 渲染与图片

- Three.js 始终通过 WebGL2 绘制。WebGPU 只在可用时计算山脊顶点的日照可见度，
  不可用、失败或超时则由 CPU 补算。无 WebGL2、上下文丢失或禁用脚本时，
  仍可通过静态网页导航和阅读。
- **不要贴图，要有真实纹理。** 岩壁、树枝、草叶和岸石有实际几何起伏，
  细纹、法线、粗糙度与湿润变化由程序化材质计算。禁止用图片或烘焙纹理冒充细节。
  仅深度阴影、水面反射与折射使用运行时渲染缓冲。天空、地表和水面共享穿行雾场，
  按视距、程序化三维噪声与昼夜光照计算，不用烟雾贴片或整屏淡入。
- 本次审计：`src/` 无位图，`dist/` 无 `grain.png`、`massif.png` 或其他细节贴图。
  11 张位图只用于静态页面和分享：`entrance.webp`、`entrance-narrow.webp` 和五张
  `area-*.webp` 是加载与兜底图；`journal.webp`、`postcard.webp`、`particles.webp`
  是项目封面；`og-cover.png` 是分享图。另有页面图标 `favicon.svg`。

## 快速开始

需要 Node.js 24 / npm。

```sh
sh local.sh npm ci          # 安装依赖
sh local.sh npm run build   # 构建到 dist/
sh local.sh npm run preview # 本地预览 http://127.0.0.1:4173/
sh local.sh npm test        # 构建检查、页面检查、截图验证
```

## 配置

- 文字、链接与页面内容：`src/config/site.js`
  （当前为占位人设与 `example.com` 示例地址，上线前请替换）。
- 强调色：`src/styles.css` 首个 `:root` 里的 `--accent`。
- 机位文字坐标：`src/world.css`；五页排版：`src/reading.css`。
  构建时会将 `src/heading.woff2.b64` 解码为 `dist/fonts/heading.woff2`。
  改文案时请检查标题字体子集是否覆盖新增用字。
- 不要手改 `dist/`，也不要直接用浏览器打开根目录模板；先构建再预览。

## 部署

把整个 `dist/` 目录上传到任意静态服务器，保留目录结构与随附的许可文件。
服务器需正确返回模块脚本、WebP、WOFF2 的内容类型。

## 验证与限制

面向现代浏览器和 2021 年后的手机，按设备分档。以下是 2026-12-30 单次首页测试，
使用无头 Chromium、SwiftShader 软件渲染、减少动态效果，两端均为 `compact` 档、
`lighting: webgl2`。数据取自 `screenshots/fjord/{desktop,mobile}/startup.json`。

| 模拟视口 | 绘制缓冲 | `fjord-render` | `fjord-ready` | `twoFrames` |
| --- | --- | ---: | ---: | ---: |
| 桌面 1440 × 900 | 1024 × 640 | 2649 ms | 4175 ms | 4275 ms |
| 移动 390 × 844 | 550 × 1190 | 1827 ms | 3260 ms | 3332 ms |

各列均从导航开始累计：进入绘制阶段、场景就绪、测试检测就绪后再等两帧。
`metrics.json` 是截图边缘、对比细节和高亮等指标，不是帧率。真实 GPU 启动时间、
WebGPU 分支和真机持续帧率尚未实测。`screenshots/fjord/pass5/` 下有首屏 `entry-home.png`、
五站 `entry-*.png`、五页 `page-*.png` 和带 `mobile-` 前缀的移动版，还有穿雾阶段、目标地貌
和返回截图，审计方法见 [HANDOFF.md](HANDOFF.md)。

写实游戏级仍是目标。近景植被与岩石实例有重复风险，岸线接触阴影和浪花变化还需打磨，
水面反射、折射与雾是近似计算，不是实时光追。

## 项目文档

- `AGENTS.md`：贡献者 / 代理的约束与工作规则。
- `HANDOFF.md`：项目状态与已知问题。

## 许可证

AGPL-3.0-only，见 [LICENSE](LICENSE)。Copyright (C) 2026 MIOYULIN。

第三方组件保留各自许可证：three.js（MIT）、lucide（ISC）、
Noto Sans SC 和 Noto Serif CJK SC（SIL OFL 1.1），许可文件随构建产物附带。
