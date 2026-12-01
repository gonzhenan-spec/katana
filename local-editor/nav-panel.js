/* ============================================================
   导航站管理
   ============================================================ */

let navData = { stages: [] };
let navDirty = false;

async function loadNav(){
  const r = await api('/api/nav');
  navData.stages = r.stages || [];
  navDirty = false;
  renderNav();
}

function renderNav(){
  const pane = $('navPane');
  const total = navData.stages.reduce((n, s) => n + (s.items || []).length, 0);

  let html = `<div class="cfg-toolbar">
    <span style="font-size:13px;color:#8a7a82">${navData.stages.length} 个环节 · ${total} 个项目</span>
    <span class="cfg-dirty" id="navDirty"></span>
    <button class="btn ghost" id="navAddStage">+ 环节</button>
    <button class="btn primary" id="navSave">保存并上线</button>
  </div>`;

  navData.stages.forEach((s, si) => {
    html += `<section class="cfg-card" data-si="${si}">
      <header>
        <span class="ic">${si + 1}</span>
        <h3><input class="stage-name-inp" data-si="${si}" data-f="name" value="${esc(s.name)}" placeholder="环节名"></h3>
        <span class="cnt">${(s.items||[]).length}</span>
        <button class="mini-add" data-additem="${si}">+ 项目</button>
        <button class="op del" data-delstage="${si}" title="删除环节">✕</button>
      </header>
      <div style="padding:6px 20px 10px">
        <label class="arr-cell" style="display:flex"><span>说明</span>
          <input data-si="${si}" data-f="desc" value="${esc(s.desc||'')}" placeholder="这个环节解决什么问题" style="flex:1">
        </label>
      </div>
      <div class="arr-body">`;

    (s.items || []).forEach((it, ii) => {
      html += `<div class="nav-item-box" data-si="${si}" data-ii="${ii}">
        <div class="ni-head">
          <input class="ni-name" data-si="${si}" data-ii="${ii}" data-f="name" value="${esc(it.name)}" placeholder="项目名">
          <input class="ni-url" data-si="${si}" data-ii="${ii}" data-f="url" value="${esc(it.url)}" placeholder="https://">
          <button class="op del" data-delitem="${si}:${ii}" title="删除">✕</button>
        </div>
        <div class="ni-grid">
          <label><span>用途</span><input data-si="${si}" data-ii="${ii}" data-f="role" value="${esc(it.role||'')}" placeholder="在流程里解决哪一步"></label>
          <label><span>何时用</span><input data-si="${si}" data-ii="${ii}" data-f="when" value="${esc(it.when||'')}" placeholder="什么情况下该用它"></label>
          <label><span>别用</span><input data-si="${si}" data-ii="${ii}" data-f="skip" value="${esc(it.skip||'')}" placeholder="什么情况下不适合"></label>
          <label><span>标签</span><input data-si="${si}" data-ii="${ii}" data-f="tags" value="${esc((it.tags||[]).join(', '))}" placeholder="用逗号分隔"></label>
        </div>
      </div>`;
    });

    html += `</div></section>`;
  });

  pane.innerHTML = html;
  bindNavEvents();
}

function esc(s){
  return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}

function bindNavEvents(){
  // 环节名 / 说明
  document.querySelectorAll('#navPane input[data-f]').forEach(el => {
    el.addEventListener('input', () => {
      const si = Number(el.dataset.si);
      const ii = el.dataset.ii !== undefined ? Number(el.dataset.ii) : null;
      const f = el.dataset.f;
      if (ii === null){
        navData.stages[si][f] = el.value;
      } else {
        if (f === 'tags'){
          navData.stages[si].items[ii].tags = el.value.split(',').map(x=>x.trim()).filter(Boolean);
        } else {
          navData.stages[si].items[ii][f] = el.value;
        }
      }
      navDirty = true;
      const d = $('navDirty');
      if (d) d.textContent = '有未保存修改';
    });
  });

  // 加环节
  const addStage = $('navAddStage');
  if (addStage) addStage.onclick = () => {
    navData.stages.push({ id: 'stage' + Date.now(), name: '新环节', desc: '', icon: '', items: [] });
    renderNav(); navDirty = true;
  };

  // 加项目
  document.querySelectorAll('[data-additem]').forEach(btn => {
    btn.onclick = () => {
      const si = Number(btn.dataset.additem);
      navData.stages[si].items.push({ name: '', url: '', tags: [], role: '', when: '', skip: '', weight: 1 });
      renderNav(); navDirty = true;
    };
  });

  // 删项目
  document.querySelectorAll('[data-delitem]').forEach(btn => {
    btn.onclick = () => {
      const [si, ii] = btn.dataset.delitem.split(':').map(Number);
      if (!confirm('删除「' + (navData.stages[si].items[ii].name || '未命名') + '」？')) return;
      navData.stages[si].items.splice(ii, 1);
      renderNav(); navDirty = true;
    };
  });

  // 删环节
  document.querySelectorAll('[data-delstage]').forEach(btn => {
    btn.onclick = () => {
      const si = Number(btn.dataset.delstage);
      if (!confirm('删除整个环节「' + navData.stages[si].name + '」？')) return;
      navData.stages.splice(si, 1);
      renderNav(); navDirty = true;
    };
  });

  // 保存
  const saveBtn = $('navSave');
  if (saveBtn) saveBtn.onclick = async () => {
    setBusy(true, '保存导航并上线…');
    try{
      const r = await api('/api/nav', {
        method: 'POST',
        headers: {'Content-Type':'application/json'},
        body: JSON.stringify({ stages: navData.stages, publish: true })
      });
      if (r.build) toast(r.build.ok ? r.build.message : ('构建失败：' + r.build.message), r.build.ok ? 'ok' : 'err');
      else toast('已保存', 'ok');
      navDirty = false;
      const d = $('navDirty'); if (d) d.textContent = '';
    }catch(e){
      toast('保存失败：' + e.message, 'err');
    }finally{ setBusy(false); }
  };
}
