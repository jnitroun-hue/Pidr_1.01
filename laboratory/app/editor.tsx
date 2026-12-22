import { BathGuide } from "./baths";
import { bases, finishes } from "../lib/routes";
import { Atlas } from "./atlas";
import { ru } from "./ru";
import { useState, useRef, useEffect, useCallback } from "react";
import {
  Row,
  Fields,
  active,
  can,
  kinds,
  roles,
  states,
  units,
  signs,
  similar,
  atTime,
} from "../lib/core";
import {
  api,
  display,
  format,
  labels,
  message,
  options,
  forms,
  details,
  dates,
  numberFields,
  local,
  utc,
  control,
  investigation,
} from "./model";
import { Photos, send } from "./photos";
import { Props, List } from "./workspace";
import { Bath, Answer } from "./tools";
import { emergency } from "../lib/ai";
export default function Editor({ initial, p }: { initial: Row; p: Props }) {
  const { data, go, create, open, refresh } = p,
    { rows, user, settings } = data,
    zone = settings.zone || "Europe/Moscow";
  const [r, set] = useState(initial),
    [dirty, mark] = useState(false),
    [busy, wait] = useState(false),
    [error, warn] = useState(""),
    [history, past] = useState<Row[]>([]),
    [newSign, type] = useState("");
  const { id, k, d } = r,
    rs = user.rs,
    tech = rs.includes(roles[1]),
    isCase = k === "case",
    writable = can(rs, k) && k !== "ai",
    operator = tech || rs.includes(roles[3]),
    qc = tech || rs.includes(roles[4]);
  const latest = useRef(r),
    lock = useRef(false);
  const find = (id: string) => rows.find((x) => x.id === id);
  const selected = (key: string) => (d[key] || "").split(",").filter(Boolean);
  const update = useCallback((patch: Fields) => {
    const next = { ...latest.current, d: { ...latest.current.d, ...patch } };
    latest.current = next;
    set(next);
    mark(true);
    warn("");
  }, []);
  function change(key: string, s: string) {
    const patch: Fields = { [key]: s };
    if (key === "bath" && isCase) {
      patch.line = find(s)?.d.line || d.line || "";
      patch.process = find(s)?.d.process || "";
    }
    if (key === "line" && isCase && find(d.bath)?.d.line !== s) {
      patch.bath = "";
      patch.process = "";
    }
    if (isCase && patch.process !== undefined && patch.process !== d.process)
      patch.finish = "";
    if (key === "process" && k === "bath" && s !== d.process) {
      patch.correction = "";
      patch.guide = "";
    }
    if (key === "param")
      patch.unit =
        units[s] ||
        rows.find((x) => x.k === "parameter" && x.d.title === s)?.d.unit ||
        "";
    update(patch);
  }
  async function persist() {
    if (lock.current) return;
    lock.current = true;
    wait(true);
    warn("");
    const input = latest.current;
    try {
      const saved: Row = await api({ op: "save", org: user.org, row: input });
      const same = latest.current === input;
      latest.current = same
        ? saved
        : {
            ...saved,
            d: {
              ...saved.d,
              ...latest.current.d,
              snapshot: saved.d.snapshot || "[]",
            },
          };
      set(latest.current);
      mark(!same);
      await refresh();
    } catch (e) {
      warn(message(e));
    } finally {
      wait(false);
      lock.current = false;
    }
  }
  useEffect(() => {
    if (!dirty) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = true;
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);
  useEffect(() => {
    if (isCase && dirty && !busy && !error && d.status === ru.Черновик) {
      const t = setTimeout(persist, 750);
      return () => clearTimeout(t);
    }
  });
  function field(key: string) {
    if (key === "finish" && !finishes[d.process]) return null;
    const opts = options(key, r, rows),
      value = d[key] || "",
      read =
        !writable ||
        (isCase && key === "process" && !!d.bath) ||
        (isCase &&
          ((control.includes(key) && !qc) ||
            (investigation.includes(key) && !tech) ||
            (!operator &&
              [...forms.case.split(" "), ...details].includes(key)) ||
            (key === "status" &&
              !tech &&
              (!operator || states.indexOf(initial.d.status) > 1))));
    return (
      <label key={key}>
        {labels[key] || key}
        {opts ? (
          <select
            disabled={read}
            value={value}
            onChange={(e) => {
              const value = e.currentTarget.value;
              change(key, value);
            }}
          >
            <option value="">
              {key === "bath" ? ru.ВаннаНеизвестна : ru.НеУказано}
            </option>
            {[...new Set([...opts, ...(value ? [value] : [])])]
              .filter(
                (s) =>
                  !(
                    key === "status" &&
                    isCase &&
                    !tech &&
                    states.indexOf(s) > 1
                  ) &&
                  !(key === "bath" && d.line && find(s)?.d.line !== d.line),
              )
              .map((s) => (
                <option value={s} key={s}>
                  {find(s) ? display(find(s)!) : s}
                </option>
              ))}
          </select>
        ) : [
            "description",
            "action",
            "plan",
            "text",
            "comment",
            "extra",
            "verdict",
            "control",
          ].includes(key) ? (
          <textarea
            disabled={read}
            value={value}
            onChange={(e) => {
              const value = e.currentTarget.value;
              change(key, value);
            }}
          />
        ) : (
          <input
            disabled={read}
            list={isCase && key === "material" ? "base-materials" : undefined}
            inputMode={numberFields.includes(key) ? "decimal" : undefined}
            type={dates.includes(key) ? "datetime-local" : "text"}
            value={dates.includes(key) ? local(value, zone) : value}
            onChange={(e) =>
              change(
                key,
                dates.includes(key)
                  ? utc(e.target.value, zone)
                  : e.target.value,
              )
            }
          />
        )}
      </label>
    );
  }
  const group = (s: string) => (
    <div className="gridForm">{s.split(" ").map(field)}</div>
  );
  function chips(key: string, arr: string[], edit: boolean) {
    return (
      <div className="row">
        {[...new Set([...arr, ...selected(key)])].map((s) => (
          <button
            key={s}
            disabled={!edit}
            className={selected(key).includes(s) ? "selected" : ""}
            aria-pressed={selected(key).includes(s)}
            onClick={() =>
              change(
                key,
                (selected(key).includes(s)
                  ? selected(key).filter((x) => x !== s)
                  : [...selected(key), s]
                ).join(","),
              )
            }
          >
            {find(s) ? display(find(s)!) : s}
          </button>
        ))}
      </div>
    );
  }
  async function doc(f: File) {
    wait(true);
    try {
      const { id } = await send(f, data);
      for (let i = 0; i < 60; i++) {
        const j = await api({ op: "job", org: user.org, id });
        if (j.status === "done") {
          update({ file: id, text: j.content });
          await refresh();
          return;
        }
        if (j.status === "error") break;
        await new Promise((r) => setTimeout(r, 1000));
      }
      warn(ru.ОшибкаИзвлеченияТекстаПроверьтеФайлИ);
    } catch (e) {
      warn(message(e));
    } finally {
      wait(false);
    }
  }
  const snap: Fields[] =
    d.snapshot && d.time === find(id)?.d.time && d.bath === find(id)?.d.bath
      ? JSON.parse(d.snapshot)
      : atTime(rows, d.bath, d.time).map((x) => x.d);
  const related = rows
    .filter(
      (x) =>
        x.id !== id &&
        active(x) &&
        (x.k === "case" || (x.k === "article" && x.d.status === ru.Утверждено)),
    )
    .map((x) => ({ x, why: similar(d, x.d) }))
    .filter((a) => a.why.length)
    .sort(
      (a, b) =>
        b.why.length - a.why.length ||
        Number(b.x.k === "article") - Number(a.x.k === "article"),
    );
  const emergencyDoc = find(settings.emergency);
  return (
    <div data-dirty={dirty ? "yes" : "no"}>
      <div className="heading">
        <button onClick={() => go(k)}>{ru.Назад}</button>
        <small role="status">
          {busy
            ? ru.Сохранение
            : dirty
              ? ru.НеСохранено
              : r.v
                ? ru.СохраненоВерсия + r.v
                : ru.НоваяЗапись}
        </small>
      </div>
      <h1>
        {kinds[k]} №{id.slice(0, 7)}
      </h1>
      <p>
        {r.by} · {format(r.at, zone)}
      </p>
      {emergency(JSON.stringify(d)) && (
        <section role="alert">
          {ru.АварийноеСообщениеДиагностикаОстановлена}
          {settings.contact}
          {emergencyDoc &&
            active(emergencyDoc) &&
            emergencyDoc.d.status === ru.Утверждено && (
              <button onClick={() => open(emergencyDoc)}>
                {display(emergencyDoc)}
              </button>
            )}
        </section>
      )}
      <div className="noPrint">
        <section>
          {(isCase || k === "article") && (
            <>
              <Photos
                data={data}
                value={d.before}
                change={
                  writable && operator ? (s) => change("before", s) : undefined
                }
              />
              <h3>{ru.Признаки}</h3>
              {chips(
                "signs",
                [
                  ...signs,
                  ...rows.flatMap((x) => x.d.signs?.split(",") || []),
                ].filter(Boolean),
                writable && operator,
              )}
              {writable && operator && (
                <div className="row">
                  <input
                    placeholder={ru.НовыйПризнак}
                    value={newSign}
                    onChange={(e) => type(e.target.value)}
                  />
                  <button
                    onClick={() => {
                      if (newSign.trim())
                        change(
                          "signs",
                          [...selected("signs"), newSign.trim()].join(","),
                        );
                      type("");
                    }}
                  >
                    {ru.ДобавитьПризнак}
                  </button>
                </div>
              )}
            </>
          )}
          {k === "doc" && (
            <>
              {tech && (
                <label>
                  {ru.PDFDOCXИлиTXT}
                  <input
                    type="file"
                    accept=".docx,.txt,.pdf"
                    onChange={(e) => {
                      if (e.target.files?.[0]) doc(e.target.files[0]);
                    }}
                  />
                </label>
              )}
              {d.file &&
                (!d.text?.trim() ? (
                  <p>{ru.ТребуетсяРаспознавание}</p>
                ) : (
                  d.text.split("\f").map((s, i) => (
                    <details key={i} id={"part" + i}>
                      <summary>
                        {ru.РазделСтраница}
                        {i + 1}
                      </summary>
                      <a
                        href={data.links[d.file] + "#page=" + (i + 1)}
                        target="_blank"
                      >
                        {ru.Оригинал}
                      </a>
                      <pre>{s}</pre>
                    </details>
                  ))
                ))}
            </>
          )}
          {forms[k] && group(forms[k])}
          {d.review && (
            <p>
              {ru.Проверил}
              {d.review}
            </p>
          )}
          {d.doc && find(d.doc) && (
            <button onClick={() => open(find(d.doc)!)}>
              {ru.Источник}
              {display(find(d.doc)!)} · {find(d.doc)?.d.version} ·{" "}
              {find(d.doc)?.d.section} · {find(d.doc)?.d.status}
            </button>
          )}
          {d.evaluation && (
            <p>
              {ru.ОценкаПриВводе}
              {d.evaluation}
            </p>
          )}
          {d.context && find(d.context) && (
            <button onClick={() => open(find(d.context)!)}>
              {ru.ОткрытьСвязаннуюЗапись}
            </button>
          )}
          {d.case && find(d.case) && (
            <button onClick={() => open(find(d.case)!)}>
              {ru.ИсходныйСлучай}
            </button>
          )}
          {isCase && (
            <>
              <details>
                <summary>{ru.ДеталиПартииИПроцесса}</summary>
                <datalist id="base-materials">
                  {(bases[d.process] || []).map((base) => (
                    <option key={base} value={base} />
                  ))}
                </datalist>
                {group(details.join(" "))}
              </details>
              <h3>
                {ru.НаМоментСобытия}
                {d.process || ru.ПроцессНеУказан}
              </h3>
              {snap.length ? (
                snap.map((s) => (
                  <p key={s.param}>
                    {s.param} · {s.value} {s.unit} · {format(s.time, zone)} ·{" "}
                    {s.evaluation}
                  </p>
                ))
              ) : (
                <p>{ru.ИзмеренийНет}</p>
              )}
              {!snap.some((s) => s.param === "pH") && <p>{ru.PHНеизвестен}</p>}
            </>
          )}
          {k === "ai" && (
            <>
              <Answer result={JSON.parse(d.result)} />
              <p>
                {d.model}
                {ru.Шаблон}
                {d.template} · {d.input}
              </p>
            </>
          )}
          {k === "article" && (
            <>
              <h3>{ru.СвязанныеСлучаиИРезультаты}</h3>
              <List
                p={p}
                items={related.filter((a) => a.x.k === "case").map((a) => a.x)}
              />
            </>
          )}
          {k === "issue" && (
            <List
              items={rows.filter(
                (x) => x.k === "case" && x.d.issues?.split(",").includes(id),
              )}
              p={p}
            />
          )}
          {k === "post" && (
            <>
              <h3>{ru.ПредпросмотрОбезличеннойКопии}</h3>
              <b>{d.title}</b>
              <pre>{d.text}</pre>
              <p>{ru.УдалитеИменаИСведенияПредприятияПубликация}</p>
            </>
          )}
          {k === "change" && (
            <>
              <h3>{ru.СовпаденияНеДоказываютПричину}</h3>
              <List
                p={p}
                items={rows.filter(
                  (x) =>
                    x.k === "event" &&
                    x.d.bath === d.bath &&
                    x.d.time >= d.time &&
                    (!d.end || x.d.time <= d.end),
                )}
              />
            </>
          )}
          {k === "bath" && <BathGuide d={d} />}
          {k === "bath" && r.v > 0 && <Bath p={p} r={r} />}
          {writable &&
            !["case", "settings", "measure", "post", "report"].includes(k) &&
            field("archive")}
        </section>
        {isCase && (
          <>
            <section>
              <h2>{ru.ЧтоПроверитьДальше}</h2>
              {group("plan owner due")}
              {tech && r.v > 0 && (
                <button
                  disabled={dirty}
                  onClick={() =>
                    create("task", {
                      context: id,
                      title: d.plan || d.title || ru.ПроверкаСлучая,
                      bath: d.bath || "",
                      owner: d.owner || "",
                      due: d.due || "",
                    })
                  }
                >
                  {ru.СоздатьЗадачуПоПлану}
                </button>
              )}
              <List
                p={p}
                items={rows.filter((x) => x.k === "task" && x.d.context === id)}
              />
              {!emergency(JSON.stringify(d)) && (
                <details>
                  <summary>{ru.ПрименимыеУтверждённыеДокументы}</summary>
                  {rows
                    .filter(
                      (x) =>
                        x.k === "doc" &&
                        active(x) &&
                        x.d.status === ru.Утверждено &&
                        x.d.process === d.process,
                    )
                    .map((x) => (
                      <button key={x.id} onClick={() => open(x)}>
                        {display(x)}
                        {ru.Версия}
                        {x.d.version}
                        {ru.Раздел} {x.d.section}
                      </button>
                    ))}
                  <p>
                    {ru.ЕслиРегламентОтсутствуетПередайтеНаблюденияТехнологу}
                  </p>
                </details>
              )}
              <details>
                <summary>{ru.ГипотезыИДоказательства}</summary>
                <Variants
                  value={d.variants}
                  editable={tech}
                  onChange={(s) => change("variants", s)}
                />
                {group(
                  "hypothesis for against missing verdict extra cause confirmed action",
                )}
                <h3>{ru.СвязанныеНеполадки}</h3>
                {chips(
                  "issues",
                  rows.filter((x) => x.k === "issue").map((x) => x.id),
                  tech,
                )}
                {tech && (
                  <button
                    onClick={() => create("issue", { bath: d.bath || "" })}
                  >
                    {ru.НоваяНеполадка}
                  </button>
                )}
              </details>
              <details>
                <summary>{ru.ПовторныйКонтроль}</summary>
                {group("control evidence effect reproduced result")}
                <h3>{ru.После}</h3>
                <Photos
                  data={data}
                  value={d.after}
                  change={qc ? (s) => change("after", s) : undefined}
                />
                {d.controlBy && (
                  <p>
                    {d.controlBy} · {format(d.controlTime, zone)}
                  </p>
                )}
              </details>
              {group("comment status")}
              <details>
                <summary>{ru.СобытияДоОбнаружения}</summary>
                <List
                  p={p}
                  items={rows
                    .filter(
                      (x) =>
                        x.k === "event" &&
                        x.d.bath === d.bath &&
                        x.d.time <= d.time,
                    )
                    .slice(0, 10)}
                />
              </details>
              <details>
                <summary>{ru.АнализыПослеСобытия}</summary>
                <List
                  p={p}
                  items={rows.filter(
                    (x) =>
                      x.k === "measure" &&
                      x.d.bath === d.bath &&
                      x.d.time > d.time,
                  )}
                />
              </details>
              {(initial.d.status === ru.Закрыт ||
                find(id)?.d.status === ru.Закрыт) &&
                field("reason")}
            </section>
            {!emergency(JSON.stringify(d)) && (
              <section>
                <Atlas
                  p={p}
                  process={d.process}
                  finish={d.finish}
                  material={d.material}
                  signs={selected("signs")}
                />
                <h2>{ru.ПохожиеСлучаиИСтатьи}</h2>
                {related.length ? (
                  related.slice(0, 10).map(({ x, why }) => (
                    <button className="item" key={x.id} onClick={() => open(x)}>
                      {kinds[x.k]} · {display(x)}
                      <small>
                        {ru.Совпадает}
                        {why.join(", ")} · {x.d.result}
                      </small>
                    </button>
                  ))
                ) : (
                  <p>{ru.СовпаденийНет}</p>
                )}
                <div className="row">
                  {tech && (
                    <button
                      onClick={() =>
                        create("article", {
                          case: id,
                          title: d.title || "",
                          signs: d.signs || "",
                          process: d.process || "",
                          text: [d.description, d.verdict, d.result]
                            .filter(Boolean)
                            .join("\n"),
                        })
                      }
                    >
                      {ru.ДобавитьВБазуЗнаний}
                    </button>
                  )}
                  <button onClick={() => go("chat?" + id)}>
                    {ru.СпроситьТехнологаИИ}
                  </button>
                </div>
              </section>
            )}
          </>
        )}
        {r.v > 0 && (
          <section>
            <button
              onClick={async () => {
                const res = await fetch("/api?history=" + id);
                past(await res.json());
              }}
            >
              {ru.ИсторияИзменений}
            </button>
            {history.map((x) => (
              <details key={x.v}>
                <summary>
                  №{x.v} · {x.by} · {format(x.at, zone)}
                </summary>
                <Facts r={x} p={p} />
              </details>
            ))}
          </section>
        )}
        <div className="save">
          {error && <p role="alert">{error}</p>}
          {writable && (
            <button
              disabled={busy}
              className="primary"
              onClick={() => persist()}
            >
              {busy ? ru.Подождите : error ? ru.Повторить2 : ru.Сохранить}
            </button>
          )}
          {isCase && operator && d.status === states[0] && (
            <button
              disabled={busy}
              onClick={() => {
                change("status", states[1]);
                persist();
              }}
            >
              {ru.ОткрытьСлучай}
            </button>
          )}
          {isCase && (
            <button disabled={dirty} onClick={() => window.print()}>
              {ru.ПечатьPDF}
            </button>
          )}
        </div>
      </div>
      <div className="print">
        <Facts r={r} p={p} />
      </div>
    </div>
  );
}
function Variants({
  value,
  editable,
  onChange,
}: {
  value: string;
  editable: boolean;
  onChange: (s: string) => void;
}) {
  const list: Fields[] = JSON.parse(value || "[]");
  return (
    <>
      {list.map((h, i) => (
        <details key={i}>
          <summary>
            {h.hypothesis || ru.ДополнительнаяГипотеза + (i + 1)}
          </summary>
          {["hypothesis", "for", "against", "missing", "plan", "verdict"].map(
            (k) => (
              <label key={k}>
                {labels[k]}
                <textarea
                  disabled={!editable}
                  value={h[k] || ""}
                  onChange={(e) =>
                    onChange(
                      JSON.stringify(
                        list.map((x, j) =>
                          j === i ? { ...x, [k]: e.target.value } : x,
                        ),
                      ),
                    )
                  }
                />
              </label>
            ),
          )}
        </details>
      ))}
      {editable && list.length < 20 && (
        <button onClick={() => onChange(JSON.stringify([...list, {}]))}>
          {ru.ЕщёГипотеза}
        </button>
      )}
    </>
  );
}
function Facts({ r, p }: { r: Row; p: Props }) {
  return (
    <>
      <Photos data={p.data} value={r.d.before} />
      {(JSON.parse(r.d.variants || "[]") as Fields[]).map((h, i) => (
        <div key={i}>
          {Object.entries(h).map(([k, v]) => (
            <p key={k}>
              {labels[k]} · {v}
            </p>
          ))}
        </div>
      ))}
      {Object.entries(r.d)
        .filter(([k, v]) => v && labels[k])
        .map(([k, v]) => (
          <p key={k}>
            <b>{labels[k]}</b> ·{" "}
            {p.data.rows.find((x) => x.id === v)?.d.title || v}
          </p>
        ))}
      {(JSON.parse(r.d.snapshot || "[]") as Fields[]).map((x) => (
        <p key={x.param}>
          {x.param} · {x.value} {x.unit} · {x.time} · {x.source}
        </p>
      ))}
      <h3>{ru.После}</h3>
      <Photos data={p.data} value={r.d.after} />
    </>
  );
}
