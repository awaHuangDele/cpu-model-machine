// 一键校验：跑控制表自检并与存档结果比对，同时检查关键文件是否齐全。
// 本地与 CI 共用。用法：node tools/verify.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const runner = path.join(root, 'tools', '控制表自检.mjs');

const raw = execFileSync(process.execPath, [runner], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
const got = JSON.parse(raw);
const saved = JSON.parse(fs.readFileSync(path.join(root, 'tools', '控制表自检结果.json'), 'utf8'));

assert.equal(got.status, 'PASS', '自检状态不是 PASS');
assert.equal(got.assertions, saved.assertions, `断言数与存档不一致：本次 ${got.assertions}，存档 ${saved.assertions}`);

const required = [
  'README.md',
  'LICENSE',
  'CONTRIBUTING.md',
  'proteus/模型机_最终.pdsprj',
  'proteus/模型机_原理图.pdf',
  'docs/01_组长任务_设计与联调.md',
  'docs/02_组员任务_接线.md',
  'docs/03_组长任务_合并与整机验收.md',
  'docs/04_验收后勘误与踩坑记录.md',
  'docs/实训报告_带移位模型机.pdf',
  'tools/控制表自检.mjs',
  'tools/控制表自检结果.json',
];
for (const f of required) {
  assert.ok(fs.existsSync(path.join(root, f)), `缺少文件：${f}`);
}

// 公开材料里不应出现学号
const report = fs.readFileSync(path.join(root, 'README.md'), 'utf8');
assert.ok(!/2025\d{8}/.test(report), 'README 中出现疑似学号');

console.log(
  `PASS  断言 ${got.assertions} 条 | 控制状态 ${got.controlCells} 种 | ` +
  `算术用例 ${got.arithmeticCases} | 移位 ${got.shiftCases} | 文件齐全`
);
