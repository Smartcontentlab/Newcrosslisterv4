// CrossLinkOS app shell: lets the browser install CrossLinkOS as an app. Network only (always live data).
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));
self.addEventListener('fetch', () => {});
