const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
let tabId = Number(params.get('tabId')) || null;
const items = new Map(); // url -> item
let busy = false;

const status = (t) => { $('status').textContent = t; };

async function runInPage(func, args = []) {
  const res = await chrome.scripting.executeScript({ target: { tabId }, func, args });
  return res[0]?.result;
}

async function fetchImage(url) {
  let blob = null, reason = '';
  if (!url.startsWith('blob:')) {
    try {
      const res = await fetch(url, { credentials: 'include', signal: AbortSignal.timeout(30000) });
      if (res.ok) blob = await res.blob(); else reason = 'HTTP ' + res.status;
    } catch (e) { reason = e.message; }
  }
  let type = blob && sniffType(new Uint8Array(await blob.arrayBuffer()));
  if (!type && tabId) { // fallback: ask the original page for it
    const dataUrl = await runInPage(readInPage, [url]).catch(() => null);
    if (dataUrl) {
      blob = await (await fetch(dataUrl)).blob();
      type = sniffType(new Uint8Array(await blob.arrayBuffer()));
    }
  }
  if (!type) throw new Error(reason || 'ছবি পাওয়া যায়নি');
  return { blob: new Blob([blob], { type: MIME[type] }), type };
}

async function prepare(item, format, index) {
  const { blob, type } = await fetchImage(item.url);
  const out = await convertImage(blob, type, format, $('quality').value / 100, Number($('maxWidth').value));
  const prefix = cleanName($('prefix').value);
  const name = prefix ? `${prefix}-${String(index).padStart(3, '0')}` : baseName(item.url);
  return { name, ext: out.ext, blob: out.blob };
}

async function saveBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  await chrome.downloads.download({ url, filename, conflictAction: 'uniquify' });
  setTimeout(() => URL.revokeObjectURL(url), 120000);
}

async function runBatch(list, zip, format = $('format').value) {
  if (busy) return;
  if (!list.length) return status('আগে অন্তত একটি ছবি select করুন।');
  busy = true;
  document.querySelectorAll('button').forEach((b) => (b.disabled = true));
  const files = [], used = new Set(), errors = [];
  let done = 0, bytes = 0;
  try {
    for (let i = 0; i < list.length; i++) {
      status(`কাজ চলছে ${i + 1}/${list.length}…`);
      try {
        const f = await prepare(list[i], format, i + 1);
        if (zip) {
          bytes += f.blob.size;
          if (bytes > 500e6) { errors.push('ZIP 500 MB ছাড়িয়েছে, বাকিগুলো বাদ গেছে'); break; }
          let filename = `${f.name}.${f.ext}`;
          for (let n = 2; used.has(filename.toLowerCase()); n++) filename = `${f.name} (${n}).${f.ext}`;
          used.add(filename.toLowerCase());
          files.push({ name: filename, data: new Uint8Array(await f.blob.arrayBuffer()) });
        } else {
          await saveBlob(f.blob, `${f.name}.${f.ext}`);
        }
        done++;
      } catch (e) { errors.push(e.message); }
    }
    if (zip && files.length) await saveBlob(makeZip(files), `images-${Date.now()}.zip`);
    status(`${done}টি ছবির download শুরু হয়েছে।` + (errors.length ? ` ${errors.length}টি সমস্যা: ${errors[0]}` : ''));
  } catch (e) {
    status('Download ব্যর্থ: ' + e.message);
  } finally {
    busy = false;
    document.querySelectorAll('button').forEach((b) => (b.disabled = false));
  }
}

function guessType(url) {
  const m = url.match(/^data:image\/([a-z+-]+)/i) || url.split(/[?#]/)[0].match(/\.(jpe?g|png|webp|gif|avif|bmp|ico|svg)$/i);
  return m ? m[1].toLowerCase().replace('jpeg', 'jpg').replace('svg+xml', 'svg') : 'অন্যান্য';
}

function addCard({ url, alt }, preview) {
  if (items.has(url)) return;
  const el = (tag, cls, text) => Object.assign(document.createElement(tag), { className: cls || '', textContent: text || '' });
  const card = el('article', 'card'), thumb = el('div', 'thumb'), img = el('img'), meta = el('div', 'meta');
  const check = el('input'), info = el('span', '', '…'), copy = el('button', '', 'Link'), one = el('button', '', '⬇');
  const item = { url, alt, card, check, type: guessType(url), w: 0, h: 0, loaded: false, failed: false };
  check.type = 'checkbox';
  check.setAttribute('aria-label', 'ছবি select');
  img.alt = alt;
  img.title = url.slice(0, 300);
  img.onload = () => {
    Object.assign(item, { w: img.naturalWidth, h: img.naturalHeight, loaded: true });
    info.textContent = `${item.w}×${item.h} ${item.type}`;
    applyFilters();
  };
  img.onerror = () => { item.failed = item.loaded = true; info.textContent = 'preview নেই'; applyFilters(); };
  img.src = preview || url;
  const sync = () => card.classList.toggle('selected', check.checked);
  item.sync = sync;
  check.onchange = () => { sync(); applyFilters(); };
  thumb.onclick = () => { check.checked = !check.checked; check.onchange(); };
  copy.onclick = async () => { await navigator.clipboard.writeText(url); status('Link copy হয়েছে।'); };
  one.title = 'শুধু এই ছবি download';
  one.onclick = () => runBatch([item], false);
  thumb.append(img);
  meta.append(check, info, copy, one);
  card.append(thumb, meta);
  $('grid').append(card);
  items.set(url, item);
  if (![...$('typeFilter').options].some((o) => o.value === item.type)) $('typeFilter').add(new Option(item.type, item.type));
}

const visible = () => [...items.values()].filter((i) => !i.card.hidden);
const selected = () => visible().filter((i) => i.check.checked); // hidden images are never downloaded

function applyFilters() {
  const minW = Number($('minW').value), minH = Number($('minH').value), type = $('typeFilter').value;
  const q = $('search').value.toLowerCase();
  for (const i of items.values()) {
    const tooSmall = i.loaded && !i.failed && (i.w < minW || i.h < minH);
    i.card.hidden = tooSmall || (type && i.type !== type) || (q && !`${i.url} ${i.alt}`.toLowerCase().includes(q));
  }
  if (!busy) status(`${items.size}টির মধ্যে ${visible().length}টি দেখানো হচ্ছে, ${selected().length}টি selected`);
}

async function scan() {
  if (!tabId) return;
  status('Scan চলছে…');
  try {
    const frames = await chrome.scripting.executeScript({ target: { tabId, allFrames: true }, func: scanPage });
    for (const frame of frames) {
      for (const found of frame.result || []) {
        if (items.has(found.url)) continue;
        // blob: URLs only work inside their page, so fetch a copy for the preview.
        const preview = found.url.startsWith('blob:') ? await runInPage(readInPage, [found.url]).catch(() => null) : null;
        addCard(found, preview);
      }
    }
    applyFilters();
    if (!items.size) status('এই পেজে কোনো ছবি পাওয়া যায়নি।');
  } catch (e) {
    status('এই পেজ scan করা যাচ্ছে না। (chrome:// বা Web Store পেজে extension চলে না, অথবা মূল tab বন্ধ।) ' + e.message);
  }
}

$('quality').oninput = () => { $('qualityOut').textContent = $('quality').value + '%'; };
for (const id of ['minW', 'minH', 'typeFilter', 'search']) $(id).oninput = applyFilters;
$('selectAll').onclick = () => { visible().forEach((i) => { i.check.checked = true; i.sync(); }); applyFilters(); };
$('selectNone').onclick = () => { items.forEach((i) => { i.check.checked = false; i.sync(); }); applyFilters(); };
$('download').onclick = () => runBatch(selected(), false);
$('zip').onclick = () => runBatch(selected(), true);
$('rescan').onclick = scan;
$('scroll').onclick = async () => {
  if (!tabId) return;
  status('মূল পেজ scroll হচ্ছে…');
  try {
    await chrome.tabs.update(tabId, { active: true }); // lazy images load only in a visible tab
    const me = await chrome.tabs.getCurrent();
    await runInPage(autoScroll);
    await chrome.tabs.update(me.id, { active: true });
    await scan();
  } catch (e) { status('Scroll করা যায়নি: ' + e.message); }
};

(async () => {
  const key = params.get('job');
  if (!key) return scan();
  const job = (await chrome.storage.session.get(key))[key];
  if (!job) return status('এই download request আর নেই। ছবিতে আবার right-click করুন।');
  await chrome.storage.session.remove(key); // refresh must not download again
  tabId = job.tabId;
  $('format').value = job.format;
  $('minW').value = $('minH').value = 0;
  addCard({ url: job.url, alt: '' });
  await runBatch([...items.values()], false, job.format);
})();
