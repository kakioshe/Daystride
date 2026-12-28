"use client";
import {useEffect, useState} from "react";
import {Download} from "lucide-react";
import {PushPanel} from "./push-panel";

interface InstallPrompt extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{outcome: "accepted" | "dismissed"}>;
}

// Register for the whole dashboard without caching private pages or records.
export function useDaystridePwa() {
  const [prompt, setPrompt] = useState<InstallPrompt | null>(null);
  const [installed, setInstalled] = useState(false);
  const [apple, setApple] = useState(false);
  const [supported, setSupported] = useState<boolean | null>(null);
  useEffect(() => {
    const mode = window.matchMedia("(display-mode: standalone)");
    const updateMode = () => setInstalled(mode.matches || Boolean((navigator as Navigator & {standalone?: boolean}).standalone));
    const onPrompt = (event: Event) => {
      event.preventDefault();
      setPrompt(event as InstallPrompt);
    };
    const onInstalled = () => {setPrompt(null); setInstalled(true)};
    updateMode();
    setApple(/iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1));
    mode.addEventListener("change", updateMode);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    if ("serviceWorker" in navigator && window.isSecureContext) {
      navigator.serviceWorker.register("/sw.js", {scope: "/", updateViaCache: "none"})
        .then(() => setSupported(true), () => setSupported(false));
    } else setSupported(false);
    return () => {
      mode.removeEventListener("change", updateMode);
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);
  async function install() {
    if (!prompt) return;
    setPrompt(null);
    try {await prompt.prompt(); await prompt.userChoice} catch {/* Browser menu remains available. */}
  }
  return {installed, apple, supported, canPrompt: Boolean(prompt), install};
}

export function InstallPanel({pwa,showPush}: {showPush:boolean,pwa: ReturnType<typeof useDaystridePwa>}) {
  return <><section className="panel"><h2>Daystride app</h2>
    {pwa.installed ? <p className="muted">Running as a home screen app.</p> :
      pwa.canPrompt ? <button type="button" className="primary" onClick={pwa.install}><Download size={18}/> Install Daystride</button> :
      <p className="muted">{pwa.apple ? "In Safari, tap Share, then Add to Home Screen." : "In your browser menu, choose Install app or Add to Home screen."}</p>}
    {pwa.supported === false && <p className="muted" role="status">App service worker unavailable in this browser. Open Daystride directly in Safari or Chrome.</p>}
  </section>{showPush?<PushPanel apple={pwa.apple} installed={pwa.installed}/>:<p className="muted">Notifications are unavailable for Secondary. Registered devices still receive Primary reminders.</p>}</>;
}
