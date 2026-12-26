# Changelog

## 0.2.0

### Added
- **提示词工具桥接（默认开启）**。上游只认平台自己的工具目录，客户端 `tools` 会被静默丢弃
  （2026-12-24 实发复测回 `NO_TOOL`）。现在请求带 `tools`（或带工具历史）时：把工具清单写成
  `<client_tools>` 块放进第一条用户消息；模型按约定回复
  `<client_tool_call>{"name","arguments"}</client_tool_call>`，流式与非流式都解析成标准
  OpenAI `tool_calls`（`finish_reason: "tool_calls"`）；`role: "tool"` 结果与 assistant
  `tool_calls` 历史改写成 `<client_tool_result>` / `<client_tool_call>` 文本喂回模型。
  发往上游的 `tools` 固定为空数组。能力位 `capabilities.toolcall` / `tool_call` 改为 `true`。
  做法参照同类插件（dia2api / musicbuddy-bridge）。

### Changed
- **去掉模型卡「文本/歌词」徽章**：不再写类目 `tag`（`tag` 只留给 `<1M` 上下文的 `K` 值）。

### Tests
- +6 单测（桥接清单注入、工具历史改写、非流式 tool_calls、流式跨 chunk 解析、加载器端到端、
  解析器半截标签/坏块兜底），共 84 项通过。

## 0.1.9

### Changed
- **模型表按命名标准重排（公开 id / 显示名 / 上游 raw id 分离）**。公开 id 去掉平台转售前缀
  `tokenhub-` 与会话后缀 `-conversation`、带版本；上游 raw id 只放在 `api.id`，发请求前映射
  回 raw id；旧 id 留作请求别名。显示名统一为「模型名 + 版本/变体」并包含公开 id 的字母数字
  串，前端不再把 raw id 当小字追加在名字后面。
  - `ds-v4.1-flash-official` → `deepseek-v4.1-flash-1214`（DeepSeek V4.1 Flash 1214）
  - `tokenhub-kimi-k3.1-pro` → `kimi-k3.1-pro`（Kimi K3.1 Pro）
  - `tokenhub-glm-5.3-flash-conversation` → `glm-5.3-flash`（GLM-5.3 Flash）
  - `kimi-k2.8-preview` / `glm-5.3` / `versea` / `wenqu` 公开 id 不变，显示名补上 id 字母数字串
    （`Kimi K2.8 Preview` / `GLM-5.3` / `词海 versea` / `文曲 wenqu`）
  - 请求里传新公开 id、旧别名或上游 raw id 都认：发往上游的 `state.model_id` 一律映射回 raw id；
    2xx JSON 与 SSE 每帧 `model` 归一到规范公开 id；错误出口带发往上游的 raw id。
  - 目录里出现没见过的上游模型时公开 id 按规则去 `tokenhub-` 前缀与 `-conversation` 后缀，显示名
    自动补上公开 id 字母数字串。
- **上下文窗口按标准归一**。实测窗口 1,048,576，`limit.context` 写 1,000,000（前端显示 `1M`，
  不出 `1.0M`）；< 1M 的模型保留真实值并带 `K` tag（与已有 tag 合并、最多 16 字）。

### Tests
- +3 单测：公开 id / api.id / 旧别名分离与显示名规则、请求映射与回显、上下文归一；`scripts/check.mjs`
  新增「模型命名标准」检查。共 78 项通过。

## 0.1.8

### Fixed
- **`reasoning` 能力位改回 `true`**。旧值是按早期探测写死的 `false`，但上游流式会发
  `REASONING_MESSAGE_CONTENT`、非流式 `message` 带 `reasoning_content`（2026-12-24 经 3426
  实发复测，非流式与流式均带思考内容）。顶层 `reasoning` 与 `capabilities.reasoning`
  同步改为 `true`；`variants` 仍留空（AG-UI 不接客户端思考档）。
  客户端工具复测仍不注入模型提示（传 `get_weather` 回 `NO_TOOL`），`tool_call` / `toolcall`
  保持 `false`。
- **错误出口带上发往上游的模型 id**。`errorResponse` / `errorFrame` 新增 `model` 选项：
  响应头 `x-magpie-error-model`、JSON `error.model`；上游非 2xx 与业务错误的消息里带
  `model_id=<发往上游的 id>`，400/404/429 能直接看出是哪个 id 失败。非流式错误响应同样带
  该头与字段；模型目录 id 本就原样取自上游、原样作为 `state.model_id` 发回，无别名映射改动。

## 0.1.7

### Fixed
- **零产出 `safety_revoke` 自动换新 run 重试一次**。平台偶发在流开头、一个字的正文都没出时回
  `RUN_ERROR code=safety_revoke`（与空 `threadId` 被误伤同类）。现在预热流开头几帧：若是零产出的
  `safety_revoke`，用新的 `runId` 在同一 thread 重发一次（每请求上限一次）。真违规时第二次仍被拦，
  照常回 `audit_blocked`（400）；已出正文后的拦截不重试。

## 0.1.6

### Changed
- 迁入组织 `magpie-provider-Zey/magpie-musicbuddy`（原 `Zey0829/magpie-musicbuddy`，上游 `nircikt/magpie-musicbuddy`）；`package.json` 补 repository/homepage/bugs 指向新地址，补齐 `assets/icon.png`、`NOTICE.md`、bohr 风格 README；`files` 白名单加入 `assets`、`NOTICE.md`。
- 版本号升到 0.1.6（相对 0.1.5 只改了打包与仓库元数据，`index.mjs`/`src/**`/`test.mjs` 未动）。

## 0.1.5

### Added
- **自动签到：插件代领每日登录积分，无需验证码/App**。逆向官网 JS 发现 App/网页每次启动
  都会 `POST /openapi/musicbuddy/api/session/bootstrap`，服务端据此记一次登录并发当日
  `DAILY_LOGIN` 积分。插件持有有效 token，checkin 现在：先查今日流水（幂等，已签跳过），
  未签则调 bootstrap 触发发放，再查流水实证到账才回 `done` + credit；仍未到账如实回
  `captcha`，不虚报。
  - 实测 2026-12-09（账号 5491001）：调前今日无入账、余额 9886；调 bootstrap 后新增
    「每日登录MusicBuddy赠送 +1000」@00:50:23，余额 10886。
  - +3 单测（bootstrap→到账→done / 已签幂等不重复调 / bootstrap 登录失效→inactive），
    共 67/67 通过。

### Fixed（本地补丁，未上游）
- **签到判重的两个漏判**：
  1. 只看流水第 1 页（pageSize 上限 100）。今天流水超过 100 条时，「每日登录」那笔会掉到
     第 2 页，于是把「今天已签」判成「没签」，重复打一次 bootstrap（写请求）。改为按页翻到
     出现早于今天的流水为止，上限 3 页。
  2. `if (before.credit)` 用真值判断。0 分入账是 falsy，同样被当成没签。改为单独返回
     `found` 标记，与金额解耦；同时去掉 `pointDelta > 0` 的过滤。
  - +2 回归单测（入账在第 2 页 / 入账 0 分），并验证过这两条在旧实现下确实失败。共 69/69。

## 0.1.4

整合发布：把 PR #2（Zey0829，原标 0.2.0）的契约合规与正确性修复并入 0.1.3 主线，
保留 0.1.3 的倍率 badge（rate 字段）、X-Account-Id 全链路透传与 401 分流。
版本号按主线顺序取 0.1.4，不跳号。

### Fixed（整合期）
- **旧账号凭据（0.1.2 及更早）不再被误判成「缺 X-Account-Id」**。那些记录的
  `accountId` 只在顶层、`metadata` 里没有；PR 新版只读 `metadata.accountId`，
  导致本机有效登录态在整合后报「缺账号 ID」、`quota musicbuddy` 返回 error。
  修复：`credsOf` 回退链补上顶层 `auth.accountId`。64 单测（+2 迁移回归）通过。

## 0.2.0-draft — 已并入 0.1.4（非发布版本）

### Fixed
- **缺少或错误的 `X-Account-Id` 不再被报成「登录失效」**。`/user/info` 不需要这个头，所以
  token 对、账号 ID 空或错时它照样 200，而随后每个 AG-UI 请求都是 401。旧代码把 HTTP 401
  一律判成 `expired`，账号被标记、用户被送去重登——而重登拿到的 token 一样缺这个头，永远修不好。
  现在按 401 的响应体分流：`missing_account_id`（400，附可执行的下一步）。
- **`verifyToken` 现在会验账号 ID 本身**。给定 accountId 时再打一次 `points/current`
  （这个端点确实要求该头），验不过当场拦下。只验 `/user/info` 会放行「登录成功但发不出消息」的登录态。
- **断流不再伪装成正常结束**。上游没发 `RUN_FINISHED` 就断开时，旧代码翻成
  `finish_reason: "stop"`，agent 以为答完了。现在发错误帧：`upstream_timeout` / `status 504`，
  并说明是否收到过内容。
- **`completion_tokens` 不再恒为 0**。上游只报 `usedInputTokens`，输出侧按收到的文本估算，
  源码里写明这是估计值、不是上游事实。报 0 会让 agent 的上下文记账只算输入。
- **`expires` 改为 0**。MusicBuddy 没有 refresh 端点，写未来时间会让宿主按 30s→30min 退避
  反复调一个永远返回 `undefined` 的续期。
- **音乐类模型（`category: "music"`）不再进 chat 列表**。`tme-standard` / `mureka_9.5` /
  `mureka_8` 走的是作歌端点，选中即报错。平台目录 15 条 / 10 个唯一 id，能聊天的是 7 个。
- **`costMultiplier` 统一转数字**。字符串会让宿主把 `rate` 当非法值丢掉，倍率胶囊变空。
- **`metrics` 按数组读**。平台返回的是 `[{label, value}]`，旧代码读 `metrics.contextWindow`
  永远是 undefined。

### Added
- `auth.checkin`：如实回 `inactive`（平台无独立签到端点，每日积分在登录时自动发放）。
- `auth.action`：卡片两个按钮，`points` 读消费明细、`invite` 开邀请页。
  消费明细字段为 `data.items[].{title, pointDelta, balanceAfter, occurredTime}`。
- `auth.import`：从文件导入账号，接受 `token<TAB>accountId` 行或 JSON 数组。
- `registry-entry.json`、`src/errors.mjs`（状态码 + code + message 三件齐全）、`CHANGELOG.md`、标准 MIT `LICENSE`。
- `scripts/contract-diff.mjs`：magpie 升级后比对内嵌插件契约有无变化。
- CI：单测 + 语法检查 + 模块可加载。

### Changed
- 模型条目同时写两套形状：config 路径读 `limit.context` / `limit.output`，
  `provider.models` 路径原样当 Model 用。1,048,576 的窗口与 `rate` 倍率现在能到模型列表。
- 积分报成钱包型窗口（`balance`，无 `used` / `limit`），不再画永远「剩余 100%」的假进度条。
  冻结积分单独一条窗口（它会在某时解冻，与余额不是同一笔钱）。
- `plan` 读 `/user/info` 的 `vipName`（实测「免费版」），不再是兜底字符串。
- `maxConcurrency` 2 → 8（站点账号行显示的额度）。
- 会话缓存的键锚在 `accountId + 会话 id` 上（旧键用 token 前缀 + 会话 id，重登后旧条目永不淘汰）；
  上限 500 条、30 分钟 TTL；重登时清掉该账号的 thread。
- 浏览器登录的清理在 Windows 用 `taskkill /T /F`：`child.kill()` 只结束启动器，
  Chromium 子进程会活下来占住 profile 目录。

### Removed
- 自持备份 `~/.cache/magpie/musicbuddy-auth-*.json`。那个目录属于 magpie（插件只读），
  且它在 `plugin-auth.json` 之外多留一份明文 token，退出登录清不掉。
- 未使用的导入与常量（`SESSION_TTL_MS`、`readBackup`、`P_POINTS_RULES`、`P_REFERRAL_OVERVIEW`）。

### Not verified
- 工具调用链路：上游接受客户端 `tools`，但不注入模型提示（实测传 `get_weather` 后模型
  仍只调服务端自己的工具）。插件声明 `tool_call: false`，不把服务端工具事件翻成 `tool_calls`。
- 附件通道：AG-UI 是否接受图片内容块未做探针。
- 超长会话下的缓存淘汰。

### 合并上游 main（0.1.1~0.1.3）

从上游吸收：
- **计费账本**：`recordBilling` / `billingSnapshot` / `chargedPointsOf`，从
  `musicbuddy.run_billing_summary` 事件读真实 `chargedPoints`，写进
  `usage.charged_points` 与 `billing_status`。账本挂 `globalThis` ——
  宿主可能在同一进程加载两份插件模块，模块级变量会分裂。
- **SSE 看门狗只认真实 data 帧续期**：纯心跳也会让 `read()` 返回，按字节续期的话，
  上游挂死但持续发心跳的流永远不会触发看门狗。
- **提前 break 时取消底层流**：不留半开连接，否则上游继续算、继续扣积分。
- **`checkin` 改为核实真实入账**：读消费流水找北京时间今天的「每日登录」GRANT，
  有就回 `done` 带真实数额，没有回 `captcha` 提示去官网登录一次。
- **并发会话去重**：同一会话的多条请求同时进来只建一个上游会话。
- 新常量 `P_POINTS_REWARD_RULES` / `P_POINTS_EXPIRATIONS` / `P_REFERRAL_BIND` /
  `CAMPAIGN_KEY` / `EXPIRED_CODES` / `isExpiredCode` / `SSE_BODY_IDLE_MS` /
  `THREAD_CACHE_TTL_MS` / `THREAD_CACHE_MAX`。
- 401 的账号头投诉正则宽化，中英文两种写法都认。
- 采用上游的官方 PNG 图标。

保留本分支（上游仍缺）：内容压成字符串、工具历史压进正文、无 sessionID 时按首条
消息哈希分会话、今日消耗进度条、厂商 family 分组、错误词表与脱敏、取消信号全链路、
`Retry-After`、非 chat 端点回 501、`expires: 0`、删除自持备份、scripts 与 CI。

## 0.1.0
- 首个可用版本：浏览器/粘贴登录、AG-UI 对话、模型目录、积分余额。
