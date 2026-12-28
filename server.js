/* A tiny local web server, so Iskwirrel can be installed and tested offline.
 * start.bat runs it for you. By hand:  node server.js --open
 *
 * Keep the port the same: browsers store data per address, so a different
 * port would look like an empty Iskwirrel.
 */
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { exec } = require('node:child_process');

const ROOT = __dirname;
const PORT = Number(process.env.PORT) || 4759; // I-S-K-W on a phone keypad
const ADDRESS = `http://localhost:${PORT}`;
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json',
};

function openBrowser() {
  if (!process.argv.includes('--open')) return;
  const command = { win32: 'start ""', darwin: 'open' }[process.platform] || 'xdg-open';
  exec(`${command} ${ADDRESS}`, (error) => { if (error) console.log(`Open ${ADDRESS} in your browser.`); });
}

const server = http.createServer((request, response) => {
  let name;
  try { name = decodeURIComponent(new URL(request.url, 'http://localhost').pathname); } catch { name = '/404'; }
  const file = path.join(ROOT, name.endsWith('/') ? `${name}index.html` : name);
  const type = TYPES[path.extname(file)];
  // Only this folder, and only the kinds of files the app uses.
  if (!type || name.includes('\0') || !file.startsWith(ROOT + path.sep)) { response.writeHead(404).end('Not found'); return; }
  fs.readFile(file, (error, data) => {
    if (error) { response.writeHead(404).end('Not found'); return; }
    response.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-cache' }).end(data);
  });
});

server.on('error', async (error) => {
  if (error.code !== 'EADDRINUSE') throw error;
  // Usually this is Iskwirrel itself, started twice. Then just show it.
  const check = fetch(`http://127.0.0.1:${PORT}/manifest.webmanifest`, { signal: AbortSignal.timeout(2000) });
  const running = await check.then((r) => r.json()).catch(() => ({}));
  if (running.name === 'Iskwirrel') {
    console.log(`Iskwirrel is already running at ${ADDRESS}`);
    openBrowser();
  } else {
    console.log(`Another program is using port ${PORT}. Close it and try again, or open index.html directly.`);
    process.exitCode = 1;
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Iskwirrel is running at ${ADDRESS}\nClose this window to stop it.`);
  openBrowser();
});
