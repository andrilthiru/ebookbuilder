/* AI voice: turns page text into MP3 narration that is saved inside the book.
   Keys belong to the author. They stay in this browser and never go into the project file or an export. */
window.EBVoice = (function () {
  const LS = 'ebb-voice';
  const SDK = { src: 'https://cdn.jsdelivr.net/npm/microsoft-cognitiveservices-speech-sdk@1.53.0/distrib/browser/microsoft.cognitiveservices.speech.sdk.bundle-min.js', integrity: 'sha384-YG0CfpDhvvBF6YvDNHgeAPtRBdnkEnbLtXyPhAfT+dB7uCoCZgcIruOnhmQhJQqv' };
  const AZ_TA = { 'ta-SG-VenbaNeural': 'வெண்பா Venba · Singapore, female', 'ta-SG-AnbuNeural': 'அன்பு Anbu · Singapore, male', 'ta-IN-PallaviNeural': 'பல்லவி Pallavi · India, female', 'ta-IN-ValluvarNeural': 'வள்ளுவர் Valluvar · India, male', 'ta-MY-KaniNeural': 'கனி Kani · Malaysia, female', 'ta-MY-SuryaNeural': 'சூர்யா Surya · Malaysia, male' };
  const AZ_EN = { 'en-SG-LunaNeural': 'Luna · Singapore, female', 'en-SG-WayneNeural': 'Wayne · Singapore, male', 'en-GB-SoniaNeural': 'Sonia · UK, female' };
  const REGIONS = { southeastasia: 'Southeast Asia (Singapore)', eastasia: 'East Asia', centralindia: 'Central India', australiaeast: 'Australia East', uksouth: 'UK South', westeurope: 'West Europe', eastus: 'East US', westus2: 'West US 2' };
  const EL_MODELS = { eleven_v4: 'Eleven v4 · best quality', eleven_v3: 'Eleven v3 · expressive', eleven_multilingual_v2: 'Multilingual v2 · steady' };
  const MODES = { ai: ['AI voice', 'A natural voice reads every page. Saved in the book as MP3.'], own: ['My own recordings', 'You add an MP3 to each page.'], device: ['Device voice', 'Free. Uses the reader’s phone or computer, so quality varies.'], off: ['No voice', 'Hides the Listen button.'] };
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  let S = { provider: 'azure', azureKey: '', region: 'southeastasia', azTa: 'ta-SG-VenbaNeural', azEn: 'en-SG-LunaNeural', elKey: '', elVoice: '', elModel: 'eleven_v4', rate: -10, remember: true };
  try { Object.assign(S, JSON.parse(localStorage.getItem(LS) || '{}')); } catch (e) {}
  let elVoices = null;
  const persist = () => { try { localStorage.setItem(LS, JSON.stringify(S.remember ? S : { ...S, azureKey: '', elKey: '' })); } catch (e) {} };
  const ready = () => S.provider === 'azure' ? !!S.azureKey : !!(S.elKey && S.elVoice);

  /* ---------- text ---------- */
  function clean(kind, txt) {
    txt = (txt || '').trim();
    if (kind === 'script') txt = txt.split('\n').filter(l => !/^\s*[(（\[].*[)）\]]\s*$/.test(l)).join('\n').replace(/[(（][^)）]*[)）]/g, ' ');
    return txt.replace(/[ \t]+/g, ' ').trim();
  }
  const hash = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33 ^ s.charCodeAt(i)) >>> 0; return h.toString(36); };
  const F = { ta: ['ta', 'audio', 'audio_ai'], en: ['en', 'audio_en', 'audio_en_ai'] };
  const stale = (page, kind, lang = 'ta') => { const [t, a, m] = F[lang]; return !!(page[a] && page[m] && page[m].h !== hash(clean(kind, page[t]))); };

  /* ---------- services ---------- */
  const fail = (msg, stop) => Object.assign(new Error(msg), { stop: !!stop });
  const toURL = buf => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(fail('Could not read the audio.')); r.readAsDataURL(new Blob([buf], { type: 'audio/mpeg' })); });
  let sdkP = null;
  function sdk() {
    if (window.SpeechSDK) return Promise.resolve(window.SpeechSDK);
    return sdkP || (sdkP = new Promise((res, rej) => { const s = document.createElement('script'); s.src = SDK.src; s.integrity = SDK.integrity; s.crossOrigin = 'anonymous'; s.onload = () => res(window.SpeechSDK); s.onerror = () => { sdkP = null; s.remove(); rej(fail('The Microsoft voice service did not load. Check your internet connection.', true)); }; document.head.appendChild(s); }));
  }
  function ssml(text, voice, kind) {
    const gap = kind === 'poem' ? '<break time="350ms"/>' : '<break time="200ms"/>';
    const body = esc(text).replace(/\n\s*\n/g, '<break time="650ms"/>').replace(/\n/g, gap);
    return `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="${voice.slice(0, 5)}"><voice name="${voice}"><prosody rate="${S.rate > 0 ? '+' : ''}${S.rate}%">${body}</prosody></voice></speak>`;
  }
  async function azure(text, lang, kind) {
    const K = await sdk();
    const cfg = K.SpeechConfig.fromSubscription(S.azureKey.trim(), S.region);
    cfg.speechSynthesisOutputFormat = K.SpeechSynthesisOutputFormat.Audio24Khz48KBitRateMonoMp3;
    const syn = new K.SpeechSynthesizer(cfg, null);
    try {
      const r = await new Promise((res, rej) => syn.speakSsmlAsync(ssml(text, lang === 'en' ? S.azEn : S.azTa, kind), res, e => rej(fail(String(e)))));
      if (r.reason === K.ResultReason.SynthesizingAudioCompleted && r.audioData?.byteLength) return toURL(r.audioData);
      const d = r.errorDetails || '';
      if (/429|too many|throttl/i.test(d)) throw Object.assign(fail('Microsoft asked us to slow down.'), { wait: true });
      if (/401|403|authenticat|1006/i.test(d)) throw fail('Could not connect to Microsoft. Check the key, that the region matches your Speech resource, and your internet connection.', true);
      throw fail('Microsoft could not make this audio. ' + d.slice(0, 140));
    } finally { syn.close(); }
  }
  async function elFetch(path, opt = {}) {
    let r;
    try { r = await fetch('https://api.elevenlabs.io' + path, { ...opt, headers: { 'xi-api-key': S.elKey.trim(), ...(opt.headers || {}) } }); }
    catch (e) { throw fail('Could not reach ElevenLabs. Check your internet connection.', true); }
    if (r.ok) return r;
    let msg = ''; try { const j = await r.json(); msg = j.detail?.message || (typeof j.detail === 'string' ? j.detail : ''); } catch (e) {}
    if (r.status === 429) throw Object.assign(fail('ElevenLabs asked us to slow down.'), { wait: true });
    throw fail(msg ? 'ElevenLabs: ' + msg.slice(0, 200) : r.status === 401 ? 'ElevenLabs did not accept the key.' : 'ElevenLabs could not make this audio (' + r.status + ').', [401, 402, 403, 404].includes(r.status));
  }
  async function eleven(text, lang) {
    if (text.length > 4800) throw fail('This page is too long for one recording. Split it into two pages.');
    const v2 = S.elModel === 'eleven_multilingual_v2';
    const body = { text, model_id: S.elModel };
    if (v2) body.voice_settings = { stability: .5, similarity_boost: .75, speed: 1 + S.rate / 100 }; else body.language_code = lang;
    const r = await elFetch(`/v1/text-to-speech/${encodeURIComponent(S.elVoice.trim())}?output_format=mp3_44100_64`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    return toURL(await r.arrayBuffer());
  }
  async function synth(text, lang = 'ta', kind = 'story', signal) {
    if (!ready()) throw fail(S.provider === 'azure' ? 'Add your Microsoft key first.' : 'Add your ElevenLabs key and choose a voice first.', true);
    for (let n = 0; ; n++) {
      try { return await (S.provider === 'azure' ? azure(text, lang, kind) : eleven(text, lang)); }
      catch (e) { if (!e.wait || n >= 4 || signal?.aborted) throw e; for (let i = 0; i < 15 * (n + 1) && !signal?.aborted; i++) await new Promise(r => setTimeout(r, 1000)); }
    }
  }

  /* ---------- pages ---------- */
  /* jobs for a list of {page, kind}: never replaces an MP3 the author added */
  function jobs(list, { bi = false, redo = false } = {}) {
    const out = [];
    list.forEach(({ page, kind }) => (bi ? ['ta', 'en'] : ['ta']).forEach(lang => {
      const [t, a, m] = F[lang], text = clean(kind, page[t]); if (!text) return;
      if (page[a] && !page[m]) return;
      if (page[a] && !redo && !stale(page, kind, lang)) return;
      out.push({ page, kind, lang, text });
    }));
    return out;
  }
  async function run(js, { onProgress, signal } = {}) {
    let done = 0, failed = 0, error = null;
    for (const j of js) {
      if (signal?.aborted) break;
      onProgress?.(done + failed, js.length);
      try { const url = await synth(j.text, j.lang, j.kind, signal); const [, a, m] = F[j.lang]; j.page[a] = url; j.page[m] = { h: hash(j.text) }; done++; }
      catch (e) { failed++; error = e; if (e.stop) break; }
    }
    onProgress?.(js.length, js.length);
    return { done, failed, error, total: js.length };
  }

  /* ---------- settings panel (shared by the voice window and guided setup) ---------- */
  const opts = (o, v) => Object.entries(o).map(([k, n]) => `<option value="${k}" ${k === v ? 'selected' : ''}>${esc(n)}</option>`).join('');
  function panel(bi) {
    const az = S.provider === 'azure';
    const known = elVoices?.some(v => v.id === S.elVoice);
    return `<div class="stack" data-voice-panel="${bi ? 'bi' : 'ta'}">
      <div class="seg" role="group" aria-label="Voice service"><button type="button" data-vp="azure" class="${az ? 'on' : ''}">Microsoft</button><button type="button" data-vp="eleven" class="${az ? '' : 'on'}">ElevenLabs</button></div>
      ${az ? `
        <p class="help">Has Singapore Tamil voices. You need a key: in the <a href="https://portal.azure.com/#create/Microsoft.CognitiveServicesSpeechServices" target="_blank" rel="noopener">Azure portal</a>, create a Speech resource, then copy Key 1 from “Keys and Endpoint”.</p>
        <div class="grid2"><label class="field"><span>Microsoft Speech key</span><input type="password" autocomplete="off" data-vs="azureKey" value="${esc(S.azureKey)}"></label>
        <label class="field"><span>Region of your resource</span><select data-vs="region">${opts(REGIONS, S.region)}</select></label></div>
        <div class="${bi ? 'grid2' : 'stack'}"><label class="field"><span>Tamil voice</span><select data-vs="azTa">${opts(AZ_TA, S.azTa)}</select></label>
        ${bi ? `<label class="field"><span>English voice</span><select data-vs="azEn">${opts(AZ_EN, S.azEn)}</select></label>` : ''}</div>` : `
        <p class="help">Expressive storytelling voices. You need a key from <a href="https://elevenlabs.io/app/settings/api-keys" target="_blank" rel="noopener">ElevenLabs API keys</a>. Audio uses your ElevenLabs credits.</p>
        <div class="grid2"><label class="field"><span>ElevenLabs key</span><input type="password" autocomplete="off" data-vs="elKey" value="${esc(S.elKey)}"></label>
        <label class="field"><span>Model</span><select data-vs="elModel">${opts(EL_MODELS, S.elModel)}</select></label></div>
        <div class="field"><span>Voice</span><div class="row">${elVoices ? `<select data-vs="elVoice" style="flex:1"><option value="">Choose a voice…</option>${elVoices.map(v => `<option value="${esc(v.id)}" ${v.id === S.elVoice ? 'selected' : ''}>${esc(v.name)}</option>`).join('')}${S.elVoice && !known ? `<option value="${esc(S.elVoice)}" selected>Voice ID ${esc(S.elVoice)}</option>` : ''}</select>` : `<input data-vs="elVoice" style="flex:1" value="${esc(S.elVoice)}" placeholder="Paste a voice ID, or load your voices">`}<button type="button" class="btn sm" data-v-load>Load my voices</button></div></div>`}
      ${az || S.elModel === 'eleven_multilingual_v2' ? `<label class="field"><span>Reading speed</span><select data-vs="rate">${opts({ '-25': 'Slow · young readers', '-10': 'A little slow', 0: 'Normal' }, String(S.rate))}</select></label>` : ''}
      <label class="row help"><input type="checkbox" data-vs="remember" ${S.remember ? 'checked' : ''}> Remember my key on this computer (untick on a shared computer)</label>
      <div class="row"><button type="button" class="btn sm" data-v-try>▶ Try the voice</button><span class="help" data-v-msg role="status"></span></div>
      <p class="help">Your key stays in this browser. It is never put in the project file or the exported e-book.</p></div>`;
  }
  function redraw(el) { const p = el.closest('[data-voice-panel]'); if (p) p.outerHTML = panel(p.dataset.voicePanel === 'bi'); }
  function setField(t) {
    const k = t.dataset.vs; S[k] = t.type === 'checkbox' ? t.checked : k === 'rate' ? +t.value : t.value;
    if (k === 'elKey') elVoices = null;
    persist();
  }
  document.addEventListener('input', e => { if (e.target.dataset?.vs && e.target.tagName === 'INPUT') setField(e.target); });
  document.addEventListener('change', e => { if (e.target.dataset?.vs && e.target.tagName === 'SELECT') { setField(e.target); if (e.target.dataset.vs === 'elModel') redraw(e.target); } });
  let tryAudio = null;
  document.addEventListener('click', async e => {
    const b = e.target.closest?.('[data-vp],[data-v-load],[data-v-try]'); if (!b) return;
    if (b.dataset.vp) { S.provider = b.dataset.vp; persist(); return redraw(b); }
    const p = b.closest('[data-voice-panel]'), say = m => { const x = p.querySelector('[data-v-msg]'); if (x) x.textContent = m; };
    b.disabled = true;
    try {
      if (b.dataset.vLoad != null) {
        if (!S.elKey) throw fail('Add your key first.');
        say('Loading…'); const j = await (await elFetch('/v2/voices?page_size=100')).json();
        elVoices = (j.voices || []).map(v => ({ id: v.voice_id, name: v.name + (v.labels?.language ? ' · ' + v.labels.language : '') }));
        if (!S.elVoice && elVoices[0]) { S.elVoice = elVoices[0].id; persist(); }
        return redraw(b);
      }
      say('Making a short sample…');
      const url = await synth('வணக்கம்! நான் உங்களுக்கு இந்தக் கதையைப் படித்துக் காட்டுகிறேன்.', 'ta');
      tryAudio?.pause(); tryAudio = new Audio(url); await tryAudio.play(); say('Playing');
    } catch (err) { say(err.message || 'Something went wrong.'); }
    b.disabled = false;
  });

  return { MODES, ready, panel, jobs, run, stale, clean, chars: js => js.reduce((n, j) => n + j.text.length, 0) };
})();
