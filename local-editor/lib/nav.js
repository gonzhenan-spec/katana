/**
 * 导航站数据读写
 * 数据文件：source/_data/nav.yml
 */
const fs = require('fs');
const path = require('path');

const NAV_PATH = path.join(__dirname, '..', '..', 'source', '_data', 'nav.yml');

/* ---------------------------------------------------------- 解析 */

function parse(text) {
  const lines = text.split(/\r?\n/);
  const stages = [];
  let curStage = null;
  let curItem = null;
  let curTags = null;
  let inTags = false;

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    if (!raw.trim() || /^\s*#/.test(raw)) continue;
    const indent = raw.match(/^(\s*)/)[1].length;
    const t = raw.trim();

    // stage 开始： - id: xxx
    if (/^-\s+id:/.test(t) && indent <= 2) {
      curStage = { id: val(t.replace(/^-\s*id:\s*/, '')), name: '', desc: '', icon: '', items: [] };
      stages.push(curStage);
      curItem = null;
      inTags = false;
      continue;
    }

    // item 开始： - name: xxx （在 items 下，缩进 >= 6）
    if (/^-\s+name:/.test(t) && indent >= 6 && curStage) {
      curItem = { name: val(t.replace(/^-\s*name:\s*/, '')), url: '', tags: [], role: '', when: '', skip: '', weight: 1 };
      curStage.items.push(curItem);
      curTags = curItem.tags;
      inTags = false;
      continue;
    }

    const kv = t.match(/^([a-z_]+):\s*(.*)$/);
    if (!kv) continue;
    const k = kv[1];
    const v = kv[2];

    // 内部数组：tags: [a, b]
    if (k === 'tags') {
      if (v.startsWith('[')) {
        const arr = v.replace(/^\[|\]$/g, '').split(',').map(s => s.trim()).filter(Boolean);
        if (curItem) curItem.tags = arr;
        curTags = curItem ? curItem.tags : null;
        inTags = false;
      } else {
        inTags = true;
        if (curItem) curItem.tags = [];
        curTags = curItem ? curItem.tags : null;
      }
      continue;
    }

    if (inTags && /^\s*-\s/.test(t)) {
      if (curTags) curTags.push(t.replace(/^-\s*/, '').trim());
      continue;
    }
    inTags = false;

    // items: 是数组占位，不要当普通字段覆盖
    if (k === 'items' && !v.trim()) continue;

    if (curItem && indent >= 6) {
      if (k === 'weight') curItem.weight = Number(v) || 1;
      else curItem[k] = val(v);
    } else if (curStage && indent >= 2) {
      if (k === 'items') continue;  // 保护数组
      curStage[k] = val(v);
    }
  }
  return stages;
}

function val(s) {
  return s.replace(/\s+#.*$/, '').replace(/^["']|["']$/g, '').trim();
}

/* ---------------------------------------------------------- 生成 */

function render(stages) {
  const out = [];
  out.push('# 导航站数据');
  out.push('# 结构：流程（stage）→ 项目（items）');
  out.push('# 每个项目写明：在流程里解决哪一步、什么时候用、什么时候别用');
  out.push('');
  out.push('stages:');

  for (const s of stages) {
    out.push(`  - id: ${s.id}`);
    out.push(`    name: ${JSON.stringify(s.name)}`);
    out.push(`    desc: ${JSON.stringify(s.desc || '')}`);
    out.push(`    icon: ${JSON.stringify(s.icon || '')}`);
    out.push('    items:');
    for (const it of s.items) {
      out.push(`      - name: ${JSON.stringify(it.name)}`);
      out.push(`        url: ${JSON.stringify(it.url)}`);
      out.push(`        tags: [${(it.tags || []).join(', ')}]`);
      out.push(`        role: ${JSON.stringify(it.role || '')}`);
      out.push(`        when: ${JSON.stringify(it.when || '')}`);
      out.push(`        skip: ${JSON.stringify(it.skip || '')}`);
      out.push(`        weight: ${it.weight || 1}`);
    }
    out.push('');
  }
  return out.join('\n');
}

/* ---------------------------------------------------------- 读写 */

function load() {
  if (!fs.existsSync(NAV_PATH)) return [];
  return parse(fs.readFileSync(NAV_PATH, 'utf8'));
}

function save(stages) {
  fs.mkdirSync(path.dirname(NAV_PATH), { recursive: true });
  fs.writeFileSync(NAV_PATH, render(stages), 'utf8');
  return { ok: true, stages: stages.length, items: stages.reduce((n, s) => n + s.items.length, 0) };
}

module.exports = { load, save, NAV_PATH };
