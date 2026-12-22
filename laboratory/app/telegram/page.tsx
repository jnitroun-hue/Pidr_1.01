"use client";
import Script from "next/script";
import { useEffect, useState } from "react";
import Workspace from "../workspace";
import { ru } from "../ru";

declare global {
  interface Window {
    Telegram?: {
      WebApp: {
        initData: string;
        colorScheme: string;
        ready: () => void;
        expand: () => void;
        isVersionAtLeast: (s: string) => boolean;
        BackButton?: {
          show: () => void;
          hide: () => void;
          onClick: (f: () => void) => void;
          offClick: (f: () => void) => void;
        };
      };
    };
  }
}
export default function MiniApp() {
  const [started, set] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => set(true), 6000);
    return () => clearTimeout(timer);
  }, []);
  useEffect(() => {
    if (!started) return;
    const app = window.Telegram?.WebApp;
    if (!app?.initData) return;
    app.ready();
    app.expand();
    const back = app.BackButton;
    if (!back || !app.isVersionAtLeast("6.1")) return;
    const update = () => {
      if (!location.hash || location.hash === "#home") back.hide();
      else back.show();
    };
    const go = () => {
      if (
        !document.querySelector('[data-dirty="yes"]') ||
        confirm(ru.ПокинутьФормуБезСохранения)
      )
        location.replace("#home");
    };
    update();
    back.onClick(go);
    window.addEventListener("hashchange", update);
    return () => {
      back.offClick(go);
      window.removeEventListener("hashchange", update);
    };
  }, [started]);
  return (
    <>
      <Script
        src="https://telegram.org/js/telegram-web-app.js?65"
        strategy="afterInteractive"
        onReady={() => {
          const payload = window.Telegram?.WebApp.initData;
          if (payload) sessionStorage.setItem("telegram", payload);
          set(true);
        }}
        onError={() => set(true)}
      />
      {started ? <Workspace /> : <p role="status">{ru.СервисTelegram}</p>}
    </>
  );
}
