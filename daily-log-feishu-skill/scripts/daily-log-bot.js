const fs = require("fs");
const path = require("path");
const readline = require("readline");
const { spawn, spawnSync } = require("child_process");

function arg(name, fallback) {
  const i = process.argv.indexOf(name);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
}

const configPath = path.resolve(arg("--config", "daily-log-config.json"));
const config = JSON.parse(fs.readFileSync(configPath, "utf8"));
const workDir = path.dirname(configPath);
const statePath = path.join(workDir, ".daily-log-bot-state.json");
const logPath = path.join(workDir, "daily-log-bot.log");
function resolveCli() {
  if (config.cli_path) return config.cli_path;
  if (process.env.LARK_CLI_PATH) return process.env.LARK_CLI_PATH;
  const finder = process.platform === "win32" ? "where.exe" : "which";
  for (const candidate of process.platform === "win32" ? ["lark-cli.exe", "lark-cli.cmd"] : ["lark-cli"]) {
    const found = spawnSync(finder, [candidate], { encoding: "utf8", windowsHide: true });
    const first = found.stdout?.split(/\r?\n/).find(Boolean);
    if (found.status === 0 && first) return first.trim();
  }
  throw new Error("找不到 lark-cli；请安装 @larksuite/cli，或在配置中设置 cli_path");
}

const cli = resolveCli();
const allowedSender = config.owner_open_id;

if (!allowedSender) throw new Error("daily-log-config.json 缺少 owner_open_id");

function log(message) {
  fs.appendFileSync(logPath, `${new Date().toISOString()} ${message}\n`, "utf8");
}

function loadSeen() {
  try { return new Set(JSON.parse(fs.readFileSync(statePath, "utf8")).message_ids || []); }
  catch { return new Set(); }
}

const seen = loadSeen();
function remember(id) {
  seen.add(id);
  const ids = Array.from(seen).slice(-1000);
  fs.writeFileSync(statePath, JSON.stringify({ message_ids: ids }, null, 2), "utf8");
}

function shanghaiDate(ms, explicit) {
  if (explicit && /^\d{4}-\d{2}-\d{2}$/.test(explicit)) return `${explicit} 12:00`;
  const parts = new Intl.DateTimeFormat("zh-CN", {
    timeZone: "Asia/Shanghai", year: "numeric", month: "2-digit", day: "2-digit"
  }).formatToParts(new Date(Number(ms) || Date.now()));
  const get = (type) => parts.find((p) => p.type === type).value;
  return `${get("year")}-${get("month")}-${get("day")} 12:00`;
}

function cleanPrefix(text) {
  return text.trim().replace(/^\/?(?:记录|日志|daily-log)\s*[：:]?\s*/i, "").trim();
}

function parsePairs(text) {
  const pairs = {};
  for (const part of text.split(/\n|\|/)) {
    const m = part.trim().match(/^([^：:=]{1,12})[：:=]\s*(.+)$/);
    if (m) pairs[m[1].trim()] = m[2].trim();
  }
  return pairs;
}

function csv(value) {
  return value ? value.split(/[,，、]/).map((x) => x.trim()).filter(Boolean) : [];
}

function inferTypes(text, explicit) {
  const allowed = ["学习", "工作", "项目", "求职", "生活复盘"];
  if (explicit) return csv(explicit).filter((x) => allowed.includes(x));
  const found = allowed.filter((x) => text.includes(x));
  return found.length ? found : ["学习"];
}

function inferTags(text, explicit) {
  const allowed = ["Python", "AI", "AI Agent", "大模型", "数据分析", "光学", "实验", "论文", "英语", "沟通", "项目管理"];
  if (explicit) return csv(explicit).filter((x) => allowed.includes(x));
  const lower = text.toLowerCase();
  return allowed.filter((tag) => lower.includes(tag.toLowerCase()));
}

function parseLog(event) {
  const raw = cleanPrefix(event.content || "");
  const pairs = parsePairs(raw);
  const subject = pairs["主题"] || raw.split(/[。！？!?\n|]/)[0].trim().slice(0, 40) || "手机快捷记录";
  const body = pairs["内容"] || raw;
  const hoursMatch = raw.match(/(?:时长[：:= ]*|投入)(\d+(?:\.\d+)?)\s*(?:小时|h)?/i) || raw.match(/(\d+(?:\.\d+)?)\s*小时/);
  const ratingMatch = raw.match(/(?:满意度|评分)[：:= ]*([1-5])/);
  const explicitDate = (pairs["日期"] || "").match(/\d{4}-\d{2}-\d{2}/)?.[0];
  const fields = {
    "日期": shanghaiDate(event.create_time, explicitDate),
    "主题": subject,
    "类型": inferTypes(raw, pairs["类型"]),
    "内容": body,
    "简历候选": /简历候选[：:= ]*(?:是|true|1)/i.test(raw),
  };
  const optional = [
    ["成果与证据", pairs["成果"] || pairs["成果与证据"]],
    ["学到的", pairs["学到"] || pairs["学到的"]],
    ["问题与解决", pairs["问题"] || pairs["问题与解决"]],
    ["明日行动", pairs["明日"] || pairs["明日行动"]],
  ];
  for (const [key, value] of optional) if (value) fields[key] = value;
  const tags = inferTags(raw, pairs["标签"] || pairs["技能标签"]);
  if (tags.length) fields["技能标签"] = tags;
  if (hoursMatch) fields["时长小时"] = Number(hoursMatch[1]);
  if (ratingMatch) fields["满意度"] = Number(ratingMatch[1]);
  return fields;
}

function runCli(args) {
  return spawnSync(cli, args, { cwd: workDir, encoding: "utf8", windowsHide: true });
}

function reply(event, text) {
  const result = runCli(["im", "+messages-reply", "--message-id", event.message_id, "--text", text,
    "--idempotency-key", `reply-${event.message_id}`.slice(0, 50), "--as", "bot"]);
  if (result.status !== 0) log(`reply_failed message_id=${event.message_id} ${result.stderr || result.stdout}`);
}

function processEvent(event) {
  if (!event.message_id || seen.has(event.message_id)) return;
  if (event.sender_id !== allowedSender || event.sender_type !== "user" || event.chat_type !== "p2p") return;
  if (event.message_type !== "text") {
    reply(event, "目前只支持文字记录，请发送：记录：今天完成了……");
    remember(event.message_id);
    return;
  }
  const content = (event.content || "").trim();
  if (/^\/?(?:帮助|help)$/i.test(content)) {
    reply(event, "发送“记录：内容”即可入表。详细格式：记录：主题=… | 类型=学习,项目 | 内容=… | 成果=… | 标签=AI,Python | 时长=2 | 明日=…");
    remember(event.message_id);
    return;
  }
  if (!/^\/?(?:记录|日志|daily-log)\b|^\/?(?:记录|日志)[：:]/i.test(content)) return;

  const fields = parseLog(event);
  const result = runCli(["base", "+record-upsert", "--base-token", config.base_token,
    "--table-id", config.table_id, "--json", JSON.stringify(fields), "--as", "user"]);
  if (result.status === 0) {
    const payload = JSON.parse(result.stdout);
    if (payload.ok === true) {
      remember(event.message_id);
      const recordId = payload.data?.record?.record_id
        || payload.data?.record?.id
        || payload.data?.record_id
        || payload.data?.id
        || payload.data?.records?.[0]?.record_id
        || payload.data?.records?.[0]?.id
        || "已生成";
      reply(event, `✅ 已写入个人成长日志\n主题：${fields["主题"]}\n记录：${recordId}`);
      log(`written message_id=${event.message_id} record_id=${recordId}`);
      return;
    }
  }
  log(`write_failed message_id=${event.message_id} ${result.stderr || result.stdout}`);
  reply(event, "❌ 写入失败，电脑端服务日志已记录错误，请稍后重试。");
}

log("service_start");
const consumer = spawn(cli, ["event", "consume", "im.message.receive_v1", "--as", "bot"], {
  cwd: workDir, windowsHide: true, stdio: ["pipe", "pipe", "pipe"]
});
readline.createInterface({ input: consumer.stdout }).on("line", (line) => {
  try { processEvent(JSON.parse(line)); }
  catch (error) { log(`event_error ${error.stack || error}`); }
});
consumer.stderr.on("data", (data) => log(`event ${String(data).trim()}`));
consumer.on("exit", (code) => { log(`service_exit code=${code}`); process.exit(code || 1); });
