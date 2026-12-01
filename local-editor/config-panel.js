/* ============================================================
   配置面板：全站可视化控制台
   ============================================================ */

const CFG_ORDER = [
  ['theme_color', '主题配色', '🎨'],
  ['wallpaper', '壁纸与首页', '🖼️'],
  ['home_text', '首页文字', '✍️'],
  ['profile', '个人资料卡', '👤'],
  ['logo', '站点标识', '🏷️'],
  ['favicon', '浏览器图标', '📌'],
  ['nav', '导航栏', '🧭'],
  ['site', '站点信息', '🌐'],
  ['post', '文章页', '📄'],
  ['post_list_layout', '文章列表', '📋'],
  ['cards', '卡片样式', '🃏'],
  ['page_width', '页面宽度', '📐'],
  ['sidebar', '侧栏组件', '📚'],
  ['widgets', '组件开关（旧版）', '🧩'],
  ['music', '音乐播放器', '🎵'],
  ['effects', '特效', '✨'],
  ['comments', '评论', '💬'],
  ['pjax', '无刷新加载', '⚡'],
  ['search', '站内搜索', '🔍'],
  ['code', '代码块', '💻'],
  ['license', '版权协议', '©️'],
  ['analytics', '统计', '📊'],
  ['font', '字体', '🔤'],
  ['math', '数学公式', '∑'],
  ['mermaid', '流程图', '🔀'],
  ['fancybox', '图片灯箱', '🔎'],
];

const ARRAY_ORDER = [
  ['nav.menu', '导航菜单项'],
  ['social', '社交链接'],
  ['profile.links', '个人卡链接'],
  ['sidebar.left_components', '左侧栏组件'],
  ['sidebar.right_components', '右侧栏组件'],
  ['sidebar.mobile_bottom_components', '手机底部组件'],
  ['wallpaper.src', '壁纸列表'],
  ['site.keywords', '站点关键词'],
];

const IMAGE_FIELDS = new Set([
  'profile.avatar', 'nav.logo.value', 'logo.url',
  'favicon.favicon_16', 'favicon.favicon_32', 'favicon.apple_touch_icon',
  'post.default_index_img',
]);

let cfgData = { groups: {}, arrays: {}, images: [] };
let cfgDirty = {};

/* ------------------------------------------------ 加载 */

async function loadConfig(){
  const [cfg, arr, imgs] = await Promise.all([
    api('/api/config'),
    api('/api/arrays'),
    api('/api/images'),
  ]);
  cfgData.groups = cfg.groups || {};
  cfgData.arrays = arr.arrays || {};
  cfgData.images = imgs.images || [];
  cfgDirty = {};
  renderConfig();
}

/* ------------------------------------------------ 渲染 */

function renderConfig(){
  const pane = $('configPane');
  let html = '<div class="cfg-toolbar">' +
    '<input id="cfgSearch" placeholder="搜索配置项…" />' +
    '<span class="cfg-dirty" id="cfgDirty"></span>' +
    '<button class="btn primary" id="btnCfgPublish">保存并上线</button>' +
    '</div>';

  // ---- 标量配置 ----
  html += '<div id="cfgScalarWrap">';
  for (const [key, title, icon] of CFG_ORDER){
    const items = cfgData.groups[key];
    if (!items || !items.length) continue;
    html += `<section class="cfg-card" data-group="${key}">
      <header><span class="ic">${icon}</span><h3>${title}</h3><span class="cnt">${items.length}</span></header>
      <div class="cfg-body">`;
    for (const it of items){
      html += renderField(it);
    }
    html += '</div></section>';
  }
  html += '</div>';

  // ---- 数组配置 ----
  html += '<div id="cfgArrayWrap">';
  for (const [name, title] of ARRAY_ORDER){
    const a = cfgData.arrays[name];
    if (!a) continue;
    html += `<section class="cfg-card" data-array="${name}">
      <header><span class="ic">≡</span><h3>${title}</h3><span class="cnt">${a.items.length}</span>
        <button class="mini-add" data-add="${name}">+ 添加</button>
      </header>
      <div class="arr-body" data-array-body="${name}">`;
    a.items.forEach((item, idx) => {
      html += renderArrayRow(name, item, idx, a.fields);
    });
    html += `</div></section>`;
  }
  html += '</div>';

  pane.innerHTML = html;
  bindConfigEvents();
}

function renderField(it){
  const id = 'f_' + it.path.replace(/\W/g, '_');
  const val = cfgDirty[it.path] !== undefined ? cfgDirty[it.path] : it.value;
  const hint = it.hint ? `<span class="hint">${escapeHtml(it.hint)}</span>` : '';
  let ctrl = '';

  if (it.type === 'bool'){
    ctrl = `<label class="switch"><input type="checkbox" id="${id}" data-key="${it.path}" ${val ? 'checked' : ''}><span class="slider"></span></label>`;
  } else if (IMAGE_FIELDS.has(it.path)){
    ctrl = `<div class="img-pick">
        <input type="text" id="${id}" data-key="${it.path}" value="${escapeHtml(String(val))}" />
        <button class="pick-btn" data-pick="${it.path}">选择</button>
        <img class="thumb" src="${escapeHtml(String(val))}" onerror="this.style.opacity=.15" />
      </div>`;
  } else if (it.type === 'number'){
    ctrl = `<input type="number" step="any" id="${id}" data-key="${it.path}" value="${escapeHtml(String(val))}">`;
  } else {
    const long = String(val).length > 42 || /description|bio|content/i.test(it.path);
    ctrl = long
      ? `<textarea id="${id}" data-key="${it.path}" rows="2">${escapeHtml(String(val))}</textarea>`
      : `<input type="text" id="${id}" data-key="${it.path}" value="${escapeHtml(String(val))}">`;
  }

  return `<div class="cfg-row" data-search="${escapeHtml((it.label + ' ' + it.path + ' ' + it.hint).toLowerCase())}">
    <div class="lab"><span>${escapeHtml(it.label)}</span>${hint}</div>
    <div class="ctl">${ctrl}</div>
  </div>`;
}

function renderArrayRow(name, item, idx, fields){
  const cells = fields.map(f => {
    const v = item[f] ?? '';
    return `<label class="arr-cell"><span>${f}</span>
      <input type="text" data-arr="${name}" data-idx="${idx}" data-field="${f}" value="${escapeHtml(String(v))}"></label>`;
  }).join('');
  return `<div class="arr-row" data-idx="${idx}">
    ${cells}
    <div class="arr-ops">
      <button class="op" data-moveup="${name}" data-idx="${idx}" title="上移">↑</button>
      <button class="op" data-movedn="${name}" data-idx="${idx}" title="下移">↓</button>
      <button class="op del" data-del="${name}" data-idx="${idx}" title="删除">✕</button>
    </div>
  </div>`;
}

/* ------------------------------------------------ 事件 */

function bindConfigEvents(){
  // 标量改动
  document.querySelectorAll('#configPane [data-key]').forEach(el => {
    const handler = () => {
      const k = el.dataset.key;
      if (el.type === 'checkbox') cfgDirty[k] = el.checked;
      else if (el.type === 'number') cfgDirty[k] = Number(el.value);
      else cfgDirty[k] = el.value;
      // 图片缩略图实时更新
      if (IMAGE_FIELDS.has(k)){
        const img = el.parentElement.querySelector('.thumb');
        if (img) img.src = el.value;
      }
      markDirty();
    };
    el.addEventListener(el.tagName === 'TEXTAREA' ? 'input' : 'change', handler);
    if (el.type === 'text' || el.type === 'number') el.addEventListener('input', handler);
  });

  // 数组改动
  document.querySelectorAll('#configPane [data-arr]').forEach(el => {
    el.addEventListener('input', () => {
      const { arr, idx, field } = el.dataset;
      cfgData.arrays[arr].items[Number(idx)][field] = el.value;
      markDirty();
    });
  });

  // 添加
  document.querySelectorAll('[data-add]').forEach(btn => {
    btn.onclick = () => {
      const name = btn.dataset.add;
      const a = cfgData.arrays[name];
      const blank = {};
      a.fields.forEach(f => blank[f] = '');
      a.items.push(blank);
      renderConfig();
      markDirty();
    };
  });

  // 删除 / 移动
  document.querySelectorAll('[data-del]').forEach(btn => {
    btn.onclick = () => {
      const name = btn.dataset.del, i = Number(btn.dataset.idx);
      cfgData.arrays[name].items.splice(i, 1);
      renderConfig(); markDirty();
    };
  });
  document.querySelectorAll('[data-moveup]').forEach(btn => {
    btn.onclick = () => {
      const name = btn.dataset.moveup, i = Number(btn.dataset.idx);
      const arr = cfgData.arrays[name].items;
      if (i > 0){ [arr[i-1], arr[i]] = [arr[i], arr[i-1]]; renderConfig(); markDirty(); }
    };
  });
  document.querySelectorAll('[data-movedn]').forEach(btn => {
    btn.onclick = () => {
      const name = btn.dataset.movedn, i = Number(btn.dataset.idx);
      const arr = cfgData.arrays[name].items;
      if (i < arr.length - 1){ [arr[i+1], arr[i]] = [arr[i], arr[i+1]]; renderConfig(); markDirty(); }
    };
  });

  // 图片选择
  document.querySelectorAll('[data-pick]').forEach(btn => {
    btn.onclick = () => openImagePicker(btn.dataset.pick);
  });

  // 保存上线
  const pub = $('btnCfgPublish');
  if (pub) pub.onclick = () => saveAllConfig(true);

  // 搜索过滤
  const search = $('cfgSearch');
  if (search){
    search.oninput = () => {
      const q = search.value.trim().toLowerCase();
      document.querySelectorAll('.cfg-card').forEach(card => {
        let visible = 0;
        card.querySelectorAll('.cfg-row').forEach(row => {
          const hit = !q || row.dataset.search.includes(q);
          row.style.display = hit ? '' : 'none';
          if (hit) visible++;
        });
        card.style.display = (visible || !q) ? '' : 'none';
      });
    };
  }
}

function markDirty(){
  const n = Object.keys(cfgDirty).length;
  const el = $('cfgDirty');
  if (el) el.textContent = n ? `${n} 项未保存` : '';
}

/* ------------------------------------------------ 图片选择器 */

function openImagePicker(targetPath){
  const imgs = cfgData.images;
  const mask = document.createElement('div');
  mask.className = 'picker-mask';
  mask.innerHTML = `<div class="picker">
    <header><h3>选择图片</h3><button class="op" id="pkClose">✕</button></header>
    <div class="picker-body">
      ${imgs.map(i => `<div class="pk-item" data-url="${escapeHtml(i.url)}">
        <img src="${escapeHtml(i.url)}" loading="lazy" onerror="this.style.opacity=.15">
        <span>${escapeHtml(i.name)}</span></div>`).join('') || '<p style="color:#b9a4ae">没有找到图片</p>'}
    </div>
    <footer><input id="pkManual" placeholder="或手填路径，如 /img/avatar.jpg"><button class="btn primary" id="pkOk">确定</button></footer>
  </div>`;
  document.body.appendChild(mask);
  const close = () => mask.remove();
  $('pkClose').onclick = close;
  mask.onclick = e => { if (e.target === mask) close(); };

  mask.querySelectorAll('.pk-item').forEach(el => {
    el.onclick = () => {
      applyPick(targetPath, el.dataset.url);
      close();
    };
  });
  $('pkOk').onclick = () => {
    const v = $('pkManual').value.trim();
    if (v) applyPick(targetPath, v);
    close();
  };
}

function applyPick(path, url){
  cfgDirty[path] = url;
  const el = document.querySelector(`[data-key="${path}"]`);
  if (el){
    el.value = url;
    const img = el.parentElement.querySelector('.thumb');
    if (img){ img.src = url; img.style.opacity = 1; }
  }
  markDirty();
}

/* ------------------------------------------------ 保存 */

async function saveAllConfig(publish){
  const patch = { ...cfgDirty };

  // 数组先写
  setBusy(true, publish ? '保存配置并上线…' : '保存配置…');
  try{
    for (const [name, a] of Object.entries(cfgData.arrays)){
      await api('/api/array', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, items: a.items })
      });
    }

    if (Object.keys(patch).length){
      const r = await api('/api/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ patch })
      });
      if (r.failed && r.failed.length) toast('部分项未写入：' + r.failed.join(', '), 'err');
    }

    if (publish){
      const b = await api('/api/build', { method: 'POST' });
      toast(b.ok ? b.message : ('构建失败：' + b.message), b.ok ? 'ok' : 'err');
    } else {
      toast('配置已保存', 'ok');
    }

    cfgDirty = {};
    markDirty();
    await loadConfig();
  }catch(e){
    toast('保存失败：' + e.message, 'err');
  }finally{
    setBusy(false);
  }
}
