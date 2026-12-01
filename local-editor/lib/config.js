/**
 * Firefly 主题配置解析器
 * 把 YAML 解析成可编辑的扁平结构，并支持写回
 */
const fs = require('fs');
const path = require('path');

const CFG_PATH = path.join(__dirname, '..', '..', 'themes', 'firefly', '_config.yml');

/* ---------------------------------------------------------- 中文标签 */

const LABELS = {
  'theme_color.hue': ['主题色相', '0-360，340 是千早爱音粉'],
  'theme_color.fixed': ['锁定主题色', '用户不能自行切换'],
  'theme_color.default_mode': ['默认明暗', 'light / dark / system'],
  'nav.sticky': ['导航栏固定顶部', '滚动时吸顶'],
  'nav.transparent': ['导航栏透明', ''],
  'nav.title': ['站名', '导航栏显示的文字'],
  'nav.logo.value': ['导航 Logo 图片', '例如 /img/avatar.jpg'],
  'nav.logo.alt': ['Logo 替代文字', ''],
  'page_width': ['页面宽度', '单位 rem，88 较舒展'],
  'cards.border': ['卡片边框', ''],
  'cards.follow_theme_hue': ['卡片跟随主题色', ''],
  'favicon.favicon_16': ['16×16 图标', ''],
  'favicon.favicon_32': ['32×32 图标', ''],
  'favicon.apple_touch_icon': ['Apple 触控图标', ''],
  'post.show_cover': ['文章显示封面', ''],
  'post.default_index_img': ['默认封面图', '文章没封面时用这张'],
  'post_list_layout.default_mode': ['列表布局', 'list 列表 / grid 网格'],
  'post_list_layout.mobile_default_mode': ['手机布局', 'list / grid'],
  'post_list_layout.date_format': ['日期格式', ''],
  'post_list_layout.show_tags': ['列表显示标签', ''],
  'post_list_layout.show_category': ['列表显示分类', ''],
  'post_list_layout.show_reading_time': ['列表显示阅读时长', ''],
  'post_list_layout.column_width': ['网格列宽', '单位 px'],
  'logo.url': ['站点 Logo', ''],
  'logo.icon': ['Logo 图标', 'emoji 或图标名'],
  'home_text.title': ['首页大标题', ''],
  'home_text.subtitle': ['首页副标题', ''],
  'home_text.typewriter.enable': ['打字机效果', '副标题逐字打出'],
  'home_text.typewriter.speed': ['打字速度', '毫秒/字'],
  'home_text.typewriter.pause_time': ['打字停留', '毫秒'],
  'license.name': ['版权协议', ''],
  'license.url': ['协议链接', ''],
  'site.title': ['站点标题', ''],
  'site.subtitle': ['站点副标题', ''],
  'site.site_url': ['站点 URL', ''],
  'site.description': ['站点描述', 'SEO 用'],
  'site.lang': ['站点语言', ''],
  'site.site_start_date': ['建站日期', 'YYYY-MM-DD'],
  'site.timezone': ['时区', ''],
  'site.show_last_modified': ['显示最后修改时间', ''],
  'site.outdated_threshold': ['过期提示天数', ''],
  'site.pagination.posts_per_page': ['每页文章数', ''],
  'analytics.busuanzi': ['不蒜子统计', '访客计数'],
  'profile.avatar': ['头像图片', '例如 /img/avatar.jpg'],
  'profile.name': ['个人卡名字', ''],
  'profile.bio': ['个人卡简介', ''],
  'wallpaper.mode': ['壁纸模式', 'fullscreen 全屏 / banner 横幅 / overlay / none'],
  'wallpaper.switchable': ['允许切换壁纸', ''],
  'wallpaper.dim_opacity': ['壁纸遮罩', '0-1，越小越清晰'],
  'wallpaper.enable_carousel': ['壁纸轮播', ''],
  'wallpaper.banner_switch_interval': ['轮播间隔', '毫秒'],
  'wallpaper.show_scroll_down': ['显示下滑提示', ''],
  'wallpaper.scroll_down_text': ['下滑提示文字', ''],
  'wallpaper.common.dim_opacity': ['壁纸遮罩（通用）', '0-1'],
  'wallpaper.common.home_text.enable': ['首页显示文字', ''],
  'wallpaper.common.home_text.title': ['壁纸上的大标题', ''],
  'wallpaper.common.home_text.title_size': ['大标题字号', '如 5.2rem'],
  'wallpaper.common.home_text.subtitle_size': ['副标题字号', '如 1.35rem'],
  'wallpaper.common.navbar.transparent_mode': ['导航透明模式', 'full / semi / none'],
  'wallpaper.common.navbar.enable_blur': ['导航毛玻璃', ''],
  'wallpaper.common.navbar.blur': ['毛玻璃强度', 'px'],
  'wallpaper.common.waves.enable.desktop': ['桌面波浪效果', ''],
  'wallpaper.common.waves.enable.mobile': ['手机波浪效果', ''],
  'comments.enable': ['开启评论', ''],
  'pjax.enable': ['无刷新加载', '页面切换不整页刷新'],
  'music.enable': ['音乐播放器', ''],
  'music.mode': ['播放器模式', 'meting 在线 / local 本地'],
  'music.meting.server': ['音乐服务源', ''],
  'music.meting.type': ['音乐平台', 'playlist / song'],
  'music.meting.id': ['歌单 ID', ''],
  'music.volume': ['音量', '0-1'],
  'sidebar.enable': ['启用侧栏', ''],
  'sidebar.position': ['侧栏位置', 'left / right / both'],
  'sidebar.tablet_sidebar': ['平板侧栏位置', ''],
  'sidebar.show_both_sidebars_on_post': ['文章页显示双侧栏', ''],
  'effects.sakura.enable': ['樱花特效', ''],
  'effects.sakura.switchable': ['允许关闭樱花', ''],
  'effects.sakura.num': ['樱花数量', ''],
  'pio.enable': ['看板娘', ''],
  'pio.model': ['看板娘模型', ''],
  'code.word_wrap': ['代码自动换行', ''],
  'code.line_number': ['代码显示行号', ''],
  'search.enable': ['站内搜索', ''],
  'font.enable': ['自定义字体', ''],
  'fancybox': ['图片灯箱', '点击图片放大'],
  'math.enable': ['数学公式', ''],
  'mermaid.enable': ['流程图', ''],
};

/* ---------------------------------------------------------- 解析 */

function parseText(text) {
  const lines = text.split(/\r?\n/);
  const out = [];

  // 逐行维护路径栈
  const stack = []; // [{indent, key}]

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    if (!raw.trim()) continue;
    if (/^\s*#/.test(raw)) continue;

    // 列表项
    const li = raw.match(/^(\s*)-\s+(.*)$/);
    if (li) {
      const indent = li[1].length;
      // 找最近的 section 父级
      let parent = null;
      for (let k = stack.length - 1; k >= 0; k--) {
        if (stack[k].indent < indent) { parent = stack[k]; break; }
      }
      if (!parent) continue;
      const fullPath = [...stack.filter(s => s.indent < indent).map(s => s.key)].join('.');
      out.push({
        path: fullPath,
        value: li[2].replace(/\s+#.*$/, '').trim(),
        type: 'list-item',
        indent,
        line: i,
        key: parent.key,
      });
      continue;
    }

    const m = raw.match(/^(\s*)([A-Za-z_@][\w\-]*):\s*(.*)$/);
    if (!m) continue;
    const indent = m[1].length;
    const key = m[2];
    const val = m[3].replace(/\s+#.*$/, '').trim();

    // 弹出同级或更深的栈
    while (stack.length && stack[stack.length - 1].indent >= indent) stack.pop();
    const parentPath = stack.map(s => s.key);
    const fullPath = [...parentPath, key].join('.');

    let type = 'text';
    let value = val;

    if (val === '') {
      type = 'section';
      value = '';
    } else if (val === 'true' || val === 'false') {
      type = 'bool';
      value = val === 'true';
    } else if (/^-?\d+(\.\d+)?$/.test(val)) {
      type = 'number';
      value = Number(val);
    } else if (val === '[]') {
      type = 'empty-list';
      value = '';
    } else if (val === '{}') {
      type = 'empty-map';
      value = '';
    } else {
      value = val.replace(/^["']|["']$/g, '');
    }

    out.push({ path: fullPath, value, type, indent, line: i, key });

    if (type === 'section') stack.push({ indent, key });
  }

  return out;
}

/* ---------------------------------------------------------- 分组 */

function groupItems(items) {
  const groups = {};
  for (const it of items) {
    if (it.type === 'section' || it.type === 'empty-list' || it.type === 'empty-map') continue;

    const top = it.path.split('.')[0];
    const label = LABELS[it.path];
    if (!label) continue; // 只暴露有中文标签的项，避免一堆无意义字段

    (groups[top] ||= []).push({
      path: it.path,
      label: label[0],
      hint: label[1] || '',
      type: it.type === 'empty-list' || it.type === 'empty-map' ? 'text' : it.type,
      value: it.value,
    });
  }
  return groups;
}

function load() {
  const text = fs.readFileSync(CFG_PATH, 'utf8');
  const items = parseText(text);
  return { items, groups: groupItems(items) };
}

/* ---------------------------------------------------------- 写回 */

function setValue(dottedPath, newValue) {
  let text = fs.readFileSync(CFG_PATH, 'utf8');
  const items = parseText(text);
  const target = items.find(x => x.path === dottedPath && x.type !== 'list-item');
  if (!target) return { ok: false, reason: '未找到配置项 ' + dottedPath };

  const lines = text.split(/\r?\n/);
  const indent = ' '.repeat(target.indent);
  let v = newValue;
  if (typeof v === 'boolean') v = v ? 'true' : 'false';
  else if (typeof v === 'number') v = String(v);
  else v = `"${String(v).replace(/"/g, '\\"')}"`;

  lines[target.line] = `${indent}${target.key}: ${v}`;
  text = lines.join('\n');
  fs.writeFileSync(CFG_PATH, text, 'utf8');
  return { ok: true };
}

function setMany(patch) {
  const failed = [];
  for (const [k, v] of Object.entries(patch)) {
    const r = setValue(k, v);
    if (!r.ok) failed.push(k);
  }
  return failed;
}

/* ---------------------------------------------------------- 图片库 */

function listImages() {
  const roots = [
    path.join(__dirname, '..', '..', 'source', 'img'),
    path.join(__dirname, '..', '..', 'themes', 'firefly', 'source', 'img'),
  ];
  const out = [];
  const walk = (dir, prefix) => {
    if (!fs.existsSync(dir)) return;
    for (const name of fs.readdirSync(dir)) {
      const full = path.join(dir, name);
      const st = fs.statSync(full);
      if (st.isDirectory()) walk(full, prefix + '/' + name);
      else if (/\.(png|jpe?g|webp|avif|gif|svg)$/i.test(name)) {
        out.push({
          url: prefix + '/' + name,
          name,
          size: st.size,
          dir,
        });
      }
    }
  };
  walk(roots[0], '/img');
  walk(roots[1], '/img');
  // 去重
  const seen = new Set();
  return out.filter(x => (seen.has(x.url) ? false : (seen.add(x.url), true)))
    .sort((a, b) => a.url.localeCompare(b.url));
}

module.exports = { load, setValue, setMany, listImages, parseText, CFG_PATH };
