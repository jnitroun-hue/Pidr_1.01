"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ExternalLink, FlaskConical } from "lucide-react";
import { labOrigin } from "@/lib/laboratory";
import styles from "./page.module.css";

export default function Laboratory() {
  const router = useRouter();
  const frame = useRef<HTMLIFrameElement>(null);
  const [attempt, retry] = useState(0);
  const [state, setState] = useState<"loading" | "ready" | "timeout">(
    "loading",
  );
  const exit = useCallback(() => router.replace("/profile"), [router]);
  const requestExit = useCallback(() => {
    if (state !== "ready" || !frame.current?.contentWindow) return exit();
    frame.current.contentWindow.postMessage("pidr:exit-lab", labOrigin);
  }, [state, exit]);

  useEffect(() => {
    if (!labOrigin) return;
    const timeout = setTimeout(() => setState("timeout"), 30000);
    function receive(event: MessageEvent) {
      if (
        event.origin !== labOrigin ||
        event.source !== frame.current?.contentWindow
      )
        return;
      if (event.data === "galvano:ready") {
        clearTimeout(timeout);
        setState("ready");
      } else if (
        event.data === "galvano:exit" ||
        (event.data === "galvano:dirty" &&
          window.confirm("Вернуться в профиль без сохранения изменений?"))
      ) {
        exit();
      }
    }
    window.addEventListener("message", receive);
    return () => {
      clearTimeout(timeout);
      window.removeEventListener("message", receive);
    };
  }, [attempt, exit]);

  useEffect(() => {
    const back = (event: Event) => {
      event.preventDefault();
      requestExit();
    };
    window.addEventListener("pidr:back-request", back);
    return () => window.removeEventListener("pidr:back-request", back);
  }, [requestExit]);

  return (
    <main className={styles.screen}>
      <div className={styles.bar}>
        <button type="button" onClick={requestExit}>
          <ArrowLeft size={18} />В профиль
        </button>
        <strong>
          <FlaskConical size={18} />
          Лаборатория
        </strong>
        {labOrigin && (
          <a
            href={labOrigin}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Открыть лабораторию отдельно"
            title="Открыть отдельно"
          >
            <ExternalLink size={19} />
          </a>
        )}
      </div>
      <div className={styles.content}>
        {labOrigin && (
          <iframe
            key={attempt}
            ref={frame}
            title="Лаборатория Galvano AI"
            src={labOrigin}
            allow="camera"
            referrerPolicy="no-referrer"
            sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-downloads allow-modals"
          />
        )}
        {(!labOrigin || state !== "ready") && (
          <div className={styles.message} role="status">
            <FlaskConical size={36} />
            {!labOrigin ? (
              "Адрес лаборатории ещё не настроен."
            ) : state === "loading" ? (
              "Открываем лабораторию…"
            ) : (
              <>
                <p>
                  Лаборатория не ответила. Проверьте подключение или откройте её
                  отдельно.
                </p>
                <button
                  onClick={() => {
                    setState("loading");
                    retry((n) => n + 1);
                  }}
                >
                  Повторить
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </main>
  );
}
