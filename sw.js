const CACHE_NAME = 'n5-kanji-app-v4';
const SVG_CACHE = 'n5-kanji-svg-v1';

const ASSETS = [
  './',
  './index.html',
  './logo.png',
  './manifest.json'
];

// JLPT N5 ခန်းဂျိ အလုံး ၁၀၀ စာရင်း (SVG ဖိုင်များကို နောက်ကွယ်မှ အလိုအလျောက် သိမ်းဆည်းရန်)
const N5_KANJI_LIST = "一二三四五六七八九十百千万円日月火水木金土曜年時分半間週今先来毎何午前後上下中外右左東西南北人男女父母友名目耳口手足山川田天気雨花空電車駅道国学文本字大高安新古多少白行入出立休見聞読書話買";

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
