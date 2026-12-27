# BewlyBewly(个人维护分支)

<p align="center" style="margin-bottom: 0px !important;">
<img width="300" alt="BewlyBewly icon" src="https://cdn.jsdelivr.net/gh/BewlyBewly/Imgs/logos/bewlybewly-vtuber-logo.png"><br/>
</p>

<p align="center">基于 <a href="https://github.com/hakadao/BewlyBewly">hakadao/BewlyBewly</a> <code>v0.41.1</code> 的个人维护分支</p>

上游项目已停止维护。本分支在其基础上继续修复问题、跟进 B 站接口变化并添加功能。所有改动均可在本仓库的提交历史与 Release 中查证。

> 界面介绍、完整功能列表与截图见[上游 README](https://github.com/hakadao/BewlyBewly#readme)。
> 本分支基于 MIT 许可证开源,感谢原作者 Hakadao 与所有上游贡献者。

## 📦 安装

**从 Release 安装(推荐)**

1. 到 [Releases](https://github.com/Misakamiro/BewlyBewly/releases) 下载最新版本的 `extension.zip`;
2. 解压到一个固定的空目录(不要解压到临时目录——之后挪动目录会让扩展失效);
3. 打开扩展管理页:Edge 为 `edge://extensions`,Chrome 为 `chrome://extensions`;
4. 打开「开发人员模式」,点击「加载解压缩的扩展」,选择第 2 步解压出的目录;
5. 刷新已经打开的 B 站页面。

> 更新版本时:用新版本覆盖解压目录的内容,然后在扩展管理页点一次「重新加载」。
> 本分支未上架任何扩展商店,商店里的同名扩展与本分支无关。

**从源码构建**

```bash
corepack pnpm install
corepack pnpm build          # 产物输出到 extension/
```

Firefox 使用 `corepack pnpm build-firefox`(产物在 `extension-firefox/`)。本分支不发布 Safari 版本。

> 注意:构建产物目录 `extension/` 与 `extension.zip` 都被 `.gitignore` 忽略,**不在仓库里**。从仓库克隆后必须自己构建,或直接从 Release 下载。

## ✨ 相对上游新增的功能

### 视频内推广标记与自动跳过(v0.41.8,v0.41.23 迁移数据源)

- 在播放器进度条上用琥珀色标出 UP 主的恰饭/自推广片段;
- 可开启自动跳过:播放进入片段时自动跳到段尾并弹出提示;
- 分段数据来自 [Re:BilibiliSponsorBlock](https://github.com/BilibiliSponsorBlock/plugin) 社区数据库(内置 `bsb.mugendaimewtype.com` 与 `bsb.prts.cc` 官方双主节点自动故障转移,并支持自定义 `https://` 节点),**匿名 GET、不携带任何 Cookie**;两个开关都关闭时不产生任何请求;
- 覆盖多 P 视频(按分 P `cid` 精确匹配)、站内切换视频、稍后再看与收藏夹播放页,以及在本扩展抽屉内打开的视频;
- 开关位置:设置 → 通用 → 「视频内推广标记(SponsorBlock)」。

## 🔧 版本变更

| 版本 | 类型 | 摘要 |
| --- | --- | --- |
| **0.41.23** | 修复 | 替换已停服的 SponsorBlock 数据源(双主节点+自定义地址);修复悬停预览黑屏与风控 `v_voucher`;修复长时休眠唤醒重载空白、消息失效及后台报错 |
| 0.41.22 | 修复 | 第三方顶栏(Bilibili Evolved 自定义顶栏)在开机时先露出的问题 |
| 0.41.21 | 修复 | 顶栏隐藏规则前移到 CSS,打开视频页不再先露出原生 B 站顶栏 |
| 0.41.20 | 修复 | 消息抽屉在长开页面加载失败;视频页顶栏启动时未及时美化;DOMPurify 安全升级 |
| 0.41.19 | 诊断 | 非 0 码日志统一到后台代理一处,覆盖所有接口 |
| 0.41.18 | 修复 | 「正在关注」「订阅剧集」页签永远为空;动态接口翻页精度;历史刷新语义 |
| 0.41.17 | 隐私 | 图标改为构建期内联,不再请求第三方 Iconify API |
| 0.41.16 | 改进 | 切回已访问页面不再重新请求;后台请求加超时;清理死代码 |
| 0.41.15 | 修复 | 用户面板等级经验条进度算错;依赖漏洞清理 |
| 0.41.14 | 修复 | 主页顶栏与壁纸之间的横向断层(根因修复) |
| 0.41.13 | — | 仅内部撤回,未发布(见下方说明) |
| 0.41.12 | 修复 | 顶栏搜索框下方的投影弧带;顶栏切换器误触发 |
| 0.41.11 | 修复 | 顶栏渐变雾层的中途停靠点造成的断层线 |
| 0.41.10 | 修复 | 顶栏原生衬底条底边的硬边 |
| 0.41.9 | 安全 | Firefox 下推广请求可能向第三方携带 B 站 Cookie 凭证 |
| 0.41.8 | 功能 | 视频内推广标记与自动跳过 |
| 0.41.7 | 修复 | 重载扩展后的 "Extension context invalidated";passive 事件告警 |
| 0.41.6 | 修复 | 设置导入校验、过滤正则健壮性、清理死入口(产物 53 → 27 文件) |
| 0.41.5 | 安全 | Firefox 请求头改写改为 fail-closed |
| 0.41.4 | 重构 | 后台消息监听直接注册;移除 webext-bridge 运行时依赖 |
| 0.41.3 | 安全 | 容器 Cookie 仅限 B 站域、发送者/origin 校验、权限收敛 |
| 0.41.2 | 修复 | 首页推荐迁移到现行 WBI V8 接口;过滤广告与不完整卡片 |

### 0.41.23

- **替换已停服的 SponsorBlock 数据源**:原 `bsbsb.top` 已于 2026 年 12 月 4 日停服(返回 404 HTML / `Service unavailable`)。现迁移至活跃社区 **Re:BilibiliSponsorBlock** 官方双主节点(`bsb.mugendaimewtype.com` 优先,失败/超时 6 秒自动切换 `bsb.prts.cc`,显式 `credentials: 'omit'` 严格匿名),并在设置页新增可选的「自定义数据服务器」输入框;同时 `filterSponsorSegments` 仅保留 `actionType === 'skip'` 分段,避免误跳 `mute`/`full` 标记。
- **修复悬停视频预览部分视频黑屏一直无法播放**:定位到两个叠加根因——(1) 原 `/x/player/wbi/playurl` 在扩展后台未带 WBI 签名请求时会高频触发 B 站风控返回 `v_voucher`(无 `durl`);(2) 主地址常分配不稳定的 PCDN 节点(`*.edge.mountaintoys.cn:4483`),Edge 直连直接 `ERR_CONNECTION_CLOSED`,而 `<video bg-black>` 在首帧解码前就盖住了封面且无备用源切换。现改为 `/x/player/playurl` + `platform=html5`、优先官方 `bilivideo.com` CDN、失败或 4 秒未解码自动切备用源、首帧就绪前保持透明不遮封面、并检测签名 `deadline` 过期自动重拉。
- **修复页面长时间暂停/休眠后切回出现重载空白与消息失效**:
  - `api.ts` 增加 MV3 Service Worker 冷启动/瞬态断连退避重试与 20 秒客户端兜底超时;
  - 首页推荐(`ForYou`)及各列表页区分「加载失败」与「没有更多内容」,提供刷新重试按钮并在 `visibilitychange`/`online` 切回可见时自动恢复;损坏封面图在唤醒时自动重试一次;
  - 新旧两套顶栏(`TopBar` / `OldTopBar`)不再因单次网络抖动把登录态置为未登录而隐藏消息铃铛,补齐未读数/动态数判空与容错、切回页面自动刷新;
  - 消息抽屉(`NotificationsDrawer`)在打开态跨 5 分钟以上休眠切回时自动重建 iframe、顶栏新增「刷新」按钮、修复快速重开定时器竞态与 `Esc` 快捷键监听。
- **清理扩展错误面板误报**:后台 SponsorBlock 安全解析不再对 404/5xx HTML 抛 `SyntaxError`;`apiListenerFactory` 同步放行 `openLinkInBackground` 等 `tabs.ts` 消息,消除后台监听器串扰日志。
- **验证**:单元测试增至 **10 文件 / 72 测试全通过**;全量静态门禁、Chromium/Firefox 构建、主页回归 9/9、顶栏时序回归 0 帧,以及真机 Edge 悬停预览 6/6 与新视频 `BV19uStzCEC2` 推广标记+自动跳过均通过。

### 0.41.22

- **修复「装了 Bilibili Evolved 时,打开视频页仍会先露出顶栏」**(0.41.20/0.41.21 两版都没解决):前两版都在改 B 站**原生**顶栏的隐藏逻辑,但用户实际看到的其实是 **Bilibili Evolved 的「自定义顶栏」**(`.custom-navbar`)。它的内置项是「主站 / 排行 / 游戏中心 / 直播 / 会员购 / 漫画 + 搜索 + 消息 / 动态 / 番剧 / 稍后再看 / 收藏 / 历史 / 投稿」,外观与原生顶栏很像,容易被误认。本扩展原本**只在 `.remove-top-bar` 生效(即应用挂载后)才隐藏它**,于是那约 1 秒的窗口里露出的就是 Evolved 的顶栏。
- **修法**:把提前隐藏的覆盖范围,从"仅原生"扩展到与 `.remove-top-bar` 实际隐藏的集合一致 —— 新增 `.custom-navbar`、`#internationalHeader`、`.link-navbar`、`#home_nav`。它们和原生顶栏一样从 `document_start` 起就被遮住,直到 Bewly 顶栏就绪才解除;同样保留 6 秒 CSS 动画 + 8 秒 JS 定时器兜底。
- **验证**:`.evidence/third-party-bar-probe.cjs` 模拟 Evolved 的顶栏结构与样式,实测「就绪前可见帧 = 0」,且移除/恢复解锁类时计算样式正确翻转;原生顶栏时序探针危险帧仍为 0;主页验收 9/9。
- README 新增「与其它 B 站美化脚本共存」说明:若希望彻底避免 App 顶栏交替,建议在 Bilibili Evolved 设置里关闭「自定义顶栏」。

### 0.41.21

- **修复「打开视频页时先露出原生 B 站顶栏、过一会才变成 Bewly 顶栏」**:0.41.20 只调整了隐藏样式「何时被移除」,没有解决「何时生效」。实际上原生顶栏此前唯一的遮挡手段,是内容脚本执行到 `injectCSS()` 时注入的内联样式 —— 它要等约 1MB 的脚本下载、解析、执行完才生效;在那之前原生顶栏完全没有遮挡。内容脚本执行稍慢于 B 站渲染原生顶栏时(冷启动、慢盘、杀软扫描等都会导致),就会看到这段原生顶栏。
- **修法**:把隐藏规则从"由 JS 注入"改为"写在 `style.css` 里默认隐藏、由 JS 解除"。`style.css` 由 manifest 的 `content_scripts.css` 在 `document_start` 就被浏览器应用,与 JS 是否已经执行无关;内容脚本到达释放点(非 iframe 页面为 Bewly 顶栏挂载后)才给 `<html>` 加上解锁类。实测把内容脚本人为延迟 2 秒时,原生顶栏在第一帧起就已被遮住(改动前同场景会露出来)。
- **两层兜底**：CSS 侧 6 秒动画 + JS 侧 8 秒定时器,即使内容脚本完全没执行,原生顶栏也会自动恢复,避免页面永久缺一块顶栏。
- 正常加载不受影响:主页回归 9/9、顶栏时序探针危险帧 0、iframe 内解锁类正常加上。

### 0.41.20

- **修复「消息抽屉在长时间未刷新的页面里打开会显示加载失败」**:通知抽屉被顶栏的 `KeepAlive` 缓存,而里面承载消息中心的 iframe 用 `v-show` 常驻,关闭时既不卸载文档也不重置地址。于是 `message.bilibili.com` 那份文档会一直活到标签页结束;开久后它内部的会话/连接失效,再打开抽屉复用的就是这份坏文档 —— 而新开标签页是全新文档所以正常。现在关闭抽屉即卸载 iframe,下次打开重新加载,每次都是新的消息页会话。
- **修复「打开视频页一瞬间顶栏还没被美化,过一会才出现」**:原生 B 站顶栏的隐藏样式原先在 `DOMContentLoaded` 就被移除,而非首页的 Bewly 应用是延迟到浏览器空闲才注入的(且没有超时兜底)。于是"原生顶栏已放开、Bewly 顶栏还没挂载"之间留下约 2 秒的顶部空白。现在隐藏样式的撤除时机改到 Bewly 顶栏真正挂载之后,并给空闲注入加了 1.5 秒上限、把容器淡入的等待从 500ms 缩短到立即(字体就绪即显示)。实测顶部空窗从约 1.96 秒降到约 0.95 秒,且不再有任何一帧露出原生顶栏条。
- **安全**:升级 `dompurify` 3.4.16 → 3.4.17,修复 GHSA-cg2g-xh64-v4q7(SAFE_FOR_TEMPLATES 绕过)。它用在搜索栏、两个用户面板与设置页的 `v-html` 路径上,属运行时依赖。
- 新增 5 个单测锁定「抽屉 iframe 必须关闭即卸载」这一不变式,防止日后被当作性能优化改回常驻。

### 0.41.19

- **非 0 码的观察点统一到后台代理一处**:0.41.18 排查「正在关注 / 订阅剧集」时确认,接口返回非 0 码却只呈现成空列表、不留任何痕迹,是这类问题能坏很久而无人知晓的根本原因。当时只在动态接口两个视图里各加了一条告警,覆盖面仅限那一个端点;现在改由后台代理 `doRequest` 统一观察**所有**经代理发出的响应,非 `0` 且非 `-101`(正常的未登录码)时打印带方法、URL 与错误码的日志,两个视图里的重复告警随之移除。
- **它只观察、不改变返回值**:新增的是旁路监听,原有 promise 原样返回,失败路径仍由既有的 `catch` 记录。有测试锁定这一点:返回值必须与传入一致,且健康响应与未登录态都必须保持安静(不刷日志)。
- 这是一个**纯诊断改动,不改变任何用户可见行为** —— 之所以单独发版,是为了让后续任何"页面莫名是空的"的排查都能直接依赖后台这一条日志。

### 0.41.18

- **修复「正在关注」与「订阅剧集」两个页签永远显示为空**:两者依赖同一个动态接口,而请求一直以 `offset=0` + 空 `update_baseline` 的形状发出,该形状会被 B 站风控直接拒绝(HTTP 200 + `code 4101133`,无 `data`)。经真机会话逐项对照确认:首屏带 `page` 即可正常返回(`type=all` / `video` / `pgc` 都可用),与本项目完全没有实现的 WBI 签名无关。现改为首屏发 `page=1`。
- **翻页改用响应返回的 `offset` 原样续传**:它是 19 位字符串,超出 JS 安全整数范围,原先的 `Number()` 会把末几位舍掉,续页参数因此被篡改。
- 这两个页签过去会**静默吞掉**任何非 0 且非 `-101` 的错误码(直接呈现成空列表),这正是问题长期未被发现的原因;现在会打印带错误码的日志。
- 「稍后再看」分页补上与其他列表一致的 guard,并在滚到尽头时显示「没有更多内容」(此前只是静默停止,没有任何反馈)。
- 「历史」页在搜索状态下点刷新,原先会变回未过滤的全部历史、而搜索框里关键词还在;现在与其他页签语义一致,刷新重新执行**当前**查询条件。

### 0.41.17

- **图标不再向第三方请求**:有 5 个组件用 `@iconify/vue` 的组件按字符串图标名渲染,而该组件对本地未注册的图标会去 `api.iconify.design` 拉取。实测每次加载主页会产生 2 个这类请求(坞栏的主题切换图标与回到顶部箭头),把浏览行为暴露给一个 manifest 里并未声明的第三方域名。现在改用本项目自己一贯的 UnoCSS 图标类(`i-line-md:*`),由 `presetIcons` 在构建期从本地 `@iconify/json` 解析并内联进 `style.css`。
- 顺带移除 `@iconify/vue`:它是以 devDependency 身份被打进产物的运行时依赖(`pnpm audit --prod` 覆盖不到),移除后内容脚本产物里已不含 Iconify API 客户端代码。

### 0.41.16

- **切回已访问过的页面不再重新请求**:页面视图改为 `KeepAlive` 缓存(上限 3 个,避免列表视图长期驻留抬高内存占用)。已加载的分页、筛选条件与搜索关键词都会保留,不再每次切页都重建整个列表。
- **后台请求加了超时**:此前 `fetch` 没有超时,一旦请求悬挂,调用方的 promise 会永久 pending、页面一直转圈。现在统一 15 秒超时,并且失败日志带上请求目标(方法与 URL),便于判断是哪个接口卡住。
- **修复开发模式的 HMR 客户端 404**:改写目标与 tsup 实际产物的文件名不一致(`.mjs` vs `.js`);dev 端口改为与 Vite dev server 同源注入,不再硬编码。
- **清理死代码**:移除无引用的 store、4 个无人调用的后台 API 端点、不在任何构建链里的 `build:web`、仅开发期申请却无人使用的 `webNavigation` 权限;修掉"在后台打开链接"消息在两个后台监听器之间产生的无意义报错日志。

### 0.41.15

- **修复用户面板的等级经验条**:此前用 `current_exp / next_exp` 计算进度,而 B 站 `level_info.current_exp` 是账号**累计**经验,导致 Lv2–Lv5 的进度条系统性偏大。现按本等级区间 `(current_exp - current_min) / (next_exp - current_min)` 计算,并收敛到 0–100;新旧两套顶栏共用同一个纯函数,由 9 个单测锁定。
- 升级 `dompurify` 到 3.4.16,并固定 `source-map-js` 传递依赖版本。`pnpm audit --prod` 由 5 项降为 1 项——仅剩 `vue` 的 SSR 传递依赖,它不随扩展产物发布(详见 `.github/workflows/ci.yml` 中的说明)。

### 0.41.14(主页顶栏断层,根因修复)

设置壁纸后,主页顶栏与壁纸之间存在一条横贯页面的分界线。根因是主页顶部叠了**两层不透明白色背景**——B 站原生顶栏衬底条 + bewly 的渐变雾层,壁纸实际从约 64px 处才开始显示。修复方式是在主页顶部把两者彻底透空:壁纸从页面最顶端完整显示,顶栏元素直接浮于其上。

> 0.41.10–0.41.12 分别处理过三个真实存在但**不同**的痕迹(衬底条硬边、雾层渐变拐点、搜索框投影弧带),均未命中用户所报的这条线,因此随 0.41.13 全部撤回后改做根因修复。0.41.13 是一次内部撤回,没有发布。

### 0.41.2 – 0.41.9

- **推荐流**:迁移到 B 站现行 WBI V8 接口(原 V2 接口已失效),过滤广告卡片与缺少 `owner`/`stat` 的不完整卡片,分页与刷新加入请求代数守卫;
- **安全**:Firefox 多账户容器的 Cookie 仅收集 B 站域,并按目标域名双重门禁(任何情况下都不向第三方域名携带 B 站凭证);后台消息与窗口消息增加来源校验;`web_accessible_resources` 收敛到实际注入的站点;移除 `tabs` 权限;
- **稳定性**:后台消息监听改为启动时直接注册,移除以 devDependency 身份混入产物的 webext-bridge;Firefox 请求头改写改为 fail-closed;扩展重载后旧页面静默停摆,不再刷 "Extension context invalidated";设置导入与过滤正则的健壮性;注入脚本 `toString` 伪装修复;移除 popup/options 死入口。

## 🔒 权限与隐私

| 项目 | 说明 |
| --- | --- |
| 新增权限 | `https://bsb.mugendaimewtype.com/*`、`https://bsb.prts.cc/*` — Re:BilibiliSponsorBlock 社区数据库双主节点(替代已停服的 `bsbsb.top`),仅在开启推广标记/自动跳过时匿名 GET |
| 移除权限 | `tabs`、`https://bsbsb.top/*`;`webRequest` 仅在 Firefox 构建中保留(多账户容器场景需要) |
| 第三方请求 | 开启推广功能时,视频页会把 BV 号匿名 GET 到内置双主节点(或用户自定义的 `https://` 节点),不携带任何 Cookie;两个开关都关闭时不产生任何请求。图标全部在构建期内联进 `style.css`,运行时不请求任何第三方图标服务 |

## 🧪 开发

```bash
corepack pnpm install      # 依赖(pnpm 9.5.0,由 packageManager 固定)
corepack pnpm dev          # 开发模式
corepack pnpm build        # 生产构建 → extension/
corepack pnpm test         # 单元测试(vitest)
corepack pnpm typecheck    # vue-tsc
corepack pnpm lint         # eslint
corepack pnpm knip         # 死代码检查
corepack pnpm audit --prod --audit-level=critical   # 生产依赖漏洞门禁
```

提交前请确认以上门禁全部通过。

## 🧱 已知债务

- **顶栏有两套并行实现**:[`TopBar.vue`](src/components/TopBar/TopBar.vue) 与 [`OldTopBar.vue`](src/components/TopBar/OldTopBar.vue)(由设置里的「使用旧版顶栏」切换)是各近千行的近似副本,并且已经互相分叉——`topBarLinkOpenMode` 只有新版实现,而等级经验条算法曾经只有旧版是对的。**任何顶栏改动都必须在两条路径上各做一遍并分别验证**,否则很容易只修好一半:0.41.10–0.41.14 的五次顶栏修复就只改了新版。
- **列表加载逻辑被复制了 9 份**(ForYou / Following / Trending / Live / SubscribedSeries / Favorites / History / WatchLater / Anime),没有公共抽象;首页推荐流的 web 与 app 两条路径也是端到端重复。
- **URL 判定正则有 4 份副本**(内容脚本入口、`utils/main.ts`、适配样式入口、两个顶栏各一份),已经开始互相分叉。

## ⚠️ 适用范围

- 不发布 Safari 版本;
- Firefox 构建可用,但维护者不使用 Firefox,未在真实 Firefox 上做过完整回归;
- 关注、收藏夹、历史、稍后再看等登录态功能未做过系统性回归。

### 与其它 B 站美化脚本共存

本扩展会接管顶栏。若同时安装了其它同样渲染顶栏的脚本,**请二选一**:

- **Bilibili Evolved**:它有独立的「自定义顶栏」(`.custom-navbar`),内置项为「主站/排行/游戏中心/直播/会员购/漫画 + 搜索 + 消息/动态/…」,外观与 B 站原生顶栏很像,容易误认。本扩展会在顶栏就绪后隐藏它;若希望完全避免两者交替,请在 Evolved 设置里**关闭「自定义顶栏」**。
- Bilibili Evolved 的「首页美化」、Bilibili-Gate 等其它首页改造,本扩展会自行隐藏/适配,但同样建议只保留一套。
- 其它改写页面结构的用户脚本(自定义 CDN、自动画质、UA 伪装、设备指纹等)本身不渲染顶栏,通常不冲突;若排查异常,可先全部关闭再逐个启用定位。

## 📄 许可证

[MIT](LICENSE) © 原项目作者 Hakadao 及上游贡献者。本分支的改动同样以 MIT 发布。
