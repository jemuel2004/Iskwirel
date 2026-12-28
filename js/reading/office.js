/* Reads PowerPoint and Word files into one simple shape:
 *
 *   { title, blocks, pictures }
 *
 * A block is a heading, a bullet, a paragraph or a table row:
 *   { type: 'head' | 'item' | 'text' | 'row', level, text, lead, cells, page }
 * `lead` is the bold start of a line ("Osmosis - the movement of water"), which
 * is often the term being explained. Nothing here touches the page.
 */
(function (Isk) {
  'use strict';

  const tidy = (s) => s.replace(/[\s\u00a0\u200b]+/g, ' ').trim();

  /* ------------------------------------------------------------------ */
  /* XML                                                                 */
  /* ------------------------------------------------------------------ */

  const ENTITIES = { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'" };
  const decode = (s) => s.replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi, (whole, hex, dec, name) => {
    const code = hex ? parseInt(hex, 16) : Number(dec);
    return name ? ENTITIES[name] ?? whole : code > 0 && code < 0x110000 ? String.fromCodePoint(code) : '';
  });
  const TOKEN = /<!--[\s\S]*?-->|<!\[CDATA\[([\s\S]*?)\]\]>|<[?!][^>]*>|<(\/?)([^\s/>]+)((?:"[^"]*"|'[^']*'|[^>"'])*?)(\/?)>|([^<]+)/g;

  /** Office files hold plain, tidy XML. Names lose their prefix: "a:t" is just "t". */
  function readXml(text) {
    const root = { name: '', at: '', kids: [] }, open = [root];
    for (const [, cdata, close, name, at, empty, words] of text.matchAll(TOKEN)) {
      const top = open[open.length - 1];
      if (words !== undefined || cdata !== undefined) { top.kids.push(cdata !== undefined ? cdata : decode(words)); continue; }
      if (!name) continue;
      if (close) { if (open.length > 1) open.pop(); continue; }
      const node = { name: name.replace(/^.*:/, ''), at, kids: [] };
      top.kids.push(node);
      if (!empty) open.push(node);
    }
    return root;
  }
  const attr = (node, name) => { const m = node && node.at.match(new RegExp(`(?:^|\\s)(?:[\\w.-]+:)?${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`)); return m ? decode(m[1] ?? m[2]) : undefined; };
  const linked = (node, name) => { const m = node && node.at.match(new RegExp(`\\s[\\w.-]+:${name}\\s*=\\s*["']([^"']*)`)); return m ? m[1] : undefined; };
  const kids = (node, name) => (node ? node.kids.filter((k) => k.name === name) : []);
  const kid = (node, ...path) => path.reduce((n, name) => (n ? n.kids.find((k) => k.name === name) : undefined), node);
  const all = (node, name, out = []) => { if (node) for (const k of node.kids) if (k.name) { if (k.name === name) out.push(k); else all(k, name, out); } return out; };

  /** The unzipped files by name, with their links to each other. */
  function shelf(files) {
    const text = (name) => (files[name] ? new TextDecoder().decode(files[name]) : ''), cache = new Map();
    const open = (name) => { if (!cache.has(name)) cache.set(name, readXml(text(name))); return cache.get(name); };
    const resolve = (from, target) => {
      if (target.startsWith('/')) return target.slice(1);
      const path = from.split('/').slice(0, -1);
      for (const part of target.split('/')) if (part === '..') path.pop(); else if (part !== '.') path.push(part);
      return path.join('/');
    };
    /** Where each r:id of a file points to. */
    const links = (name) => {
      const at = name.lastIndexOf('/'), out = {};
      for (const r of all(open(`${name.slice(0, at)}/_rels${name.slice(at)}.rels`), 'Relationship')) out[attr(r, 'Id')] = resolve(name, attr(r, 'Target') || '');
      return out;
    };
    return { has: (name) => Boolean(files[name]), open, links };
  }

  const bold = (props) => { const b = props && (attr(props, 'b') ?? (kid(props, 'b') ? attr(kid(props, 'b'), 'val') ?? '1' : undefined)); return b !== undefined && !/^(0|false|off)$/.test(b); };

  /** Pieces of a paragraph into lines, noting a bold start. */
  function linesOf(runs) {
    const lines = [[]];
    for (const r of runs) String(r.text).split(/[\n\v]/).forEach((text, i) => { if (i) lines.push([]); lines[lines.length - 1].push({ text, bold: r.bold }); });
    return lines.map((line) => {
      const text = tidy(line.map((r) => r.text).join('')), words = line.filter((r) => r.text.trim());
      const n = words.findIndex((r) => !r.bold), lead = n > 0 ? tidy(line.slice(0, line.indexOf(words[n])).map((r) => r.text).join('')) : '';
      // Other bold words in the line are often names worth knowing.
      const marks = [];
      for (const r of n < 0 ? [] : line) if (r.bold && marks.on) marks[marks.length - 1] += r.text; else { marks.on = r.bold; if (r.bold) marks.push(r.text); }
      const others = marks.map(tidy).filter((m) => /\p{L}{2}/u.test(m) && m !== lead && m.length < 70);
      return { text, lead: /[\p{L}\p{N}]/u.test(lead) ? lead : '', ...(others.length ? { marks: others } : {}), bold: words.length > 0 && n < 0 };
    }).filter((l) => l.text);
  }

  /* ------------------------------------------------------------------ */
  /* PowerPoint                                                          */
  /* ------------------------------------------------------------------ */

  const SKIP = /^(ftr|sldNum|dt|hdr)$/;

  Isk.readPptx = function (files) {
    const { has, open, links } = shelf(files), main = 'ppt/presentation.xml', to = links(main);
    let slides = all(open(main), 'sldId').map((s) => to[linked(s, 'id')]).filter((name) => name && has(name));
    if (!slides.length) slides = Object.keys(files).filter((n) => /^ppt\/slides\/slide\d+\.xml$/.test(n)).sort((a, b) => a.match(/\d+/) - b.match(/\d+/));
    const size = all(open(main), 'sldSz')[0], area = (Number(attr(size, 'cx')) || 9144000) * (Number(attr(size, 'cy')) || 6858000);
    const blocks = [], pictures = [];
    slides.forEach((name, i) => {
      const page = i + 1, tree = kid(open(name), 'sld', 'cSld', 'spTree'), to2 = links(name), frames = [];
      if (tree) walk(tree, to2, frames);
      // Titles first, then the way one reads: top to bottom, and side by side from the left.
      const beside = (a, b) => a.y !== null && b.y !== null && Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > Math.min(a.h, b.h) * 0.5;
      const placed = frames.every((f) => f.y !== null || f.title);
      if (placed) frames.sort((a, b) => a.y - b.y || a.x - b.x);
      const order = [];
      for (const f of frames) {
        let at = order.length;
        while (placed && at && beside(order[at - 1], f) && f.x < order[at - 1].x) at--;
        order.splice(at, 0, f);
      }
      order.sort((a, b) => Number(b.title) - Number(a.title));
      for (const f of order) for (const b of f.blocks) blocks.push({ ...b, page });
      const words = frames.reduce((n, f) => n + f.blocks.reduce((m, b) => m + (b.title ? 0 : (b.text || b.cells.join(' ')).length), 0), 0);
      // A slide that is only a picture has to be read as one.
      const shot = frames.filter((f) => f.picture && has(f.picture) && f.w * f.h > area * 0.2).sort((a, b) => b.w * b.h - a.w * a.h)[0];
      if (shot && words < 40) pictures.push({ page, name: shot.picture, at: blocks.length });
    });

    function walk(node, to2, frames) {
      for (const k of node.kids) {
        if (k.name === 'grpSp') walk(k, to2, frames);
        else if (k.name === 'AlternateContent') walk(kid(k, 'Choice') || kid(k, 'Fallback') || { kids: [] }, to2, frames);
        else if (k.name === 'sp') frames.push(shape(k));
        else if (k.name === 'graphicFrame') frames.push(...graphic(k, to2, open));
        else if (k.name === 'pic') frames.push({ ...place(kid(k, 'spPr', 'xfrm')), title: false, blocks: [], picture: to2[linked(all(k, 'blip')[0], 'embed')] });
      }
    }
    return { title: '', blocks, pictures };
  };

  const place = (xfrm) => {
    const off = kid(xfrm, 'off'), ext = kid(xfrm, 'ext');
    return off ? { x: Number(attr(off, 'x')), y: Number(attr(off, 'y')), w: Number(attr(ext, 'cx')) || 0, h: Number(attr(ext, 'cy')) || 0 } : { x: 0, y: null, w: 0, h: 0 };
  };

  const slideRuns = (p) => p.kids.flatMap((k) => (k.name === 'r' ? [{ text: kids(k, 't').map((t) => t.kids.join('')).join(''), bold: bold(kid(k, 'rPr')) }]
    : k.name === 'br' ? [{ text: '\n', bold: true }] : k.name === 'fld' && attr(k, 'type') !== 'slidenum' ? [{ text: kids(k, 't').map((t) => t.kids.join('')).join(''), bold: false }] : []));

  function shape(sp) {
    const ph = kid(sp, 'nvSpPr', 'nvPr', 'ph'), type = ph ? attr(ph, 'type') || 'body' : null, frame = { ...place(kid(sp, 'spPr', 'xfrm')), title: type === 'title' || type === 'ctrTitle', blocks: [] };
    if (type && SKIP.test(type)) return frame;
    for (const p of kids(kid(sp, 'txBody'), 'p')) {
      const props = kid(p, 'pPr'), level = Number(attr(props, 'lvl')) || 0;
      if (frame.title) { const text = tidy(slideRuns(p).map((r) => r.text).join('').replace(/[\n\v]/g, ' ')); if (text) frame.blocks.push({ type: 'head', level: 1, text, title: true }); continue; }
      const marked = kid(props, 'buChar') || kid(props, 'buAutoNum') || kid(props, 'buBlip'), item = marked || (!kid(props, 'buNone') && (type === 'body' || type === 'obj'));
      for (const l of linesOf(slideRuns(p))) frame.blocks.push({ type: item ? 'item' : 'text', level, ...l });
    }
    // A title over two lines is one title.
    if (frame.title && frame.blocks.length > 1) frame.blocks = [{ ...frame.blocks[0], text: frame.blocks.map((b) => b.text).join(' ') }];
    return frame;
  }

  /** Tables, and the drawn lists of SmartArt. */
  function graphic(node, to, open) {
    const at = { ...place(kid(node, 'xfrm')), title: false }, words = (p) => tidy(slideRuns(p).map((r) => r.text).join(''));
    const tables = all(node, 'tbl').map((t) => ({ ...at, blocks: rowsOf(kids(t, 'tr').map((tr) => kids(tr, 'tc').filter((tc) => attr(tc, 'hMerge') !== '1' && attr(tc, 'vMerge') !== '1').map((tc) => tidy(kids(kid(tc, 'txBody'), 'p').map(words).join(' '))))) }));
    const data = to[linked(all(node, 'relIds')[0], 'dm')];
    if (!data) return tables;
    // SmartArt keeps its texts as points, and who belongs to whom as connections.
    const model = open(data), points = new Map(all(model, 'pt').map((p) => [attr(p, 'modelId'), p])), under = new Map(), blocks = [];
    for (const c of all(model, 'cxn')) if ((attr(c, 'type') || 'parOf') === 'parOf') under.set(attr(c, 'srcId'), [...(under.get(attr(c, 'srcId')) || []), { id: attr(c, 'destId'), n: Number(attr(c, 'srcOrd')) || 0 }]);
    const add = (id, level) => {
      if (level > 8) return;
      for (const next of (under.get(id) || []).sort((a, b) => a.n - b.n)) {
        const text = tidy(kids(kid(points.get(next.id), 't'), 'p').map(words).join(' '));
        if (text) blocks.push({ type: 'item', level, text, lead: '' });
        add(next.id, level + (text ? 1 : 0));
      }
    };
    for (const [id, p] of points) if (attr(p, 'type') === 'doc') add(id, 0);
    return [...tables, { ...at, blocks }];
  }
  const rowsOf = (rows) => rows.filter((cells) => cells.some(Boolean)).map((cells) => ({ type: 'row', level: 0, text: '', cells }));

  /* ------------------------------------------------------------------ */
  /* PowerPoint 97-2003 (.ppt)                                           */
  /* ------------------------------------------------------------------ */

  /** The streams inside an old Office file, which is a small file system of its own. */
  function oldStreams(bytes) {
    const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), u32 = (at) => v.getUint32(at, true), u16 = (at) => v.getUint16(at, true);
    if (bytes.length < 1536 || u32(0) !== 0xe011cfd0) return null;
    const size = 1 << u16(0x1e), small = 1 << u16(0x20), cutoff = u32(0x38), last = 0xfffffffa, most = Math.ceil(bytes.length / size) + 1;
    const at = (sector) => (sector + 1) * size, fat = [], heads = [];
    for (let i = 0; i < 109; i++) heads.push(u32(0x4c + i * 4));
    for (let s = u32(0x44), n = 0; s < last && n < most; n++) { for (let i = 0; i < size / 4 - 1; i++) heads.push(u32(at(s) + i * 4)); s = u32(at(s) + size - 4); }
    for (const s of heads) if (s < last && at(s) + size <= bytes.length) for (let i = 0; i < size / 4; i++) fat.push(u32(at(s) + i * 4));
    const chain = (start, table, unit, from) => {
      const parts = [];
      for (let s = start; s < last && parts.length < table.length; s = table[s]) parts.push(from(s, unit));
      const out = new Uint8Array(parts.length * unit);
      parts.forEach((p, i) => out.set(p, i * unit));
      return out;
    };
    const big = (start) => chain(start, fat, size, (s) => bytes.subarray(at(s), at(s) + size));
    const list = big(u32(0x30)), d = new DataView(list.buffer), entries = {};
    for (let i = 0; i + 128 <= list.length; i += 128) {
      const n = d.getUint16(i + 0x40, true);
      if (n > 2 && n <= 64) entries[new TextDecoder('utf-16le').decode(list.subarray(i, i + n - 2))] = { start: d.getUint32(i + 0x74, true), size: d.getUint32(i + 0x78, true) };
    }
    const mini = big(u32(0x3c)), m = new DataView(mini.buffer), miniFat = Array.from({ length: mini.length >> 2 }, (_, i) => m.getUint32(i * 4, true));
    const box = entries['Root Entry'] ? big(entries['Root Entry'].start) : new Uint8Array(0);
    return (name) => {
      const e = entries[name];
      if (!e) return null;
      return (e.size < cutoff ? chain(e.start, miniFat, small, (s) => box.subarray(s * small, (s + 1) * small)) : big(e.start)).subarray(0, e.size);
    };
  }

  Isk.readPpt = function (bytes) {
    const stream = oldStreams(bytes), doc = stream && stream('PowerPoint Document'), user = stream && stream('Current User');
    if (!doc) return null;
    const v = new DataView(doc.buffer, doc.byteOffset, doc.byteLength), blocks = [];
    const record = (at) => (at + 8 <= doc.length ? { kind: v.getUint16(at + 2, true), group: (v.getUint16(at, true) & 15) === 15, n: v.getUint16(at, true) >> 4, from: at + 8, to: Math.min(doc.length, at + 8 + v.getUint32(at + 4, true)) } : null);
    const inside = (r) => { const out = []; for (let at = r.from, next; at < r.to && (next = record(at)); at = next.to) out.push(next); return out; };
    const deep = (r, kind) => inside(r).flatMap((k) => (k.kind === kind ? [k] : k.group ? deep(k, kind) : []));

    // Later saves are added at the end. This finds the newest version of every part.
    const where = new Map();
    let main = null;
    for (let at = user && user.length >= 20 ? new DataView(user.buffer, user.byteOffset).getUint32(16, true) : 0, n = 0; at && n < 999; n++) {
      const edit = record(at);
      if (!edit || edit.kind !== 0x0ff5) break;
      const table = record(v.getUint32(edit.from + 12, true));
      if (main === null) main = v.getUint32(edit.from + 16, true);
      for (let p = table.from; p + 4 <= table.to;) {
        const head = v.getUint32(p, true);
        p += 4;
        for (let i = 0; i < head >>> 20 && p + 4 <= table.to; i++, p += 4) if (!where.has((head & 0xfffff) + i)) where.set((head & 0xfffff) + i, v.getUint32(p, true));
      }
      at = v.getUint32(edit.from + 8, true);
    }
    let top = where.has(main) ? record(where.get(main)) : null;
    if (!top || top.kind !== 0x03e8) for (let at = 0, r; (r = record(at)); at = r.to) if (r.kind === 0x03e8) top = r;
    const list = top && inside(top).find((r) => r.kind === 0x0ff0 && r.n === 0);
    if (!list) return null;

    /** Runs of text records into paragraphs: the kind of text, the text itself, then its style. */
    const texts = (records) => {
      const out = [];
      for (const r of records) {
        if (r.kind === 0x0f9f) out.push({ kind: v.getUint32(r.from, true), text: '', style: null });
        else if (!out.length) continue;
        else if (r.kind === 0x0fa0) out[out.length - 1].text = new TextDecoder('utf-16le').decode(doc.subarray(r.from, r.to));
        else if (r.kind === 0x0fa8) out[out.length - 1].text = new TextDecoder('windows-1252').decode(doc.subarray(r.from, r.to));
        else if (r.kind === 0x0fa1) out[out.length - 1].style = r;
      }
      return out;
    };
    const add = ({ kind, text, style }, page) => {
      const title = kind === 0 || kind === 6, body = kind === 1 || kind === 7 || kind === 8, { levels, bolds } = styleOf(v, style, text.length + 1);
      if (title) { if (tidy(text)) blocks.push({ type: 'head', level: 1, text: tidy(text.replace(/[\r\v]/g, ' ')), title: true, page }); return; }
      let at = 0;
      for (const p of text.split('\r')) {
        const runs = [];
        for (let i = 0; i < p.length; i++) { const b = bolds[at + i] === 1; if (runs.length && runs[runs.length - 1].bold === b) runs[runs.length - 1].text += p[i]; else runs.push({ text: p[i], bold: b }); }
        for (const l of linesOf(runs)) blocks.push({ type: body ? 'item' : 'text', level: levels[at] || 0, ...l, page });
        at += p.length + 1;
      }
    };

    /** The text boxes of a drawing, each with its place. A group laid out like a grid is a table. */
    const boxes = (r) => {
      const out = [], group = [];
      for (const k of inside(r)) {
        if (k.kind === 0xf003) out.push(...boxes(k));
        else if (k.kind === 0xf002) out.push(...boxes(k));
        else if (k.kind === 0xf004) {
          const parts = inside(k), own = parts.find((p) => p.kind === 0xf010), child = parts.find((p) => p.kind === 0xf00f), box = parts.find((p) => p.kind === 0xf00d);
          const [y, x] = own && own.to - own.from === 8 ? [v.getInt16(own.from, true), v.getInt16(own.from + 2, true)] : child ? [v.getInt32(child.from + 4, true), v.getInt32(child.from, true)] : [0, 0];
          const said = box ? texts(inside(box)).filter((t) => t.text !== '*') : [];
          if (parts.some((p) => p.kind === 0xf009)) out.push({ y, x, group: true, texts: [] });
          else if (box && !inside(box).some((p) => p.kind === 0x0f9e)) (child ? group : out).push({ y, x, texts: said });
        }
      }
      const ys = [...new Set(group.map((g) => g.y))].sort((a, b) => a - b), xs = [...new Set(group.map((g) => g.x))].sort((a, b) => a - b), at = out.find((o) => o.group) || { y: 0, x: 0 };
      const grid = ys.length > 1 && xs.length > 1 && group.length > ys.length * xs.length * 0.6;
      const found = grid ? [{ y: at.y, x: at.x, texts: [], rows: ys.map((y) => xs.map((x) => tidy(group.filter((g) => g.y === y && g.x === x).flatMap((g) => g.texts.map((t) => t.text)).join(' ')))) }] : group;
      return [...out.filter((o) => !o.group), ...found];
    };

    // The outline holds titles and bullets; other text boxes are in each slide's drawing.
    const slides = [];
    for (const r of inside(list)) if (r.kind === 0x03f3) slides.push({ id: v.getUint32(r.from, true), records: [] }); else if (slides.length) slides[slides.length - 1].records.push(r);
    slides.forEach((s, i) => {
      texts(s.records).forEach((t) => add(t, i + 1));
      const slide = where.has(s.id) && record(where.get(s.id));
      if (!slide || slide.kind !== 0x03ee) return;
      for (const box of deep(slide, 0xf002).flatMap(boxes).sort((a, b) => a.y - b.y || a.x - b.x)) {
        for (const b of rowsOf(box.rows || [])) blocks.push({ ...b, page: i + 1 });
        box.texts.forEach((t) => add(t, i + 1));
      }
    });
    return { title: '', blocks, pictures: [] };
  };

  /** Bullet levels and bold letters of one text, from its packed style record. */
  function styleOf(v, r, length) {
    const levels = [], bolds = [];
    let at = r ? r.from : 0;
    const two = () => { at += 2; return v.getUint16(at - 2, true); }, four = () => { at += 4; return v.getUint32(at - 4, true); };
    try {
      for (let n = 0; r && n < length && at < r.to;) {
        const count = four(), level = two(), mask = four(), has = (bits) => (mask & bits) !== 0;
        for (let i = 0; i < count && n < length; i++) levels[n++] = level;
        for (const [bits, bytes] of [[0xf, 2], [0x80, 2], [0x10, 2], [0x40, 2], [0x20, 4], [0x800, 2], [0x1000, 2], [0x2000, 2], [0x4000, 2], [0x100, 2], [0x400, 2], [0x8000, 2]]) if (has(bits)) at += bytes;
        if (has(0x100000)) at += two() * 4;
        for (const [bits, bytes] of [[0x10000, 2], [0xe0000, 2], [0x200000, 2]]) if (has(bits)) at += bytes;
      }
      for (let n = 0; r && n < length && at < r.to;) {
        const count = four(), mask = four(), has = (bits) => (mask & bits) !== 0, bold = has(0xffff) ? two() & 1 : 0;
        for (let i = 0; i < count && n < length; i++) bolds[n++] = mask & 1 ? bold : 0;
        for (const [bits, bytes] of [[0x10000, 2], [0x200000, 2], [0x400000, 2], [0x800000, 2], [0x20000, 2], [0x40000, 4], [0x80000, 2]]) if (has(bits)) at += bytes;
      }
    } catch { /* A style that cannot be read only costs the levels. */ }
    return { levels, bolds };
  }

  /* ------------------------------------------------------------------ */
  /* Word                                                                */
  /* ------------------------------------------------------------------ */

  Isk.readDocx = function (files) {
    const { open } = shelf(files), blocks = [], styles = new Map();
    let title = '';
    for (const s of all(open('word/styles.xml'), 'style')) styles.set(attr(s, 'styleId'), { name: (attr(kid(s, 'name'), 'val') || '').toLowerCase(), outline: attr(kid(s, 'pPr', 'outlineLvl'), 'val'), list: Boolean(kid(s, 'pPr', 'numPr', 'numId')), on: attr(kid(s, 'basedOn'), 'val') });
    const runs = (node) => node.kids.flatMap((k) => (k.name === 'r' ? [{ text: k.kids.map((t) => (t.name === 't' ? t.kids.join('') : t.name === 'tab' ? '\t' : t.name === 'br' || t.name === 'cr' ? '\n' : t.name === 'noBreakHyphen' ? '-' : '')).join(''), bold: bold(kid(k, 'rPr')) }]
      : /^(hyperlink|smartTag|ins|sdt|sdtContent|fldSimple)$/.test(k.name || '') ? runs(k) : []));
    const read = (node) => {
      for (const k of node.kids) {
        if (k.name === 'tbl') { blocks.push(...rowsOf(kids(k, 'tr').map((tr) => kids(tr, 'tc').map((tc) => tidy(all(tc, 'p').map((p) => runs(p).map((r) => r.text).join('')).join(' ')))))); continue; }
        if (k.name === 'sdt' || k.name === 'sdtContent') { read(k); continue; }
        if (k.name !== 'p') continue;
        const props = kid(k, 'pPr'), style = styles.get(attr(kid(props, 'pStyle'), 'val')) || {}, num = kid(props, 'numPr') || (style.list ? {} : null);
        const heading = (style.name || '').match(/^heading (\d)/), level = heading ? Number(heading[1]) : style.outline !== undefined && Number(style.outline) < 9 ? Number(style.outline) + 1 : null;
        for (const l of linesOf(runs(k))) {
          if (style.name === 'title') { title = title || l.text; blocks.push({ type: 'head', level: 1, text: l.text, title: true }); }
          else if (level) blocks.push({ type: 'head', level: level + 1, text: l.text });
          // A short line all in bold works as a heading too.
          else if (!num && l.bold && l.text.length < 90 && !/[.;,]$/.test(l.text)) blocks.push({ type: 'head', level: 9, text: l.text });
          else blocks.push({ type: num ? 'item' : 'text', level: num && num.kids ? Number(attr(kid(num, 'ilvl'), 'val')) || 0 : 0, text: l.text, lead: l.lead, ...(l.marks ? { marks: l.marks } : {}) });
        }
      }
    };
    const body = kid(open('word/document.xml'), 'document', 'body');
    if (body) read(body);
    return { title, blocks: blocks.map((b) => ({ ...b, page: 1 })), pictures: [] };
  };
})(globalThis.Isk = globalThis.Isk || {});
