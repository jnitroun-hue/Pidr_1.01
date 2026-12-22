import Scope from "./microscope";
import { ru } from "./ru";
import { useState, useRef } from "react";
import { Fields } from "../lib/core";
import { Data, message } from "./model";
import Image from "next/image";
export async function send(f: File, data: Data) {
  const body = new FormData();
  body.set("file", f);
  const r = await fetch("/api", {
    method: "POST",
    headers: { "x-galvano": "1", "x-org": data.user.org },
    body,
  });
  const x = await r.json();
  if (!r.ok) throw Error(x.error);
  return x;
}
export function Photos({
  data,
  value,
  change,
}: {
  data: Data;
  value: string;
  change?: (s: string) => void;
}) {
  const items: Fields[] = JSON.parse(value || "[]");
  const canvas = useRef<HTMLCanvasElement>(null);
  const [src, set] = useState(""),
    [mode, tool] = useState(ru.Отметить),
    [label, kind] = useState(ru.ОбщийПлан),
    [busy, wait] = useState(false),
    [error, warn] = useState(""),
    [zoom, enlarge] = useState(false);
  const start = useRef([0, 0]);
  function edit(url: string) {
    set(url);
    warn("");
    const img = new window.Image();
    img.onload = () => {
      const c = canvas.current;
      if (!c) return;
      const scale = Math.min(1, 2592 / Math.max(img.width, img.height));
      c.width = img.width * scale;
      c.height = img.height * scale;
      c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    };
    img.onerror = () => {
      set("");
      warn(ru.НеУдалосьОткрытьФото);
    };
    img.src = url;
  }
  function choose(f?: File) {
    if (!f) return;
    if (f.size > 8388608 || !/^image\/(jpeg|png|webp)$/.test(f.type))
      return warn(ru.PNGJPEGИлиWebPДо8);
    kind(ru.ОбщийПлан);
    edit(URL.createObjectURL(f));
  }
  function point(e: React.PointerEvent<HTMLCanvasElement>) {
    const c = e.currentTarget,
      r = c.getBoundingClientRect();
    return [
      ((e.clientX - r.left) * c.width) / r.width,
      ((e.clientY - r.top) * c.height) / r.height,
    ];
  }
  function finish(e: React.PointerEvent<HTMLCanvasElement>) {
    const c = e.currentTarget,
      g = c.getContext("2d")!,
      [a, b] = start.current,
      [p, q] = point(e),
      x = Math.min(a, p),
      y = Math.min(b, q),
      w = Math.abs(p - a),
      h = Math.abs(q - b);
    if (mode === ru.Отметить) {
      g.strokeStyle = "#ff4026";
      g.lineWidth = Math.max(c.width / 200, 3);
      g.beginPath();
      g.ellipse(
        x + w / 2,
        y + h / 2,
        Math.max(14, w / 2),
        Math.max(14, h / 2),
        0,
        0,
        Math.PI * 2,
      );
      g.stroke();
    } else if (w > 2 && h > 2) {
      if (mode === ru.Скрыть) {
        g.fillStyle = "black";
        g.fillRect(x, y, w, h);
      } else {
        const img = g.getImageData(x, y, w, h);
        c.width = w;
        c.height = h;
        g.putImageData(img, 0, 0);
      }
    }
  }
  return (
    <div className="photos">
      <div className="row">
        {items.map((p, i) => (
          <div key={p.id}>
            <a href={data.links[p.id]} target="_blank">
              <Image
                unoptimized
                loading="eager"
                width={210}
                height={150}
                alt={p.label}
                src={data.links[p.id] || "/icon.svg"}
              />
            </a>
            <small>{p.label}</small>
            {change && (
              <button
                onClick={() =>
                  confirm(ru.УдалитьИзКарточки) &&
                  change(JSON.stringify(items.filter((_, j) => i !== j)))
                }
              >
                {ru.Удалить2}
              </button>
            )}
          </div>
        ))}
      </div>
      {change && items.length < 5 && !src && (
        <div className="row noPrint">
          <Scope
            capture={(url) => {
              kind(ru.Микроскоп);
              edit(url);
            }}
          />
          {[ru.ДобавитьФото, ru.Камера].map((s, i) => (
            <label className="button" key={s}>
              {s}
              <input
                className="sr-only"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                capture={i ? "environment" : undefined}
                onChange={(e) => {
                  choose(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
            </label>
          ))}
        </div>
      )}
      {error && <p role="alert">{error}</p>}
      {src && change && (
        <section>
          <p>{ru.ПроведитеПоФотоЧтобыВыделитьОбласть}</p>
          <div className="scroll">
            <canvas
              style={{ width: zoom ? "180%" : "100%", touchAction: "none" }}
              ref={canvas}
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                start.current = point(e);
              }}
              onPointerUp={finish}
            />
          </div>
          <div className="row">
            {[ru.Отметить, ru.Скрыть, ru.Обрезать].map((s) => (
              <button
                className={s === mode ? "selected" : ""}
                key={s}
                onClick={() => tool(s)}
              >
                {s}
              </button>
            ))}
            <button onClick={() => enlarge(!zoom)}>{ru.Масштаб}</button>
            <button
              onClick={() => {
                const c = canvas.current!,
                  tmp = document.createElement("canvas");
                tmp.width = c.width;
                tmp.height = c.height;
                tmp.getContext("2d")!.drawImage(c, 0, 0);
                c.width = tmp.height;
                c.height = tmp.width;
                const g = c.getContext("2d")!;
                g.translate(c.width, 0);
                g.rotate(Math.PI / 2);
                g.drawImage(tmp, 0, 0);
                g.resetTransform();
              }}
            >
              {ru.Повернуть}
            </button>
            <button onClick={() => edit(src)}>{ru.Сбросить}</button>
          </div>
          <select
            aria-label={ru.ВидФото}
            value={label}
            onChange={(e) => kind(e.target.value)}
          >
            {[
              ru.ОбщийПлан,
              ru.КрупныйПлан,
              ru.Эталон,
              ru.После,
              ru.Микроскоп,
            ].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          <button
            disabled={busy}
            className="primary"
            onClick={() => {
              wait(true);
              canvas.current!.toBlob(
                async (blob) => {
                  try {
                    const { id } = await send(
                      new File([blob!], "photo.jpg", { type: "image/jpeg" }),
                      data,
                    );
                    change(JSON.stringify([...items, { label, id }]));
                    set("");
                    URL.revokeObjectURL(src);
                  } catch (e) {
                    warn(message(e));
                  } finally {
                    wait(false);
                  }
                },
                "image/jpeg",
                0.92,
              );
            }}
          >
            {ru.Прикрепить}
          </button>
          <button
            onClick={() => {
              URL.revokeObjectURL(src);
              set("");
            }}
          >
            {ru.Отмена}
          </button>
        </section>
      )}
    </div>
  );
}
