/* Opens the files a student uploads and reads them right here on the device.
 * Nothing is sent anywhere, and it works without internet.
 *
 *   Isk.readScheduleFiles(files, job)  -> { classes, missed, blurry, pictures }
 *   Isk.readLessonFiles(files, job)    -> { made: [{ name, title, about, cards, notes, cut, blurry }], skipped: [{ name, problem }] }
 *
 * A job (from Isk.readingJob) hears how far the work is, and can stop it. When
 * something is wrong with a file, an error with a `problem` is thrown; the words
 * for each problem are in js/screens/upload.js. Nothing is saved here.
 *
 * The heavy tools in vendor/ are loaded only when a file needs them. Pictures are
 * read in workers, so the app stays smooth meanwhile.
 */
(function (Isk) {
  'use strict';

  const PIXELS = 4.5e6;    // larger pictures are made smaller first: letters stay sharp enough
  const MOST_PAGES = 300;  // pages of one file that are looked at ...
  const MOST_SCANS = 60;   // ... and how many of them may be pictures, which take seconds each

  const problem = (name) => Object.assign(new Error(name), { problem: name });

  /* ------------------------------------------------------------------ */
  /* A job: progress, stopping                                           */
  /* ------------------------------------------------------------------ */

  const pause = (ms) => new Promise((done) => setTimeout(done, ms));

  /** `tell` is called while the work goes on, with { step, part, text, left, some, name, file, files }:
   *  0 opening, 1 reading or 2 making something of it, how much of this step is done (0 to 1), where it is, how many seconds
   *  there are left, which pages could be used by now, and the name and the number of the file it is at. */
  Isk.readingJob = function (tell) {
    const job = {
      at: { name: '', file: 0, files: 1 },
      tell: (news) => { if (!job.stopped) tell({ text: '', left: 0, some: '', ...news, ...job.at }); },
      seen: () => pause(30), // until the last news are on the screen: some of the work keeps the device too busy to draw
      stopped: false, // the student pressed Cancel
      enough: false,  // "use the pages read so far"
      ends: new Set(),
      stop() { job.stopped = true; for (const end of [...job.ends]) end(); job.ends.clear(); },
      check() { if (job.stopped) throw problem('stopped'); },
    };
    return job;
  };

  /* ------------------------------------------------------------------ */
  /* The tools in vendor/                                                */
  /* ------------------------------------------------------------------ */

  // A tiny program that only runs where the fast build of Tesseract does, and the network for schedules and blurry pages.
  const FAST = new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11]);
  const isFast = typeof WebAssembly === 'object' && WebAssembly.validate(FAST);
  const FOR_PICTURES = ['vendor/unzip.js', isFast ? 'vendor/ocr-fast.js' : 'vendor/ocr-plain.js', 'vendor/english.js'], NETWORK = isFast ? ['vendor/letters.js'] : [];

  /** The files this device needs to read uploads without internet. */
  Isk.toolFiles = () => ['vendor/pdf.js', ...FOR_PICTURES, ...NETWORK];

  const scripts = new Map(), libraries = new Map();
  function load(file) {
    if (!scripts.has(file)) {
      scripts.set(file, new Promise((done, failed) => {
        const el = document.createElement('script');
        el.src = file;
        el.onload = done;
        el.onerror = () => { scripts.delete(file); el.remove(); failed(problem('tools')); };
        document.head.append(el);
      }));
    }
    return scripts.get(file);
  }

  // Unpacked sizes, for the progress bar.
  const SIZES = { 'vendor/unzip.js': 35e3, 'vendor/pdf.js': 1.51e6, 'vendor/ocr-fast.js': 1.55e6, 'vendor/ocr-plain.js': 1.55e6, 'vendor/english.js': 3.94e6, 'vendor/letters.js': 2.31e6 };
  const isKept = async (file) => { try { return Boolean(await caches.match(file)); } catch { return false; } };

  /** Fetches what is not on this device yet; sw.js keeps it. On mobile data that can take a while, so it tells how far it is. */
  async function fetchTools(files, job) {
    if (!location.protocol.startsWith('http')) return;
    const missing = [];
    for (const file of files) if (!scripts.has(file) && !(await isKept(file))) missing.push(file);
    if (!missing.length) return;
    const total = missing.reduce((sum, f) => sum + SIZES[f], 0), stop = new AbortController(), end = () => stop.abort();
    let got = 0, told = 0;
    job.ends.add(end);
    try {
      for (const file of missing) {
        const response = await fetch(file, { signal: stop.signal });
        if (!response.ok) throw problem('tools');
        const stream = response.body.getReader();
        for (let bit = await stream.read(); !bit.done; bit = await stream.read()) {
          got += bit.value.length;
          if (Date.now() - told > 150) { told = Date.now(); job.tell({ step: 0, text: 'Getting the reading tools. This is needed only once.', part: Math.min(1, got / total) }); }
        }
      }
    } catch { job.check(); throw problem('tools'); } finally { job.ends.delete(end); }
  }
  Isk.fetchTools = (job) => fetchTools(Isk.toolFiles(), job);

  async function bring(files, job) {
    await fetchTools(files, job);
    await Promise.all(files.map(load));
    job.check();
  }

  /** A library that needs no worker, ready to use. */
  async function library(name, file, job) {
    await bring([file], job);
    if (!libraries.has(name)) { const module = { exports: {} }; Isk.vendor[name](module, module.exports); libraries.set(name, module.exports); }
    return libraries.get(name);
  }

  const startWorker = (source) => { const url = URL.createObjectURL(new Blob([source], { type: 'text/javascript' })); const worker = new Worker(url); worker.address = url; return worker; };
  const endWorker = (worker) => { worker.terminate(); URL.revokeObjectURL(worker.address); };

  /* ------------------------------------------------------------------ */
  /* Reading pictures                                                    */
  /* ------------------------------------------------------------------ */

  /** This runs in the worker, from its own text, so it only knows what it is given. */
  function work(vendor, parts) {
    const get = (make) => { const module = { exports: {} }; make(module, module.exports); return module.exports; };
    const unzip = get(vendor.unzip), tools = {};
    for (const part of parts) part(tools);
    const unpack = (text) => { const raw = atob(text), bytes = new Uint8Array(raw.length); for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i); return unzip.gunzipSync(bytes); };
    const colours = (px) => { const out = new Uint8Array(px.length / 4 * 3); for (let i = 0, j = 0; i < px.length; i += 4) { out[j++] = px[i]; out[j++] = px[i + 1]; out[j++] = px[i + 2]; } return out; };
    self.onmessage = async ({ data }) => {
      const { id, kind, px, w, h } = data, tell = (part) => self.postMessage({ id, part });
      try {
        let result = true;
        if (kind === 'start') await tools.start(get(vendor.ocr), unpack(data.engine), unpack(data.language), data.ruler);
        else if (kind === 'learn') { tools.learnWords(data.words); await tools.openLetters(unpack(data.sums), unpack(data.network)); }
        else result = kind === 'schedule' ? tools.read(colours(px), w, h, tell, data.known) : tools.readPage(colours(px), w, h, tell);
        self.postMessage({ id, result });
      } catch (error) { self.postMessage({ id, error: String((error && error.message) || error) }); }
    };
  }

  /** The word "Day", 182 pixels wide. Next to it the reader can tell how tall the letters of a short text are. It is a
   *  picture, not drawn with a font, because every device has other fonts and would then read a little differently.
   *  0 (black) and 255 (white) are followed by how many come in a row, any other byte is one gray pixel. */
  const RULER = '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';
  function rulerWord() {
    const w = 182, h = 97, px = new Uint8Array(w * h), code = atob(RULER);
    for (let i = 0, at = 0; i < code.length; i++) { const v = code.charCodeAt(i), n = v === 0 || v === 255 ? code.charCodeAt(++i) : 1; px.fill(v, at, at + n); at += n; }
    return { px, w, h, tall: 72, base: 73 };
  }

  let readers = [], resting = 0;

  function newReader() {
    const { unzip, ocr, ocrData, english } = Isk.vendor;
    const worker = startWorker(`(${work})({ unzip: ${unzip}, ocr: ${ocr} }, [${Isk.pictureTools}, ${Isk.wordTools}, ${Isk.letterTools}, ${Isk.senseTools}]);`), waiting = new Map();
    let count = 0;
    const fail = (error) => { for (const w of waiting.values()) w.failed(error); waiting.clear(); };
    worker.onmessage = ({ data: { id, part, error, result } }) => {
      const w = waiting.get(id);
      if (!w) return;
      if (part !== undefined) { if (w.tell) w.tell(part); return; }
      waiting.delete(id);
      if (error) w.failed(new Error(error)); else w.done(result);
    };
    const reader = {
      ask: (kind, data, tell) => new Promise((done, failed) => { waiting.set(++count, { done, failed, tell }); worker.postMessage({ ...data, kind, id: count }, data.px ? [data.px.buffer] : []); }),
      /** Schedules and blurry pages are read better with the network. Without it Tesseract reads them alone. */
      learn() {
        const { sums, network } = Isk.vendor;
        if (!reader.learned && network) reader.learned = reader.ask('learn', { sums, network, words: [...Isk.SUBJECT_WORDS] }).catch((error) => { if (error.problem) throw error; console.error(error); });
        return reader.learned;
      },
      end(error) { endWorker(worker); readers = readers.filter((r) => r !== reader); fail(error || problem('stopped')); },
    };
    worker.onerror = (e) => { e.preventDefault(); reader.end(new Error(e.message || 'The text reader stopped.')); };
    reader.ready = reader.ask('start', { engine: ocrData, language: english, ruler: rulerWord() });
    readers.push(reader);
    return reader;
  }

  /** Two pages at a time where the device can take it. */
  const lanes = () => { const cores = navigator.hardwareConcurrency || 2; return (navigator.deviceMemory || 4) < 3 || cores < 4 ? 1 : cores < 8 ? 2 : 3; };

  /** The network may still be missing on a device without internet that has the rest. */
  async function bringPictureTools(job) {
    if (NETWORK.length) try { await bring([...FOR_PICTURES, ...NETWORK], job); return; } catch { job.check(); }
    await bring(FOR_PICTURES, job);
  }

  /** Reads pictures in order. `pixels(item)` gets one ready just before its turn; `tell(at, part)` hears the progress. */
  async function readPictures(job, kind, items, pixels, tell) {
    if (!items.length) return [];
    await bringPictureTools(job);
    tell(0, 0);
    clearTimeout(resting);
    const out = new Array(items.length), stop = () => { for (const r of [...readers]) r.end(); };
    job.ends.add(stop);
    let next = 0;
    try {
      await Promise.all(Array.from({ length: Math.min(items.length, lanes()) }, async (_, lane) => {
        const reader = readers[lane] || newReader();
        await reader.ready;
        await reader.learn();
        while (next < items.length && !job.enough) {
          const at = next++, data = await pixels(items[at], at);
          job.check();
          if (data) out[at] = await reader.ask(kind, data, (part) => tell(at, part));
          tell(at, 1);
        }
      }));
    } catch (error) { stop(); throw error; } finally {
      job.ends.delete(stop);
      // The readers take much memory, so they do not stay for long.
      resting = setTimeout(() => { for (const r of [...readers]) r.end(); }, 30000);
    }
    return out;
  }

  /** How far a list of pages is, and how long the rest will take. `word` is what one of them is called. `before`: how many
   *  others were there already, as text. */
  function pace(job, total, word, before = 0) {
    const parts = new Array(total).fill(0), began = Date.now();
    return (at, part) => {
      parts[at] = Math.max(parts[at], part);
      const done = parts.reduce((sum, v) => sum + v, 0), whole = parts.filter((v) => v === 1).length, spent = (Date.now() - began) / 1000;
      job.tell({ step: 1, part: (before + done) / (before + total), text: total > 1 ? `${Isk.capital(word)} ${Math.min(total, whole + 1)} of ${total}` : '',
        left: whole > 1 && total > 3 ? spent / done * (total - done) : 0, some: whole > 0 && total > 1 ? Isk.plural(before + whole, word) : '' });
    };
  }

  /* ------------------------------------------------------------------ */
  /* Pictures                                                            */
  /* ------------------------------------------------------------------ */

  function canvasOf(w, h) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(w)); canvas.height = Math.max(1, Math.round(h));
    const g = canvas.getContext('2d', { willReadFrequently: true });
    g.fillStyle = '#fff'; g.fillRect(0, 0, canvas.width, canvas.height);
    g.imageSmoothingQuality = 'high';
    return { canvas, g };
  }
  const pixelsIn = ({ canvas: { width: w, height: h }, g }) => ({ px: g.getImageData(0, 0, w, h).data, w, h });

  /** A picture file on a canvas, the right way up, not too large. */
  async function drawn(blob) {
    const url = URL.createObjectURL(blob), img = new Image();
    try {
      await new Promise((done, failed) => { img.onload = done; img.onerror = () => failed(problem('picture')); img.src = url; });
      const { naturalWidth: w, naturalHeight: h } = img;
      if (!w || !h) throw problem('picture');
      const k = Math.min(1, Math.sqrt(PIXELS / (w * h))), out = canvasOf(w * k, h * k);
      out.g.drawImage(img, 0, 0, out.canvas.width, out.canvas.height);
      return out;
    } finally { URL.revokeObjectURL(url); }
  }

  /* ------------------------------------------------------------------ */
  /* PDF files                                                           */
  /* ------------------------------------------------------------------ */

  async function openPdf(bytes, job) {
    const lib = await library('pdf', 'vendor/pdf.js', job), worker = startWorker(`(${Isk.vendor.pdfWorker})();`), port = new lib.PDFWorker({ port: worker });
    const close = () => { job.ends.delete(close); port.destroy(); endWorker(worker); };
    job.ends.add(close);
    try {
      const doc = await lib.getDocument({ data: bytes, worker: port, isEvalSupported: false, useSystemFonts: true, disableFontFace: true, verbosity: 0 }).promise;
      return { lib, doc, close };
    } catch (error) {
      close();
      job.check();
      throw problem(error && error.name === 'PasswordException' ? 'password' : 'damaged');
    }
  }

  /** The words of a page, with their places from the top left corner. */
  async function wordsOf({ lib }, page) {
    const view = page.getViewport({ scale: 1 }), { items, styles } = await page.getTextContent();
    return {
      w: view.width, h: view.height,
      items: items.filter((i) => i.str && i.str.trim()).map((i) => {
        const m = lib.Util.transform(view.transform, i.transform), font = (styles[i.fontName] || {}).fontName || '';
        return { text: i.str, x: m[4], y: m[5], w: i.width, size: Math.hypot(m[2], m[3]), turn: Math.atan2(m[1], m[0]), bold: /bold|black|heavy|demi/i.test(font), symbol: /dingbat|symbol|wingding|webding|sorts/i.test(font) };
      }),
    };
  }

  /** The same with the tables and the dots that are drawn on the page (js/reading/drawn.js). `left`: how many milliseconds there are for all pages. */
  async function withDrawn({ lib }, page, words, left) {
    if (left.ms <= 0 || !Isk.mayHaveDrawn(words.items)) return words;
    const begun = performance.now();
    try { return Isk.withDrawn(lib.OPS, await page.getOperatorList(), page.getViewport({ scale: 1 }).transform, words); } catch { return words; } finally { left.ms -= performance.now() - begun; }
  }

  async function drawPage(page) {
    const { width: w, height: h } = page.getViewport({ scale: 1 }), scale = Math.min(5, Math.sqrt(PIXELS / (w * h))), out = canvasOf(w * scale, h * scale);
    // "print": it does not wait for the screen, so it goes on when another tab is in front.
    await page.render({ canvasContext: out.g, viewport: page.getViewport({ scale }), intent: 'print' }).promise;
    return { ...out, scale };
  }

  /** Real words? Some PDFs only have odd signs under their letters. */
  function legible(items) {
    const text = items.map((i) => i.text).join(' '), letters = text.match(/\p{L}/gu) || [];
    if (text.length < 25) return false;
    return (text.match(/[\p{L}\p{N}\s.,;:()'"/&%-]/gu) || []).length > text.length * 0.75 && (letters.length < 100 || (text.match(/[aeiou]/gi) || []).length > letters.length * 0.15);
  }

  /* ------------------------------------------------------------------ */
  /* What kind of file is it? The name can be wrong, the first bytes not. */
  /* ------------------------------------------------------------------ */

  const bytesOf = async (blob) => { try { return new Uint8Array(await blob.arrayBuffer()); } catch { throw problem('open'); } };

  async function kindOf(file) {
    if (!file.size) throw problem('empty');
    if (file.size > 300e6) throw problem('big');
    const start = await bytesOf(file.slice(0, 1024)), text = String.fromCharCode(...start), is = (...v) => v.every((x, i) => start[i] === x);
    if (text.includes('%PDF-')) return 'pdf';
    if (is(0xff, 0xd8, 0xff) || is(0x89, 0x50, 0x4e, 0x47) || text.startsWith('GIF8') || (text.startsWith('RIFF') && text.slice(8, 12) === 'WEBP') || /^[\s\S]{4}ftyp(?:hei|hev|mif|msf|avi)/.test(text) || (text.startsWith('BM') && !text.slice(6, 10).replace(/\0/g, ''))) return 'picture';
    if (is(0xd0, 0xcf, 0x11, 0xe0)) return 'old office';
    if (is(0x50, 0x4b, 3, 4)) return 'office';
    return /^image\//.test(file.type) ? 'picture' : 'other';
  }

  /* ------------------------------------------------------------------ */
  /* A schedule: pictures, or a PDF with a table                         */
  /* ------------------------------------------------------------------ */

  Isk.readScheduleFiles = async function (files, job) {
    const pages = [], closes = [];
    job.at.name = files.length > 1 ? `${files.length} files` : files[0].name;
    job.tell({ step: 0, part: 0 });
    try {
      for (const file of files) {
        const kind = await kindOf(file);
        job.check();
        if (kind === 'picture') pages.push({ draw: () => drawn(file) });
        else if (kind === 'pdf') {
          const pdf = await openPdf(await bytesOf(file), job);
          closes.push(pdf.close);
          for (let n = 1; n <= Math.min(pdf.doc.numPages, 6); n++) pages.push({ draw: async () => { const page = await pdf.doc.getPage(n), words = await wordsOf(pdf, page); return { ...await drawPage(page), words }; } });
        } else throw problem('schedule type');
      }
      const pictures = [], tell = pace(job, pages.length, 'picture');
      const reads = await readPictures(job, 'schedule', pages, async (page, at) => {
        const { canvas, g, words, scale } = await page.draw();
        pictures[at] = canvas;
        // Each word by itself, because one line of a PDF can run through several columns.
        const known = words && legible(words.items) ? words.items.filter((i) => Math.abs(i.turn) < 0.05).flatMap((i) => { const each = i.w / i.text.length; return [...i.text.matchAll(/\S+/g)].map((m) => ({ text: m[0], x: (i.x + m.index * each) * scale, y: i.y * scale, w: m[0].length * each * scale, size: i.size * scale })); }) : null;
        return { ...pixelsIn({ canvas, g }), known };
      }, tell);
      job.tell({ step: 2, part: 0 });
      await job.seen();
      const classes = [], missed = [];
      let blurry = 0; // 1: some of it was hard to read, 2: nearly all of it
      for (const read of reads) {
        if (!read) continue;
        const clear = read.bits.filter((b) => b.sure >= 55).length / Math.max(1, read.bits.length);
        if (read.soft > 0.2) blurry = Math.max(blurry, clear < 0.35 ? 2 : clear < 0.9 ? 1 : 0);
        const found = Isk.readTimetable(read);
        classes.push(...found.classes.filter((c) => !classes.some((o) => o.subject === c.subject && o.start === c.start && o.days.join() === c.days.join())));
        missed.push(...found.missed);
      }
      if (blurry === 2 && !classes.some((c) => c.sure)) throw problem('blurry');
      if (!classes.length) throw problem(blurry ? 'blurry' : missed.length ? 'no times' : 'no classes');
      return { classes, missed, blurry: blurry > 0, pictures: pictures.filter(Boolean) };
    } finally { closes.forEach((close) => close()); }
  };

  /* ------------------------------------------------------------------ */
  /* Lessons: PDF, PowerPoint, Word, photos of pages                     */
  /* ------------------------------------------------------------------ */

  // Only blurry pages have a number for how clear their letters are. Below this one too much
  // would be guessed, and wrong cards are worse than none.
  const isBlurry = (read) => read.clear !== undefined, isLost = (read) => read.clear < 0.85;

  async function fromPdf(file, job) {
    const pdf = await openPdf(await bytesOf(file), job);
    try {
      const { doc } = pdf, total = Math.min(doc.numPages, MOST_PAGES), pages = [], bare = [], left = { ms: 12000 };
      for (let n = 1; n <= total; n++) {
        const page = await doc.getPage(n), words = await withDrawn(pdf, page, await wordsOf(pdf, page), left);
        pages.push(words);
        if (!legible(words.items)) bare.push(n);
        page.cleanup();
        job.check();
        // The pages of a scan are only opened here. Their text is read below.
        const only = bare.length * 2 > n;
        job.tell({ step: only ? 0 : 1, part: (only ? n : n - bare.length) / total, text: total > 1 ? `Page ${n} of ${total}` : '' });
      }
      // A scan has a picture on every page. In other files a few pages without text are mostly just photos.
      const scan = bare.length > total * 0.5, look = bare.slice(0, scan ? MOST_SCANS : 5);
      const tell = pace(job, look.length, 'page', scan ? 0 : total - look.length);
      const reads = await readPictures(job, 'page', look, async (n) => { const page = await doc.getPage(n), out = pixelsIn(await drawPage(page)); page.cleanup(); return out; }, tell);
      const lost = scan ? reads.filter((r) => r && isLost(r)).length : 0, seen = reads.filter(Boolean).length;
      if (lost && lost === seen) throw problem('blurry lesson');
      look.forEach((n, i) => { if (reads[i] && reads[i].lines.length && !isLost(reads[i])) pages[n - 1] = { read: reads[i] }; });
      const cut = lost ? `${seen - lost} of ${doc.numPages} pages, because ${lost === 1 ? 'one is' : `${lost} are`} too blurry` : job.enough && seen < look.length ? `${seen} of ${doc.numPages} pages` : scan && look.length < bare.length ? `the first ${look.length} of ${doc.numPages} pages` : total < doc.numPages ? `the first ${total} of ${doc.numPages} pages` : '';
      const info = await doc.getMetadata().catch(() => null), read = Isk.readPages(withScans(pages));
      return { ...read, title: '', named: (info && info.info && info.info.Title) || '', cut, blurry: scan && reads.some((r) => r && isBlurry(r)) };
    } finally { pdf.close(); }
  }

  /** Pages read from pictures, evened out together and put back in their places. */
  function withScans(pages) {
    const scanned = Isk.scannedPages(pages.filter((p) => p.read).map((p) => p.read));
    return pages.map((p) => (p.read ? scanned.shift() : p));
  }

  /** A damaged file can trip its reader anywhere. */
  const tried = (read) => { try { return read(); } catch { return null; } };

  async function fromOffice(file, job, old) {
    const bytes = await bytesOf(file);
    job.check();
    if (old) {
      // Old PowerPoint files, and locked or old Word and Excel files, all start the same way.
      const has = (word) => { const code = [...word].flatMap((c) => [c.charCodeAt(0), 0]), first = code[0]; for (let i = bytes.indexOf(first); i >= 0; i = bytes.indexOf(first, i + 1)) if (code.every((c, k) => bytes[i + k] === c)) return true; return false; };
      if (has('EncryptedPackage')) throw problem('password');
      const doc = tried(() => Isk.readPpt(bytes));
      if (!doc) throw problem(has('WordDocument') ? 'old word' : has('Workbook') ? 'type' : 'damaged');
      return doc;
    }
    const { unzipSync } = await library('unzip', 'vendor/unzip.js', job);
    let files = null;
    try { files = unzipSync(bytes, { filter: (f) => /\.(?:xml|rels)$/i.test(f.name) }); } catch { throw problem('damaged'); }
    if (!files['ppt/presentation.xml'] && !files['word/document.xml']) throw problem('type');
    const doc = tried(() => (files['ppt/presentation.xml'] ? Isk.readPptx(files) : Isk.readDocx(files)));
    if (!doc) throw problem('damaged');
    // Slides that are only a picture of text.
    const shots = doc.pictures.slice(0, MOST_SCANS), wanted = new Set(shots.map((s) => s.name)), media = shots.length ? unzipSync(bytes, { filter: (f) => wanted.has(f.name) }) : {};
    const reads = await readPictures(job, 'page', shots, async (shot) => { try { return pixelsIn(await drawn(new Blob([media[shot.name]]))); } catch { return null; } }, pace(job, shots.length, 'picture'));
    for (let i = shots.length - 1; i >= 0; i--) {
      if (!reads[i] || !reads[i].lines.length || isLost(reads[i])) continue;
      const titled = doc.blocks.some((b) => b.page === shots[i].page && b.type === 'head');
      const blocks = Isk.readPages(Isk.scannedPages([reads[i]])).blocks.map((b) => ({ ...b, page: shots[i].page, title: !titled && b.title }));
      doc.blocks.splice(shots[i].at, 0, ...blocks);
    }
    return doc;
  }

  /** Photos that cannot be opened or read go to `skipped`; the others still make a reviewer. */
  async function fromPictures(files, job, skipped) {
    const tell = pace(job, files.length, 'picture');
    const reads = await readPictures(job, 'page', files, async (file) => { try { return pixelsIn(await drawn(file)); } catch { skipped.push({ name: file.name, problem: 'picture' }); return null; } }, tell);
    const good = files.map(({ name }, i) => ({ name, read: reads[i] })).filter(({ name, read }) => {
      if (read && isLost(read)) skipped.push({ name, problem: 'blurry lesson' });
      return read && !isLost(read);
    });
    if (!good.length) return null;
    const pages = good.map((g) => g.read);
    return { ...Isk.readPages(Isk.scannedPages(pages)), blurry: pages.some(isBlurry), name: pages.length > 1 ? `${pages.length} pictures` : good[0].name };
  }

  /** Several photos are the pages of one reviewer. Every other file becomes a reviewer of its own. */
  Isk.readLessonFiles = async function (files, job) {
    const kinds = [], made = [], skipped = [];
    for (const file of files) kinds.push(await kindOf(file).catch((error) => error));
    const photos = files.filter((f, i) => kinds[i] === 'picture'), todo = files.map((file, i) => ({ file, kind: kinds[i] })).filter((t) => t.kind !== 'picture');
    if (photos.length) todo.push({ file: photos[0], kind: 'pictures' });
    for (const [at, { file, kind }] of todo.entries()) {
      job.check();
      job.enough = false;
      job.at = { name: kind === 'pictures' && photos.length > 1 ? `${photos.length} pictures` : file.name, file: at, files: todo.length };
      job.tell({ step: 0, part: 0 });
      try { await one(file, kind); } catch (error) {
        // One bad file does not spoil the others.
        if (!error.problem || error.problem === 'stopped' || error.problem === 'tools') throw error;
        skipped.push({ name: file.name, problem: error.problem });
      }
    }
    if (!made.length) throw problem(skipped[0].problem);
    return { made, skipped };

    async function one(file, kind) {
      if (kind instanceof Error) throw kind;
      if (kind === 'other') throw problem('type');
      const doc = kind === 'pdf' ? await fromPdf(file, job) : kind === 'pictures' ? await fromPictures(photos, job, skipped) : await fromOffice(file, job, kind === 'old office');
      job.check();
      if (!doc) return; // each of the photos is in `skipped` already
      job.tell({ step: 2, part: 0 });
      await job.seen();
      const reviewer = Isk.makeReviewer(doc, kind === 'pictures' ? '' : file.name);
      if (!reviewer.cards.length && !reviewer.notes) throw problem('no lesson');
      made.push({ ...reviewer, cut: doc.cut || '', blurry: Boolean(doc.blurry), name: doc.name || file.name, photos: kind === 'pictures' ? photos : [] });
    }
  };
})(globalThis.Isk = globalThis.Isk || {});
