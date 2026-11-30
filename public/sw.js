/* global clients */

self.addEventListener("push", (event) => {
  let reminder;
  try {
    reminder = event.data?.json();
  } catch {
    return;
  }

  const { count, date } = reminder ?? {};
  if (!Number.isSafeInteger(count) || count < 1 || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return;

  event.waitUntil(self.registration.showNotification("Tus tareas de hoy", {
    body: count === 1
      ? "Tenés 1 tarea planificada o con vencimiento para hoy."
      : `Tenés ${count} tareas planificadas o con vencimiento para hoy.`,
    icon: "/icons/epixodo-192.png",
    badge: "/icons/epixodo-badge-96.png",
    tag: `epixodo-reminder-${date}`,
  }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil((async () => {
    const url = new URL("/hoy", self.location.origin).href;
    const windows = await clients.matchAll({ type: "window", includeUncontrolled: true });
    const existing = windows.find((window) => window.url === url);
    if (existing) return existing.focus();
    return clients.openWindow(url);
  })());
});
