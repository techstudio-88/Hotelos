"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BellRing, Download, Smartphone, X } from "lucide-react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

type InstallPromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

export default function PWAControls() {
  const [installEvent, setInstallEvent] = useState<InstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [permission, setPermission] = useState<NotificationPermission>("default");
  const [message, setMessage] = useState("");
  const [subscribed, setSubscribed] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    try { setDismissed(window.sessionStorage.getItem("hotelos-pwa-controls-dismissed") === "1"); } catch {}
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => setMessage("App background support could not be registered on this browser."));
    }
    if ("Notification" in window) setPermission(Notification.permission);
    const onInstall = (event: Event) => {
      event.preventDefault();
      setInstallEvent(event as InstallPromptEvent);
    };
    const onInstalled = () => { setInstalled(true); setInstallEvent(null); };
    window.addEventListener("beforeinstallprompt", onInstall);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onInstall);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  function dismissPanel() {
    setDismissed(true);
    try { window.sessionStorage.setItem("hotelos-pwa-controls-dismissed", "1"); } catch {}
  }

  async function install() {
    if (!installEvent) return;
    await installEvent.prompt();
    const choice = await installEvent.userChoice;
    if (choice.outcome === "accepted") setInstalled(true);
    setInstallEvent(null);
  }

  function decodeVapidKey(value: string): Uint8Array {
    const padding = "=".repeat((4 - value.length % 4) % 4);
    const base64 = (value + padding).replace(/-/g, "+").replace(/_/g, "/");
    const raw = window.atob(base64);
    return Uint8Array.from(raw, (char) => char.charCodeAt(0));
  }

  async function saveSubscription(subscription: PushSubscription) {
    const sb = getSupabaseBrowserClient();
    if (!sb) throw new Error("HotelOS authentication is not configured.");
    const { data: { session } } = await sb.auth.getSession();
    if (!session?.access_token) throw new Error("Sign in to HotelOS before subscribing this device.");
    const response = await fetch("/api/push/subscribe", {
      method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + session.access_token }, body: JSON.stringify(subscription.toJSON()),
    });
    if (!response.ok) {
      const result = await response.json().catch(() => ({}));
      throw new Error(result.error || "Device subscription could not be saved.");
    }
    setSubscribed(true);
  }

  async function enableNotifications() {
    if (!("Notification" in window)) {
      setMessage("This browser does not support web notifications.");
      return;
    }
    const result = await Notification.requestPermission();
    setPermission(result);
    if (result !== "granted") {
      setMessage(result === "denied" ? "Notifications are blocked in browser settings." : "Notification permission was not granted.");
      return;
    }
    try {
      const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
      if (!publicKey) throw new Error("Push public key is not configured.");
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: decodeVapidKey(publicKey) as BufferSource });
      await saveSubscription(subscription);
      setMessage("This device is subscribed. Property alerts can now be delivered when the push sender is active.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not subscribe this device.");
    }
  }

  if (dismissed) return null;

  return (
    <aside className="pwa-controls" aria-label="HotelOS app and notification setup">
      <button type="button" className="pwa-controls-close" onClick={dismissPanel} aria-label="Dismiss app and notification setup" title="Dismiss">
        <X size={17} />
      </button>
      <div className="pwa-controls-copy">
        <span className="pwa-controls-icon"><Smartphone size={18}/></span>
        <span><b>Use HotelOS like an app</b><small>Install it on your Home Screen and manage alerts here.</small></span>
      </div>
      <div className="pwa-controls-actions">
        {installEvent && !installed && <button type="button" onClick={install}><Download size={15}/> Install app</button>}
        {installed && <span className="pwa-state">App installed</span>}
        <button type="button" onClick={enableNotifications} disabled={subscribed}><BellRing size={15}/>{subscribed ? "Device subscribed" : permission === "granted" ? "Finish notification setup" : "Enable notifications"}</button>
      </div>
      {message && <p role="status">{message}</p>}
      <Link href="/notifications" className="pwa-notifications-link">Open notification centre</Link>
      <small className="pwa-platform-note">iPhone: open this site in Safari, tap Share, then Add to Home Screen. After installing, open HotelOS and enable notifications.</small>
    </aside>
  );
}
