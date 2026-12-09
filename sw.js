/* 토리와 친구들 — 홈화면 설치용 최소 서비스 워커 */
self.addEventListener("install", (event) => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

/* Chrome 설치 조건: fetch 핸들러 필요. 네트워크 그대로 통과 */
self.addEventListener("fetch", (event) => {
  event.respondWith(fetch(event.request));
});
