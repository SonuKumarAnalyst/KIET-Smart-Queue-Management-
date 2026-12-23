/* ================================
  SERVICE WORKER – KIET CampusFlow
================================ */

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);

  // Do not intercept API calls
  if (url.pathname.startsWith("/api")) {
    return;
  }

  // Do not intercept page navigation
  if (event.request.mode === "navigate") {
    return;
  }
});

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

/* ================================
   PUSH NOTIFICATION HANDLER
================================ */
self.addEventListener("push", (event) => {
  let data = {};

  if (event.data) {
    data = event.data.json();
  }

  const title = data.title || "KIET CampusFlow Update";
  const options = {
    body: data.body || "Your campus service ticket has an update.",
    icon: "/assets/kiet-university-logo.jpg",
    badge: "/assets/kiet-university-logo.jpg",
    vibrate: [300, 150, 300, 150, 300],
    data: data.url || "/",
  };

  event.waitUntil(
    self.registration.showNotification(title, options)
  );
});

/* ================================
   NOTIFICATION CLICK
================================ */
self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if (client.url === event.notification.data && "focus" in client) {
          return client.focus();
        }
      }
      return self.clients.openWindow(event.notification.data || "/");
    })
  );
});
