// Pure helpers: type detection, conversion, PDF and ZIP.
function sniffType(b) {
  const s = (i, n) => String.fromCharCode(...b.subarray(i, i + n));
  if (b[0] === 0x89 && s(1, 3) === 'PNG') return 'png';
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpg';
  if (s(0, 4) === 'GIF8') return 'gif';
  if (s(0, 4) === 'RIFF' && s(8, 4) === 'WEBP') return 'webp';
  if (s(4, 4) === 'ftyp' && /avi[fs]/.test(s(8, 24))) return 'avif';
  if (s(0, 2) === 'BM') return 'bmp';
  if (b[0] === 0 && b[1] === 0 && b[2] === 1 && b[3] === 0) return 'ico';
  const head = new TextDecoder().decode(b.subarray(0, 2000)).trimStart();
  if (head.startsWith('<') && /<svg[\s>]/i.test(head) && !/<html[\s>]/i.test(head)) return 'svg';
  return null;
}

const MIME = { png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif', avif: 'image/avif', bmp: 'image/bmp', ico: 'image/x-icon', svg: 'image/svg+xml' };

async function decodeImage(blob, type) {
  if (type !== 'svg') {
    const bmp = await createImageBitmap(blob);
    return { src: bmp, width: bmp.width, height: bmp.height };
  }
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return { src: img, width: img.naturalWidth || 1024, height: img.naturalHeight || 1024 };
  } finally { URL.revokeObjectURL(url); }
}

const toBlob = (canvas, mime, q) => new Promise((ok, no) =>
  canvas.toBlob((b) => (b && b.type === mime ? ok(b) : no(new Error('এই ছবি convert করা যায়নি (সম্ভবত অনেক বড়)'))), mime, q));

async function convertImage(blob, type, format, quality, maxWidth) {
  if (format === 'original') return { blob, ext: type };
  const { src, width, height } = await decodeImage(blob, type);
  const scale = maxWidth > 0 && width > maxWidth ? maxWidth / width : 1;
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const ctx = canvas.getContext('2d');
  if (format === 'jpg' || format === 'pdf') { // no transparency: use white, not black
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(src, 0, 0, canvas.width, canvas.height);
  if (format === 'pdf') {
    const jpg = new Uint8Array(await (await toBlob(canvas, 'image/jpeg', quality)).arrayBuffer());
    return { blob: makePdf(jpg, canvas.width, canvas.height), ext: 'pdf' };
  }
  const mime = MIME[format];
  return { blob: await toBlob(canvas, mime, quality), ext: format };
}

function makePdf(jpg, w, h) {
  const enc = new TextEncoder();
  const chunks = [], offsets = [];
  let length = 0;
  const push = (d) => { const u = typeof d === 'string' ? enc.encode(d) : d; chunks.push(u); length += u.length; };
  // 96 px = 72 pt. PDF pages are limited to 14400 pt per side.
  const k = Math.min(0.75, 14400 / Math.max(w, h));
  const pw = +(w * k).toFixed(2), ph = +(h * k).toFixed(2);
  const content = `q ${pw} 0 0 ${ph} 0 0 cm /Im0 Do Q`;
  const obj = (n, body) => { offsets[n] = length; push(`${n} 0 obj\n`); body(); push('\nendobj\n'); };
  push('%PDF-1.4\n');
  obj(1, () => push('<< /Type /Catalog /Pages 2 0 R >>'));
  obj(2, () => push('<< /Type /Pages /Kids [3 0 R] /Count 1 >>'));
  obj(3, () => push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pw} ${ph}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>`));
  obj(4, () => { push(`<< /Type /XObject /Subtype /Image /Width ${w} /Height ${h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>\nstream\n`); push(jpg); push('\nendstream'); });
  obj(5, () => push(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`));
  const xref = length;
  push('xref\n0 6\n0000000000 65535 f \n');
  for (let n = 1; n <= 5; n++) push(String(offsets[n]).padStart(10, '0') + ' 00000 n \n');
  push(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
  return new Blob(chunks, { type: 'application/pdf' });
}

const CRC = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n >>> 0;
});
function crc32(data) {
  let c = 0xffffffff;
  for (let i = 0; i < data.length; i++) c = CRC[(c ^ data[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

// Uncompressed ZIP (images are already compressed). files: [{name, data: Uint8Array}]
function makeZip(files) {
  const enc = new TextEncoder(), parts = [], central = [];
  const now = new Date();
  const time = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
  const date = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
  let offset = 0;
  for (const f of files) {
    const name = enc.encode(f.name), crc = crc32(f.data);
    const local = new DataView(new ArrayBuffer(30));
    [[0, 0x04034b50, 4], [4, 20, 2], [6, 0x0800, 2], [10, time, 2], [12, date, 2], [14, crc, 4], [18, f.data.length, 4], [22, f.data.length, 4], [26, name.length, 2]]
      .forEach(([p, v, n]) => (n === 4 ? local.setUint32(p, v, true) : local.setUint16(p, v, true)));
    const cd = new DataView(new ArrayBuffer(46));
    [[0, 0x02014b50, 4], [4, 20, 2], [6, 20, 2], [8, 0x0800, 2], [12, time, 2], [14, date, 2], [16, crc, 4], [20, f.data.length, 4], [24, f.data.length, 4], [28, name.length, 2], [42, offset, 4]]
      .forEach(([p, v, n]) => (n === 4 ? cd.setUint32(p, v, true) : cd.setUint16(p, v, true)));
    parts.push(local, name, f.data);
    central.push(cd, name);
    offset += 30 + name.length + f.data.length;
  }
  const size = central.reduce((s, c) => s + c.byteLength, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, files.length, true); end.setUint16(10, files.length, true);
  end.setUint32(12, size, true); end.setUint32(16, offset, true);
  return new Blob([...parts, ...central, end], { type: 'application/zip' });
}

function cleanName(s) {
  let n = (s || '').normalize('NFC').replace(/[<>:"/\\|?*\x00-\x1f​-‏‪-‮]/g, '_').trim().slice(0, 60).replace(/^[. ]+|[. ]+$/g, '');
  if (/^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(n)) n = '_' + n;
  return n;
}

function baseName(url) {
  if (!/^https?:/i.test(url)) return 'image';
  let last = new URL(url).pathname.split('/').pop() || '';
  try { last = decodeURIComponent(last); } catch {}
  return cleanName(last.replace(/\.[a-z0-9]{2,5}$/i, '')) || 'image';
}
