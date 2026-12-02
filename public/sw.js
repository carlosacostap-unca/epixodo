/* global clients */

const reminderPaths = new Set(["/planificacion", "/finanzas", "/esperas"]);
const icons = { icon: "/icons/epixodo-192.png", badge: "/icons/epixodo-badge-96.png" };

function reminderUrl(value) {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value, self.location.origin);
    return url.origin === self.location.origin && reminderPaths.has(url.pathname) ? url.href : null;
  } catch {
    return null;
  }
}

self.addEventListener("push", (event) => {
  let reminder;
  try {
    reminder = event.data?.json();
  } catch {
    return;
  }

  const { count, date, title, body, href, tag } = reminder ?? {};
  const url = reminderUrl(href);
  if (url && typeof title === "string" && typeof body === "string" && /^[a-f0-9]{64}$/.test(tag)) {
    event.waitUntil(self.registration.showNotification(title, { ...icons, body, tag, data: { href: url } }));
    return;
  }

  if (!Number.isSafeInteger(count) || count < 1 || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return;

  event.waitUntil(self.registration.showNotification("Tus tareas de hoy", {
    body: count === 1
      ? "Tenés 1 tarea planificada o con vencimiento para hoy."
      : `Tenés ${count} tareas planificadas o con vencimiento para hoy.`,
    ...icons,
    tag: `epixodo-reminder-${date}`,
  }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil((async () => {
    const url = reminderUrl(event.notification.data?.href) ?? new URL("/hoy", self.location.origin).href;
    const windows = await clients.matchAll({ type: "window", includeUncontrolled: true });
    const existing = windows.find((window) => window.url === url);
    if (existing) return existing.focus();
    return clients.openWindow(url);
  })());
});
