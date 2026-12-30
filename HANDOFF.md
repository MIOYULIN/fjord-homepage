# 交接文档（HANDOFF）

更新于 2026-12-30。先读本文，再读 [README.md](README.md)；冲突以本文为准。开发约束见 [AGENTS.md](AGENTS.md)。

## 方向与路径

个人网站已从微缩水城转向低饱和的写实自然风景。全屏 Three.js 场景就是首页，松林、草丛、岩壁、积雪和湖水是主体。写实游戏级是目标，尚未达到。不要按旧版工业建筑或室内场景继续开发。

`index.html` 从晨雾峡湾开始。共六个镜头位置，后五处通过 HTML 链接进入不同地貌。`src/config/site.js` 的 `nav` 键顺序、`stations`、`entries`、`interiors` 要与机位和地貌索引对应。索引仅供程序使用，界面不显示站号。

| 观景点 | 内容页 | 目标地貌 | 主要地形 | 阅读方式 |
| --- | --- | --- | --- | --- |
| 潮声岬角 | 项目 `work.html` | 潮汐海岸 | 斜滩、礁石、离岸岩柱 | 选题名换读一份项目，小图可放大 |
| 向阳山坡 | 关于 `about.html` | 山间草甸 | 弯曲溪流、草坡与林缘 | 段落沿草坡错落，一段自述 |
| 断崖石径 | 经历 `journey.html` | 岩层峡谷 | 狭窄河道、两侧悬挑岩层 | 由上而下，片段交替排在两壁 |
| 松林深处 | 笔记 `notes.html` | 雾中林地 | 起伏林床、密林与雾 | 右侧按日期和题名展开笔记，可同时读多篇 |
| 雪岭山口 | 联系 `contact.html` | 冰川湖泊 | 雪岸、冰川前缘与浮冰 | 湖边短笺，称呼、回信地址、落款与附言 |

## 入口与穿行

首屏把中央水面和山口留给风景。五个 `.waypoint` 是岸线、山坡、林缘旁的 HTML 链接，六个机位在横竖屏分别构图。左下是一行自述，到站后变为回峡湾的链接。环境控件收起昼夜、风声、暂停和全屏，首页在右下，正文在右上随页面滚走。不恢复顶栏、品牌区、宣传大字、开始按钮、轮播控件或页眉页脚。

第一次点击、触摸或按 Enter 走到观景点，站间缓动约 1320 ms。也可用方向键、滚轮或滑动换站。当前链接获得焦点和 `aria-current="location"`，显示当地入口；其余四处仍能换站。再次激活当地文字才进入内容，没有双击时间限制。初次渲染中提前点选的去处会在就绪后执行。无脚本、无 WebGL2 或上下文丢失时，同一组链接直接打开独立页面。项目题名用原生单选，笔记用 `details`，不依赖脚本。

进入时并行取独立 HTML 并准备目标场景。镜头沿岸线或林隙前推，景物逐渐隐入雾中，完全遮蔽时切换地貌，再从雾中向前滑行至目标机位。穿雾约 1720 ms，不含准备时间；低帧率时限制单帧步长，实际时间可能延长。返回按相反顺序穿雾，回到对应的 `/#work` 等位置。减少动态效果时跳过过渡；不恢复自由移动。页面支持直接访问。

## 实现与边界

- `src/app.js`、`src/controls.js`：页面交互、键鼠和触摸输入、日夜、暂停、历史与往返。`scripts/template.js` 将 `index.html`、`pages/*.html` 与站点文案生成静态页面。`src/styles.css` 首个 `:root` 的 `--accent` 控制强调色，`src/world.css` 是样式入口及机位坐标，`src/reading.css` 是五页排版。`src/heading.woff2` 为 Noto Serif CJK SC 文案子集，新增用字时检查字形覆盖；正文另有构建期提取的 Noto Sans SC。两种字体均使用 SIL OFL 1.1。
- `src/scene.js`：相机、WebGL2 渲染、雾中换景与资源释放。按需构建，峡湾和至多一个目标地貌共存；切换到不同地貌时释放上一个，不是五个都缓存。窄屏、软件渲染及部分低性能设备走 `compact`，正常桌面可走 `full`。
- `src/basin.js` 的 `trailX` 同时控制地形起伏、植被疏密和前推路径。五站依次用岸线转折、草坡、岩壁缺口、松林空隙与雪脊构图，不放三维入口构件。`src/worlds.js` 生成五种目标地貌，`src/grove.js` 生成树、草、岩石等实例。
- `src/atmosphere.js` 的 `throughMist` 用视线上的程序化三维噪声、片元距离和昼夜光照近似雾层。天空、山脊、近景和水面共享同一组参数，反射、折射通道不重复加雾。穿行进度 0.5 时换景，雾的采样不依赖两处不同的世界坐标。没有烟雾贴片、粒子或整屏底色淡入。
- `src/relief.js` 的 `buildSlices` 在生成器让出点检查约 6 ms 的时间预算，`src/loading.js` 显示阶段和百分比。单次计算、着色器编译及首帧仍可能耗时；进度不是剩余时间预测。保留异步分片和分档，不要改回同步整场构建。
- `src/range.js`：**WebGPU 只做山脊逐顶点日照可见度计算**，输出 `exposure` 标量。无适配器、失败或超过 550 ms 等待窗口就由 CPU 分片补算。两条路径都用 WebGL2 绘制。没有 WebGL2、丢失上下文或脚本不可用时，保留静态网页与链接。

## 纹理约束与审计

**不要贴图，要有真实纹理。** 岩层起伏、岸石、树枝、草叶等轮廓靠网格；微小岩粒、木纹、湿润度和高光由程序化高度、法线与粗糙度控制。禁止图片、烘焙纹理、透明植被贴片，或把细节先画到画布、像素数组再上传。微表面法线变化不等于几何位移。

`src/scene.js` 仍有渲染目标和深度纹理：用于局部日影、镜像反射和浅水折射，数据来自运行时场景。不要把这些缓冲误判为外部贴图，也不要宣称完全不用 GPU 纹理。

本次重建后 `src/` 无位图；`dist/` 有 11 张静态位图和 1 个 SVG，均不作为三维材质。未发现 `grain.png`、`massif.png`、其他细节图或脚本与样式中的内嵌图片。构建脚本中旧文件名是清理规则，不是加载引用。

| 文件 | 用途 |
| --- | --- |
| `entrance.webp`、`entrance-narrow.webp` | 首页常规与竖屏加载占位和静态兜底 |
| `area-{work,about,journey,notes,contact}.webp` | 五个独立页面加载占位和静态兜底 |
| `journal.webp`、`postcard.webp`、`particles.webp` | 项目页三张作品封面 |
| `og-cover.png`、`favicon.svg` | 社交分享图、站点图标与页面标识 |

`scripts/artwork.js` 从场景输出静态图，不反向读入场景。`scripts/check.js` 对产物做位图白名单和源码检查；`scripts/clearance.js` 检查两档地形、视线净空和材质；`scripts/travel-check.js` 记录实际往返的雾密度和场景顺序。`scripts/views.js` 检查雾前后帧、换景连续性和返回机位，并监测 WebGL2 的二维图片及像素上传，排除空分配和渲染器的单像素占位。

## 验证与截图

在项目根目录使用 Node.js 24 / npm。首次或依赖变化先运行 `sh local.sh npm ci`。依次运行 `sh local.sh npm run build`、`sh local.sh npm test`；测试读取现有 `dist/`，不代替构建。预览用 `sh local.sh npm run preview`（默认 `http://127.0.0.1:4173/`）。

2026-12-30 首页启动单次实测，来自 `screenshots/fjord/desktop/startup.json` 与 `screenshots/fjord/mobile/startup.json`。无头 Chromium 从本地构建产物读取资源，开启减少动态效果，SwiftShader 软件渲染。两端均为 `tier: compact`、`lighting: webgl2`，不是实际手机、硬件 GPU 或 WebGPU 成功路径的成绩。

| 模拟视口 | 绘制缓冲 | `fjord-render` | `fjord-ready` | `twoFrames` |
| --- | --- | ---: | ---: | ---: |
| 桌面 1440 × 900 | 1024 × 640 | 2649 ms | 4175 ms | 4275 ms |
| 移动 390 × 844 | 550 × 1190 | 1827 ms | 3260 ms | 3332 ms |

时间从导航开始累计，并非每步耗时。`fjord-render` 是进入绘制阶段，不是画面已经呈现；`fjord-ready` 是首次绘制并等待动画帧后页面标记就绪；`twoFrames` 是测试检测到就绪再等两个动画帧的读数。没有测公网下载耗时或持续帧率，不能据此比较电脑和手机的快慢。

本轮证据以 `screenshots/fjord/` 为根，以前的轮次不作本轮结果：

- `desktop/`、`mobile/`：`entry-home.png` 是带界面首屏，`scene-home.png` 是纯场景；`entries.jpg`、`stations.jpg` 为各站合图，`interiors.jpg`、`inside-*.png` 为五地貌，`pages.jpg`、`page-*.png` 为内容页。
- `pass5/`：`entry-home.png` 是带界面首屏，`entry-{work,about,journey,notes,contact}.png` 是五站入口，`page-*.png` 是五页正文，移动版加 `mobile-` 前缀。`keyboard.png` 是键盘焦点，`history-return.png` 是浏览器后退实测。固定机位 `scene-*.png` 包含首屏与五站；`approach-*`、`mist-*`、`emerge-*` 分别对应进雾、浓雾换景、出雾，`night-mist-work.png` 用于核对夜色。`inside-*` 是目标地貌，`return-*` 是返回原位。近景为 `rock.png`、`grass.png`、`tree.png`、`shore.png`。固定机位和近景使用 `poster` 模式，不是启动测试的画质档。`pass4/` 只作历史对照。
- `fallback.png`、`noscript.png`、`context-lost.png` 分别对应无 WebGL2、禁用脚本和上下文丢失。
- 两端各生成 25 张截图、5 张合图。`metrics.json` 各含 6 个外景和 5 个目标地貌的尺寸、拉普拉斯均方根、九宫格边缘比例和高亮占比。桌面截图 1440 × 900，移动截图 780 × 1688（模拟像素比 2），不要与绘制缓冲混淆。像素检查可发现空白、模糊等回归，不代替肉眼验收。

## 剩余工作

1. 用真实桌面 GPU 和手机验证启动、持续帧时间、穿雾时的卡顿与内存，单独确认 WebGPU 分支。按同机位逐站检查两档画质，不用软件渲染截图推断真机流畅度。
2. 近看仍需减少树冠、草簇与岩石实例的重复感，增强岩层断口、湿岸与植被落地处的几何和接触阴影。局部阴影、雾、反射和折射是近似，缺少更完整的间接光、散射与浪花撞岸变化，不是实时光追。
3. 上线前在 `src/config/site.js` 换掉林小满、`hello@example.com`、`example.com` 和示例内容。短笺中的 `mailto:` 打开本地邮件应用，站点不收集或发送留言。部署上传整个 `dist/`，保留许可文件并正确提供模块脚本、WebP 与 WOFF2。不要手改产物或直接打开模板。
