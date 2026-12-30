# AGENTS.md

先读 [HANDOFF.md](HANDOFF.md)（现状、实测、已知问题），再读 [README.md](README.md)。冲突时以 HANDOFF 为准。

## 当前方向

个人网站，主页是全屏 Three.js 写实风景。晨雾峡湾是起点，从沿岸五个观景点穿雾前往五种地貌和独立 HTML 内容页。按 `src/config/site.js` 的顺序保持镜头、入口、页面和地貌一致：

| 观景点 | 内容页 | 目标地貌 |
| --- | --- | --- |
| 潮声岬角 | 项目 `work.html` | 潮汐海岸 |
| 向阳山坡 | 关于 `about.html` | 山间草甸 |
| 断崖石径 | 经历 `journey.html` | 岩层峡谷 |
| 松林深处 | 笔记 `notes.html` | 雾中林地 |
| 雪岭山口 | 联系 `contact.html` | 冰川湖泊 |

## 硬性约束（用户原话级，勿违反）

- 整个网站本身是 3D 世界，不是页面里摆装饰模型。
- 首屏留空中央水面和山口。五处地形旁各一条文字链接，角落只留一句自述和一个环境控件。不要顶栏、品牌区、英文眉题、主视觉大标题、口号、开始按钮、站号、指南针或轮播箭头。
- 按机位和横竖屏调整五个链接的位置。第一次激活走到该站，第二次激活选中处的文字才穿雾。支持键盘、触摸和可见焦点。没有脚本或三维绘制时，原链接直接去独立页面。昼夜、声音、暂停、全屏收在同一个控件里。
- 五页分别是海岸题名换读、草甸错行自述、峡壁分段经历、林间展开的笔记和冰湖短笺。不加通用页眉页脚、卡片、标准时间线、技能标签或联系表单。
- 低饱和自然色，不用钴蓝、红色系、蓝紫渐变或国风。强调色只改 `src/styles.css` 首个 `:root` 的 `--accent`。
- 不设定职业、不暗示设计师。
- 站间缓动约 1320 ms，穿雾约 1720 ms，不含场景准备时间。减少动态效果时跳过动画。雾随景深、光照和进度变化，不用黑白闪屏、烟雾贴片或粒子堆叠。
- 五站用岸线转折、草坡小径、岩壁缺口、林隙和雪脊引导视线。入口只用 HTML 链接，禁止三维入口构件、标牌、发光环或全息特效。保留松林、草丛、裸岩、积雪与水岸的近中远层次。
- **不要贴图，要有真实纹理**：轮廓和起伏用几何，细节用程序化材质、法线与光照。禁止用图片、烘焙纹理、画布或像素数组冒充细节，包括树草贴片。运行时深度阴影、水面反射与折射可用离屏渲染目标。
- `dist/` 图片只供 HTML：`entrance*.webp` 和五张 `area-*.webp` 是加载与兜底图，`journal.webp`、`postcard.webp`、`particles.webp` 是项目封面，`og-cover.png` 用于分享，`favicon.svg` 是图标。不得回采为场景材质。
- 不为手机妥协：桌面做满，手机分档兜底。只兼容新浏览器与 2021 年后手机。
- WebGPU 仅可选计算山脊逐顶点日照可见度，失败或超时由 CPU 计算。三维绘制始终用 WebGL2；无 WebGL2、上下文丢失或禁用脚本时保留 HTML 导航与内容。
- 文案全走 `src/config/site.js`，不硬编码。
- 自由移动已取消，不要加回；保留站点穿行。点击入口后沿地形前推，在浓雾完全遮住视野时换景，出雾到达目标地貌；返回沿同一进度反向穿雾。
- 代码、注释和文档不挂工具署名，不提模型名或供应商。
- 不拿「比很多个人网站强」交差；达不到游戏级如实说明差距。

## 工作方式

- 先审计现状再动手；视觉成果尽早给用户真机看，用户反馈照单改、不为现有版本辩护、不加戏过度发挥。
- 反复打磨多轮：做完同机位截图逐站自查挑毛病再改，汇报轮次与每轮修正。
- 看 `screenshots/fjord/{desktop,mobile}/` 的截图、`metrics.json`（画面）与 `startup.json`（启动）。本轮界面、穿雾、返回和近景看 `screenshots/fjord/pass5/`，`pass4/` 仅供历史对照。完整测试含静态图片白名单和 WebGL 上传检查，不能只看构建结果。软件渲染数据不代表真实 GPU 启动时间或真机帧率。
- 保留分片构建、加载进度与性能分档；近景材质、植被变化和水岸光影仍需打磨，写实游戏级是目标。

2026-12-30 核对：`dist/` 无 `grain.png`、`massif.png` 等细节贴图，只有上列 11 张静态位图和图标。SwiftShader 软件渲染单次记录（`compact`、`lighting: webgl2`），从导航至 `fjord-ready` / `twoFrames`：桌面 4175 / 4275 ms，模拟移动 3260 / 3332 ms。更新时按两端 JSON 同步核对 [HANDOFF.md](HANDOFF.md) 和中英文 README。

## 命令

```sh
sh local.sh npm ci          # 首次/依赖变化
sh local.sh npm run build   # 构建到 dist/
sh local.sh npm test        # 完整测试 + 截图
sh local.sh npm run preview # http://127.0.0.1:4173/
```

不要手改 `dist/`；不要直接用浏览器打开根目录模板；部署上传整个 `dist/`。

## 文件地图

- `src/config/site.js` 文案与顺序；`src/app.js`、`src/controls.js` 交互与穿行；`src/loading.js` 加载进度。
- `src/styles.css` 共用控件与焦点；`src/world.css` 六个机位的文字坐标；`src/reading.css` 五页排版；`scripts/template.js` 静态链接和正文生成。
- `src/scene.js` 镜头、雾中换景与渲染；`src/basin.js` 峡湾、机位与路径；`src/range.js` 山脊与光照计算；`src/relief.js` 噪声与分片。
- `src/grove.js` 植被与岩石；`src/worlds.js` 五地貌；`src/atmosphere.js` 程序化材质、水、天空和穿行雾场。
- `pages/*.html` 页面模板；`scripts/build.js` 构建；`scripts/artwork.js` 静态图；`scripts/check.js` 完整测试；`scripts/views.js` 固定机位和上传检查。
