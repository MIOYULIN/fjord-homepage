# fjord-homepage

[English](README.md)

fjord-homepage 是一个用 Three.js 构建的个人网站，全屏峡湾风景既是场景，也是网站的操作界面。

![网站入口处的峡湾全景](docs/screenshot.webp)

## 特性

- 从五个观景点中选择一处，穿过雾气，进入对应的页面：海岸、草甸、峡谷、林地或冰湖。
- 地貌的表面纹理由真实的几何细节构成，不依赖图片贴图。
- 可切换昼夜、开关风声、暂停场景或进入全屏。
- 支持键盘和触摸手势导航。
- 未启用 JavaScript 或浏览器不支持 WebGL 2 时，仍可通过备用页面浏览内容。
- 提供多档渲染画质，兼顾不同设备上的画面细节和流畅度。

## 快速开始

安装 Node.js 24，然后在项目根目录运行：

```sh
npm ci
npm run build
npm run preview
```

在浏览器中打开终端输出的本地预览地址。要运行测试，请另开一个终端，或先按 `Ctrl+C` 停止预览：

```sh
npm test
```

## 改成你自己的

编辑 [src/config/site.js](src/config/site.js)，将示例姓名和个人简介改成你自己的信息，再替换占位邮箱和网址。发布前重新构建并预览，检查页面文字和链接。

## 部署

运行 `npm run build`，将 `dist/` 中的全部内容上传到静态托管服务的网站根目录，保留目录结构。如果托管平台从源码构建，选择 Node.js 24，依次运行 `npm ci` 和 `npm run build`，并将发布目录设为 `dist/`。

## 项目结构

| 路径 | 用途 |
| --- | --- |
| `src/` | 三维场景与网站界面的源代码 |
| `src/config/site.js` | 个人资料、联系方式和链接 |
| `docs/screenshot.webp` | 中英文 README 共用的截图 |
| `dist/` | 可直接部署到静态托管服务的构建产物 |

## 许可证

fjord-homepage 采用 **AGPL-3.0-only** 许可证。第三方组件保留各自的许可证：

- Three.js（`three`）：MIT
- Lucide 图标（`lucide`）：ISC
- Noto 字体：SIL 开放字体许可证（OFL）
