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
  const onDisk = [...inFolder('js', '.js'), ...inFolder('js/screens', '.js'), ...inFolder('js/reading', '.js'), ...inFolder('js/life', '.js'), ...inFolder('css', '.css')];
  assert.deepEqual(onDisk.filter((file) => !linked.includes(file)), []);
});

test('the tools for reading uploads are in vendor/, with their licences', () => {
  const asked = [...new Set([...read('js/reading/reader.js').matchAll(/'(vendor\/[\w-]+\.js)'/g)].map((m) => m[1]))];
  assert.deepEqual(asked.sort(), inFolder('vendor', '.js').filter((f) => f !== 'vendor/build.js').sort());
  for (const file of asked) assert.ok(read('vendor/LICENSES.txt').includes(path.basename(file).replace(/^ocr-.*/, 'ocr-*.js')), `${file} is not in LICENSES.txt`);
});

test('nothing is loaded from the internet', () => {
  for (const file of ['index.html', 'sw.js', ...linked.filter((f) => /\.(css|js)$/.test(f))]) {
    const addresses = (read(file).match(/https?:\/\/[^\s"'`)]+/g) || []).filter((a) => !a.startsWith('http://www.w3.org/'));
    assert.deepEqual(addresses, [], file);
  }
});

test('the number of the version is the same everywhere, so that the app knows when it was updated', () => {
  const inApp = Number(read('js/core.js').match(/Isk\.VERSION = (\d+)/)[1]), inCopy = Number(read('sw.js').match(/const CACHE = 'iskwirrel-v(\d+)'/)[1]);
  assert.equal(inApp, inCopy, 'Isk.VERSION in js/core.js and CACHE in sw.js');
});
