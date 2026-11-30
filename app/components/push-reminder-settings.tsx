"use client";

import { useEffect, useState } from "react";
import { registerEpixodoWorker } from "./register-service-worker";
import ui from "./workspace-screen.module.css";

type ServerSettings = { publicKey: string | null; enabled: boolean };
type DeviceSettings = ServerSettings & {
  registration: ServiceWorkerRegistration | null;
  permission: NotificationPermission | null;
  subscription: PushSubscription | null;
};

const url = "/api/task-reminders/subscription";

function decodeKey(value: string) {
  return Uint8Array.from(atob(value.replace(/-/g, "+").replace(/_/g, "/")), (char) => char.charCodeAt(0));
}

function usesKey(subscription: PushSubscription | null, publicKey: string | null) {
  const key = subscription?.options.applicationServerKey;
  if (!key || !publicKey) return false;
  const expected = decodeKey(publicKey);
  const actual = new Uint8Array(key);
  return actual.length === expected.length && actual.every((byte, index) => byte === expected[index]);
}

async function getPushRegistration() {
  const registration = await registerEpixodoWorker();
  if (registration.active?.state === "activated") return registration;
  return Promise.race([
    navigator.serviceWorker.ready,
    new Promise<never>((_, reject) => {
      AbortSignal.timeout(10_000).addEventListener("abort", () => reject(new Error("El navegador no terminó de preparar los avisos.")));
    }),
  ]);
}

async function checkResponse(response: Response) {
  if (response.ok) return;
  const data = await response.json().catch(() => null);
  throw new Error(data?.error ?? "No se pudo conectar con el servicio de recordatorios. Probá de nuevo.");
}

export default function PushReminderSettings({ owner }: { owner: string }) {
  const [settings, setSettings] = useState<DeviceSettings | null>(null);
  const [loadError, setLoadError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const signal = controller.signal;
    void (async () => {
      try {
        const response = await fetch(url, { headers: { "X-Workspace-Owner": owner }, cache: "no-store", signal });
        await checkResponse(response);
        const server: ServerSettings = await response.json();
        const supported = window.isSecureContext && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
        const registration = supported && server.publicKey ? await getPushRegistration() : null;
        const subscription = await registration?.pushManager.getSubscription() ?? null;
        if (!signal.aborted) setSettings({ ...server, registration, subscription, permission: supported ? Notification.permission : null });
      } catch (error) {
        if (!signal.aborted) setLoadError(error instanceof Error ? error.message : "No se pudieron cargar los recordatorios.");
      }
    })();
    return () => controller.abort();
  }, [owner, retry]);

  async function enable() {
    if (!settings?.registration || !settings.publicKey) return;
    const { registration, publicKey } = settings;
    setBusy(true);
    setMessage("");
    try {
      const permission = await Notification.requestPermission();
      setSettings({ ...settings, permission });
      if (permission !== "granted") {
        if (permission !== "denied") setMessage("Permití las notificaciones para activar los recordatorios.");
        return;
      }

      let subscription = await registration.pushManager.getSubscription();
      if (subscription && !usesKey(subscription, publicKey)) {
        await subscription.unsubscribe();
        subscription = null;
      }
      subscription ??= await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: decodeKey(publicKey) });
      const response = await fetch(url, {
        method: "PUT",
        headers: { "Content-Type": "application/json", "X-Workspace-Owner": owner },
        body: JSON.stringify({ subscription: subscription.toJSON(), timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone }),
      });
      await checkResponse(response);
      setSettings({ ...settings, enabled: true, permission, subscription });
    } catch (error) {
      setMessage(error instanceof DOMException
        ? "Chrome no pudo activar los avisos. Revisá el permiso de notificaciones y probá de nuevo."
        : error instanceof Error ? error.message : "No se pudieron activar los recordatorios.");
    } finally {
      setBusy(false);
    }
  }

  async function disable() {
    if (!settings) return;
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(url, { method: "DELETE", headers: { "X-Workspace-Owner": owner } });
      await checkResponse(response);
      setSettings({ ...settings, enabled: false });
      await settings.subscription?.unsubscribe();
      setSettings({ ...settings, enabled: false, subscription: null });
    } catch {
      setMessage("No se pudieron desactivar los recordatorios. Probá de nuevo.");
    } finally {
      setBusy(false);
    }
  }

  if (loadError) return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p role="alert" className="text-sm">{loadError}</p>
      <button type="button" className={ui.button} onClick={() => { setLoadError(""); setRetry(retry + 1); }}>Reintentar</button>
    </div>
  );
  if (!settings) return <p role="status" className="text-sm">Consultando el estado de los avisos…</p>;

  const active = settings.enabled && settings.permission === "granted" && usesKey(settings.subscription, settings.publicKey);
  const canEnable = Boolean(settings.registration && settings.publicKey && settings.permission !== "denied");
  let status = active ? "Avisos activos en este dispositivo." : "Avisos desactivados en este dispositivo.";
  if (!settings.publicKey) status = "El servidor todavía no está configurado para enviar avisos.";
  else if (!settings.registration) status = "Abrí Epixodo en Chrome por HTTPS para recibir avisos.";
  else if (settings.permission === "denied") status = "Las notificaciones están bloqueadas. Habilitalas en los permisos del sitio y volvé a abrir esta pantalla.";
  else if (settings.enabled && !active) status = "Volvé a activar los avisos para restablecer la suscripción de este dispositivo.";
  else if (settings.subscription && !settings.enabled) status = "Podés volver a vincular la suscripción de este dispositivo o desactivarla.";

  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p role="status" className="text-sm">{status}</p>
        <div className="flex flex-wrap gap-2">
          {!active && canEnable && <button type="button" className={`${ui.button} ${ui.primary}`} disabled={busy} onClick={enable}>Activar recordatorios</button>}
          {(settings.enabled || settings.subscription) && <button type="button" className={ui.button} disabled={busy} onClick={disable}>Desactivar recordatorios</button>}
        </div>
      </div>
      {message && <p role="alert" className="text-sm text-[#ffb5a9]">{message}</p>}
    </div>
  );
}
