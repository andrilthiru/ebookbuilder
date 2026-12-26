/* Guided setup: look → features → voice → story → create.
   Works on a draft, so the current book is untouched until "Create". */
window.EBWizard = (function () {
  const $ = (s, r = document) => r.querySelector(s);
  const X = () => window.EBBuilder, esc = s => X().esc(s);
  const STEPS = ['Look', 'Features', 'Voice', 'Story', 'Create'];
  const SAMPLE = 'ஒரு சிறிய ஊரில் மீனா என்ற சிறுமி வாழ்ந்தாள். அவளுக்குக் கதைகள் என்றால் மிகவும் பிடிக்கும்.\n\nஒரு நாள் அவள் ஒரு பழைய புத்தகத்தைக் கண்டாள்.';
  const GROUPS = { themes: [['tamil', 'Tamil & Singapore'], ['festive', 'Festive & wedding'], ['all', 'All ages'], ['kids', 'Under 10'], ['teens', 'Teens 13+']], solid: [['solid', 'Ready-made']], gradient: [['gradient', '']] };
  const LOOKS = { themes: 'Themes', solid: 'Solid colours', gradient: 'Gradients' };
  let w = null, root, timer, runId = 0;

  function open(first = false) {
    const b = X().newBook();
    b.theme = 'tamil-collage'; b.title_ta = ''; b.title_en = ''; b.voice = 'ai';
    b.features = { bank: true, textsize: true, progress: true, celebrate: true };
    w = { step: 0, first, look: 'themes', b, acts: new Set(['mcq']), text: '', split: true };
    root = $('#wizard'); root.hidden = false; render();
  }
  const close = () => { root.hidden = true; root.innerHTML = ''; clearTimeout(timer); w = null; };
  const st = () => w.b.sections[0].stories[0];

  /* ---------- draft → book ---------- */
  function parts() {
    const t = w.text.trim(); if (!t) return [];
    if (/^\s*-{3,}\s*$/m.test(t)) return t.split(/^\s*-{3,}\s*$/m).map(s => s.trim()).filter(Boolean);
    return w.split ? t.split(/\n\s*\n/).map(s => s.trim()).filter(Boolean) : [t];
  }
  function build(sample) {
    const b = JSON.parse(JSON.stringify(w.b)), s = b.sections[0].stories[0], p = parts();
    if (p.length) s.pages = p.map((ta, i) => ({ ...X().newPage(), ta }));
    else if (sample) s.pages[0].ta = SAMPLE;
    b.title_ta = b.title_ta.trim() || (sample ? 'உங்கள் கதை' : 'என் மின்னூல்');
    s.title_ta = b.type === 'collection' ? (s.title_ta.trim() || 'முதல் கதை') : b.title_ta;
    s.title_en = b.type === 'collection' ? s.title_en : b.title_en;
    if (!sample) s.activities = [...w.acts].map(k => X().ACT_NEW[k]());
    return b;
  }

  /* ---------- steps ---------- */
  const sw = th => th.preview || `<span class="sw" style="background:${th.vars.bg}"><i style="background:${th.vars.btn}"></i><i style="background:${th.vars.accent}"></i><i style="background:${th.vars.card.startsWith('rep') ? '#FFFEF8' : th.vars.card}"></i></span>`;
  const seg = (key, o, v) => `<div class="seg" role="group">${Object.entries(o).map(([k, n]) => `<button type="button" data-wset="${key}" data-v="${k}" class="${v === k ? 'on' : ''}" aria-pressed="${v === k}">${n}</button>`).join('')}</div>`;
  const cards = (key, o, v) => `<div class="wz-cards">${Object.entries(o).map(([k, [n, d]]) => `<button type="button" data-wset="${key}" data-v="${k}" class="wz-card ${v === k ? 'on' : ''}" aria-pressed="${v === k}"><b>${n}</b><small>${d}</small></button>`).join('')}</div>`;
  const check = (attr, k, on, n, d) => `<label class="wz-check ${on ? 'on' : ''}"><input type="checkbox" ${attr}="${k}" ${on ? 'checked' : ''}><span><b>${n}</b>${d ? `<small>${d}</small>` : ''}</span></label>`;

  const VIEW = [
    () => `<h2>How should it look?</h2>${seg('look', LOOKS, w.look)}
      ${w.look === 'solid' ? `<div class="wz-own ${w.b.theme === 'custom' ? 'on' : ''}"><b>Your own colour</b>${EBTheme.panel(w.b.custom, 'data-wcol')}</div>` : ''}
      ${GROUPS[w.look].map(([age, label]) => `${label ? `<h3 class="label">${label}</h3>` : ''}<div class="themes">${X().THEMES.filter(t => t.age === age).map(t => `<button type="button" class="theme ${w.b.theme === t.id ? 'on' : ''}" aria-pressed="${w.b.theme === t.id}" data-wset="theme" data-v="${t.id}">${sw(t)}<span class="nm">${esc(t.name)}</span></button>`).join('')}</div>`).join('')}`,
    () => `<h2>What should it have?</h2>
      <div class="field"><span>Book type</span>${seg('type', { single: 'One story', collection: 'Collection' }, w.b.type)}</div>
      <div class="field"><span>Language</span>${seg('lang', { ta: 'தமிழ் மட்டும்', bi: 'Tamil + English' }, w.b.lang === 'bi' ? 'bi' : 'ta')}</div>
      <div class="field"><span>Page layout</span>${seg('layout', { image: 'Picture + text', text: 'Text only' }, st().layout)}</div>
      <h3 class="label">Activities after the story</h3>
      <div class="wz-checks">${Object.entries(X().ACTS).map(([k, [n, d]]) => check('data-wact', k, w.acts.has(k), n, d)).join('')}</div>
      <h3 class="label">Reader features</h3>
      <div class="wz-checks">${Object.entries(X().FEATURES).map(([k, [n]]) => check('data-wfeat', k, w.b.features[k], n)).join('')}</div>
      <label class="field"><span>Background animation</span><select data-wsel="anim"><option value="theme">Theme default</option>${Object.entries(EBAmbient.LIST).map(([k, v]) => `<option value="${k}" ${w.b.anim === k ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select></label>`,
    () => `<h2>Who reads it aloud?</h2>${cards('voice', EBVoice.MODES, w.b.voice)}
      ${w.b.voice === 'ai' ? `<div class="card">${EBVoice.panel(w.b.lang === 'bi')}</div><p class="help">No key yet? Carry on, and add the voice later from the Voice section.</p>` : ''}`,
    () => `<h2>Add your story</h2>
      <div class="${w.b.lang === 'bi' ? 'grid2' : 'stack'}"><label class="field"><span>Book title (Tamil)</span><input class="ta" data-wtext="title_ta" value="${esc(w.b.title_ta)}" placeholder="என் மின்னூல்"></label>
      ${w.b.lang === 'bi' ? `<label class="field"><span>Book title (English)</span><input data-wtext="title_en" value="${esc(w.b.title_en)}"></label>` : ''}</div>
      ${w.b.type === 'collection' ? `<label class="field"><span>First story’s title</span><input class="ta" data-wtext="story" value="${esc(st().title_ta)}"></label>` : ''}
      <div class="grid2"><label class="field"><span>Subtitle / level</span><input class="ta" data-wtext="subtitle" value="${esc(w.b.subtitle)}"></label>
      <label class="field"><span>Author / credit</span><input class="ta" data-wtext="author" value="${esc(st().author)}"></label></div>
      <div class="field"><span>Type</span>${seg('kind', X().KINDS, st().kind)}</div>
      <label class="field"><span>Story text (you can also add this later)</span><textarea class="ta" rows="9" data-wtext="text">${esc(w.text)}</textarea></label>
      <label class="row"><input type="checkbox" data-wsplit ${w.split ? 'checked' : ''}> Start a new page at every blank line</label>
      <p class="help">Or put <b>---</b> on its own line wherever you want a new page. <span id="wzPages" role="status"></span></p>
      <div class="row"><button type="button" class="btn sm" data-wcover>${w.b.cover ? 'Change cover picture' : 'Add cover picture'}</button>${w.b.cover ? '<button type="button" class="btn sm danger" data-wcover-rm>Remove</button>' : ''}</div>`,
    () => {
      const n = Math.max(1, parts().length), th = EBTheme.resolve(w.b), hasText = parts().length > 0;
      const rows = [['Look', esc(th.name), 0], ['Book', `${w.b.type === 'collection' ? 'Collection' : 'One story'} · ${w.b.lang === 'bi' ? 'Tamil + English' : 'Tamil only'}`, 1], ['Activities', [...w.acts].map(k => X().ACTS[k][0]).join(', ') || 'None', 1], ['Voice', EBVoice.MODES[w.b.voice][0], 2], ['Story', `${esc(w.b.title_ta.trim() || 'என் மின்னூல்')} · ${n} page${n > 1 ? 's' : ''}`, 3]];
      const can = w.b.voice === 'ai' && hasText && EBVoice.ready();
      return `<h2>Ready to create</h2><dl class="wz-sum">${rows.map(([a, b, i]) => `<div><dt>${a}</dt><dd>${b}</dd><button type="button" class="link" data-wgo="${i}">Change</button></div>`).join('')}</dl>
      ${w.b.voice === 'ai' ? can ? `<label class="row"><input type="checkbox" data-wvoice ${w.noVoice ? '' : 'checked'}> Make the AI audio as soon as the book is created</label>` : `<p class="help">${hasText ? 'No AI voice key yet, so audio can be made later from the Voice section.' : 'AI audio can be made once the story has text.'}</p>` : ''}
      <p class="help">Next, add pictures to your pages${w.acts.size ? ' and fill in the activity questions' : ''} in the editor.${w.first ? '' : ' Your current book is kept under Versions.'}</p>`;
    }
  ];

  function render() {
    const keep = $('.wz-body', root)?.scrollTop, same = root.dataset.step === String(w.step); root.dataset.step = w.step;
    root.innerHTML = `<div class="wz-box" role="dialog" aria-modal="true" aria-label="Guided setup">
      <header class="wz-top"><b>Guided setup</b><ol class="wz-steps">${STEPS.map((n, i) => `<li class="${i === w.step ? 'on' : i < w.step ? 'done' : ''}"><button type="button" data-wgo="${i}" ${i === w.step ? 'aria-current="step"' : ''}><i>${i + 1}</i><span>${n}</span></button></li>`).join('')}</ol>
        <button type="button" class="btn ghost" data-wclose>${w.first ? 'Skip, show me the editor' : 'Close'}</button></header>
      <div class="wz-main"><div class="wz-body"><div class="stack">${VIEW[w.step]()}</div></div>
        <div class="wz-prev"><div class="wz-stage"><iframe title="Live preview" tabindex="-1"></iframe></div><small>Live preview</small></div></div>
      <footer class="wz-foot"><button type="button" class="btn" data-wgo="${w.step - 1}" ${w.step ? '' : 'disabled'}>Back</button>
        ${w.step < 4 ? `<button type="button" class="btn primary" data-wgo="${w.step + 1}">Next: ${STEPS[w.step + 1]}</button>` : '<button type="button" class="btn primary" data-wdone>Create my book</button>'}</footer></div>`;
    if (same && keep) $('.wz-body', root).scrollTop = keep;
    count(); preview(0);
  }
  function count() { const e = $('#wzPages'); if (e) { const n = parts().length; e.textContent = n ? `This makes ${n} page${n > 1 ? 's' : ''}.` : ''; } }
  function preview(ms = 350) {
    clearTimeout(timer); const id = ++runId;
    timer = setTimeout(async () => {
      const f = $('.wz-stage iframe', root); if (!f || !w) return;
      const html = await EBCompose.html(build(true), { start: w.step === 3 || w.step === 4 ? null : { view: 'story', sec: 0, i: 0, page: 0 } });
      if (id === runId && f.isConnected) { fit(); f.srcdoc = html; }
    }, ms);
  }
  function fit() { const s = root && $('.wz-stage', root); if (s) s.style.setProperty('--k', s.clientWidth / 1200); }
  addEventListener('resize', fit);

  /* ---------- events ---------- */
  function set(k, v) {
    if (k === 'look') w.look = v;
    else if (k === 'layout' || k === 'kind') st()[k] = v;
    else w.b[k] = v;
  }
  const colour = c => { w.b.custom = { ...EBTheme.DEFAULT, ...w.b.custom, ...c }; w.b.theme = 'custom'; };
  document.addEventListener('click', async e => {
    if (!w || !e.target.closest?.('#wizard')) return;
    const t = e.target.closest('button'); if (!t) return; const d = t.dataset;
    if (d.wclose != null) return close();
    if (d.wgo != null) { w.step = Math.max(0, Math.min(4, +d.wgo)); render(); $('.wz-body', root).scrollTop = 0; return; }
    if (d.wset) { set(d.wset, d.v); return render(); }
    if (d.wcolQuick) { colour({ bg: d.wcolQuick }); return render(); }
    if (d.wcolAuto) { colour({ [d.wcolAuto]: '' }); return render(); }
    if (d.wcoverRm != null) { w.b.cover = ''; return render(); }
    if (d.wcover != null) { const f = await X().pick('image/*'); if (f && w) { w.b.cover = await X().loadImage(f); render(); } return; }
    if (d.wdone != null) {
      t.disabled = true;
      const voice = !!$('[data-wvoice]', root)?.checked;
      if (await X().replace(build(false), { voice })) { close(); if (!voice) X().toast('Your book is ready to edit'); } else t.disabled = false;
    }
  });
  document.addEventListener('input', e => {
    if (!w) return; const t = e.target, d = t.dataset || {};
    if (d.wcol) { colour({ [d.wcol]: t.value }); return preview(150); }
    if (d.wtext) {
      if (d.wtext === 'text') w.text = t.value; else if (d.wtext === 'story') st().title_ta = t.value; else if (d.wtext === 'author') st().author = t.value; else w.b[d.wtext] = t.value;
      count(); preview();
    }
  });
  document.addEventListener('change', e => {
    if (!w) return; const t = e.target, d = t.dataset || {};
    if (d.wcol) return render();
    if (d.wact) { t.checked ? w.acts.add(d.wact) : w.acts.delete(d.wact); t.closest('.wz-check').classList.toggle('on', t.checked); }
    if (d.wfeat) { w.b.features[d.wfeat] = t.checked; t.closest('.wz-check').classList.toggle('on', t.checked); preview(); }
    if (d.wsel) { w.b[d.wsel] = t.value; preview(); }
    if (d.wsplit != null) { w.split = t.checked; count(); preview(); }
    if (d.wvoice != null) w.noVoice = !t.checked;
  });
  document.addEventListener('keydown', e => { if (w && e.key === 'Escape') close(); });
  return { open };
})();
