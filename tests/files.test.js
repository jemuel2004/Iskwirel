/* Makes sure the offline copy is complete: every file the app uses has to
 * exist and be listed in sw.js, or the app would break without internet.
 * Run with:  node --test
 */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const inFolder = (folder, ending) => fs.readdirSync(path.join(root, folder)).filter((f) => f.endsWith(ending)).map((f) => `${folder}/${f}`);

const page = read('index.html');
const saved = [...read('sw.js').match(/const FILES = \[([\s\S]*?)\];/)[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
const linked = [...page.matchAll(/(?:src|href)="((?:css|js|assets)\/[^"]+)"/g)].map((m) => m[1]);
const fonts = inFolder('css', '.css').flatMap((file) =>
  [...read(file).matchAll(/url\("(\.\.\/[^"]+)"\)/g)].map((m) => path.posix.join('css', m[1])));
const icons = JSON.parse(read('manifest.webmanifest')).icons.map((icon) => icon.src);

test('everything the app loads is saved for offline use', () => {
  const missing = [...new Set([...linked, ...fonts, ...icons, 'manifest.webmanifest'])].filter((file) => !saved.includes(file));
  assert.deepEqual(missing, [], 'add these to FILES in sw.js');
});

test('every file saved for offline use exists', () => {
  const gone = saved.filter((file) => file !== './' && !fs.existsSync(path.join(root, file)));
  assert.deepEqual(gone, [], 'remove these from FILES in sw.js: one missing file stops the whole offline copy');
});

test('every script and style in the folder is loaded by index.html', () => {
  const onDisk = [...inFolder('js', '.js'), ...inFolder('js/screens', '.js'), ...inFolder('js/reading', '.js'), ...inFolder('js/life', '.js'), ...inFolder('js/account', '.js'), ...inFolder('css', '.css')];
  assert.deepEqual(onDisk.filter((file) => !linked.includes(file)), []);
});

test('the tools for reading uploads are in vendor/, with their licences', () => {
  const asked = [...new Set([...read('js/reading/reader.js').matchAll(/'(vendor\/[\w-]+\.js)'/g)].map((m) => m[1]))];
  assert.deepEqual(asked.sort(), inFolder('vendor', '.js').filter((f) => f !== 'vendor/build.js').sort());
  for (const file of asked) assert.ok(read('vendor/LICENSES.txt').includes(path.basename(file).replace(/^ocr-.*/, 'ocr-*.js')), `${file} is not in LICENSES.txt`);
});

test('no two files give the app something under the same name', () => {
  const owner = new Map();
  for (const file of linked.filter((f) => f.endsWith('.js'))) {
    const code = read(file), names = new Set([...code.matchAll(/\bIsk\.([A-Za-z]\w*) = /g)].map((m) => m[1]));
    for (const m of code.matchAll(/Object\.assign\(Isk, \{([^}]*)\}/g)) m[1].split(',').map((part) => part.trim().split(':')[0]).filter((name) => /^\w+$/.test(name)).forEach((name) => names.add(name));
    names.delete('state'); // The data of the student, which is replaced as a whole when everything is erased.
    for (const name of names) { assert.ok(!owner.has(name), `Isk.${name} is in ${owner.get(name)} and in ${file}: the second one would replace the first`); owner.set(name, file); }
  }
  assert.ok(owner.size > 150, `${owner.size} names`);
});

test('an older iPhone can read every script', () => {
  // One pattern that looks back stops Safari before 16.4 from reading the whole file, and these functions came with Safari 15.4 or later.
  const late = /\(\?<[=!]|\.(?:findLast|findLastIndex|toSorted|toReversed|toSpliced|at)\(|\bstructuredClone\(|\bObject\.(?:hasOwn|groupBy)\(|\bMap\.groupBy\(|\bPromise\.withResolvers\(|\bArray\.fromAsync\(/;
  for (const file of ['sw.js', ...linked.filter((f) => f.endsWith('.js'))]) read(file).split('\n').forEach((line, i) => { const found = line.match(late); assert.ok(!found, `${file}:${i + 1}: an iPhone before iOS 16.4 does not know "${found && found[0]}"`); });
});

test('nothing is loaded from the internet, and only the accounts talk to a server', () => {
  const asks = [];
  for (const file of ['index.html', 'sw.js', ...linked.filter((f) => /\.(css|js)$/.test(f))]) {
    const text = read(file), addresses = (text.match(/https?:\/\/[^\s"'`)]+/g) || []).filter((a) => !a.startsWith('http://www.w3.org/'));
    if (file === 'js/account/keys.js') continue; // the address of the owner's own database stands there
    assert.deepEqual(addresses.map((a) => new URL(a).hostname), file === 'js/account/login.js' ? ['identitytoolkit.googleapis.com', 'securetoken.googleapis.com'] : [], file);
    if (/\bfetch\(|XMLHttpRequest|sendBeacon|WebSocket|EventSource|\baskServer\b/.test(text)) asks.push(file);
  }
  // The reader fetches its own tools from vendor/, and sw.js keeps the app itself.
  assert.deepEqual(asks.sort(), ['js/account/login.js', 'js/account/sync.js', 'js/reading/reader.js', 'sw.js']);
});

test('the uploaded keys are only the two that everybody may see', () => {
  const { KEYS } = new Function('window', `${read('js/account/keys.js')}; return window.Isk;`)({});
  assert.ok('apiKey' in KEYS && 'databaseURL' in KEYS);
  assert.doesNotMatch(read('js/account/keys.js'), /private_key|client_secret|BEGIN [A-Z ]*KEY/, 'a secret key of the owner must never be in a website');
  if (KEYS.databaseURL) assert.match(KEYS.databaseURL, /^https:\/\//);
});

test('the number of the version is the same everywhere, so that the app knows when it was updated', () => {
  const inApp = Number(read('js/core.js').match(/Isk\.VERSION = (\d+)/)[1]), inCopy = Number(read('sw.js').match(/const CACHE = 'iskwirrel-v(\d+)'/)[1]);
  assert.equal(inApp, inCopy, 'Isk.VERSION in js/core.js and CACHE in sw.js');
});
