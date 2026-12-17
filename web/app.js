'use strict';
const $ = (id) => document.getElementById(id);
const data = JSON.parse($('records').textContent);
const clips = new Map(data.clips.map((c) => [c.id, c]));
const toBytes = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
const blob = (b64, type) => URL.createObjectURL(new Blob([toBytes(b64)], { type }));
for (const clip of clips.values()) clip.href = blob(clip.wav, 'audio/wav');
const imageURL = blob(data.image, 'application/octet-stream');
for (const row of Object.values(data.runs)) row.href = blob(row.file, 'application/json');
let zh =
  location.hash === '#zh' || (location.hash !== '#en' && /^zh/.test(navigator.language));
const tr = (en, cn) => (zh ? cn : en);
const title = (c) => (zh ? c.zh : c.en.charAt(0).toUpperCase() + c.en.slice(1));
const playIcon =
  '<svg viewBox="0 0 18 18" aria-hidden="true"><path d="M4 1L17 9 4 17Z"/></svg><svg viewBox="0 0 18 18" aria-hidden="true"><path d="M3 2H7V16H3ZM11 2H15V16H11Z"/></svg>';
const down =
  '<svg width="17" height="17" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M10 2V13M5 8L10 13 15 8M3 14V18H17V14"/></svg>';
const player = new Audio();
let active,
  sequence = 0;
function describe(c, pause = false) {
  return (pause ? tr('Pause ', '暫停 ') : tr('Play ', '播放 ')) + title(c);
}
function control(c) {
  const svg =
    '<svg viewBox="0 0 480 100" preserveAspectRatio="none" aria-hidden="true">' +
    c.points
      .map(
        (h, i) =>
          '<rect x="' +
          i * 4 +
          '" width="2.7" y="' +
          (100 - h) / 2 +
          '" height="' +
          h +
          '" rx="1.25"/>'
      )
      .join('') +
    '</svg>';
  return (
    '<button class="play" aria-label="' +
    describe(c) +
    '">' +
    playIcon +
    '</button>' +
    '<div class="wave">' +
    svg +
    svg +
    '<input aria-label="' +
    tr('Seek ', '移動播放位置 ') +
    title(c) +
    '" type="range" value="0" min="0" max="' +
    c.duration +
    '" step=".01"></div>' +
    '<time>' +
    c.duration.toFixed(2) +
    's</time>'
  );
}
function displayActive(node, on) {
  node.classList.toggle('playing', on);
  node
    .querySelector('.play')
    .setAttribute('aria-label', describe(clips.get(node.dataset.clip), on));
}
function paint(node, t, showTime = true) {
  const c = clips.get(node.dataset.clip);
  node
    .querySelector('.wave')
    .style.setProperty('--pct', Math.min(100, (t / c.duration) * 100) + '%');
  const slider = node.querySelector('input');
  slider.value = t;
  slider.setAttribute('aria-valuetext', t.toFixed(2) + tr(' seconds', ' 秒'));
  node.querySelector('time').textContent = (showTime ? t : c.duration).toFixed(2) + 's';
}
function reset() {
  sequence++;
  player.pause();
  if (active) {
    paint(active, 0, false);
    displayActive(active, false);
  }
  active = undefined;
}
function select(node) {
  if (active === node) return;
  reset();
  active = node;
  player.src = clips.get(node.dataset.clip).href;
}
async function toggle(node) {
  select(node);
  if (!player.paused) {
    player.pause();
    displayActive(node, false);
    return;
  }
  const id = ++sequence;
  try {
    displayActive(node, true);
    $('status').textContent = '';
    await player.play();
  } catch (e) {
    if (id === sequence) {
      reset();
      $('status').className = 'sub';
      $('status').textContent = tr(
        'Audio unavailable. Try the WAV download.',
        '無法播放，請下載 WAV 試聽。'
      );
    }
  }
}
player.addEventListener('timeupdate', () => {
  if (active && Number.isFinite(player.currentTime)) paint(active, player.currentTime);
});
player.addEventListener('ended', reset);
document.addEventListener('click', (e) => {
  const btn = e.target.closest('.play');
  if (btn) toggle(btn.closest('[data-clip]'));
});
document.addEventListener('input', (e) => {
  if (e.target.type !== 'range') return;
  const node = e.target.closest('[data-clip]');
  const time = Number(e.target.value);
  select(node);
  player.currentTime = time;
  paint(node, time);
});
function comparison(where, row) {
  const clip = clips.get(row.hits[0].id);
  const n = row.hits.length;
  $(where).querySelector('.card').innerHTML =
    '<div class="meta"><code>' +
    row.query +
    '</code><span><em>' +
    row.match +
    '</em> &nbsp;' +
    tr('1 of ' + n, '第 1 筆，共 ' + n + ' 筆') +
    '</span></div>' +
    '<div class="name"><b>' +
    title(clip) +
    '</b><span lang="ja">' +
    clip.ja +
    '</span></div>' +
    '<div class="player" data-clip="' +
    clip.id +
    '">' +
    control(clip) +
    '</div>';
}
function filter() {
  const needle = $('search').value.trim().normalize('NFKC').toLowerCase();
  let count = 0;
  for (const node of $('sheet').querySelectorAll('.row')) {
    const c = clips.get(node.dataset.clip);
    const visible = c.labels.some((l) => l.toLowerCase().includes(needle));
    if (!visible && node === active) reset();
    node.hidden = !visible;
    if (visible) count++;
  }
  $('count').textContent = count + '/13';
  $('nothing').hidden = count !== 0;
}
function library() {
  $('sheet').innerHTML =
    data.clips
      .map(
        (c, i) =>
          '<div class="row" data-clip="' +
          c.id +
          '"><span class="num">' +
          String(i + 1).padStart(2, '0') +
          '</span>' +
          '<strong>' +
          title(c) +
          '</strong><span class="alias" lang="ja">' +
          c.ja +
          '</span>' +
          control(c) +
          '<a class="download" href="' +
          c.href +
          '" download="' +
          c.id +
          '.wav" aria-label="' +
          tr('Download ', '下載 ') +
          title(c) +
          ' WAV">' +
          down +
          ' WAV</a></div>'
      )
      .join('') +
    '<p class="sub" id="nothing">' +
    tr(
      'No label found. Try 雨, 足音 or glass.',
      '沒有符合的標籤。試試「雨」、「足音」或 glass。'
    ) +
    '</p>';
  filter();
}

function receipts() {
  const notes = {
    bare: tr(
      'The first of eight hits is a crow. The rain label is gone.',
      '首筆是烏鴉。八筆結果中沒有雨聲。'
    ),
    rain: tr(
      'One matching label and one WAV with the expected hash.',
      '找到唯一標籤，且雨聲檔案指紋相符。'
    ),
    steps: tr(
      'Wood or gravel? Both declare the same label. Ask for the surface.',
      '木地板或碎石都有足音。必須再確認材質。'
    ),
    snow: tr(
      'Partial hits only. Keep this cue unassigned.',
      '只有部分命中。這段音效留待確認。'
    ),
    prose: tr(
      '“Window” occurs in a description. It is not a cue label.',
      'window 出現在音效說明裡，未列為可選用的標籤。'
    ),
  };
  $('audit').innerHTML = Object.entries(data.runs)
    .map(
      ([key, row]) =>
        '<details><summary><code>' +
        row.query +
        '</code><span>' +
        notes[key] +
        '</span><small>' +
        row.match +
        ' / ' +
        row.hits.length +
        '</small></summary>' +
        '<div class="note"><p>' +
        tr('Terms kept', '保留詞彙') +
        '　<code>' +
        row.terms.map((t) => (t.phrase ? '"' + t.text + '"' : t.text)).join(' + ') +
        '</code></p><p>' +
        tr('In rank order', '搜尋排序') +
        '　<code>' +
        row.hits.map((h) => h.id).join(' → ') +
        '</code></p>' +
        '<p><code>' +
        row.receiptId +
        ' · ' +
        row.decision.status +
        '</code></p><p><code>SHA-256　' +
        row.digest +
        '</code></p>' +
        '<a href="' +
        row.href +
        '" download="' +
        key +
        '.receipt.json">' +
        tr('Save receipt', '下載憑證') +
        ' ↓</a></div></details>'
    )
    .join('');
  $('pin').innerHTML =
    '<code><b>sha256</b> &nbsp;' +
    data.pin.sha256 +
    '</code><code><b>stateRoot</b> &nbsp;' +
    data.pin.stateRoot +
    '</code><a style="color:inherit" href="' +
    imageURL +
    '" download="sounds.v5">' +
    tr('Save the V5 image', '下載 V5 資料包') +
    ' ↓</a>';
}
async function verify() {
  const info = $('checkStatus');
  if (!globalThis.crypto?.subtle) {
    info.textContent = tr(
      'Web Crypto is unavailable here. Use the repository CLI for a check.',
      '此環境無法使用 Web Crypto，請用專案中的命令列工具驗證。'
    );
    return;
  }
  $('check').disabled = true;
  info.textContent = tr('Checking…', '核對中…');
  async function same(bytes, want, label) {
    const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', toBytes(bytes)));
    const digest = [...hash].map((b) => b.toString(16).padStart(2, '0')).join('');
    if (digest !== want) throw Error(label);
  }
  try {
    await same(data.image, data.pin.sha256, 'sounds.v5');
    for (const c of data.clips) await same(c.wav, c.digest, c.id + '.wav');
    for (const row of Object.values(data.runs))
      await same(row.file, row.digest, row.receiptId);
    info.textContent = tr(
      '19/19 files match the embedded hashes. 13 WAVs, 5 receipts and 1 V5 image.',
      '19 份檔案皆符合頁內的 SHA-256 紀錄。共 13 段音效、5 份憑證與 1 個資料包。'
    );
  } catch (e) {
    info.textContent = tr('Check failed for ', '未通過核對 ') + e.message;
  } finally {
    $('check').disabled = false;
  }
}
function render() {
  reset();
  document.documentElement.lang = zh ? 'zh-Hant' : 'en';
  document
    .querySelectorAll('[data-en]')
    .forEach((el) => (el.textContent = zh ? el.dataset.zh : el.dataset.en));
  $('lang').textContent = tr('繁中', 'EN');
  $('checkStatus').textContent = '';
  comparison('a', data.runs.bare);
  comparison('b', data.runs.rain);
  library();
  receipts();
}
$('lang').onclick = () => {
  zh = !zh;
  render();
};
$('search').oninput = filter;
$('compare').onclick = () => {
  $('audit')
    .querySelectorAll('details')
    .forEach((el, i) => (el.open = i < 2));
  $('proof').scrollIntoView();
  $('audit').querySelector('summary').focus({ preventScroll: true });
};
$('jump').onclick = () => {
  $('proof').scrollIntoView();
  $('check').focus({ preventScroll: true });
};
$('check').onclick = verify;
render();
