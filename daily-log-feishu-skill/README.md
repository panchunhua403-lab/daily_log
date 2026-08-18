# Daily Log Feishu Skill

一个面向 Codex 的中文个人成长日志 Skill：将学习、工作、项目与求职记录写入飞书多维表格，并支持手机飞书 Bot 快捷入表、日报/周报/月报和简历素材提炼。

## 安装

前置依赖：Node.js 与官方飞书 CLI `@larksuite/cli`。

```bash
npm install -g @larksuite/cli
npx skills add <owner>/daily-log-feishu-skill -g -y
```

安装后在 Codex 中输入 `/daily-log`，或说“帮我配置飞书并创建个人成长日志”。详细流程、权限边界和 Bot 消息格式见 [SKILL.md](SKILL.md)。

## 手机 Bot

复制 `references/daily-log-config.example.json` 到 Git 不跟踪的私有目录，填写 Base 与用户标识，然后运行：

```bash
node scripts/daily-log-bot.js --config /path/to/daily-log-config.json
```

Windows 隐藏自启动会建立长期后台消息通道。确认理解风险后运行：

```powershell
.\scripts\install-windows-startup.ps1 -ConfigPath C:\path\to\daily-log-config.json
```

## 隐私

仓库不包含 app secret、access token、个人 open_id、Base token 或本机绝对路径。凭据由 `lark-cli` 管理；真实配置不要提交 Git。

## License

MIT
