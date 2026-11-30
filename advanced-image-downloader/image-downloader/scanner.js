// Injected into the web page. Must be fully self-contained.
function scanPage() {
  const found = new Map();
  const add = (raw, alt) => {
    if (!raw) return;
    let url;
    try { url = new URL(raw, document.baseURI).href; } catch { return; }
    if (!/^(https?:|data:image\/|blob:)/i.test(url)) return;
    if (!found.has(url)) found.set(url, { url, alt: (alt || '').slice(0, 80) });
  };
  const largest = (srcset) => {
    let best = null, score = -1;
    // Split only where a comma follows a descriptor or precedes whitespace (URLs may contain commas).
    for (const part of (srcset || '').split(/,\s+|(?<=\s[\d.]+[wx]),/)) {
      const [u, d] = part.trim().split(/\s+/);
      const n = parseFloat(d) || 1;
      if (u && n > score) { best = u; score = n; }
    }
    return best;
  };
  const roots = [document];
  for (let i = 0; i < roots.length; i++) {
    for (const el of roots[i].querySelectorAll('*')) {
      if (el.shadowRoot) roots.push(el.shadowRoot);
      const tag = el.localName;
      if (tag === 'img') {
        add(el.currentSrc || el.getAttribute('src'), el.alt);
        add(largest(el.getAttribute('srcset')), el.alt);
        for (const a of ['data-src', 'data-lazy-src', 'data-original', 'data-zoom-image']) add(el.getAttribute(a), el.alt);
        add(largest(el.getAttribute('data-srcset')), el.alt);
      } else if (tag === 'source' && el.parentElement?.localName === 'picture') {
        add(largest(el.getAttribute('srcset')));
      } else if (tag === 'video') {
        add(el.getAttribute('poster'));
      } else if (tag === 'a') {
        const h = el.getAttribute('href');
        if (h && /\.(jpe?g|png|webp|gif|avif|bmp|svg)(\?|#|$)/i.test(h)) add(h);
      } else if (tag === 'image') {
        add(el.getAttribute('href') || el.getAttribute('xlink:href'));
      } else if (tag === 'svg') {
        const r = el.getBoundingClientRect();
        if (r.width >= 32 && r.height >= 32 && !el.querySelector('use')) {
          const copy = el.cloneNode(true);
          copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
          copy.setAttribute('width', Math.round(r.width));
          copy.setAttribute('height', Math.round(r.height));
          add('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(copy)), 'inline-svg');
        }
      }
      for (const pseudo of [null, '::before', '::after']) {
        const bg = getComputedStyle(el, pseudo).backgroundImage;
        if (bg && bg !== 'none') for (const m of bg.matchAll(/url\((["']?)(.*?)\1\)/g)) add(m[2]);
      }
    }
  }
  document.querySelectorAll('meta[property="og:image"], meta[name="twitter:image"]').forEach((m) => add(m.content));
  return [...found.values()];
}

// Reads an image from inside the page (needed for blob: URLs and some protected images).
async function readInPage(url) {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise((ok) => {
      const r = new FileReader();
      r.onload = () => ok(r.result);
      r.onerror = () => ok(null);
      r.readAsDataURL(blob);
    });
  } catch { return null; }
}

async function autoScroll() {
  const start = window.scrollY;
  for (let i = 0; i < 40; i++) {
    window.scrollBy(0, window.innerHeight * 0.9);
    await new Promise((r) => setTimeout(r, 350));
    if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 5) break;
  }
  window.scrollTo(0, start);
}
