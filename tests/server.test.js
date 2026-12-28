/* The little server behind start.bat: gives out the app and nothing else. */
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const path = require('node:path');
const { spawn } = require('node:child_process');

const PORT = 47590;
const status = (address) => new Promise((resolve, reject) => {
  http.get({ host: '127.0.0.1', port: PORT, path: address, agent: false }, (r) => { r.resume(); resolve(r.statusCode); }).on('error', reject);
});

test('gives out the app, refuses other files, and survives odd addresses', async (t) => {
  const server = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], { env: { ...process.env, PORT: String(PORT) } });
  t.after(() => server.kill());
  await new Promise((resolve) => server.stdout.once('data', resolve));

  for (const address of ['/', '/index.html', '/js/app.js', '/css/base.css?v=2']) assert.equal(await status(address), 200, address);
  for (const address of ['/start.bat', '/nothing.js', '/%00.js', '/%E0%A4%A.js', '/..%2fother.js']) assert.equal(await status(address), 404, address);
  assert.equal(await status('/'), 200, 'still running');
});
