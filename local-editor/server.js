/**
 * 本地博客快捷编辑器 —— 服务端
 *
 * 能力：
 *  - 列出 / 读取 / 保存 / 删除 source/_posts 下的文章
 *  - 新建文章（Hexo 格式 front-matter）
 *  - 读取与保存主题配置里的常用项（色相、壁纸、标题、开关）
 *  - 保存后按需自动构建 + 推送上线
 *
 * 仅监听 127.0.0.1，不对外暴露。
 */
const http = require('http');
const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const { exec } = require('child_process');
const url = require('url');

const ROOT = path.resolve(__dirname, '..');
const POSTS_DIR = path.join(ROOT, 'source', '_posts');
const THEME_CFG = path.join(ROOT, 'themes', 'firefly', '_config.yml');
const SITE_CFG = path.join(ROOT, '_config.yml');
const PORT = Number(process.env.PORT || 4111);

/* ---------------------------------------------------------------- utils */

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.avif': 'image/avif',
  '.woff2': 'font/woff2',
};

function json(res, code, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(code, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (c) => {
      data += c;
      if (data.length > 20 * 1024 * 1024) reject(new Error('body too large'));
    });
    req.on('end', () => resolve(data));
    req.on('error', reject);
  });
}

/** 只允许操作 _posts 下的 .md，防止路径穿越 */
function safePostPath(name) {
  const base = path.basename(name);
  if (!base.endsWith('.md')) throw new Error('只允许 .md 文件');
  const full = path.join(POSTS_DIR, base);
  if (path.dirname(full) !== POSTS_DIR) throw new Error('非法路径');
  return full;
}

const CN_NUM = '零一二三四五六七八九';

/** YYYY-MM-DD HH:mm:ss */
function now() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(
    d.getHours()
  )}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

/** 极简 front-matter 解析（只处理 Hexo 常用形态） */
function parseFrontMatter(text) {
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  if (!m) return { data: {}, content: text, raw: '' };
  const data = {};
  for (const line of m[1].split(/\r?\n/)) {
    const mm = line.match(/^([A-Za-z_][\w-]*)\s*:\s*(.*)$/);
    if (mm) {
      let v = mm[2].trim();
      if (
        (v.startsWith('"') && v.endsWith('"')) ||
        (v.startsWith("'") && v.endsWith("'"))
      ) {
        v = v.slice(1, -1);
      }
      data[mm[1]] = v;
    }
  }
  return { data, content: text.slice(m[0].length), raw: m[0] };
}

/* ---------------------------------------------------------------- 文章 */

async function listPosts() {
  await fsp.mkdir(POSTS_DIR, { recursive: true });
  const files = (await fsp.readdir(POSTS_DIR)).filter((f) => f.endsWith('.md'));
  const out = [];
  for (const f of files) {
    const full = path.join(POSTS_DIR, f);
    const st = await fsp.stat(full);
    const text = await fsp.readFile(full, 'utf8');
    const { data, content } = parseFrontMatter(text);
    out.push({
      file: f,
      title: data.title || f.replace(/\.md$/, ''),
      date: data.date || '',
      tags: data.tags ? data.tags.replace(/[\[\]]/g, '') : '',
      words: content.replace(/\s/g, '').length,
      mtime: st.mtimeMs,
      draft: String(data.draft) === 'true',
    });
  }
  out.sort((a, b) => String(b.date).localeCompare(String(a.date)) || b.mtime - a.mtime);
  return out;
}

async function savePost(file, { title, date, tags, content, draft }) {
  const full = safePostPath(file);
  const fm = [
    '---',
    `title: ${title || '未命名'}`,
    `date: ${date || now()}`,
    tags ? `tags: ${tags}` : 'tags:',
  ];
  if (draft) fm.push('draft: true');
  fm.push('---', '');
  await fsp.writeFile(full, fm.join('\n') + content.replace(/\r\n/g, '\n'), 'utf8');
}

async function createPost({ title }) {
  const slug =
    (title || 'untitled')
      .trim()
      .replace(/[\\/:*?"<>|]/g, '')
      .replace(/\s+/g, '-')
      .slice(0, 60) || 'untitled';
  let file = `${slug}.md`;
  let i = 2;
  while (fs.existsSync(path.join(POSTS_DIR, file))) {
    file = `${slug}-${i}.md`;
    i++;
  }
  await savePost(file, {
    title: title || '未命名',
    date: now(),
    tags: '',
    content: '\n',
  });
  return file;
}

/* ---------------------------------------------------------------- 配置 */

const CFG_KEYS = [
  { key: 'theme_color.hue', label: '主题色相（340 = 爱音粉）', type: 'number', group: '外观' },
  { key: 'wallpaper.mode', label: '壁纸模式', type: 'select', options: ['fullscreen', 'banner', 'overlay', 'none'], group: '外观' },
  { key: 'wallpaper.common.dim_opacity', label: '壁纸遮罩透明度', type: 'number', step: 0.01, group: '外观' },
  { key: 'home_text.title', label: '首页大标题', type: 'text', group: '首页' },
  { key: 'profile.name', label: '个人卡名字', type: 'text', group: '首页' },
  { key: 'profile.bio', label: '个人卡简介', type: 'text', group: '首页' },
  { key: 'nav.sticky', label: '导航栏固定顶部', type: 'bool', group: '交互' },
  { key: 'cards.border', label: '卡片边框', type: 'bool', group: '交互' },
  { key: 'effects.sakura.enable', label: '樱花特效', type: 'bool', group: '交互' },
];

function readScalar(text, dottedKey) {
  const parts = dottedKey.split('.');
  const leaf = parts[parts.length - 1];
  // 简易做法：找 "  leaf: value"，配合父级上下文缩进判断
  const lines = text.split(/\r?\n/);
  let stack = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line.trim() || line.trim().startsWith('#')) continue;
    const m = line.match(/^(\s*)([A-Za-z_][\w-]*)\s*:\s*(.*)$/);
    if (!m) continue;
    const indent = m[1].length;
    const key = m[2];
    const val = m[3];
    stack = stack.filter((s) => s.indent < indent);
    stack.push({ indent, key });
    const chain = stack.map((s) => s.key);
    if (chain.length === parts.length && chain.every((k, idx) => k === parts[idx])) {
      return { line: i, indent, value: val.replace(/\s+#.*$/, '').trim(), raw: val };
    }
  }
  return null;
}

function writeScalar(text, dottedKey, value) {
  const found = readScalar(text, dottedKey);
  if (!found) return null;
  const lines = text.split(/\r?\n/);
  let v = value;
  if (typeof v === 'string' && !/^["'].*["']$/.test(v)) v = `"${v}"`;
  lines[found.line] = `${' '.repeat(found.indent)}${dottedKey.split('.').pop()}: ${v}`;
  return lines.join('\n');
}

async function getConfig() {
  const text = await fsp.readFile(THEME_CFG, 'utf8');
  const items = CFG_KEYS.map((k) => {
    const f = readScalar(text, k.key);
    let val = f ? f.value : '';
    if (val === 'true' || val === 'false') val = val === 'true';
    else if (k.type === 'number') val = Number(val.replace(/"/g, ''));
    else val = val.replace(/^["']|["']$/g, '');
    return { ...k, value: val };
  });
  return { items };
}

async function saveConfig(patch) {
  let text = await fsp.readFile(THEME_CFG, 'utf8');
  const failed = [];
  for (const [k, v] of Object.entries(patch)) {
    const next = writeScalar(text, k, v);
    if (next === null) failed.push(k);
    else text = next;
  }
  await fsp.writeFile(THEME_CFG, text, 'utf8');
  return failed;
}

/* ---------------------------------------------------------------- 构建 */

let building = false;
let lastBuild = { ok: null, at: '', log: '' };

function run(cmd, cwd) {
  return new Promise((resolve) => {
    exec(cmd, { cwd, maxBuffer: 8 * 1024 * 1024, timeout: 10 * 60 * 1000 }, (err, stdout, stderr) => {
      resolve({ ok: !err, out: (stdout || '') + (stderr || '') });
    });
  });
}

async function buildAndPush() {
  if (building) return { ok: false, message: '正在构建中，请稍候' };
  building = true;
  const logs = [];
  try {
    logs.push((await run('npx hexo clean', ROOT)).out);
    const gen = await run('npx hexo generate', ROOT);
    logs.push(gen.out);
    if (!gen.ok) throw new Error('构建失败');
    const add = await run('git add -A', ROOT);
    logs.push(add.out);
    const commit = await run(
      `git -c i18n.commitEncoding=UTF-8 commit -m "editor: ${now()}" `,
      ROOT
    );
    logs.push(commit.out);
    const push = await run('git push origin main', ROOT);
    logs.push(push.out);
    if (!push.ok) throw new Error('推送失败（可能是网络或未配置凭据）');
    lastBuild = { ok: true, at: now(), log: logs.join('\n') };
    return { ok: true, message: '已构建并推送，Netlify 约 1–2 分钟后上线' };
  } catch (e) {
    lastBuild = { ok: false, at: now(), log: logs.join('\n') + '\n' + e.message };
    return { ok: false, message: e.message };
  } finally {
    building = false;
  }
}

/* ---------------------------------------------------------------- 路由 */

const server = http.createServer(async (req, res) => {
  const parsed = url.parse(req.url, true);
  const p = parsed.pathname;

  try {
    /* 静态：编辑器前端 */
    if (req.method === 'GET' && (p === '/' || p === '/index.html')) {
      const html = await fsp.readFile(path.join(__dirname, 'ui.html'));
      res.writeHead(200, { 'Content-Type': MIME['.html'], 'Cache-Control': 'no-store' });
      return res.end(html);
    }

    /* 前端依赖：vendor 目录（Toast UI / Prism） */
    if (req.method === 'GET' && p.startsWith('/vendor/')) {
      const rel = decodeURIComponent(p.slice('/vendor/'.length));
      const file = path.join(__dirname, 'vendor', path.basename(rel));
      if (fs.existsSync(file) && fs.statSync(file).isFile()) {
        const buf = await fsp.readFile(file);
        res.writeHead(200, {
          'Content-Type': MIME[path.extname(file)] || 'application/octet-stream',
          'Cache-Control': 'public, max-age=86400',
        });
        return res.end(buf);
      }
      return json(res, 404, { error: 'vendor not found' });
    }

    /* 图片预览：允许读 source/img 与主题 img */
    if (req.method === 'GET' && p.startsWith('/asset/')) {
      const rel = decodeURIComponent(p.slice('/asset/'.length));
      const cands = [
        path.join(ROOT, 'source', rel),
        path.join(ROOT, 'themes', 'firefly', 'source', rel),
      ];
      for (const c of cands) {
        if (fs.existsSync(c) && fs.statSync(c).isFile()) {
          const buf = await fsp.readFile(c);
          res.writeHead(200, { 'Content-Type': MIME[path.extname(c)] || 'application/octet-stream' });
          return res.end(buf);
        }
      }
      return json(res, 404, { error: 'not found' });
    }

    /* ---------- API ---------- */
    if (p === '/api/posts' && req.method === 'GET') {
      return json(res, 200, { posts: await listPosts() });
    }

    if (p === '/api/post' && req.method === 'GET') {
      const file = safePostPath(parsed.query.file || '');
      const text = await fsp.readFile(file, 'utf8');
      const { data, content } = parseFrontMatter(text);
      return json(res, 200, {
        file: path.basename(file),
        title: data.title || '',
        date: data.date || '',
        tags: (data.tags || '').replace(/[\[\]]/g, ''),
        draft: String(data.draft) === 'true',
        content,
      });
    }

    if (p === '/api/post' && req.method === 'POST') {
      const body = JSON.parse(await readBody(req) || '{}');
      if (body.action === 'create') {
        const file = await createPost(body);
        const out = { ok: true, file };
        if (body.publish) out.build = await buildAndPush();
        return json(res, 200, out);
      }
      if (body.action === 'save') {
        await savePost(body.file, body);
        const out = { ok: true };
        if (body.publish) out.build = await buildAndPush();
        return json(res, 200, out);
      }
      return json(res, 400, { error: 'unknown action' });
    }

    if (p === '/api/post' && req.method === 'DELETE') {
      const file = safePostPath(parsed.query.file || '');
      const backupDir = path.join(ROOT, 'backups', 'deleted');
      await fsp.mkdir(backupDir, { recursive: true });
      await fsp.copyFile(file, path.join(backupDir, `${Date.now()}-${path.basename(file)}`));
      await fsp.unlink(file);
      return json(res, 200, { ok: true, message: '已删除（已备份到 backups/deleted）' });
    }

    if (p === '/api/config' && req.method === 'GET') {
      return json(res, 200, await getConfig());
    }

    if (p === '/api/config' && req.method === 'POST') {
      const body = JSON.parse(await readBody(req) || '{}');
      const failed = await saveConfig(body.patch || {});
      const out = { ok: true, failed };
      if (body.publish) out.build = await buildAndPush();
      return json(res, 200, out);
    }

    if (p === '/api/build' && req.method === 'POST') {
      return json(res, 200, await buildAndPush());
    }

    if (p === '/api/status' && req.method === 'GET') {
      return json(res, 200, { building, lastBuild, root: ROOT });
    }

    return json(res, 404, { error: 'not found' });
  } catch (e) {
    return json(res, 500, { error: String(e.message || e) });
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log('');
  console.log('  博客本地编辑器已启动');
  console.log(`  http://127.0.0.1:${PORT}`);
  console.log('');
  console.log(`  仓库：${ROOT}`);
  console.log('  关闭此窗口即停止服务。');
  console.log('');
});
