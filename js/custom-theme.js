/* "Your colours": builds a full reader theme from the colours the author picks.
   Text and button colours are worked out so they stay readable on any choice. */
window.EBTheme = (function () {
  const T = window.EB_THEMES;
  const DEFAULT = { bg: '#0f7b6c', page: '', btn: '' };           // '' = match automatically
  const QUICK = ['#ffffff', '#f3e9d6', '#fbd5d5', '#ffd166', '#f28c28', '#c8102e', '#8c1c4a', '#5b3a8c', '#1f4e9e', '#3ea6c9', '#0f7b6c', '#7aa95c', '#6b4a32', '#22272e'];

  const okHex = h => /^#[0-9a-f]{6}$/i.test(h || '');
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const hex = a => '#' + a.map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
  const mix = (a, b, t) => { const x = rgb(a), y = rgb(b); return hex(x.map((v, i) => v + (y[i] - v) * t)); };
  const lum = h => { const [r, g, b] = rgb(h).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
  const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
  /* Move a colour towards black or white until it reads clearly against `on`. */
  function readable(c, on, min) {
    const to = contrast('#000000', on) >= contrast('#ffffff', on) ? '#000000' : '#ffffff';
    for (let t = 0; t <= 1; t += .05) { const m = mix(c, to, t); if (contrast(m, on) >= min) return m; }
    return to;
  }
  /* Tint a surface, but only as far as text on it stays readable. */
  const tint = (a, b, t, ink) => { while (t > .03 && contrast(ink, mix(a, b, t)) < 4.5) t -= .03; return mix(a, b, t); };
  const inkOn = c => contrast('#ffffff', c) >= 4.5 ? '#ffffff' : contrast('#ffffff', c) >= contrast('#1b1b1b', c) ? '#ffffff' : '#1b1b1b';

  function colours(c) {
    const bg = okHex(c?.bg) ? c.bg : DEFAULT.bg;
    const page = okHex(c?.page) ? c.page : mix('#ffffff', bg, .05);
    const btn = okHex(c?.btn) ? c.btn : readable(bg, page, 5);
    return { bg, page, btn };
  }
  function custom(c) {
    const { bg, page, btn } = colours(c);
    const base = T.find(t => t.id === 'solid-ivory') || T[0];
    const light = contrast('#000000', page) >= contrast('#ffffff', page), line = mix(page, btn, .3);
    const ink = readable(mix(light ? '#1c1c1c' : '#f6f6f6', btn, .15), page, 9);
    const btn2 = mix(page, btn, .12);
    const press = mix(btn, '#000000', .35);
    const vars = {
      ...base.vars, bg, card: page, ink, 'ink-soft': readable(mix(ink, page, .3), page, 5), 'head-ink': readable(btn, page, 4.5), 'head-shadow': 'none',
      'card-border': `1px solid ${line}`, 'card-shadow': '0 16px 35px rgba(0,0,0,.22)',
      bar: mix(page, btn, .08), 'bar-border': `1px solid ${line}`, accent: readable(btn, page, 3),
      'seg-bg': mix(page, btn, .18), 'seg-ink': readable(ink, mix(page, btn, .18), 5), 'seg-on': btn, 'seg-on-ink': inkOn(btn),
      btn, 'btn-ink': inkOn(btn), 'btn-shadow': `0 2px 0 ${press}`, btn2, 'btn2-ink': readable(btn, btn2, 5), 'btn2-shadow': `inset 0 0 0 1px ${line}`,
      'art-bg': mix(page, btn, .1), 'art-border': `1px solid ${line}`, 'ph-ink': readable(btn, mix(page, btn, .1), 4.5),
      'text-bg': mix(page, light ? '#ffffff' : '#000000', .35), 'text-border': `1px solid ${mix(page, btn, .18)}`,
      dot: mix(page, btn, .32), opt: mix(page, light ? '#ffffff' : '#000000', .35), 'opt-border': `1px solid ${line}`, hl: tint(page, btn, .22, ink),
      'pop-bg': page, 'pop-ink': ink, 'pop-border': `1px solid ${line}`
    };
    return { ...base, id: 'custom', name: 'Your colours', vars, preview: undefined };
  }
  const resolve = book => book.theme === 'custom' ? custom(book.custom) : (T.find(t => t.id === book.theme) || T[0]);

  /* Colour pickers. `attr` is the data attribute the host listens to (sidebar and guided setup use different ones). */
  function panel(c, attr) {
    const v = colours(c);
    const row = (k, label, help, auto) => `<label class="col-row"><input type="color" ${attr}="${k}" value="${v[k]}"><span><b>${label}</b><small>${help}</small></span>${auto && okHex(c?.[k]) ? `<button class="link" type="button" ${attr}-auto="${k}">Match for me</button>` : ''}</label>`;
    return `<div class="col-panel">
      <div class="col-quick" role="group" aria-label="Quick background colours">${QUICK.map(q => `<button type="button" ${attr}-quick="${q}" class="${v.bg.toLowerCase() === q ? 'on' : ''}" style="background:${q}" aria-label="Background ${q}" title="${q}"></button>`).join('')}</div>
      ${row('bg', 'Background', 'Behind the book')}${row('page', 'Page', 'Where the story sits', true)}${row('btn', 'Buttons', 'Buttons and headings', true)}
      <p class="help">Text colour adjusts by itself so it stays easy to read.</p></div>`;
  }
  return { DEFAULT, resolve, custom, colours, contrast, panel };
})();
