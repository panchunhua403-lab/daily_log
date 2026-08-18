# 手机飞书 Bot 记录协议

服务脚本：`scripts/daily-log-bot.js`。它监听 `im.message.receive_v1`，仅接受配置中 `owner_open_id` 发给 Bot 的单聊文字，使用 `message_id` 去重，再以 user 身份写入已配置的 Base。

先复制 `references/daily-log-config.example.json` 到用户选择的私有工作目录并填写真实 ID/token。不要把填写后的配置提交 Git。

## 手机发送格式

最简格式：

```text
记录：今天学习了 Python 数据清洗 2 小时，完成缺失值处理练习。
```

完整格式使用换行或 `|` 分隔：

```text
记录：主题=完成 RAG 检索实验 | 类型=学习,项目 | 内容=实现向量检索并完成测试 | 成果=测试 20 条样本 | 标签=AI,Python | 时长=2 | 明日=补充评测 | 简历候选=是
```

支持字段：日期、主题、类型、内容、成果/成果与证据、学到/学到的、问题/问题与解决、标签/技能标签、时长、满意度、明日/明日行动、简历候选。

发送 `帮助` 可查看格式。未以“记录：”“日志：”或 `/daily-log` 开头的消息不会入表。

## 运行边界

- 这是 Windows 本机长连接服务；电脑需开机联网，Windows 用户需保持可运行计划任务的状态。
- Bot 只接收 owner 单聊，避免群聊或他人消息污染个人日志。
- 凭据由 lark-cli 的 Windows 凭据存储管理，脚本和配置文件不保存 secret/token。
- 若需电脑关机时仍可用，将同一事件处理器迁移到云服务器或函数平台，并重新设计安全的凭据存储。
- Windows 用户只有在明确接受长期后台消息通道风险后，才运行 `scripts/install-windows-startup.ps1 -ConfigPath <绝对路径>`；使用 `-Remove` 删除自启动项。
