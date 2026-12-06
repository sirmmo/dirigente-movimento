// Service worker: makes Dirigente Movimento installable and playable offline.
//
// The page, its code, the engine, the game folder, the station bundles, the timetables, the maps,
// the fonts and the icons are kept when the worker installs, and fetched from the network first
// afterwards, so a new deploy shows up on the next load (and the copy is used when offline);
// images and fonts are served from the cache. Only caches whose names start with this game's
// prefix are ever deleted. Other sites (Overpass, for the sandbox) and non-GET requests are never
// touched. The Pages workflow stamps __BUILD__ with the commit; the Wavedash and itch.io builds
// have no service worker at all.

const BUILD = '__BUILD__';            // replaced with the commit id when deploying
const PREFIX = 'dirigente-movimento-';
const CACHE = `${PREFIX}${BUILD}`;
const ENGINE = ['index.js', 'sim.js', 'network.js', 'interlocking.js', 'trains.js', 'bot.js', 'timetable.js', 'gtfs.js', 'game.js', 'script.js',
  'render.js', 'bundle.js', 'graph.js', 'signals.js', 'schematic.js', 'osm.js', 'geo.js', 'glassbox.js', 'toml.js', 'params.js', 'rng.js',
  'fingerprint.js', 'i18n.js', 'scene.js', 'station.js', 'consist.js', 'crowd.js'].map((f) => `vendor/opensignalbox/src/${f}`);
const GAME = ['game.toml', 'params.toml', 'career.toml', 'station.gbx', 'disturbances.sbx', 'career.sbx', 'i18n/it.toml', 'i18n/en.toml',
  'plans/pianoro.toml', 'plans/san-ruffillo.toml', 'plans/milano-rogoredo.toml', 'plans/roma-tiburtina.toml', 'plans/bologna-centrale.toml',
  'plans/milano-centrale.toml', 'plans/monterotondo-mentana.toml', 'plans/fara-sabina-montelibretti.toml',
  'plans/london-kings-cross.toml', 'plans/london-st-pancras.toml', 'plans/london-euston.toml', 'plans/london-paddington.toml',
  'plans/london-waterloo.toml', 'plans/london-liverpool-street.toml', 'plans/london-victoria.toml'].map((f) => `game/${f}`);
const STATIONS = ['index', 'pianoro', 'san-ruffillo', 'milano-rogoredo', 'roma-tiburtina', 'bologna-centrale', 'milano-centrale', 'ny-penn',
  'grand-central', 'casalecchio', 'monterotondo-mentana', 'fara-sabina-montelibretti', 'berlin-hbf',
  ...['nord', 'est', 'lyon', 'austerlitz', 'montparnasse', 'saint-lazare'].map((s) => `paris-${s}`),
  ...['kings-cross', 'st-pancras', 'euston', 'paddington', 'waterloo', 'liverpool-street', 'victoria'].map((s) => `london-${s}`)].map((s) => `stations/${s}.json`);
const PARIS = ['nord', 'est', 'lyon', 'austerlitz', 'montparnasse', 'saint-lazare'];
const GTFS = ['lirr-penn', 'mnr-gct', 'de-fv-berlin-hbf', 'de-rv-berlin-hbf', ...PARIS.flatMap((s) => [`sncf-paris-${s}`, `transilien-paris-${s}`])]
  .flatMap((d) => ['agency', 'stops', 'routes', 'trips', 'stop_times', 'calendar', 'calendar_dates'].map((f) => `data/gtfs/${d}/${f}.txt`));
const ACHIEVEMENTS = ['primo-turno', 'tre-stelle', 'promosso', 'coincidenze', 'nebbia', 'ferragosto', 'sciopero', 'senza-ordini', 'puntuale',
  'tutto-a-mano', 'new-york', 'binario-xvi', 'capo-impianto', 'sandbox'].map((a) => `icons/achievements/${a}.png`);
const CORE = [
  './', 'index.html', 'style.css', 'manifest.webmanifest', 'achievements.json',
  'js/main.js', 'js/board.js', 'js/xvi.js', 'js/achievements.js', 'js/install.js', 'js/wavedash.js',
  'js/liveries.js', 'js/announcer.js', 'js/xvi-sound.js', 'js/daylight.js',
  'fonts/barlow-condensed-500.woff2', 'fonts/barlow-condensed-600.woff2', 'fonts/barlow-condensed-700.woff2', 'fonts/vt323.woff2',
  'data/world/world-110m.json', 'data/world/career-50m.json',
  'vendor/openachievements/openachievements.js', 'vendor/openachievements/openachievements.wasm',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png', 'icons/favicon-32.png',
  ...ENGINE, ...GAME, ...STATIONS, ...ACHIEVEMENTS,
];
const STATIC = /\.(png|woff2?|wasm)$/;

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(CORE);
    // The timetables: kept if they are there (some feeds have no calendar file).
    await Promise.all(GTFS.map((u) => cache.add(u).catch(() => {})));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith(PREFIX) && key !== CACHE) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

const inScope = (url) => {
  const scope = new URL(self.registration.scope);
  return url.origin === scope.origin && url.pathname.startsWith(scope.pathname);
};

self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || !inScope(url)) return;
  event.respondWith(STATIC.test(url.pathname) ? cacheFirst(req) : networkFirst(req));
});

async function cacheFirst(req) {
  const hit = await caches.match(req);
  return hit || refresh(req);
}

async function networkFirst(req) {
  try {
    return await refresh(req);
  } catch (err) {
    const hit = await caches.match(req, { ignoreSearch: req.mode === 'navigate' });
    if (hit) return hit;
    throw err;
  }
}

async function refresh(req) {
  const res = await fetch(req);
  if (res.ok && res.type === 'basic') {
    const copy = res.clone();
    caches.open(CACHE).then((c) => c.put(req, copy));
  }
  return res;
}
