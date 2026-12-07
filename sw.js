const CACHE_NAME = 'n5-kanji-app-v6';
const SVG_CACHE = 'n5-kanji-svg-v2';

// App shell: ဖိုင်တစ်ခု ပျောက်နေလည်း (ဥပမာ 404) install မပျက်စေရန် တစ်ခုချင်း cache လုပ်သည်
const ASSETS = [
  './',
  './index.html',
  './minna.html',
  './logo.png',
  './manifest.json'
];

// Offline မှာ app မပျက်စေရန် Firebase module များကို precache လုပ်သည်
const FIREBASE_URLS = [
  'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js',
  'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js',
  'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js'
];

const N5_KANJI_LIST = "山川田日月火水木金土一二三四五六七八九十百千万円年上下中半分人子女男目口耳手足力父母先生学校友本毎何前後外左右東西南北名牛馬魚貝雨天気車門午大小高安新古多少早行来食見入出立書言飲話読語間聞買休時週道今会社店駅花国白空電";
const SVG_URLS = Array.from(new Set(N5_KANJI_LIST)).map((ch) => {
  const hex = ch.codePointAt(0).toString(16).padStart(5, '0');
  return `https://cdn.jsdelivr.net/gh/KanjiVG/kanjivg@master/kanji/${hex}.svg`;
});

async function cacheEach(cacheName, urls) {
  const cache = await caches.open(cacheName);
  await Promise.allSettled(
    urls.map(async (url) => {
      const res = await fetch(url, { mode: url.startsWith('http') && !url.startsWith(self.location.origin) ? 'cors' : 'same-origin' });
      if (res.ok) await cache.put(url, res);
    })
  );
}

self.addEventListener('install', (event) => {
  // SVG ၁၁၀ ဖိုင်ကို install မှာ မစောင့်တော့ဘူး (install မြန်စေရန်)
  event.waitUntil(cacheEach(CACHE_NAME, [...ASSETS, ...FIREBASE_URLS]));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME && k !== SVG_CACHE).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

// စာမျက်နှာက online ဖြစ်တုန်း postMessage('CACHE_SVGS') ပို့ရင် SVG အားလုံးကို နောက်ကွယ်မှ သိမ်းမည်
self.addEventListener('message', (event) => {
  if (event.data === 'CACHE_SVGS') event.waitUntil(cacheEach(SVG_CACHE, SVG_URLS));
});

function networkFirstWithTimeout(request, ms) {
  return new Promise((resolve) => {
    let settled = false;
    const fallback = () =>
      caches.match(request, { ignoreSearch: true }).then((c) => c || caches.match('./index.html'));
    const timer = setTimeout(() => {
      if (settled) return;
      fallback().then((c) => { if (c && !settled) { settled = true; resolve(c); } });
    }, ms);
    fetch(request)
      .then((res) => {
        clearTimeout(timer);
        if (res.ok && !settled) {
          settled = true;
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          resolve(res);
        } else if (!settled) {
          settled = true;
          fallback().then((c) => resolve(c || res));
        }
      })
      .catch(() => {
        clearTimeout(timer);
        if (!settled) { settled = true; fallback().then(resolve); }
      });
  });
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;

  // KanjiVG SVG: cache-first
  if (url.hostname === 'cdn.jsdelivr.net' && url.pathname.includes('kanjivg')) {
    event.respondWith(
      caches.open(SVG_CACHE).then(async (cache) => {
        const cached = await cache.match(req);
        if (cached) return cached;
        const res = await fetch(req);
        if (res.ok) cache.put(req, res.clone());
        return res;
      })
    );
    return;
  }

  // Firebase JS (version ပါသောကြောင့် မပြောင်းနိုင်): cache-first
  if (url.hostname === 'www.gstatic.com' && url.pathname.startsWith('/firebasejs/')) {
    event.respondWith(
      caches.match(req).then((c) => c || fetch(req).then((res) => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)); }
        return res;
      }))
    );
    return;
  }

  // Firestore / Auth / တခြား ဒိုမိန်းများကို မထိ (cache မလုပ်)
  if (url.origin !== self.location.origin) return;

  // ကိုယ့် app ဖိုင်များ: network-first (၄ စက္ကန့်ကျော်ရင် cache ကိုသုံး)
  event.respondWith(networkFirstWithTimeout(req, 4000));
});
