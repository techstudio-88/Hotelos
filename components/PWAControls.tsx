"use client";

import { useEffect, useState } from "react";
import { BellRing, Download, Smartphone, X } from "lucide-react";

type InstallPromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

export default function PWAControls() {
  const [installEvent, setInstallEvent] = useState<InstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [permission, setPermission] = useState<NotificationPermission>("default");
  const [message, setMessage] = useState("");

  useEffect(() => {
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

  async function install() {
    if (!installEvent) return;
    await installEvent.prompt();
    const choice = await installEvent.userChoice;
    if (choice.outcome === "accepted") setInstalled(true);
    setInstallEvent(null);
  }

  async function enableNotifications() {
    if (!("Notification" in window)) {
      setMessage("This browser does not support web notifications.");
      return;
    }
    const result = await Notification.requestPermission();
    setPermission(result);
    setMessage(result === "granted" ? "Notifications are enabled on this device. Push delivery will activate when your account is subscribed." : result === "denied" ? "Notifications are blocked in browser settings." : "Notification permission was not granted.");
  }

  return (
    <aside className="pwa-controls" aria-label="HotelOS app and notification setup">
      <div className="pwa-controls-copy">
        <span className="pwa-controls-icon"><Smartphone size={18}/></span>
        <span><b>Use HotelOS like an app</b><small>Install it on your Home Screen and manage alerts here.</small></span>
      </div>
      <div className="pwa-controls-actions">
        {installEvent && !installed && <button type="button" onClick={install}><Download size={15}/> Install app</button>}
        {installed && <span className="pwa-state">App installed</span>}
        <button type="button" onClick={enableNotifications} disabled={permission === "granted"}><BellRing size={15}/>{permission === "granted" ? "Notifications allowed" : "Enable notifications"}</button>
      </div>
      {message && <p role="status">{message}</p>}
      <small className="pwa-platform-note">iPhone: open this site in Safari, tap Share, then Add to Home Screen. After installing, open HotelOS and enable notifications.</small>
    </aside>
  );
}
