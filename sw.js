const CACHE_NAME = 'n5-kanji-app-v5';
const SVG_CACHE = 'n5-kanji-svg-v2';

const ASSETS = [
  './',
  './index.html',
  './minna.html',
  './logo.png',
  './manifest.json'
];

// JLPT N5 ခန်းဂျိ အလုံး ၁၀၀ စာရင်း (SVG ဖိုင်များကို နောက်ကွယ်မှ အလိုအလျောက် သိမ်းဆည်းရန်)


const N5_KANJI_LIST = "山川田日月火水木金土一二三四五六七八九十百千万万円年上下中半分人子女男目口耳手足力父母先生学校友本毎何前後外左右東西南北名牛馬魚貝雨天気車門午大小高安新古多少早行来食見入出立書言飲話読語間聞買休時週道今会社店駅花国白空電";
const SVG_URLS = Array.from(N5_KANJI_LIST).map((ch) => {
  const hex = ch.codePointAt(0).toString(16).padStart(5, '0');
  return `https://cdn.jsdelivr.net/gh/KanjiVG/kanjivg@master/kanji/${hex}.svg`;
});

self.addEventListener('install', (event) => {
  event.waitUntil(
    Promise.all([
      caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)),
      caches.open(SVG_CACHE).then((cache) =>
        Promise.allSettled(
          SVG_URLS.map((url) =>
            fetch(url, { mode: 'cors' })
              .then((res) => (res.ok ? cache.put(url, res) : null))
              .catch(() => null)
          )
        )
      )
    ])
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k !== CACHE_NAME && k !== SVG_CACHE)
          .map((k) => caches.delete(k))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  // KanjiVG SVG ဖိုင်များဖြစ်ပါက Cache ထဲမှ အရင်ထုတ်ပေးမည် (Offline အမြန်ဆုံး အလုပ်လုပ်စေရန်)
  if (event.request.url.includes('kanjivg')) {
    event.respondWith(
      caches.open(SVG_CACHE).then((cache) =>
        cache.match(event.request).then((cached) => {
          if (cached) return cached;
          return fetch(event.request).then((networkRes) => {
            if (networkRes.ok) cache.put(event.request, networkRes.clone());
            return networkRes;
          });
        })
      )
    );
    return;
  }

  // App ဖိုင်များအတွက် Network-First + Offline Fallback
  event.respondWith(
    fetch(event.request)
      .then((response) => {
        const copy = response.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        return response;
      })
      .catch(() =>
        caches.match(event.request).then((cached) => cached || caches.match('./index.html'))
      )
  );
});
