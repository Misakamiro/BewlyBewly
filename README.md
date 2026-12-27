# BewlyBewly（个人维护分支）

<p align="center">
  <img width="280" alt="BewlyBewly Logo" src="https://cdn.jsdelivr.net/gh/BewlyBewly/Imgs/logos/bewlybewly-vtuber-logo.png">
</p>

<p align="center">
  <a href="https://github.com/Misakamiro/BewlyBewly/releases"><img alt="GitHub Release" src="https://img.shields.io/github/v/release/Misakamiro/BewlyBewly?label=Release&color=00a1d6"></a>
  <a href="https://github.com/Misakamiro/BewlyBewly/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/Misakamiro/BewlyBewly/actions/workflows/ci.yml/badge.svg"></a>
  <a href="LICENSE"><img alt="License" src="https://img.shields.io/github/license/Misakamiro/BewlyBewly"></a>
  <a href="https://github.com/hakadao/BewlyBewly"><img alt="Upstream" src="https://img.shields.io/badge/Upstream-hakadao%2FBewlyBewly%20v0.41.1-6e7681"></a>
</p>

<p align="center">基于已停止维护的 <a href="https://github.com/hakadao/BewlyBewly">hakadao/BewlyBewly</a> v0.41.1 持续维护的个人分支</p>

上游项目已归档停止更新。本分支在 `v0.41.1` 基础上持续跟进 B 站接口变动、修复播放与长时使用中的稳定性问题、加固扩展权限与隐私边界，并补充了视频推广片段跳过等实用功能。所有变更均可在提交历史与 [Releases](https://github.com/Misakamiro/BewlyBewly/releases) 中查证。

> 完整界面预览与基础功能介绍请参阅[上游项目 README](https://github.com/hakadao/BewlyBewly#readme)。
> 本项目延续原项目的 MIT 开源协议，感谢原作者 Hakadao 及所有上游贡献者。

## ✨ 相对上游的主要改进

### 新增功能

- **视频内推广标记与自动跳过（SponsorBlock）**：在播放器进度条上以琥珀色标出 UP 主的恰饭 / 自推广片段，并支持自动跳过与跳过提示（仅处理 `skip` 类型片段，避免误跳静音或整集标记）。
  - 覆盖多 P 视频（按分 P `cid` 精确匹配）、站内切换视频、稍后再看、收藏夹播放页以及本扩展抽屉内打开的视频。
  - 接入活跃社区 [Re:BilibiliSponsorBlock](https://github.com/BilibiliSponsorBlock/plugin) 官方双主节点（优先 `bsb.mugendaimewtype.com`，失败或超时自动故障转移至 `bsb.prts.cc`），并在设置中提供可选的自定义 `https://` 数据服务器配置。
  - 开启路径：`设置 → 通用 → 视频内推广标记（SponsorBlock）`。

### B 站接口与播放修复

- **首页推荐流恢复**：迁移至现行 WBI V8 推荐接口，自动过滤广告与缺失核心字段的不完整卡片，并为分页与刷新加入请求代数守卫。
- **动态列表修复**：修复「正在关注」与「订阅剧集」触发 B 站风控（`4101133`）导致列表永远为空的问题，续页参数改为原样透传 19 位字符串 `offset`，避免超出 JS 安全整数范围导致翻页失效。
- **悬停视频预览修复**：解决未签名接口触发 `v_voucher` 风控及不稳定 PCDN 节点断连导致的部分视频持续黑屏问题。现改用 `platform=html5` 接口、优先官方 CDN 并支持备用源自动切换与签名过期重拉，视频首帧解码前保持封面显示。
- **细节修正**：修复用户面板等级经验条按累计经验计算导致进度偏大的问题；修复历史页搜索状态下点击刷新丢失关键词的问题；为「稍后再看」补齐触底提示。

### 视觉体验与长时运行稳定性

- **顶栏与壁纸体验优化**：根治开启壁纸后主页顶栏与壁纸之间的横向断层；将原生与第三方顶栏的隐藏规则前移至 `document_start` CSS 生效（辅以 CSS / JS 双层超时兜底），避免打开视频页时闪烁原生顶栏。
- **长时休眠唤醒恢复**：针对页面长时间挂起或标签页休眠后切回出现列表空白、封面裂图、消息失效的问题，新增 MV3 Service Worker 冷启动退避重试与超时兜底、页面切回可见时自动重载失败列表与损坏封面图、顶栏容忍瞬态网络波动不误判登出；消息抽屉改为关闭即卸载、跨长时休眠自动重建并提供顶栏手动刷新按钮。
- **缓存与无报错运行**：页面视图引入 `KeepAlive`（最多缓存 3 个视图）减少切换时的重复请求；扩展更新或重载后旧页面静默停摆，不再刷屏 `Extension context invalidated`；清理后台消息监听器串扰与接口异常解析报错。

### 隐私与安全加固

- **消除第三方图标请求**：移除运行时拉取第三方 Iconify API 的 `@iconify/vue`，所有图标改为构建期内联进样式表。
- **最小权限与隔离**：移除 `tabs`、`webNavigation` 权限与废弃的 popup / options 入口（构建产物由 53 个文件精简至 27 个）；将 `web_accessible_resources` 收敛至 B 站相关域名；后台与页面通信增加来源校验；Firefox 多账户容器 Cookie 按 B 站域名双重门禁，绝不向第三方携带凭证。

## 📦 安装与更新

### 从 Release 安装（推荐）

本分支**未上架任何浏览器扩展商店**，商店内的同名扩展与本分支无关。

1. 前往 [Releases](https://github.com/Misakamiro/BewlyBewly/releases) 下载最新版本的 `extension.zip`。
2. 将压缩包解压到一个**固定目录**（请勿放在临时目录，后续移动或删除该目录会导致扩展失效）。
3. 打开浏览器的扩展管理页：Edge 访问 `edge://extensions`，Chrome 访问 `chrome://extensions`。
4. 开启「开发人员模式」，点击「加载解压缩的扩展」，选中第 2 步解压出的文件夹。
5. 刷新已打开的 B 站标签页即可生效。

### 更新版本

1. 下载新版 `extension.zip`，直接覆盖原解压目录中的文件。
2. 在扩展管理页点击 BewlyBewly 卡片上的「重新加载」，并刷新 B 站页面。
3. 若新版本涉及主机权限调整，按浏览器弹窗提示确认即可。

### 从源码构建

仓库已通过 `.gitignore` 忽略 `extension/` 与 `extension.zip`，克隆源码后需自行构建：

```bash
corepack pnpm install
corepack pnpm build          # Chromium（Edge / Chrome）构建，产物输出到 extension/
```

如需构建 Firefox 版本：

```bash
corepack pnpm build-firefox  # 产物输出到 extension-firefox/
```

## 🔒 权限与隐私说明

| 类别 | 具体内容与用途 |
| --- | --- |
| 基础权限 | `storage`（保存扩展设置）、`declarativeNetRequest`（请求头适配）；Firefox 构建额外按需保留 `webRequest`、`webRequestBlocking`、`cookies` 以支持多账户容器 |
| 主机权限 | `*://*.bilibili.com/*`、`*://*.hdslb.com/*`（B 站接口与资源访问）；`https://bsb.mugendaimewtype.com/*`、`https://bsb.prts.cc/*`（Re:BilibiliSponsorBlock 官方双主节点） |
| 已移除权限 | `tabs`、`webNavigation`、`https://bsbsb.top/*`（原服务已于 2026 年 12 月停服） |
| 第三方请求 | 仅在开启「推广标记」或「自动跳过」时，向内置双主节点（或用户自定义的 `https://` 地址）发送匿名 GET 请求查询当前视频 BV 号分段，显式 `credentials: 'omit'`，**不携带任何 Cookie**；两个开关均关闭时不产生任何第三方请求。图标全量内联，无第三方图标请求 |

## ⚠️ 适用范围与兼容性

### 浏览器支持

- **Microsoft Edge / Google Chrome（Chromium MV3）**：主力维护与实测环境，推荐优先使用。
- **Firefox**：支持源码构建，但维护者日常不使用 Firefox，未在真实 Firefox 环境中进行完整回归测试。
- **Safari**：本分支不构建也不发布 Safari 版本。
- **回归范围说明**：关注、收藏夹、历史、稍后再看等强登录态模块未做过全流程系统性自动化回归，如遇异常欢迎通过 Issue 反馈。

### 与其他 B 站脚本 / 扩展共存

- **Bilibili Evolved**：本扩展会接管 B 站顶栏。若同时启用了 Bilibili Evolved 的「自定义顶栏」（`.custom-navbar`），打开页面时容易出现双顶栏交替，建议在 Bilibili Evolved 设置中**关闭「自定义顶栏」**。其「首页美化」等页面重构功能同样建议二选一。
- **其他辅助油猴脚本**（如自定义 CDN 脚本 CCB、画质增强、播放器辅助等）：通常不渲染顶栏，可正常共存；若排查视频播放或预览异常，可先临时关闭相关脚本交叉定位。

## 📋 版本更新记录

完整历史安装包与发行说明见 [GitHub Releases](https://github.com/Misakamiro/BewlyBewly/releases)。

| 版本 | 类型 | 变更摘要 |
| --- | --- | --- |
| **0.41.23** | 修复 | 替换已停服的 SponsorBlock 数据源（双主节点 + 自定义服务器）；修复悬停预览黑屏与 `v_voucher` 风控；修复长时休眠切回重载空白、消息失效及后台误报 |
| 0.41.22 | 修复 | 将第三方顶栏（如 Bilibili Evolved 自定义顶栏）纳入 `document_start` 提前隐藏范围 |
| 0.41.21 | 修复 | 顶栏隐藏规则前移至 `style.css` 默认生效，消除打开视频页时闪烁原生顶栏的问题 |
| 0.41.20 | 修复 | 消息抽屉关闭即卸载避免长开失效；优化视频页顶栏美化时序；升级 DOMPurify 修复安全漏洞 |
| 0.41.19 | 诊断 | 后台代理统一记录非 `0` / 非 `-101` 业务码日志，覆盖全部接口 |
| 0.41.18 | 修复 | 修复「正在关注」「订阅剧集」永远为空；修复动态翻页精度与历史页搜索刷新语义 |
| 0.41.17 | 隐私 | 图标全面改为构建期内联，移除第三方 Iconify 运行时请求 |
| 0.41.16 | 改进 | 页面视图增加 `KeepAlive`（上限 3）减少重复请求；后台请求统一超时；清理死代码 |
| 0.41.15 | 修复 | 修复用户面板等级经验条进度计算偏大；清理依赖漏洞 |
| 0.41.14 | 修复 | 根因修复开启壁纸后主页顶栏与壁纸之间的横向断层 |
| 0.41.10 – 0.41.12 | 修复 | 顶栏视觉细节调整与顶栏切换器误触发修复（注：`0.41.13` 为内部撤回版本，未发布） |
| 0.41.9 | 安全 | 修复 Firefox 下推广查询可能向第三方携带 B 站 Cookie 凭证的风险 |
| 0.41.8 | 功能 | 新增视频内推广片段进度条标记与自动跳过（SponsorBlock） |
| 0.41.7 | 修复 | 扩展重载后旧页面静默处理，消除 `Extension context invalidated` 与 passive 事件告警 |
| 0.41.6 | 修复 | 强化设置导入校验与过滤正则健壮性；清理 popup / options 死入口（产物 53 → 27 文件） |
| 0.41.5 | 安全 | Firefox 请求头改写逻辑改为 fail-closed |
| 0.41.4 | 重构 | 后台消息监听改为启动时直接注册，移除 `webext-bridge` 运行时依赖 |
| 0.41.3 | 安全 | 容器 Cookie 限制在 B 站域、消息来源 / origin 校验、收敛 `web_accessible_resources` 与权限 |
| 0.41.2 | 修复 | 首页推荐迁移至现行 WBI V8 接口，过滤广告与不完整卡片 |

<details>
<summary>展开查看近期版本详细说明（v0.41.14 – v0.41.23）</summary>

### v0.41.23

- **替换已停服的 SponsorBlock 数据源**：原 `bsbsb.top` 已于 2026 年 12 月 4 日停服。现迁移至活跃社区 **Re:BilibiliSponsorBlock** 官方双主节点（优先 `bsb.mugendaimewtype.com`，失败或 6 秒超时自动切换 `bsb.prts.cc`，显式 `credentials: 'omit'` 匿名请求），并在设置页新增可选的「自定义数据服务器」输入框；仅保留 `actionType === 'skip'` 分段。
- **修复悬停视频预览部分视频持续黑屏**：针对后台无 WBI 签名请求 `/x/player/wbi/playurl` 触发 `v_voucher` 风控以及 PCDN 节点直连断连两个叠加根因，改为 `/x/player/playurl` + `platform=html5`、优先官方 `bilivideo.com` CDN、播放报错或 4 秒未解码自动切备用源、首帧就绪前保持透明不遮封面，并自动检测签名 `deadline` 过期重拉。
- **修复长时休眠唤醒重载空白与消息失效**：为 `api.ts` 增加 MV3 Service Worker 唤醒重试与 20 秒超时兜底；首页推荐及各列表区分「加载失败」与「没有更多内容」，切回可见或网络恢复时自动重试失败列表与损坏封面；新旧两套顶栏不再因瞬态错误隐藏消息入口；消息抽屉跨 5 分钟以上休眠切回自动重建 iframe 并新增顶栏手动刷新按钮。
- **清理后台错误面板误报**：后台安全解析响应避免对 404 / 5xx HTML 抛 `SyntaxError`；放行 `openLinkInBackground` 等 `tabs.ts` 消息，消除后台监听器串扰日志。

### v0.41.22

- 将 Bilibili Evolved 的「自定义顶栏」（`.custom-navbar`）以及 `#internationalHeader`、`.link-navbar`、`#home_nav` 纳入与原生顶栏一致的 `document_start` 提前隐藏集合，并保留 CSS 6 秒动画 + JS 8 秒定时器兜底。

### v0.41.21

- 将原生顶栏隐藏规则由内容脚本运行时注入改为写在 `style.css` 中从 `document_start` 默认生效，待 Bewly 顶栏就绪后再添加解锁类释放，消除脚本冷启动期间露出原生顶栏的问题。

### v0.41.20

- 消息抽屉改为关闭即卸载 iframe，解决长开标签页内 `message.bilibili.com` 会话失效导致持续显示加载失败的问题。
- 将原生顶栏隐藏解除时机延后至 Bewly 顶栏挂载完成，为空闲注入增加 1.5 秒上限，显著缩短顶部空窗时间。
- 升级 `dompurify` 至 `3.4.17`，修复 `GHSA-cg2g-xh64-v4q7`。

### v0.41.19

- 在后台代理 `doRequest` 统一记录所有非 `0` 且非 `-101` 的业务错误码日志，不改变原返回值语义，便于排查接口异常。

### v0.41.18

- 修复「正在关注」与「订阅剧集」首屏参数触发 `4101133` 风控的问题（改为首屏 `page=1`），翻页改用 19 位字符串 `offset` 原样透传避免精度丢失。
- 补齐「稍后再看」分页守卫与触底提示；修复「历史」页在搜索状态下点击刷新丢失当前搜索条件的问题。

### v0.41.17

- 5 处 `@iconify/vue` 动态图标改为 UnoCSS 内联图标类，彻底移除运行期对 `api.iconify.design` 的第三方网络请求并清理该依赖。

### v0.41.16

- 页面视图引入 `KeepAlive`（最大缓存 3 个视图）；为后台 `fetch` 统一增加 15 秒超时与请求目标日志；修复开发模式 HMR 客户端 404；清理无用 store、死接口及 `webNavigation` 权限。

### v0.41.15

- 修复用户面板等级经验条算法，改为按当前等级区间 `(current_exp - current_min) / (next_exp - current_min)` 计算，新旧两套顶栏复用同一纯函数；清理传递依赖漏洞。

### v0.41.14

- 根因修复设置壁纸后主页顶栏与壁纸之间的横向断层，透空主页顶部叠加的两层不透明背景，让壁纸从页面最顶端自然铺满。

</details>

## 🛠️ 本地开发

本项目通过 `packageManager` 固定使用 `pnpm 9.5.0`，建议统一通过 `corepack pnpm` 执行命令：

```bash
corepack pnpm install                                # 安装依赖
corepack pnpm dev                                    # 开发模式
corepack pnpm build                                  # 构建 Chromium 扩展 → extension/
corepack pnpm build-firefox                          # 构建 Firefox 扩展 → extension-firefox/
corepack pnpm test                                   # 运行单元测试（Vitest）
corepack pnpm typecheck                              # TypeScript 类型检查（vue-tsc）
corepack pnpm lint                                   # 代码规范检查（ESLint）
corepack pnpm knip                                   # 死代码检查
corepack pnpm audit --prod --audit-level=critical    # 生产依赖漏洞门禁
```

提交变更前请确保以上门禁全部通过。

### 维护备忘（已知技术债务）

- **两套并行顶栏**：[`TopBar.vue`](src/components/TopBar/TopBar.vue) 与 [`OldTopBar.vue`](src/components/TopBar/OldTopBar.vue)（对应设置中的「使用旧版顶栏」）各近千行且已有行为分叉。涉及顶栏的改动需要在两套实现中同步评估与验证。
- **列表逻辑重复**：9 个内容列表视图（ForYou、Following、Trending、Live、SubscribedSeries、Favorites、History、WatchLater、Anime）加载与分页逻辑各自独立，尚未抽离公共封装。
- **URL 匹配正则分散**：内容脚本入口、`utils/main.ts`、样式适配入口及两套顶栏中存在多份 URL 判定规则，修改路由匹配时需注意同步。

## 🙏 致谢与许可证

- 感谢原作者 [Hakadao](https://github.com/hakadao) 与所有 [BewlyBewly](https://github.com/hakadao/BewlyBewly) 上游贡献者。
- 感谢 [Re:BilibiliSponsorBlock](https://github.com/BilibiliSponsorBlock/plugin) 社区提供开源推广片段数据库服务。
- 本项目基于 [MIT License](LICENSE) 开源。
