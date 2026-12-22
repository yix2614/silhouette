# Silhouette

Generate responsive placeholder layouts from the UI you already have. The agent reads your components, checks which data is ready and builds loading states in your project.

## Install once

Use Node.js 22.20 or later. Choose your agent and run one command in a terminal. The `-g` flag makes the skill available across projects.

**Claude Code**

```sh
npx skills add yix2614/silhouette --skill silhouette -a claude-code -g
```

**Codex**

```sh
npx skills add yix2614/silhouette --skill silhouette -a codex -g
```

## Use it

Open your app in your coding agent. In Claude Code type `/silhouette`. In Codex type `$silhouette`. If the skill is missing, start a new session.

- Select a component, then invoke the skill or describe the page in the same message.
- Claude Code: `/silhouette Preview a loading state for this component. Open ?silhouette locally and ask before applying it.`
- Codex: `$silhouette Preview a loading state for this component. Open ?silhouette locally and ask before applying it.`
- If the agent cannot open a browser, follow the preview link it provides. To reopen the preview manually, append `?silhouette` to the local URL, or `&silhouette` after other query parameters. Toggle Original and Silhouette, or change the animation.
- The agent checks the preview and opens it locally. This can edit existing development files. Normal loading and production behavior stay unchanged during preview.
- Choose **Apply**, **Refine**, **Keep preview only** or **Undo** in the conversation. Refinements reopen the checked preview. Removing the URL parameter exits preview without applying it.
- After you approve the preview, the agent confirms file placement unless you already specified it. Follow project conventions, use a sibling file, stay in the original file or use a shared skeletons directory. The agent then connects the real loading state and retests without the preview parameter.

Estimated keeps fixed slots. When optional images are common, it can reserve one shared area before data arrives. Optional badges and replies wait for confirmation. Measured shows the current record.

The agent checks alternate records, compares Still colors across themes and tests action groups and preview state. It fixes issues and repeats the checks, then reports which design tokens it reused or which local colors it added.

Installation only adds [the skill](.agents/skills/silhouette/SKILL.md). You can inspect it before running the installer. No demo checkout is required.

用 [Glossary](https://github.com/yix2614/glossary) 的设计系统和 [Boneyard 的示例类型](https://boneyard.vercel.app/try-it) 做了 13 个界面。骨架逻辑在本项目内实现，不依赖 Boneyard。按钮和滑杆来自原项目的 Arc 组件，设计令牌与主题文件是本地副本。

## Deploy the demo

Import `yix2614/silhouette` into Vercel. Use the repository root, the Vite preset, `npm run build` and output directory `dist`. No environment variables are required. The site includes all 13 examples. The pinned `?silhouette` preview is development-only.

## 运行

独立环境先运行 `npm ci`，再执行 `npm run dev` 打开 [实验页](http://127.0.0.1:47120/)。生产预览用 `npm run build` 和 `npm run preview`，与开发服务共用 47120 端口。

## 预览动效与行高

默认使用 Shimmer（横向扫光）。工具栏还可选 Pulse（同步呼吸）、[Wave（从上往下依次变亮）](http://127.0.0.1:47120/?animation=wave&speed=1.2&intensity=50#notification-list) 和 Still（静态）。选 Still 可停止动画。动画种类会写入网址，旧链接中的速度和强度参数仍可用。开启系统的减少动态效果后，骨架保持静止。对齐检查和导出的 SVG 始终静止。

文字灰条默认高度为行高的 72%，在行框内垂直居中，上下各留 14%。例如通知列表的字号为 13px，行高约 18.2px，灰条约 13.1px。多行文字沿用原来的行距。切换动效只改变显示效果，不重新采集文字。

## 对比估算与实测字宽

工具栏左侧和放大检查窗口都可以切换文字宽度模式。检查窗口继承当前选择，单独调整不会改变主页面。主页面的选择会写入网址。

- [Estimated](http://127.0.0.1:47120/#settings) 默认将 13 个示例中的文案都视为未知长度，包括可能来自语言包的标题。相同组件同一层级使用相同规则。Settings 的三个标题各占文字区域 60%，说明各占 40%。默认直接使用预生成模板。
- [Measured](http://127.0.0.1:47120/?width=measured#settings) 量取当前文字每一行的实际宽度。保留分组与省略规则，自动读取当前布局，按实际长度显示末行。旧链接中的 content=static 仍可打开此模式。

实验页用灰条对照两种宽度。真实产品里已就绪的文案可直接显示。Starling 等翻译资源的就绪判断写在项目 Skill 中，实验页没有接入翻译服务。

## 加载前能知道什么

[通知列表](http://127.0.0.1:47120/#notification-list) 默认展示预生成的骨架。展开后骨架以固定 55% 不透明度叠加在原界面上。拖动预览的左边或右边即可居中缩放宽度，拖动时显示像素值。聚焦任一侧后用方向键微调，按住 Shift 每次调 10px，Home / End 切到最小或最大宽度。切换 Estimated / Measured 时保留宽度。

开发测试保留以下直达链接，日常预览无需额外选择布局来源。

| 测试入口 | 用途 |
| --- | --- |
| [长文案](http://127.0.0.1:47120/?text=long#notification-list) | 检查长文案换行时预生成模板是否保持不变 |
| [实时基础模板](http://127.0.0.1:47120/?structure=base&source=live#notification-list) | 按加载前的结构预算现场测量，核对预生成模板 |
| [替换展示数据](http://127.0.0.1:47120/?fixture=alternate&animation=still#social-feed) | 切换记录、顺序、附件、回复、徽标和展开态，右侧 Estimated 保持一致 |
| [静态 SVG](http://127.0.0.1:47120/prebuilt.html) | 验证无需 JS 的导出文件，按 304px 样本等比缩放 |

开发期每隔 8px 采样并补充常用宽度，在 220 至 542px 逐像素检查组件和文字区域的高度，发现突变时自动补测变化前后的布局。可在 0.15px 误差内插值还原的中间样本会被移除，保留断点两侧的样本。模板仅存几何数字和样式标记。动态多行文字的前几行铺满当前文字区域，末行占 40%。合并后的前缀包含在可用宽度内。普通单行 UGC 默认占 60%，具体宽度由 Skill 结合上下文决定。例如通知标题占 60%，摘要占 40%。没有指定规则的字段保留原有布局回退。

随内容收缩的容器在接口返回前没有确定宽度。采样只需要一份正常渲染的 UI。打开[长文案看板](http://127.0.0.1:47120/?text=long#project-board)可用另一套手写文案检查效果。生成模板时使用默认文案。

开发脚本 prepare.cjs 在独立的 Chrome 页面中执行 src/probe.ts。它逐个处理有单段文字的标签、按钮和单行文本，按字素截短或扩写，简单数字则改变位数。每次只替换一个文字节点，读完尺寸即恢复原文。它跳过已标为静态的文字、已合并的同行字段、输入框、可编辑区、混排和已分行的文本。

如果两次测量中元素宽度随文字变化、对齐点稳定、没有改变高度或移动父级和相邻元素，就用两次宽度的均值，并限制向相邻元素扩展的距离。带底色的标签保留内边距，整体画一个形状。换行、影响邻居或无法确定对齐方式时保留原样例布局。合成文案只用于试探布局，无法代表真实用户的长度分布。空列表或尚未挂载的分支仍需要在开发时展示一次。

运行时 TemplateSilhouette 只接收示例名与宽度设置，监听自身宽度，在结构一致的样本之间插值。切换长文案不会重测模板。左侧真实内容、叠加预览和现场扫描都属于实验界面。接入首屏只需渲染 TemplateSilhouette，数据返回后再挂载实际组件。当前模板按示例名打包在一起，应用较大时应按路由分包。

未知的行数、列表项数和字体变化仍会造成高度差。若某一行产品上允许截断，可在真实界面和模板共享行数上限。允许自由换行时，应按排版约束和独立的加载预算设定行数。当前仅用本地示例，没有采集用户数据或线上分布。复杂嵌套、绝对定位、自绘图形和有意重叠的图层仍需检查。

## 简化规则

每个案例可通过 Preview 查看加载过渡，也可以点放大图标检查对齐。预览、检查器和原 UI 共享该示例的交互状态。

| 操作 | 判断与结果 |
| --- | --- |
| Skip | 跳过隐藏内容、装饰图标等，停止遍历该分支 |
| Pass | 透明布局层、同色背景、单独圆角或分隔线不画框，继续检查子元素 |
| Frame | 有完整可见边框、外阴影或明显底色差异时保留容器，继续检查内部 |
| Merge | 标签、控件、媒体、密集柱状图等合成一个单元，保留必要的文字层级 |

透明度合成后，用 RGB 最大通道差 6 作为底色差异阈值。沿单子节点链，父子表面近似同色、矩形交并比至少 90% 且圆角差不超过 4px 时，将内层边框或阴影并入已有外框。以上是启发式规则。渐变、伪元素和复杂阴影可能需要额外处理。首屏模板以主题色和简化阴影复现容器，静态 SVG 以浅描边表现阴影。

## 用 $silhouette 审阅组件

在本项目的 Codex 会话中输入 `$silhouette 读一下 Profile 和通知列表，检查能合并的字段，更新并验证骨架`。项目技能位于 [.agents/skills/silhouette/SKILL.md](.agents/skills/silhouette/SKILL.md)。

调用 Skill 时，当前 AI 阅读组件源码、数据绑定和布局样式，逐组判断应该合并、保留、省略或区分主次的内容。只分析 UI，图片按外框保留。AI 把选择器、操作、参数和原因写入 [src/silhouette-plan.json](src/silhouette-plan.json)。组件无需添加标记。网页和构建流程均不调用模型，旧的 Swift 分类脚本已退出构建流程。

### 决策怎么写

先确认请求返回之前，哪些文案已经确定。为 `width` 和 `inline` 记录 `source`。

| 来源 | 宽度依据 |
| --- | --- |
| `i18n` | 翻译尚未确定的界面标签按角色估宽 |
| `ugc` | 用户名、帖子等按所在位置和文字层级预估，忽略单条样本的字数 |
| `data` | 接口指标、价格等同样按槽位预估。同级指标使用相同的比例和字号上限，数值列保持右对齐 |

例如 Dashboard 的演示数字在 JSX 中是常量，但代表未返回的数据。两张指标卡共用可用宽度的 60%，上限 3.2em。城市数值共用右侧槽位的 80%，上限 3.2em。Team access 通过 `shared` 取同组单行字段最窄的可用空间。Project board 在尾部计数或编号已省略时通过 `rowSlot` 按剩余行宽估算阶段名。

先问「去掉它以后，还能不能预判加载完成的页面结构？」再指出哪个保留项接替了它的作用。若省略会隐藏比较列、操作位置或阅读顺序，就保留。已确认存在但重要性不清时保留，存在性未知时省略。短、浅、靠右都不能独立证明一个字段可删。

在 `src/silhouette-plan.json` 中，`reason` 解释当前取舍，`reviewIf` 记录需要重新考虑的场景。例如切换配送方式后，商品价格保持原样，总价会改变。两者即使初始值相同，也各自占据一行的金额列。`reviewIf` 供下次审阅使用，网页不会执行其中的文字。

`inline` 合并同一行的短字段，用 `count` 校验子项数，整组按容器的 `ratio` 和可选的 `maxEm` 估宽。同一行发生换行或出现独立控件时，恢复各自的占位。信息层级决定视觉权重，布局层级决定是否保留。姓名、日期各有自己的基线，保留两行，只合并第二行内部的片段。各组件的比例是可调整的设计选择。

### Estimated 如何处理未知结构

加载前检查组件的渲染条件、数据契约和已就绪的信息。同类记录共用一个基础布局，可选媒体可以预留一个通用区域。条数和行数由布局预算决定。可选图片优先看已知的媒体信息，再看同场景的可靠历史统计。建议带图率 ≥ 80% 留一块，≤ 20% 省略，其余情况按用途判断，不确定时询问用户。本仓库没有生产统计。用户明确指定动态保留两个固定图片槽位，置顶任务保留封面，普通任务不预留。两者优先于带图率估算，换一组记录也保持该版式。Measured 可用来查看实际差异。

先看每次循环渲染的是一条记录还是一组固定槽位。固定组保留各自的起止边、媒体和间距。若对齐方向取决于未返回的字段，使用公共区域占位，避免全部靠向同一侧或机械交替。替换数据后，除了对比骨架是否稳定，还要核对已知结构是否完整。

生成时先检查宿主设计系统。演示站的 `--bone` 在浅色使用 `--gray-200`（#dededd），深色使用页面的 `--border-interactive`（#505050）。同背景下所有占位同色。找不到合适的颜色时，在已有样式内定义局部变量。交付时说明复用或自建的原因、变量和实际值。

生成后自动换数据并核对模板，在 Still 下检查计算样式和截图像素，检查同组图标、点击区域及切换后的布局和状态。发现问题后修复并重跑。运行 `npm test` 时默认使用本地 47120 端口。若该端口运行生产预览，另起开发服务并用 `SILHOUETTE_PREVIEW_URL=http://127.0.0.1:47122 npm test` 同时验证仅开发可用的浮动栏。

演示中的作者使用原头像，其他成员使用 [Untitled UI Avatars](https://www.untitledui.com/avatars) 的 [Olivia Rhye](https://untitledui.com/images/avatars/olivia-rhye) 和 [Phoenix Baker](https://untitledui.com/images/avatars/phoenix-baker) 照片，随站点打包。封面和动态配图由本地渐变生成。

### 13 个案例的审阅结果

| 案例 | 当前取舍 | 什么情况下要改 |
| --- | --- | --- |
| [Blog post](http://127.0.0.1:47120/#blog-post) | 固定封面与两行署名。原地预览统一隐藏封面上的两个图标，保留点击、键盘和状态 | 署名加入独立操作 |
| [Notification list](http://127.0.0.1:47120/#notification-list) | 保留圆形、标题和摘要。省略时间与临时悬停背景 | 时间成为主要比较列 |
| [Order summary](http://127.0.0.1:47120/#order-summary) | 省略件数，商品价和总价各自右对齐。两种配送费和总价各自保留，方便比较 | 订单出现多件商品或逐项折扣 |
| [Project board](http://127.0.0.1:47120/#project-board) | 每张任务卡固定保留标签、标题和日期与负责人所在的底行。置顶卡固定保留封面，紧凑卡无封面 | 编号成为查询主键，或完成按钮移入独立选择列 |
| [Team access](http://127.0.0.1:47120/#team-access) | 三行成员共用头像、双行身份和角色列，不猜测哪一行可编辑 | 图标本身成为操作 |
| [Product card](http://127.0.0.1:47120/#product-card) | 价格和购买按钮保持独立。标题不占价格区域 | 价格移入购买按钮 |
| [Profile](http://127.0.0.1:47120/#profile) | 关注与粉丝数共用一条。头像、关注按钮、简介保持独立 | 统计变成独立链接或对比列 |
| [Social feed](http://127.0.0.1:47120/#social-feed) | 保留署名、两行正文、固定双图和互动栏，徽标、回复及展开态不占位 | 双图变成可选附件，或互动区扩展成多按钮工具栏 |
| [Chat thread](http://127.0.0.1:47120/#chat-thread) | 保留会话头，按两组完整对话预留空间。每组固定为左侧头像和气泡、右侧回复，正文统一估宽 | 自由消息流若加载前未知方向或头像，不按奇偶行猜测 |
| [Dashboard](http://127.0.0.1:47120/#dashboard) | 同级指标的标签和数值分别等宽。省略静态日期，保留图表外框和右对齐的城市数值列 | 时间范围可选择或要比较多个时间段 |
| [Settings](http://127.0.0.1:47120/#settings) | 标题和说明各自等宽，每行保留开关位置 | 某项没有说明或变成分组标题 |
| [Product grid](http://127.0.0.1:47120/#product-grid) | 商品名和价格各占一行，统一单行宽度比例，避免短名称造成零散小块 | 价格区新增折扣和原价 |
| [Article](http://127.0.0.1:47120/#article) | 固定封面、两行署名和正文，省略可选引用 | 引用改为段内文本 |

程序只对计划指定的分组做几何检查。紧贴标题的小控件可以用 `skip` 和 `align` 合并到文字起点。对于 `inline`，换行、间距超过 16px、独立控件和带底色的标签会阻止同行合并。未指定的文本保留原结构。原有的图片占位、边框检测、不可见元素过滤和几何去重照常工作。

组件结构或用途变化后重新调用 Skill。运行 `npm run analyze` 可检查决策格式，模板生成时还会检查选择器是否匹配。选择器仍能匹配但业务含义已变化时，需要 AI 重新审阅。

## 生成和验证

需要本机 Chrome、Playwright 和正在 47120 端口运行的实验页。若缺少 Playwright，可执行 `npm install --no-save playwright`。改动 UI 后建议先运行开发服务，再依次执行以下命令。

1. `npm run templates` 运行 prepare.cjs，自动采样并更新 src/templates.json。输出的 tested 和 adjusted 分别统计尝试和实际调整宽度的次数，同一个节点在不同宽度下分别计数。若使用生产预览服务，需要重新构建才能读取新模板。
2. `npm run generate` 输出 public/prebuilt 下的 SVG 与静态索引。发布前重新构建。
3. `npm test` 检查 13 个示例和短长文案。首屏版在 30 个宽度下检查图片占位尺寸、基础结构高度差、数据独立性及溢出。实测版在 9 个宽度下检查静态实测、40% 末行宽度、两种动态效果偏好、可见行、容器、关键列表内容和重叠。另验证预览和放大检查、可选标签隔离及无 JS 静态预览。报告与检查截图位于系统临时目录的 check-silhouette-47120 文件夹。几何检查无法替代真实网络环境下的 CLS 或性能测试。
