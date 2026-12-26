<div align="center">

<img src="assets/icon.png" width="112" alt="MusicBuddy">

# MusicBuddy for magpie

### 把 MusicBuddy 的 AG-UI 对话翻译成 OpenAI 接口：浏览器/令牌登录、账号模型目录、积分余额与每日登录核对，自动签到静默代领。

[![version](https://img.shields.io/badge/version-0.2.0-111111)](CHANGELOG.md)
[![channel](https://img.shields.io/badge/channel-AG--UI-2f81f7)](#通道)
[![models](https://img.shields.io/badge/models-1M%20context-6ea8fe)](#模型目录)
[![license](https://img.shields.io/badge/license-MIT-111111)](LICENSE)

<sub>非官方 · 独立分支 · 基于 <code>nircikt/magpie-musicbuddy</code> · 维护 <a href="https://github.com/Zey0829">Zey0829</a></sub>

</div>

---

> 非官方插件，与腾讯音乐 / MusicBuddy 没有隶属或合作关系。
> 协议细节来自对 MusicBuddy 前端 bundle 的逆向分析，上游改版可能导致失效。

把 **MusicBuddy**（[musicbuddy.cn](https://www.musicbuddy.cn)，腾讯音乐的 AI 音乐创作平台）的对话能力接进 [magpie](https://usemagpie.ai)。MusicBuddy 网页端聊天走内部 AG-UI 协议；插件在 magpie 里注册 provider `musicbuddy`，把客户端发来的 OpenAI `chat/completions` 请求翻成 AG-UI，再把上游 SSE 翻回 OpenAI 流。接好之后，在能选 OpenAI 兼容 provider 的客户端里选 `musicbuddy` 下的模型就能开聊。

## 通道

- 入口基址 `https://www.musicbuddy.cn/openapi/musicbuddy`，AG-UI 接口在 `/api/agui` 下：模型目录 `GET /api/agui/models`、建会话 `POST /api/agui/sessions/create`、对话 `POST /api/agui/chat`、积分余额 `GET /api/points/current`、积分流水 `GET /api/points/consumptions`、用户信息 `GET /user/info`、会话引导 `POST /api/session/bootstrap`。
- 聊天只走 `chat/completions`。上游只认平台自己的工具目录，客户端 `tools` 会被静默丢弃（实测传 `get_weather` 回 `NO_TOOL`）；插件默认开启**提示词工具桥接**：把 `tools` 清单写成 `<client_tools>` 块放进第一条用户消息，模型按约定回复 `<client_tool_call>{"name","arguments"}</client_tool_call>`，流式与非流式都解析回标准 OpenAI `tool_calls`（`finish_reason: "tool_calls"`）；`role: "tool"` 结果与 assistant `tool_calls` 历史改写成 `<client_tool_result>` / `<client_tool_call>` 文本喂回模型。发往上游的 `tools` 固定为空数组。
- 请求头带 MusicBuddy 网页端同款参数：`tme-header-token`、`X-MusicBuddy-Client-Version`、`tme-header-herf`、`tme-source-platform`、`Origin`、`Referer` 与随机 trace。
- 会话：平台靠 `threadId` 维持上下文，每次只取最后一条消息。`threadId` 按 `accountId + sessionID` 缓存（宿主没给 `sessionID` 时用首条用户消息哈希），TTL 30 分钟、上限 500 条；同一会话并发请求只建一个上游会话。
- 响应回显：流式与非流式都把 `model` 归一为请求的公开模型 id（传旧别名或上游 raw id 也归一到规范公开 id）；SSE 逐行跨 chunk 保留 LF/CRLF 与空行，结尾补 `data: [DONE]`。
- 流式超时：body 空闲看门狗 `SSE_BODY_IDLE_MS` 只认真实 data 帧续期，心跳不续期；上游没发 `RUN_FINISHED` 就断流时发错误帧而不是伪装成 `stop`。

## 模型目录

登录后 `provider.models` 调 `GET /api/agui/models`，按账号拉目录；未登录或拉取失败回退到静态兜底（`deepseek-v4.1-flash-1214`）。平台目录 15 条、10 个唯一 id，同一个 id 会同时挂在 `text` 和 `lyrics` 类目下；按 id 去重后能聊天的是 **7 个**（10 减 3 个 `category: "music"` 作歌模型）。实测上下文窗口 1,048,576 tokens，模型卡 `limit.context` 按标准写 1,000,000（前端显示 `1M`）；输出上限 32,768；倍率来自平台 `costMultiplier`（显示为 `0.1x` 等）。

| 公开 id | 上游 id（`api.id`） | 显示名 | 厂商 | 上下文 | 输出上限 | 倍率 |
|---|---|---|---|---|---|---|
| `deepseek-v4.1-flash-1214` | `ds-v4.1-flash-official` | DeepSeek V4.1 Flash 1214 | DeepSeek | 1,000,000（实测 1,048,576，`1M`） | 32,768 | 0.1x |
| `glm-5.3` | `glm-5.3` | GLM-5.3 | 智谱 | 1,000,000（实测 1,048,576，`1M`） | 32,768 | 0.6x |
| `glm-5.3-flash` | `tokenhub-glm-5.3-flash-conversation` | GLM-5.3 Flash | 智谱 | 1,000,000（实测 1,048,576，`1M`） | 32,768 | 0.12x |
| `kimi-k3.1-pro` | `tokenhub-kimi-k3.1-pro` | Kimi K3.1 Pro | 月之暗面 | 1,000,000（实测 1,048,576，`1M`） | 32,768 | 1.86x |
| `kimi-k2.8-preview` | `kimi-k2.8-preview` | Kimi K2.8 Preview | 月之暗面 | 1,000,000（实测 1,048,576，`1M`） | 32,768 | 0.9x |
| `versea` | `versea` | 词海 versea | 腾讯音乐 | 1,000,000（实测 1,048,576，`1M`） | 32,768 | 0.1x |
| `wenqu` | `wenqu` | 文曲 wenqu | 腾讯音乐 | 1,000,000（实测 1,048,576，`1M`） | 32,768 | 0.1x |

- 公开 id 与上游 raw id 分离：公开 id 是干净 slug（无 `tokenhub-` 前缀、无 `-conversation` 后缀），上游 raw id 放在 `api.id`，发请求前映射回 raw id；显示名含公开 id 的字母数字串，前端不再把 raw id 当小字追加。旧 id（`ds-v4.1-flash-official`、`tokenhub-kimi-k3.1-pro`、`tokenhub-glm-5.3-flash-conversation`）留作请求别名，照常可用并归一到规范公开 id。
- 模型 id 与分类以服务端下发为准；目录里出现没见过的上游模型时，公开 id 按规则去掉 `tokenhub-` 前缀与 `-conversation` 后缀，显示名自动补上公开 id 字母数字串。过滤器只排除 `category: "music"` 的作歌模型。
- 模型会输出思考过程：流式走 `reasoning_content` 增量，非流式 `message.reasoning_content`；能力位声明 `reasoning: true`（`variants` 留空，上游不接客户端思考档）。工具调用走提示词桥接（默认开），能力位声明 `toolcall: true` / `tool_call: true`。模型卡不带类目标签（「文本/歌词」徽章已去掉）。
- 上游报错（非 2xx / 业务错误 / 流内 `RUN_ERROR`）带 `x-magpie-error-model` 头与 `error.model` 字段（发往上游的 raw 模型 id），非 2xx 消息里也带 `model_id=`。
- `limit.context` / `limit.output` 同时写两套形状，config 路径与 `provider.models` 路径都能读到窗口和倍率；`>= 1,000,000` 的窗口按标准写 1,000,000，`< 1M` 保留真实值并带 `K` tag。
- 每次调用的输入 token 基线约 26,100（平台在服务端注入自己的系统提示，与消息长度无关）；宿主看到的 `prompt_tokens` 偏大属于正常。

## 登录与续期

`magpie plugin login musicbuddy` 提供两种方式：

1. **浏览器登录（自动抓 token）**：插件在系统临时目录建一次性 profile，启动本机 Chromium 内核浏览器打开 `musicbuddy.cn`，通过 CDP 读 `localStorage` 里的 `musicBuddyHeaderToken`（回退 `tme-header-token`），调 `GET /user/info` 校验通过后交给宿主，并关闭窗口、清理临时 profile。找浏览器的顺序：系统默认 Chromium 内核 → 注册表 App Paths → 常见安装目录。
2. **粘贴访问令牌**：登录 `musicbuddy.cn` 后 F12 → Application → Local Storage，复制 `musicBuddyHeaderToken` 粘贴；插件去掉 `Bearer ` 前缀后校验。

两个键都要：`musicBuddyHeaderToken`（访问 token）与 `musicBuddyHeaderToken:account`（JSON，里面有 `accountId`）。只给 token 时 `/user/info` 照样 200，但 AG-UI 与积分接口一律 401，提示 `X-Account-Id 必须为正整数`——这属于 `missing_account_id`（`invalid_request`），不是登录失效，重登不解决。

- 手机号 + 验证码走不通：`sendByPhoneVerify` 强制要求腾讯滑块 `ticket` / `randstr`。要手机号登录就走浏览器登录。
- 业务码 `090001` / `100007` / `040003` 或 HTTP 401 判为登录失效；401 按响应体区分缺账号头与 token 过期。
- 没有 refresh 端点：`auth.refresh` 不发请求，`expires` 写 0；失效后重新登录。重登时清掉该账号的会话缓存。

## 额度与签到

- 额度卡：主窗口是进度条「今日消耗 X / Y · 剩余 N%」（分母 = 当前余额 + 今日已消耗，每日赠送的 1000 分不计入分母）；积分余额单独一条窗口；冻结积分单独一条窗口；拿不到今日消耗时只显示余额，不编分母。卡片两个按钮：消费明细（`points/action`）与邀请页。
- 每日积分：`DAILY_LOGIN` 1000 分/天、`FIRST_LOGIN` 10000 分/30 天，由服务端按规则发放。
- 自动签到 `auth.checkin`：先按北京时间查今日流水（翻页到出现早于今天的流水为止，上限 3 页；入账 0 分也算已签，按 `found` 标记而非金额判断）；已签幂等跳过；未签时调 `POST /api/session/bootstrap`（App/网页启动时调的同一接口）触发发放，再查流水实证到账才回 `done`，仍未到账如实回 `captcha`，不虚报。未登录 / 登录失效回 `inactive`，拉流水失败回 `failed`。

## 插件选项与并发

| 选项 / 字段 | 位置 | 默认 | 说明 |
|---|---|---|---|
| `session-header` | `auth.options`（布尔开关） | `true` | 打开后每个请求带 `x-musicbuddy-session-id`，让同一会话复用上游 thread；关掉便于对比上游的缓存与计费行为 |
| `maxConcurrency` | `package.json` 的 `magpie` | `8` | 并发上限 |
| （常量）`TIMEOUT_MS` | `index.mjs` | `180000` | 对话请求超时（毫秒）；`auth.options` 只收布尔开关，超时放常量 |
| （常量）`LOGIN_TIMEOUT_MS` | `index.mjs` | `300000` | 浏览器登录等待上限（毫秒） |

## 安装与测试

```powershell
magpie plugin add github:magpie-provider-Zey/magpie-musicbuddy
magpie plugin login musicbuddy
magpie provider on musicbuddy
magpie provider test musicbuddy
magpie quota musicbuddy --json
```

- `magpie provider on musicbuddy` 是必做的一步，漏了会 404；做过 `plugin off/on` 或重启 magpie 之后要再跑一次。
- 离线测试（不联网、不需要账号）：

```bash
node --test test.mjs
node scripts/check.mjs
node scripts/version.mjs check
```

- 单测覆盖：凭据解析与旧账号兼容、`X-Account-Id` 透传、401 分流、AG-UI 转换、SSE 翻译、看门狗、模型目录过滤与窗口、签到分支（已签 / 翻页 / 0 分 / bootstrap / captcha / inactive）、取消信号、错误脱敏、计费账本。

## 目录结构

```text
index.mjs              插件入口：config、provider.models、chat.headers、auth.{methods,loader,usage,action,checkin,refresh,import}
src/constants.mjs      端点、请求头、客户端版本、静态兜底模型、内嵌图标
src/credential.mjs     凭据解析、账号记录、鉴权头、业务响应分类
src/agui.mjs           OpenAI → AG-UI 转换、AG-UI SSE 解析、流式/非流式翻译、模型目录
src/daily-usage.mjs    今日消耗、每日登录核对、进度窗口
src/errors.mjs         错误词表、脱敏、错误响应与 SSE 错误帧
src/browser-login.mjs  隔离 Chromium 浏览器登录
scripts/               check.mjs、contract-diff.mjs、version.mjs、extract-contract.py
test.mjs               离线单测
assets/icon.png        插件图标（512×512 PNG，与 package.json 内嵌图标同源）
```

## 已知限制

- 只实现了 `chat/completions` 的纯文本对话：`attachments` 被上游忽略，`message.content` 必须是非空字符串；不支持图片、文件与音乐生成。工具调用靠提示词桥接（模型照 `<client_tool_call>` 约定输出文本再解析，不是上游原生函数调用），模型不听指令时不会产出 `tool_calls`。
- 上游不校验 `X-MusicBuddy-Client-Version`，常量仍与前端保持一致。
- `points/current` 字段靠多字段回退（`availablePoints` / `balance` / `totalPoints`）；没有总量字段时只显示剩余积分。
- 手机号 + 验证码登录要过腾讯滑块，只能走浏览器登录；没有 refresh 端点，失效只能重登。
- `threadId` 缓存在进程内，重启后重建；两个不同对话首条用户消息完全一样时会撞到同一个 thread（有意的取舍）。
- 浏览器登录要求本机有 Chromium 内核浏览器，找不到会直接报错。

## 许可与来源

MIT，见 [`LICENSE`](LICENSE) 与 [`NOTICE.md`](NOTICE.md)。上游 `nircikt/magpie-musicbuddy`；与腾讯音乐 / MusicBuddy 无关联。
