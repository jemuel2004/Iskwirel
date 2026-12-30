/* Building blocks for every screen: safe HTML, icons, updating the page in
 * place, one set of click handlers, short messages and the pop-up sheet.
 */
(function (Isk) {
  'use strict';

  /* ------------------------------------------------------------------ */
  /* HTML: anything a person typed is escaped automatically               */
  /* ------------------------------------------------------------------ */

  class Markup {
    constructor(text) { this.text = text; }
    toString() { return this.text; }
  }
  const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const put = (v) => {
    if (v == null || v === false || v === true) return '';
    if (v instanceof Markup) return v.text;
    if (Array.isArray(v)) return v.map(put).join('');
    return String(v).replace(/[&<>"']/g, (c) => ESCAPES[c]);
  };

  const html = (parts, ...values) => new Markup(parts.reduce((out, part, i) => out + put(values[i - 1]) + part));
  Isk.html = html;
  Isk.raw = (text) => new Markup(text);

  Isk.VERSION = 8; // the number in sw.js as well

  const ICONS = {
    home: 'M3 11l9-7.500 9 7.500M5.500 9.500V20h4.500v-6h4v6h4.500V9.500',
    calendar: 'M4 6h16v14H4zM4 10.500h16M8 3v4M16 3v4',
    book: 'M12 6.500C10 5 7 4.500 3 4.500v14c4 0 7 .5 9 2 2-1.500 5-2 9-2v-14c-4 0-7 .5-9 2zM12 6.500v14',
    quiz: 'M6 3h8.500L19 7.500V21H6zM14 3v5h5M9.500 14l2 2 3.500-4',
    plus: 'M12 5v14M5 12h14',
    settings: 'M4 7h8M18 7h2M4 17h2M12 17h8M15 4.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5zM9 14.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5z',
    back: 'M14.500 5l-7 7 7 7',
    next: 'M9.500 5l7 7-7 7',
    close: 'M6 6l12 12M18 6L6 18',
    check: 'M5 12.500l4.500 4.500L19 7.500',
    trash: 'M4 7h16M9 7V4h6v3M6.500 7l1 13h9l1-13M10.500 11v5M13.500 11v5',
    edit: 'M4 20l1-4.500L16 4.500 19.500 8 8.500 19zM13.500 7l3.500 3.500',
    paste: 'M8.500 5H5v16h14V5h-3.500M8.500 3h7v4h-7zM9 12h6M9 16h4',
    cards: 'M8 8h12v12H8zM4 16V4h12',
    print: 'M7 8V3h10v5M7 17H4V8h16v9h-3M7 14h10v7H7z',
    share: 'M12 15V4M8 7.500L12 4l4 3.500M5 12v8h14v-8',
    download: 'M12 4v11M8 11.500l4 3.500 4-3.500M5 20h14',
    upload: 'M12 15V4M8 7.500L12 4l4 3.500M5 20h14',
    clock: 'M12 3.500a8.500 8.500 0 1 0 0 17 8.500 8.500 0 0 0 0-17zM12 7.500V12l3 2',
    eye: 'M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
    eyeoff: 'M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM4 4l16 16',
    search: 'M10.500 4a6.500 6.500 0 1 0 0 13 6.500 6.500 0 0 0 0-13zM15.500 15.500L20.500 20.500',
    pin: 'M12 21s6.500-6 6.500-11.500a6.500 6.500 0 1 0-13 0C5.500 15 12 21 12 21zM12 7a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5z',
    warn: 'M12 4l9 16H3zM12 10v4.500M12 17.300v.1',
    swap: 'M4 8h14M14.500 4.500L18 8l-3.500 3.500M20 16H6M9.500 12.500L6 16l3.500 3.500',
    play: 'M8 5l11 7-11 7z',
    archive: 'M3.500 5h17v4.500h-17zM5.500 9.500V20h13V9.500M10 13.500h4',
    restore: 'M4 4.500V10h5.500M4.600 10a8 8 0 1 1-.4 4.500',
    more: 'M6 12a1 1 0 1 1-2 0 1 1 0 0 1 2 0zM13 12a1 1 0 1 1-2 0 1 1 0 0 1 2 0zM20 12a1 1 0 1 1-2 0 1 1 0 0 1 2 0z',
    person: 'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM4.500 20.500c.7-3.800 3.600-6 7.500-6s6.800 2.200 7.500 6',
    theme: 'M20 14.200A8.300 8.300 0 0 1 9.800 4 8.300 8.300 0 1 0 20 14.200z',
    motion: 'M10.500 4.500l1.900 5.100 5.100 1.900-5.100 1.900-1.900 5.100-1.900-5.100-5.100-1.900 5.100-1.900zM18.500 3.500v4M16.500 5.500h4M18.500 17v3.500M16.750 18.750h3.500',
    palette: 'M12 3.500a8.500 8.500 0 1 0 0 17c1.500 0 2.100-1 1.700-2.200-.5-1.600.5-2.900 2.100-2.900h2.100a2.600 2.600 0 0 0 2.600-2.700c-.2-5-3.900-9.200-8.500-9.200zM7.500 12.500v.1M9 8.300v.1M14 7.500v.1',
    offline: 'M4.500 4.500l15 15M2.500 9.300a14 14 0 0 1 3.700-2.300M10.500 5.600a14 14 0 0 1 11 3.700M5.700 13a9.500 9.500 0 0 1 4-2.300M14.500 10.800a9.500 9.500 0 0 1 3.800 2.200M9 16.400a4.800 4.800 0 0 1 5.300-.6M12 19.700v.1',
    phone: 'M7.500 3h9v18h-9zM11 18h2',
    keys: 'M3 6.500h18v11H3zM7 10.400v.1M10.500 10.400v.1M14 10.400v.1M17.500 10.400v.1M8 14h8',
    cloud: 'M7 18.500h10.200a4.300 4.300 0 0 0 .7-8.500A6.200 6.200 0 0 0 6 9a4.800 4.800 0 0 0 1 9.500z',
    mail: 'M3.500 5.500h17v13h-17zM4 6.500l8 6.500 8-6.500',
    lock: 'M5.500 11h13v9.500h-13zM8.500 11V7.500a3.500 3.500 0 0 1 7 0V11M12 14.800v2',
    logout: 'M14 4H5v16h9M10 12h10M16.500 8.500L20 12l-3.500 3.500',
    info: 'M12 3.500a8.500 8.500 0 1 0 0 17 8.500 8.500 0 0 0 0-17zM12 11.500v4.500M12 8v.1',
  };
  Isk.icon = (name) => new Markup(`<svg class="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="${ICONS[name]}"/></svg>`);

  /* ------------------------------------------------------------------ */
  /* Updating the page in place                                          */
  /* Only what changed is touched, so typing, focus and animations carry */
  /* on. Elements marked data-keep are left alone once they are drawn.   */
  /* ------------------------------------------------------------------ */

  const keyOf = (node) => (node.nodeType === 1 ? node.getAttribute('data-key') || node.id || '' : '');
  const alike = (a, b) => a.nodeType === b.nodeType && a.nodeName === b.nodeName && keyOf(a) === keyOf(b) && a.type === b.type;

  function morph(from, to) {
    if (from.nodeType !== 1) {
      if (from.nodeValue !== to.nodeValue) from.nodeValue = to.nodeValue;
      return;
    }
    if (from.hasAttribute('data-keep') && to.hasAttribute('data-keep')) return;

    // Form fields: only follow the data when the data itself changed.
    if (from.nodeName === 'INPUT') {
      if (from.type === 'checkbox' || from.type === 'radio') {
        if (from.hasAttribute('checked') !== to.hasAttribute('checked')) from.checked = to.hasAttribute('checked');
      } else if (from.getAttribute('value') !== to.getAttribute('value')) {
        const value = to.getAttribute('value') || '';
        if (from.value !== value) from.value = value;
      }
    } else if (from.nodeName === 'TEXTAREA' && from.defaultValue !== to.defaultValue && from.value !== to.defaultValue) {
      from.value = to.defaultValue;
    }

    for (const { name, value } of [...to.attributes]) if (from.getAttribute(name) !== value) from.setAttribute(name, value);
    for (const { name } of [...from.attributes]) {
      if (!to.hasAttribute(name) && !(name === 'open' && from.nodeName === 'DETAILS')) from.removeAttribute(name);
    }
    morphChildren(from, to);
  }

  function morphChildren(from, to) {
    const keyed = new Map();
    for (const child of from.children) if (keyOf(child)) keyed.set(keyOf(child), child);
    let here = from.firstChild;
    for (const want of [...to.childNodes]) {
      const key = keyOf(want);
      const match = key ? keyed.get(key) : here && alike(here, want) ? here : null;
      if (match && match.nodeName === want.nodeName) {
        if (match === here) here = here.nextSibling;
        else from.insertBefore(match, here);
        morph(match, want);
      } else from.insertBefore(want, here);
    }
    while (here) {
      const next = here.nextSibling;
      here.remove();
      here = next;
    }
  }

  Isk.paint = function (el, markup) {
    const next = el.cloneNode(false);
    next.innerHTML = String(markup);
    morphChildren(el, next);
  };

  /* ------------------------------------------------------------------ */
  /* Events: <button data-do="addClass"> runs actions.addClass            */
  /* ------------------------------------------------------------------ */

  const actions = {};
  Isk.actions = (map) => Object.assign(actions, map);
  Isk.run = (name, el, event) => actions[name] && actions[name](el, event);

  const listen = (type, attribute) => document.addEventListener(type, (event) => {
    const el = event.target.closest && event.target.closest(`[${attribute}]`);
    if (!el || el.disabled) return;
    if (type === 'submit') event.preventDefault();
    Isk.run(el.getAttribute(attribute), el, event);
  });
  listen('click', 'data-do');
  listen('submit', 'data-submit');
  listen('input', 'data-input');
  listen('change', 'data-change');
  listen('keydown', 'data-keys');
  listen('paste', 'data-paste');

  /* ------------------------------------------------------------------ */
  /* Short messages, with Undo in place of "Are you sure?"               */
  /* ------------------------------------------------------------------ */

  let toastTimer = 0, undoLast = null;

  function closeToast() {
    clearTimeout(toastTimer);
    undoLast = null;
    document.getElementById('toasts').replaceChildren();
  }

  /** Time is up. It waits for a mouse or the keyboard that is on it. After a tap, phones only pretend that something is there. */
  function hideToast() {
    const box = document.getElementById('toasts');
    if (box.matches(':focus-within') || (box.matches(':hover') && matchMedia('(hover: hover)').matches)) toastTimer = setTimeout(hideToast, 1500);
    else closeToast();
  }

  /** A name inside a message. A long one is cut after a whole word, so the message stays small. */
  Isk.brief = (name) => {
    const letters = [...name];
    return letters.length <= 34 ? name : `${letters.slice(0, 32).join('').replace(/\s+\S*$/, '')}…`;
  };

  Isk.toast = function (message, { undo, label = 'Undo' } = {}) {
    clearTimeout(toastTimer);
    undoLast = undo || null;
    document.getElementById('toasts').innerHTML = String(html`
      <div class="toast"><span>${message}</span>${undo && html`<button type="button" data-do="undo">${label}</button><button type="button" class="toast-x" data-do="closeToast" aria-label="Close this message">${Isk.icon('close')}</button>`}</div>`);
    toastTimer = setTimeout(hideToast, undo ? 8000 : 4000);
  };

  Isk.actions({
    undo() {
      const undo = undoLast;
      closeToast();
      if (undo) undo();
    },
    closeToast,
  });

  /* ------------------------------------------------------------------ */
  /* The sheet: a dialog on wide screens, slides up from below on phones */
  /* ------------------------------------------------------------------ */

  let sheet = null;
  const sheetEl = () => document.getElementById('sheet');

  /** `onClose` runs whenever this sheet goes away, `then` only when it is closed and no other one took its place. */
  Isk.openSheet = function (render, options = {}) {
    const el = sheetEl();
    if (sheet && sheet.onClose) sheet.onClose();
    sheet = { render, touched: false, ...options };
    el.classList.toggle('is-wide', Boolean(options.wide));
    el.replaceChildren();
    Isk.refreshSheet();
    if (!el.open) el.showModal();
    el.scrollTop = 0;
    const first = el.querySelector('[data-first]');
    // On phones, focusing a field would throw the keyboard over the form.
    if (first && (first.nodeName === 'BUTTON' || matchMedia('(pointer: fine)').matches)) first.focus();
  };
  Isk.refreshSheet = () => { if (sheet) Isk.paint(sheetEl(), sheet.render()); };
  Isk.closeSheet = () => sheetEl().close();

  Isk.sheetFrame = (title, body, foot) => html`
    <div class="sheet-in">
      <header class="sheet-head"><h2>${title}</h2><button type="button" class="icon-btn" data-do="closeSheet" aria-label="Close">${Isk.icon('close')}</button></header>
      <div class="sheet-body">${body}</div>
      ${foot && html`<footer class="sheet-foot">${foot}</footer>`}
    </div>`;

  /** Browsers from before 2022 have no <dialog>. This gives them the same box. */
  function plainSheet(el) {
    el.classList.add('is-plain');
    Object.defineProperty(el, 'open', { get: () => el.hasAttribute('open') });
    el.showModal = () => el.setAttribute('open', '');
    el.close = () => { el.removeAttribute('open'); el.dispatchEvent(new Event('close')); };
    addEventListener('keydown', (e) => { if (e.key === 'Escape' && el.open) el.close(); });
  }

  Isk.initSheet = function () {
    const el = sheetEl();
    let downOutside = false;
    if (!el.showModal) plainSheet(el);
    el.addEventListener('close', () => {
      if (el.open) return; // reopened before this event arrived
      const closing = sheet;
      sheet = null;
      el.replaceChildren();
      if (closing && closing.onClose) closing.onClose();
      if (closing && closing.then) closing.then();
    });
    el.addEventListener('input', () => { if (sheet) sheet.touched = true; });
    el.addEventListener('pointerdown', (e) => { downOutside = e.target === el; });
    el.addEventListener('click', (e) => {
      // A stray tap outside never throws away something half typed.
      if (e.target === el && downOutside && sheet && !sheet.touched) el.close();
    });
  };
  Isk.actions({ closeSheet: () => Isk.closeSheet() });

  /** Grow text boxes with their words, where the browser cannot do it in CSS.
   *  All are measured together: one by one takes many seconds in a long reviewer. */
  const growsAlone = CSS.supports('field-sizing', 'content');
  const lengths = new WeakMap();
  Isk.fit = function (boxes) {
    if (growsAlone) return;
    // Most typing leaves the height alone: only a full box or a shorter text needs a new one.
    const due = boxes.filter((el) => !el.style.height || el.value.length < lengths.get(el) || el.scrollHeight > el.clientHeight);
    due.forEach((el) => { el.style.height = 'auto'; });
    const heights = due.map((el) => el.scrollHeight);
    due.forEach((el, i) => { el.style.height = `${heights[i] + 2}px`; });
    boxes.forEach((el) => lengths.set(el, el.value.length));
  };
  let width = innerWidth;
  addEventListener('resize', () => {
    if (growsAlone || innerWidth === width) return; // a keyboard opening changes only the height
    width = innerWidth;
    const boxes = [...document.querySelectorAll('main textarea')];
    boxes.forEach((el) => { el.style.height = ''; });
    Isk.fit(boxes);
  });

  /* ------------------------------------------------------------------ */
  /* Files, sharing                                                      */
  /* ------------------------------------------------------------------ */

  Isk.download = function (name, text) {
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  };

  Isk.copy = async function (text) {
    try { await navigator.clipboard.writeText(text); return true; } catch { /* older browser or opened from a file */ }
    const area = document.createElement('textarea');
    area.value = text;
    area.style.cssText = 'position:fixed;opacity:0';
    document.body.append(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    return ok;
  };

  /** Share as plain text, so it works in any chat and can be pasted back in. */
  Isk.shareText = async function (title, text, pasteName) {
    if (navigator.share && matchMedia('(pointer: coarse)').matches) {
      try { await navigator.share({ title, text }); return; } catch (err) { if (err.name === 'AbortError') return; }
    }
    Isk.toast(await Isk.copy(text)
      ? `Copied. Send it in a chat, and classmates can add it with "${pasteName}".`
      : 'This browser would not let me copy that.');
  };
})(window.Isk = window.Isk || {});
