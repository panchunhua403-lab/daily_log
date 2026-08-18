---
name: daily-log
description: "个人学习与工作日志：把用户当天做过、学过、遇到的问题、成果和下一步整理后写入飞书多维表格，支持手机飞书 Bot 快捷入表、日报、周报、月报和简历素材提炼；当用户说‘记录今天’、‘记一下学习/工作内容’、‘今日复盘’、‘生成周报/月报’、‘整理最近成果’、要求手机 Bot 记录或输入 /daily-log 时使用。"
---

# 每日学习与工作记录

将零散叙述整理成可长期检索的个人成长数据库。飞书多维表格是主数据源；未完成飞书配置时，先生成结构化预览，不假装已经写入。

## 安全与前置规则

- 先读取官方内置规则：`lark-cli skills read lark-shared` 和 `lark-cli skills read lark-base`。
- Windows PowerShell 若阻止 `lark-cli.ps1`，使用 `lark-cli.cmd`；下文的 `lark-cli` 均可等价替换。
- 默认使用 `--as user`。不得输出 app secret、access token 或其他凭据。
- 用户表达“记录、保存、写入”即授权新增这一条日志；建库、改字段、批量回填等额外写入必须先展示方案并确认。
- 任何写入前先确认目标 Base、表和字段。先 `--dry-run`；执行后必须以 `ok:true` 和返回的 record 为成功依据。
- 不自动删除、覆盖或批量修改旧日志。高风险命令只有在用户明确确认后才追加 `--yes`。

## 首次配置

1. 运行 `lark-cli doctor`、`lark-cli auth status --json --verify` 检查配置与登录态。
2. 未初始化时，遵循 `lark-shared` 的 split-flow 配置/授权流程；生成授权二维码并等待用户下一轮确认。不要在展示链接的同一轮阻塞轮询。
3. 用户给了 Base URL 时：
   `lark-cli base +url-resolve --url "<URL>" --as user`
4. 用户只有标题时：
   `lark-cli base +title-resolve --title "个人成长日志" --as user`
5. 没有现成 Base 时，先展示 [references/schema.md](references/schema.md) 的字段方案；用户确认后创建：

```powershell
lark-cli base +base-create --name "个人成长日志" --table-name "每日记录" --time-zone Asia/Shanghai --fields '<schema-json>' --as user --dry-run
```

6. 创建或定位后记录真实 `base_token` 与 `table_id`。不把完整 URL、wiki token 或 workspace token 当 `base_token`。

## 记录一条日志

### 1. 从自然语言提取

尽量从用户原话自动整理，不对缺失信息进行连环追问。结构为：

- 日期：默认 Asia/Shanghai 当天；用户明确指定则服从。
- 类型：学习、工作、项目、求职、生活复盘，可多选。
- 主题：一句话概括当天最重要的事。
- 内容：保留事实，按“做了什么—如何做—结果”整理。
- 成果/证据：数字、产物、链接、代码、文档、实验结果；没有就留空，不编造。
- 学到的：新知识、方法或认知变化。
- 问题与解决：问题、尝试和当前结论。
- 技能标签：如 Python、AI Agent、光学、数据分析、沟通。
- 时长：只有用户提供或可直接合计时填写。
- 能量/满意度：只有用户明确表达时填写，不擅自评分。
- 明日行动：改写成最多 3 个可执行动作。
- 简历候选：仅当存在具体行动和结果证据时标记为 true。

如果用户只给一句短记录，生成最小可用条目后直接展示预览；只追问会实质改变记录的关键歧义。

### 2. 写入前校验

```powershell
lark-cli base +field-list --base-token <base_token> --table-id <table_id> --as user
```

字段名、类型和选项以真实返回为准。只写实际存在的可写字段；公式、lookup、创建时间、更新时间等只读字段不写。select 值必须使用已有选项。

### 3. 先预览再新增

构造顶层字段映射，不包 `fields`：

```powershell
lark-cli base +record-upsert --base-token <base_token> --table-id <table_id> --json '<field-map-json>' --as user --dry-run
```

向用户展示结构化预览。若用户本轮明确说“记录/保存/写入”，校验无误后执行同一命令（去掉 `--dry-run`）；否则询问是否写入。没有 `--record-id` 表示新增，不会按日期自动去重。

同一天已有日志时默认新增，避免覆盖。只有用户明确说“补充/更新今天那条”时，先筛选当天记录并让用户确认目标 `record_id`，再带 `--record-id` 更新。

### 4. 本地备份

飞书写入成功后，在当前工作区维护 `个人日志/YYYY/MM/YYYY-MM-DD.md`。若目录不在可写工作区，先征得用户同意或只返回 Markdown 内容。追加时包含飞书 `record_id`，避免重复备份；不得覆盖用户已有正文。

推荐格式：

```markdown
## HH:mm · 主题
- 类型：
- 做了什么：
- 成果/证据：
- 学到的：
- 问题与解决：
- 明日行动：
- 标签：
- 飞书记录：record_id
```

## 日报、周报与月报

先按日期下推筛选并导出必要字段：

```powershell
lark-cli base +record-list --base-token <base_token> --table-id <table_id> --field-id 日期 --field-id 主题 --field-id 内容 --field-id 成果与证据 --field-id 学到的 --field-id 明日行动 --field-id 技能标签 --filter-json '<date-filter-json>' --output ./daily-log.ndjson --minimal-stdout --as user
```

遵循 `lark-base` 的数据分析 SOP。基于完整范围（`has_more=false`）输出：

1. 完成事项与可验证成果；
2. 学习主题与能力增长；
3. 重复出现的问题或阻塞；
4. 时间/精力分布（仅在数据足够时）；
5. 下一周期 3 个优先行动；
6. 可用于简历、面试或作品集的素材。

不以字数或记录条数冒充产出；区分“做过”“完成”“产生结果”。

## 手机飞书 Bot

用户要求从手机给 Bot 发消息自动入表时，读取 [references/mobile-bot.md](references/mobile-bot.md)，使用 `scripts/daily-log-bot.js`。先确认 Bot/user 身份、`im.message.receive_v1` 事件连接和 Base 配置，再配置常驻服务。必须限制 `owner_open_id`、仅接收单聊文字并按 `message_id` 去重。明确说明本机方案只有电脑开机联网时有效。

## 简历素材提炼

只选择有事实证据的记录，整理为“动作 + 方法/工具 + 对象/规模 + 结果”。缺少量化结果时标注“待补证据”，不可杜撰数字。可将候选素材交给 `/asu` 或 `/resume` 继续制作简历。

## 异常处理

- `missing_scope`：保持原身份，按 `lark-shared` 最小 scope 流程恢复授权后重试。
- 资源 ACL 不足：请资源所有者授权；不要静默切 bot。
- `ok` 不为 true：视为失败，不写本地“成功”标记。
- 网络或 CLI 暂时不可用：输出可复制的结构化预览并保存本地备份（若获授权），说明尚未同步飞书。
- 字段不匹配：展示缺失/冲突字段及迁移方案，确认后再改表结构。

## 完成时反馈

简短报告：日期和主题、飞书写入是否成功、`record_id`、本地备份路径、待补证据或下一步。不得声称未执行的同步已经完成。
