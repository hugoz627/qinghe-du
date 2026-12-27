// 推送前自检：公开仓库不得含密钥、真实 appid、本机路径、个人邮箱。
import { execFileSync } from 'node:child_process';

const git = (...a) => execFileSync('git', a, { encoding: 'utf8', maxBuffer: 1 << 28 });
const problems = [];

// 1) 所有提交的作者/提交者邮箱必须是 noreply
const idents = git('log', '--all', '--format=%an <%ae>%n%cn <%ce>').split('\n').filter(Boolean);
for (const id of new Set(idents)) if (!/@users\.noreply\.github\.com>$/.test(id) && !/<noreply@github\.com>$/.test(id)) problems.push(`提交身份不是 noreply：${id}`);
// 2) 提交信息里不得有 Co-authored-by 真实邮箱
const msgs = git('log', '--all', '--format=%B');
for (const m of msgs.matchAll(/Co-authored-by:.*<([^>]+)>/gi)) if (!/noreply/.test(m[1])) problems.push(`Co-authored-by 含非 noreply 邮箱：${m[1]}`);

const rules = [
  ['邮箱地址', /[A-Za-z0-9._%+-]+@(?!users\.noreply\.github\.com|noreply\.github\.com)[A-Za-z0-9-]+\.[A-Za-z]{2,}/g, (s) => /@(types|vitest|playwright|esbuild|rollup|vite)\b/.test(s) || s.includes('@2x')],
  ['微信 appid', /\bwx[0-9a-f]{16}\b/g],
  ['GitHub 令牌', /\bgh[pousr]_[A-Za-z0-9]{20,}\b/g],
  ['私钥', /-----BEGIN [A-Z ]*PRIVATE KEY-----/g],
  ['云密钥', /\bAKIA[0-9A-Z]{16}\b/g],
  ['本机路径', /(?:[A-Za-z]:\\(?:Users|Windows)\\[^\s"']+|\/(?:Users|home)\/[A-Za-z0-9._-]+\/)/g],
];
const files = git('ls-files').split('\n').filter((f) => f && !/package-lock\.json$|\.png$|\.jpg$|lunarTable\.ts$/.test(f) && f !== 'scripts/scan.mjs');
const { readFileSync } = await import('node:fs');
for (const f of files) {
  let text;
  try { text = readFileSync(f, 'utf8'); } catch { continue; }
  for (const [name, re, skip] of rules) {
    for (const m of text.matchAll(re)) { if (skip && skip(m[0])) continue; problems.push(`${f}：疑似${name}：${m[0].slice(0, 60)}`); }
  }
}
if (problems.length) { console.error('扫描发现问题：\n' + problems.join('\n')); process.exit(1); }
console.log(`扫描通过：${files.length} 个文件、全部提交作者均为 noreply。`);
