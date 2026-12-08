// The app no longer uses a service worker. Browsers that still have the old
// one fetch this file as its update: it deletes the old caches, removes
// itself, and reloads the open pages so that they get the current build.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      await self.registration.unregister();
      await Promise.all((await caches.keys()).map((key) => caches.delete(key)));
      const clients = await self.clients.matchAll({ type: "window" });
      clients.forEach((client) => client.navigate(client.url));
    })()
  );
});
