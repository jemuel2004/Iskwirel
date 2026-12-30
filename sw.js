/* Keeps a copy of the whole app on the device, so it opens without internet.
 *
 * If you add a file to the app, add it to FILES too (tests/files.test.js
 * checks this). On localhost the newest files always win, so your edits show
 * up on refresh. On a real website the saved copy opens instantly and is
 * refreshed in the background, so updates appear the next time it is opened.
 *
 * The large tools that read uploads (vendor/) are kept apart. They are saved when
 * they are first fetched, which js/screens/upload.js does soon after the start.
 * When one of them changes, give TOOLS a new number.
 */
const CACHE = 'iskwirrel-v9';
const TOOLS = 'iskwirrel-tools-1';
const FILES = [
  './',
  'manifest.webmanifest',
  'css/base.css',
  'css/screens.css',
  'css/study.css',
  'css/upload.css',
  'css/squirrel.css',
  'css/tour.css',
  'js/logic.js',
  'js/language.js',
  'js/explain.js',
  'js/lesson.js',
  'js/life.js',
  'js/life/business.js',
  'js/life/computing.js',
  'js/life/filipino.js',
  'js/life/health.js',
  'js/life/learning.js',
  'js/life/media.js',
  'js/life/science.js',
  'js/life/security.js',
  'js/life/society.js',
  'js/life/software.js',
  'js/life/trades.js',
  'js/questions.js',
  'js/quiz.js',
  'js/core.js',
  'js/squirrel.js',
  'js/parts.js',
  'js/making.js',
  'js/show.js',
  'js/store.js',
  'js/account/keys.js',
  'js/account/login.js',
  'js/account/sync.js',
  'js/sample.js',
  'js/reading/subjects.js',
  'js/reading/timetable.js',
  'js/reading/office.js',
  'js/reading/pages.js',
  'js/reading/scan.js',
  'js/reading/drawn.js',
  'js/reading/reviewer.js',
  'js/reading/picture.js',
  'js/reading/words.js',
  'js/reading/letters.js',
  'js/reading/sense.js',
  'js/reading/reader.js',
  'js/journey.js',
  'js/screens/tour.js',
  'js/screens/account.js',
  'js/screens/home.js',
  'js/screens/schedule.js',
  'js/screens/manage.js',
  'js/screens/upload.js',
  'js/screens/check.js',
  'js/screens/paste.js',
  'js/screens/reviewers.js',
  'js/screens/summary.js',
  'js/screens/editor.js',
  'js/screens/flashcards.js',
  'js/screens/quizzes.js',
  'js/screens/settings.js',
  'js/screens/subject-list.js',
  'js/app.js',
  'assets/fonts/gabarito.woff2',
  'assets/fonts/atkinson-next.woff2',
  'assets/fonts/atkinson-next-ext.woff2',
  'assets/fonts/kalam-700.woff2',
  'assets/icons/icon.svg',
  'assets/icons/icon-180.png',
  'assets/icons/icon-192.png',
  'assets/icons/icon-512.png',
  'assets/icons/icon-maskable.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(FILES.map((file) => new Request(file, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((names) => Promise.all(names.filter((n) => n.startsWith('iskwirrel-') && n !== CACHE && n !== TOOLS).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  );
});

const onThisComputer = ['localhost', '127.0.0.1', '[::1]'].includes(self.location.hostname);

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  event.respondWith(answer(event, request));
});

async function answer(event, request) {
  if (new URL(request.url).pathname.includes('/vendor/')) return tool(event, request);
  const cache = await caches.open(CACHE);
  const key = request.mode === 'navigate' ? './' : request;
  const saved = await cache.match(key, { ignoreSearch: true });
  const fresh = fetch(request).then((response) => {
    if (response.ok) event.waitUntil(cache.put(key, response.clone()));
    return response;
  });
  if (saved && !onThisComputer) {
    event.waitUntil(fresh.catch(() => {}));
    return saved;
  }
  return fresh.catch(() => saved || Response.error());
}

/** The tools never change under the same name, so one download is enough. */
async function tool(event, request) {
  const cache = await caches.open(TOOLS), saved = await cache.match(request);
  if (saved) return saved;
  const response = await fetch(request);
  if (response.ok) event.waitUntil(cache.put(request, response.clone()));
  return response;
}
