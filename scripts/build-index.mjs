#!/usr/bin/env node
/**
 * 扫描 papers/*.txt，生成 papers/index.json
 * 只读每份报纸的报头（第一个空行之前的「键：值」），不解析正文。
 *
 * 用法：node scripts/build-index.mjs
 */
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dir = join(root, 'papers');

const KEYS = {
  标题: 'title', 题目: 'title',
  引题: 'kicker', 眉题: 'kicker',
  副题: 'deck', 副标题: 'deck', 导语: 'deck',
  记者: 'author', 作者: 'author',
  日期: 'date', 期号: 'issue',
  天气: 'weather', 值日: 'duty', 农历: 'lunar',
  倒计时: 'countdown', 数据: 'stats', 栏目: 'section',
};

const files = (await readdir(dir))
  .filter((f) => /^\d{4}-\d{2}-\d{2}\.txt$/.test(f))
  .sort();

const issues = [];

for (const file of files) {
  const text = await readFile(join(dir, file), 'utf8');
  const head = [];
  for (const line of text.replace(/\r\n?/g, '\n').split('\n')) {
    if (!line.trim()) break;
    head.push(line.trim());
  }

  const meta = {};
  for (const line of head) {
    const m = /^([^：:]{2,6})[：:]\s*(.+)$/.exec(line);
    if (!m) continue;
    const key = KEYS[m[1].trim()];
    if (key) meta[key] = m[2].trim();
  }

  const date = meta.date || file.slice(0, 10);
  issues.push({
    date,
    file,
    issue: meta.issue || '',
    title: meta.title || '无题',
    kicker: meta.kicker || '',
    deck: meta.deck || '',
    author: meta.author || '',
    section: meta.section || '头版',
  });
}

issues.sort((a, b) => (a.date < b.date ? 1 : -1));

const out = {
  updated: new Date().toISOString(),
  count: issues.length,
  issues,
};

await writeFile(join(dir, 'index.json'), JSON.stringify(out, null, 2) + '\n', 'utf8');
console.log(`index.json 已更新：${issues.length} 期`);
