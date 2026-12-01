/**
 * YAML 数组（列表）编辑器
 * 支持读取 / 整块替换 nav.menu、social、widgets、wallpaper.src 等
 */
const fs = require('fs');
const path = require('path');
const CFG_PATH = path.join(__dirname, '..', '..', 'themes', 'firefly', '_config.yml');

/** 支持编辑的数组路径及其中文名 */
const ARRAYS = {
  'nav.menu': { label: '导航菜单', fields: ['name', 'icon', 'path'] },
  'social': { label: '社交链接', fields: ['name', 'icon', 'url'] },
  'profile.links': { label: '个人卡链接', fields: ['name', 'icon', 'url'] },
  'widgets': { label: '侧栏组件', fields: ['type', 'enable', 'position'] },
  'sidebar.left_components': { label: '左侧栏组件', fields: ['type', 'enable', 'position'] },
  'sidebar.right_components': { label: '右侧栏组件', fields: ['type', 'enable', 'position'] },
  'sidebar.mobile_bottom_components': { label: '手机底部组件', fields: ['type', 'enable', 'position'] },
  'wallpaper.src': { label: '壁纸列表', fields: ['desktop', 'mobile'] },
  'site.keywords': { label: '站点关键词', fields: ['value'] },
};

/**
 * 定位某个数组在文件中的起止行
 * 返回 {start, end, indent}   start 是数组首项行，end 是最后一个数组相关行
 */
function locateArray(lines, dottedPath) {
  const parts = dottedPath.split('.');
  const leaf = parts[parts.length - 1];
  const stack = [];
  let keyLine = -1;
  let keyIndent = 0;

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    if (!raw.trim() || /^\s*#/.test(raw)) continue;
    const m = raw.match(/^(\s*)([A-Za-z_@][\w\-]*):\s*(.*)$/);
    if (!m) continue;
    const indent = m[1].length;
    const key = m[2];
    while (stack.length && stack[stack.length - 1].indent >= indent) stack.pop();
    const full = [...stack.map(s => s.key), key].join('.');
    if (full === dottedPath) {
      keyLine = i;
      keyIndent = indent;
      break;
    }
    if (m[3].trim() === '') stack.push({ indent, key });
  }
  if (keyLine < 0) return null;

  // 从 keyLine 往下找数组项，直到缩进不再更深
  let start = -1;
  let end = keyLine;
  for (let i = keyLine + 1; i < lines.length; i++) {
    const raw = lines[i];
    if (!raw.trim()) { end = i; continue; }
    const ind = raw.match(/^(\s*)/)[1].length;
    if (ind <= keyIndent) break;
    if (/^\s*-\s/.test(raw) && start < 0) start = i;
    end = i;
  }
  if (start < 0) start = end + 1; // 空数组，插入位置
  return { keyLine, keyIndent, start, end };
}

/** 读取数组为对象列表 */
function readArray(dottedPath) {
  const lines = fs.readFileSync(CFG_PATH, 'utf8').split(/\r?\n/);
  const loc = locateArray(lines, dottedPath);
  if (!loc) return null;

  const meta = ARRAYS[dottedPath] || { fields: ['value'] };
  const ind = lines[loc.start] ? lines[loc.start].match(/^(\s*)/)[1].length : loc.keyIndent + 2;
  const items = [];

  if (loc.start <= loc.end && lines[loc.start] && /^\s*-\s/.test(lines[loc.start])) {
    let cur = null;
    for (let i = loc.start; i <= loc.end; i++) {
      const raw = lines[i];
      if (!raw || !raw.trim()) continue;
      const im = raw.match(/^(\s*)-\s+(.*)$/);
      if (im && im[1].length === ind) {
        cur = {};
        items.push(cur);
        const kv = im[2].match(/^([\w-]+):\s*(.*)$/);
        if (kv) cur[kv[1]] = strip(kv[2]);
        else cur.value = strip(im[2]);
        continue;
      }
      const kv = raw.match(/^\s*([\w-]+):\s*(.*)$/);
      if (kv && cur) cur[kv[1]] = strip(kv[2]);
    }
  }
  return { items, indent: ind, meta };
}

function strip(v) {
  return String(v).replace(/\s+#.*$/, '').replace(/^["']|["']$/g, '').trim();
}

/** 把对象列表写回数组位置 */
function writeArray(dottedPath, items) {
  const lines = fs.readFileSync(CFG_PATH, 'utf8').split(/\r?\n/);
  const loc = locateArray(lines, dottedPath);
  if (!loc) return { ok: false, reason: '未找到 ' + dottedPath };

  const ind = ' '.repeat(loc.keyIndent + 2);
  const sub = ' '.repeat(loc.keyIndent + 4);
  const meta = ARRAYS[dottedPath] || { fields: ['value'] };
  const isScalar = dottedPath === 'site.keywords';

  const body = [];
  for (const it of items) {
    if (isScalar) {
      body.push(`${ind}- ${JSON.stringify(String(it.value ?? ''))}`);
      continue;
    }
    const fields = meta.fields.filter(f => it[f] !== undefined && it[f] !== '');
    if (!fields.length) continue;
    // 第一项写在 - 后面，其余对齐
    fields.forEach((f, idx) => {
      const v = it[f];
      const rendered =
        typeof v === 'boolean' ? String(v)
        : typeof v === 'number' ? String(v)
        : JSON.stringify(String(v));
      body.push(idx === 0 ? `${ind}- ${f}: ${rendered}` : `${sub}${f}: ${rendered}`);
    });
  }

  // 替换 [start, end] 区间
  const before = lines.slice(0, loc.start);
  const after = lines.slice(loc.end + 1);
  const next = [...before, ...body, ...after];
  fs.writeFileSync(CFG_PATH, next.join('\n'), 'utf8');
  return { ok: true, count: items.length };
}

function listArrays() {
  const out = {};
  for (const [key, meta] of Object.entries(ARRAYS)) {
    const r = readArray(key);
    if (r) out[key] = { ...meta, items: r.items };
  }
  return out;
}

module.exports = { ARRAYS, readArray, writeArray, listArrays };
