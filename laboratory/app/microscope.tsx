import { useEffect, useRef, useState } from "react";
import { Microscope } from "lucide-react";
import { ru } from "./ru";

export default function Scope({ capture }: { capture: (url: string) => void }) {
  const [visible, show] = useState(false),
    [cameras, list] = useState<MediaDeviceInfo[]>([]),
    [selected, select] = useState(""),
    [error, warn] = useState(""),
    [size, resolution] = useState("");
  const video = useRef<HTMLVideoElement>(null),
    stream = useRef<MediaStream | null>(null),
    request = useRef(0);
  useEffect(() => {
    const stop = () => {
      request.current++;
      stream.current?.getTracks().forEach((t) => t.stop());
      stream.current = null;
    };
    const hide = () => {
      if (document.hidden) {
        stop();
        show(false);
      }
    };
    document.addEventListener("visibilitychange", hide);
    return () => {
      stop();
      document.removeEventListener("visibilitychange", hide);
    };
  }, []);
  function stop() {
    request.current++;
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
    resolution("");
  }
  async function connect(id = "", full = true) {
    stop();
    warn("");
    show(true);
    const n = request.current;
    if (!navigator.mediaDevices?.getUserMedia) {
      warn(ru.НетЗахвата);
      return;
    }
    try {
      const input = await navigator.mediaDevices.getUserMedia({
        video: {
          ...(id ? { deviceId: { exact: id } } : {}),
          width: { ideal: full ? 1920 : 1280 },
          height: { ideal: full ? 1080 : 720 },
        },
        audio: false,
      });
      if (n !== request.current || !video.current) {
        input.getTracks().forEach((t) => t.stop());
        return;
      }
      stream.current = input;
      const track = input.getVideoTracks()[0];
      track.onended = () => {
        if (n === request.current) {
          if (full && video.current?.readyState === 0) {
            void connect(id, false);
            return;
          }
          stop();
          warn(ru.Отключена);
        }
      };
      video.current.srcObject = input;
      await video.current.play();
      const devices = await navigator.mediaDevices.enumerateDevices();
      if (n !== request.current) return;
      list(devices.filter((d) => d.kind === "videoinput"));
      select(track.getSettings().deviceId || id);
      resolution(video.current.videoWidth + " × " + video.current.videoHeight);
    } catch (e) {
      if (n !== request.current) return;
      if (
        full &&
        e instanceof DOMException &&
        [
          "NotReadableError",
          "OverconstrainedError",
          "AbortError",
          "NotSupportedError",
        ].includes(e.name)
      ) {
        await connect(id, false);
        return;
      }
      stop();
      warn(
        e instanceof DOMException && e.name === "NotAllowedError"
          ? ru.НетРазрешения
          : ru.Отключена,
      );
    }
  }
  function take() {
    const el = video.current;
    if (!el?.videoWidth || !stream.current) return;
    const canvas = document.createElement("canvas");
    canvas.width = el.videoWidth;
    canvas.height = el.videoHeight;
    canvas.getContext("2d")!.drawImage(el, 0, 0);
    const n = request.current;
    canvas.toBlob((blob) => {
      if (n !== request.current) return;
      stop();
      if (blob) {
        show(false);
        capture(URL.createObjectURL(blob));
      } else warn(ru.НеУдалосьОткрытьФото);
    }, "image/png");
  }
  return visible ? (
    <section style={{ width: "100%" }}>
      <h3>{ru.Микроскоп}</h3>
      <p>{ru.ЛокальноеВидео}</p>
      {cameras.length > 0 && (
        <label>
          {ru.Видеовход}
          <select value={selected} onChange={(e) => connect(e.target.value)}>
            {cameras.map((d, i) => (
              <option key={d.deviceId} value={d.deviceId}>
                {d.label || ru.Камера + " " + (i + 1)}
              </option>
            ))}
          </select>
        </label>
      )}
      <video
        ref={video}
        muted
        playsInline
        autoPlay
        hidden={!!error}
        style={{ width: "100%", maxHeight: "52vh", background: "#111" }}
      />
      {error ? (
        <p role="alert">{error}</p>
      ) : (
        <small>{size || ru.ПодключениеКамеры}</small>
      )}
      <div className="row">
        {error ? (
          <button onClick={() => connect()}>{ru.Повторить}</button>
        ) : (
          <button className="primary" disabled={!size} onClick={take}>
            {ru.СнятьКадр}
          </button>
        )}
        <button
          onClick={() => {
            stop();
            show(false);
          }}
        >
          {ru.ЗакрытьКамеру}
        </button>
      </div>
    </section>
  ) : (
    <button onClick={() => connect()}>
      <Microscope />
      {ru.Микроскоп}
    </button>
  );
}
