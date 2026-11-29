/*
 * Mandatory updates (imported into the generated service worker).
 * - A new worker never waits: it activates immediately and takes control.
 * - Pages still running an OLD app build (which had a dismissible "Keyinroq" prompt and never
 *   wrote the marker cache) are force-reloaded once, so nobody can stay on an old version.
 * - Pages running the current app show their own non-dismissible "Yangilash" screen
 *   when the controller changes.
 */
const MARKER = 'ff-client-mandatory-v1';
let isUpdate = false;

self.addEventListener('install', () => {
  isUpdate = !!self.registration.active;
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
  if (!isUpdate) return;
  // Reload outdated pages only AFTER activation has finished: a navigation started inside
  // waitUntil() would wait for this very activation and dead-lock.
  setTimeout(async () => {
    try {
      if (await caches.has(MARKER)) return; // current app build shows its own "Yangilash" screen
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      await Promise.all(windows.map((c) => c.navigate(c.url).catch(() => null)));
    } catch (e) {
      /* ignore */
    }
  }, 300);
});
