// 统一自检：提交前跑这一个。
//
//   node scripts/check.mjs            静态 + 单测
//   node scripts/check.mjs --smoke    再加真机冒烟（需要登录态）
//
// 退出码 0 = 全过。任何一项失败即 exit 1，不吞。
import { execFileSync } from "node:child_process"
import { readFileSync, readdirSync, statSync } from "node:fs"
import { join, dirname, extname } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"

const root = join(dirname(fileURLToPath(import.meta.url)), "..")
const withSmoke = process.argv.includes("--smoke")
const fails = []
const ok = (name, extra = "") => console.log(`PASS  ${name}${extra ? "  " + extra : ""}`)
const bad = (name, why) => { console.log(`FAIL  ${name}  ${why}`); fails.push(name) }

function run(name, cmd, args) {
  try {
    execFileSync(cmd, args, { cwd: root, stdio: "pipe", encoding: "utf8" })
    ok(name)
    return true
  } catch (e) {
    bad(name, String(e?.stdout ?? "").slice(-400) || String(e?.message ?? e))
    return false
  }
}

// ── 1. 语法 ────────────────────────────────────────────────────────────────
function walk(dir, out = []) {
  for (const n of readdirSync(dir)) {
    if (n === "node_modules" || n === ".git" || n === ".code") continue
    const p = join(dir, n)
    if (statSync(p).isDirectory()) walk(p, out)
    else if (extname(p) === ".mjs") out.push(p)
  }
  return out
}
for (const f of walk(root)) {
  try { execFileSync(process.execPath, ["--check", f], { cwd: root, stdio: "pipe" }) }
  catch (e) { bad(`语法 ${f.replace(root + "\\", "")}`, String(e?.stderr ?? e).slice(0, 200)) }
}
if (!fails.length) ok("语法（全部 .mjs）")

// ── 2. 单测 ────────────────────────────────────────────────────────────────
run("单测", process.execPath, ["--test", "test.mjs"])

// ── 3. 文件里不许有裸 NUL（曾经因为用它做 key 分隔符，把 index.mjs 变成二进制文件）──
{
  const dirty = []
  for (const f of walk(root)) {
    if (readFileSync(f).includes(0)) dirty.push(f.replace(root + "\\", ""))
  }
  dirty.length ? bad("无裸 NUL 字节", dirty.join(", ")) : ok("无裸 NUL 字节")
}

// ── 4. 错误 code 必须来自冻结词表 ──────────────────────────────────────────
{
  const vocab = new Set([
    "sign_in_required", "session_expired", "audit_blocked", "invalid_request",
    "model_not_found", "concurrency_conflict", "rate_limited", "upstream_unavailable",
    "upstream_timeout", "upstream_error", "internal_error", "not_implemented",
  ])
  const src = readFileSync(join(root, "src", "errors.mjs"), "utf8")
  const used = [...src.matchAll(/(?:signInRequired|sessionExpired|missingAccount|invalidRequest|modelNotFound|rateLimited|upstreamUnavailable|upstreamTimeout|upstreamError|internalError|notImplemented|auditBlocked):\s*"([^"]+)"/g)]
    .map((m) => m[1])
  const extra = [...new Set(used.filter((c) => !vocab.has(c)))]
  extra.length ? bad("错误码都在词表内", extra.join(", ")) : ok("错误码都在词表内", `${used.length} 个`)
}

// ── 5. 模型命名标准：显示名含公开 id 字母数字串、无厂商前缀、公开 id / api.id / 旧别名分离 ──
{
  try {
    const C = await import(pathToFileURL(join(root, "src", "constants.mjs")).href)
    const key = (s) => String(s ?? "").toLowerCase().replace(/[^a-z0-9]/g, "")
    const problems = []
    for (const [id, name] of Object.entries(C.MODEL_NAMES)) {
      if (!key(name).includes(key(id))) problems.push(`${id} 显示名不含公开 id 字母数字串: ${name}`)
      if (/tokenhub-|-conversation/i.test(name)) problems.push(`${id} 显示名带厂商/渠道前缀: ${name}`)
      if (/tokenhub-|-conversation/i.test(id)) problems.push(`${id} 公开 id 带渠道前后缀`)
    }
    for (const [pub, raw] of Object.entries(C.UPSTREAM_ID_BY_PUBLIC_ID)) {
      if (!C.MODEL_NAMES[pub]) problems.push(`${pub} 缺显示名`)
      if (C.upstreamIdOf(pub) !== raw) problems.push(`${pub} 未映射到 raw id ${raw}`)
      if (C.publicIdOf(raw) !== pub) problems.push(`${raw} 未解析回公开 id ${pub}`)
    }
    for (const [alias, pub] of Object.entries(C.PUBLIC_ID_BY_ALIAS)) {
      if (alias === pub) problems.push(`别名 ${alias} 与公开 id 相同`)
    }
    for (const [id, m] of Object.entries(C.staticModels())) {
      if (!m.api?.id) problems.push(`${id} 缺 api.id`)
      if (m.api?.id !== C.UPSTREAM_ID_BY_PUBLIC_ID[id]) problems.push(`${id} api.id 不是上游 raw id`)
      if (m.limit?.context !== C.CONTEXT_LIMIT_DISPLAY) problems.push(`${id} limit.context 未按 1,000,000 归一: ${m.limit?.context}`)
    }
    problems.length ? bad("模型命名标准", problems.join("; ")) : ok("模型命名标准", `${Object.keys(C.MODEL_NAMES).length} 个模型`)
  } catch (e) {
    bad("模型命名标准", String(e?.message ?? e))
  }
}

// ── 6. 契约快照存在 ────────────────────────────────────────────────────────
{
  const snap = join(root, ".code", "contract", "snapshot.txt")
  try {
    const n = readFileSync(snap, "utf8").split("\n").length
    ok("契约基线存在", `${n} 行（node scripts/contract-diff.mjs 可比对）`)
  } catch {
    console.log("SKIP  契约基线未建（首次运行 node scripts/contract-diff.mjs）")
  }
}

// ── 7. 真机冒烟（可选）─────────────────────────────────────────────────────
if (withSmoke) run("真机冒烟", process.execPath, [join(root, ".code", "smoke.mjs")])

console.log(fails.length ? `\n失败 ${fails.length} 项` : "\n全部通过")
process.exit(fails.length ? 1 : 0)
