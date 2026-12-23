# NOTICE

本仓库是 MusicBuddy（[musicbuddy.cn](https://www.musicbuddy.cn)，腾讯音乐的 AI 音乐创作平台）的 magpie 非官方插件，由上游 [`nircikt/magpie-musicbuddy`](https://github.com/nircikt/magpie-musicbuddy) 的本地分支演化而来，现在由组织 [`magpie-provider-Zey`](https://github.com/magpie-provider-Zey) 维护。

## 来源与许可

- 上游：`nircikt/magpie-musicbuddy`（MIT License，Copyright (c) 2026 nircikt，见 [`LICENSE`](LICENSE)）。
- 协议、端点、鉴权头、登录方式与积分机制来自对 MusicBuddy 前端 bundle 的逆向分析；与腾讯音乐 / MusicBuddy 没有任何隶属或合作关系。
- 本仓库在 0.1.4–0.1.5 期间合并了本地分支的契约合规、签到判重、自动签到与文档改动（见 `CHANGELOG.md`）。

## 与上游的差异（本地分支保留）

- 签到：`auth.checkin` 先查今日流水（按北京时间，翻页到早于今天为止），已签幂等跳过；未签时调 `POST /api/session/bootstrap` 代领 `DAILY_LOGIN` 积分，再查流水核实到账才回 `done`，未到账如实回 `captcha`。
- 模型列表：只列能聊天的 `text` / `lyrics` 类目，过滤 `category: "music"` 作歌模型；`limit.context` 写 1,048,576，输出上限 32,768；`rate` 用平台 `costMultiplier`；按账号同步目录，失败回退静态兜底。
- 会话：`threadId` 按 `accountId + sessionID`（缺 sessionID 时用首条用户消息哈希）缓存，TTL 30 分钟、上限 500 条。
- 错误与脱敏：错误码词表见 `src/errors.mjs`；`401` 按响应体区分「缺 `X-Account-Id`」与「登录失效」；`safety_revoke` 归 `audit_blocked`；日志与错误文案脱敏。
- 测试与脚本：`test.mjs`（69 项离线单测）、`scripts/check.mjs`、`scripts/contract-diff.mjs`、`scripts/version.mjs`。

## 商标

MusicBuddy、腾讯音乐是各自所有者的商标。本项目与腾讯音乐 / MusicBuddy 无关联。
