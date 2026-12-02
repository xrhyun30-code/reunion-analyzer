/* 여지 · 매일 밤 이별 — 서비스 워커
 * 앱 껍데기(index.html·아이콘)를 미리 캐시해서 비행기모드에서도 열리게 한다.
 * index.html 안에 로직·CSS가 모두 들어 있어서 index.html 하나만 있으면 앱이 동작한다.
 *
 * 내용을 수정해서 새로 배포할 때는 아래 VERSION 을 올려 주세요. (캐시가 새로 깔림)
 */
var VERSION = '4.0.0';
var SHELL_CACHE = 'reunion-shell-v' + VERSION;
var RUNTIME_CACHE = 'reunion-runtime-v' + VERSION;

var SHELL = [
  './',
  './index.html',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-512-maskable.png',
  './icons/apple-touch-icon.png',
  './icons/favicon-32.png',
  './icons/og-1200x630.png',
  './assets/hero-yeoji.jpg',
  './assets/yeoji-serif.woff2'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(SHELL_CACHE).then(function (cache) {
      // 한 파일이 실패해도 나머지는 캐시되도록 개별 처리
      return Promise.all(SHELL.map(function (url) {
        return cache.add(new Request(url, { cache: 'reload' })).catch(function () {});
      }));
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (key) {
        if (key !== SHELL_CACHE && key !== RUNTIME_CACHE) return caches.delete(key);
        return null;
      }));
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;

  var url;
  try { url = new URL(req.url); } catch (e) { return; }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;

  /* 1) 페이지 이동: 네트워크 우선 → 실패하면 캐시된 index.html (오프라인) */
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req).then(function (res) {
        var copy = res.clone();
        caches.open(SHELL_CACHE).then(function (cache) { cache.put('./index.html', copy); });
        return res;
      }).catch(function () {
        return caches.match('./index.html').then(function (hit) {
          return hit || caches.match('./');
        });
      })
    );
    return;
  }

  /* 2) 같은 사이트의 정적 파일: 캐시 우선(빠름) + 없으면 받아서 저장 */
  if (url.origin === self.location.origin) {
    event.respondWith(
      caches.match(req).then(function (hit) {
        if (hit) return hit;
        return fetch(req).then(function (res) {
          if (res && res.status === 200 && res.type === 'basic') {
            var copy = res.clone();
            caches.open(SHELL_CACHE).then(function (cache) { cache.put(req, copy); });
          }
          return res;
        }).catch(function () { return hit; });
      })
    );
    return;
  }

  /* 3) 외부 리소스(폰트 CDN 등): 캐시 우선, 없으면 받아서 런타임 캐시에 저장 */
  event.respondWith(
    caches.open(RUNTIME_CACHE).then(function (cache) {
      return cache.match(req).then(function (hit) {
        if (hit) return hit;
        return fetch(req).then(function (res) {
          if (res && (res.ok || res.type === 'opaque')) {
            cache.put(req, res.clone());
            trimRuntime(cache);
          }
          return res;
        });
      });
    }).catch(function () {
      return fetch(req);
    })
  );
});

/* 런타임 캐시가 무한정 커지지 않게 40개까지만 유지 */
function trimRuntime(cache) {
  cache.keys().then(function (keys) {
    if (keys.length > 40) cache.delete(keys[0]);
  });
}
