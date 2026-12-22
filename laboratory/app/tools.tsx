import { Instructions } from "./baths";
import { Atlas } from "./atlas";
import { ru } from "./ru";
import { useEffect, useRef, useState } from "react";
import {
  Row,
  Fields,
  rate,
  can,
  roles,
  units,
  num,
  active,
  signs,
} from "../lib/core";
import { example, emergency } from "../lib/ai";
import { calc, inputs, quantities, formulas } from "../lib/calc";
import { display, labels, message, api, format, utc } from "./model";
import { Photos } from "./photos";
import { Props, List } from "./workspace";
import QRCode from "qrcode";
import Papa from "papaparse";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  ComposedChart,
  Bar,
} from "recharts";
export function exportRows(rows: Row[]) {
  const csv = Papa.unparse(
    rows.map((x) =>
      Object.fromEntries(
        [
          [ru.Номер, x.id],
          [ru.Автор, x.by],
          ...Object.entries(x.d)
            .filter(([k]) => labels[k])
            .map(([k, v]) => [labels[k], v]),
        ].map(([k, v]) => [k, /^[\s]*[=+@-]/.test(v) ? "'" + v : v]),
      ),
    ),
    {
      delimiter: ";",
      escapeFormulae: true,
      columns: [
        ru.Номер,
        ru.Автор,
        ...new Set(
          rows.flatMap((x) =>
            Object.keys(x.d)
              .map((k) => labels[k])
              .filter(Boolean),
          ),
        ),
      ],
    },
  );
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob(["\ufeff" + csv], { type: "text/csv" }),
  );
  a.download = ru.ЖурналCsv;
  a.click();
  URL.revokeObjectURL(a.href);
}
export function Bath({ r, p }: { r: Row; p: Props }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    QRCode.toCanvas(ref.current, location.href);
  }, []);
  const [param, set] = useState(ru.Температура),
    rows = p.data.rows,
    items = rows.filter((x) => x.d.bath === r.id),
    zone = p.data.settings.zone || "Europe/Moscow";
  const norms = items
    .filter(
      (x) =>
        x.k === "norm" &&
        x.d.param === param &&
        active(x) &&
        rows.some(
          (y) =>
            y.id === x.d.doc &&
            String(y.v) === x.d.version &&
            active(y) &&
            y.d.status === ru.Утверждено,
        ),
    )
    .sort((a, b) => b.d.time.localeCompare(a.d.time));
  const points = [
    ...items.filter((x) => x.k === "measure" && x.d.param === param),
    ...norms,
  ]
    .sort((a, b) => a.d.time.localeCompare(b.d.time))
    .map(({ d }) => {
      const n = norms.find((x) => x.d.time <= d.time && x.d.unit === d.unit)?.d;
      return {
        date: format(d.time, zone),
        Замер: d.value ? num(d.value) : null,
        Мин: n ? num(n.min) : null,
        Макс: n ? num(n.max) : null,
      };
    });

  return (
    <>
      <h2>{ru.ПараметрыВанны}</h2>
      <select
        aria-label={ru.График}
        value={param}
        onChange={(e) => set(e.target.value)}
      >
        {Array.from(
          new Set([
            ...Object.keys(units),
            ...items.map((x) => x.d.param).filter(Boolean),
          ]),
        ).map((s) => (
          <option key={s}>{s}</option>
        ))}
      </select>
      <Instructions p={p} bath={r} param={param} />
      {points.length > 0 && (
        <ResponsiveContainer width="100%" height={220}>
          <LineChart data={points}>
            <XAxis dataKey="date" />
            <YAxis domain={["auto", "auto"]} />
            <Tooltip />
            <Line dataKey={ru.Замер} connectNulls stroke="#009788" />
            <Line type="stepAfter" dataKey={ru.Мин} stroke="#dc8821" />
            <Line type="stepAfter" dataKey={ru.Макс} stroke="#da6251" />
          </LineChart>
        </ResponsiveContainer>
      )}
      <div className="row">
        {can(p.data.user.rs, "event") && (
          <button onClick={() => p.create("event", { bath: r.id })}>
            {ru.ДобавитьСобытие}
          </button>
        )}
      </div>
      <details>
        <summary>{ru.QRКодПаспорта}</summary>
        <canvas ref={ref} />
      </details>
      <details>
        <summary>{ru.ИсторияВанны}</summary>
        <List items={items} p={p} />
      </details>
    </>
  );
}
function Search({ p }: { p: Props }) {
  const [s, type] = useState(""),
    [results, set] = useState<Row[]>(),
    [msg, warn] = useState("");
  return (
    <section>
      <details>
        <summary>{ru.ПоискПоУтверждённымИсточникам}</summary>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              warn("");
              set(await api({ op: "search", org: p.data.user.org, query: s }));
            } catch (e) {
              warn(message(e));
            }
          }}
        >
          <label>
            {ru.ТекстДокументаИлиСтатьи}
            <input
              value={s}
              onChange={(e) => type(e.target.value)}
              required
              maxLength={200}
            />
          </label>
          <button>{ru.НайтиИсточники}</button>
        </form>
        {msg}
        {results && (
          <List
            p={p}
            items={results.filter((r) =>
              p.data.rows.some((x) => x.id === r.id && x.v === r.v),
            )}
          />
        )}
      </details>
    </section>
  );
}
function Calculator() {
  const [i, set] = useState(0),
    [d, update] = useState<Fields>({});
  return (
    <section>
      <label>
        {ru.Расчёт}
        <select value={i} onChange={(e) => set(+e.target.value)}>
          {[
            ru.ПластинаБезКромок,
            ru.ЦилиндрСБоковойПоверхностью,
            ru.ПлотностьТока,
            ru.СилаТока,
            ru.ТолщинаПоФарадею,
            ru.ВремяПоФарадею,
          ].map((s, i) => (
            <option key={s} value={i}>
              {s}
            </option>
          ))}
        </select>
      </label>
      <h2>{formulas[i]}</h2>
      <div className="gridForm">
        {inputs[i].split(" ").map((k) => (
          <label key={k}>
            {quantities[k]}
            <input
              inputMode="decimal"
              value={d[k] || ""}
              onChange={(e) => update({ ...d, [k]: e.target.value })}
            />
          </label>
        ))}
      </div>
      <h2>{calc(i, d) || ru.ПроверьтеВсеИсходныеДанные}</h2>
      <p>{ru.До6ЗначащихЦифрРавномерноеПокрытие}</p>
    </section>
  );
}
function Stats({ p }: { p: Props }) {
  const [f, set] = useState<Fields>({}),
    [focus, pick] = useState("");
  const rows = p.data.rows,
    all = rows.filter((x) => x.k === "case" && x.d.status !== ru.Черновик),
    zone = p.data.settings.zone || "Europe/Moscow";
  const cases = all.filter((x) =>
    Object.keys(f).every(
      (k) =>
        !f[k] ||
        (k === "from"
          ? x.d.time >= f[k]
          : k === "to"
            ? x.d.time <= f[k]
            : x.d[k] === f[k]),
    ),
  );
  const counts: Record<string, number> = Object.create(null);
  for (const x of cases)
    for (const s of (x.d.signs || ru.БезПризнака).split(","))
      counts[s] = (counts[s] || 0) + 1;

  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  const chart = Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .map(([name, n], i, arr) => ({
      name,
      Частота: n,
      Процент: Math.round(
        (arr.slice(0, i + 1).reduce((a, b) => a + b[1], 0) * 100) / total,
      ),
    }));
  const closed = cases.filter((x) => x.d.closed);
  return (
    <section>
      <div className="gridForm">
        {[
          "shift",
          "line",
          "bath",
          "process",
          "batch",
          "result",
          "from",
          "to",
        ].map((k) => (
          <label key={k}>
            {labels[k]}
            {["from", "to"].includes(k) ? (
              <input
                type="datetime-local"
                onChange={(e) => set({ ...f, [k]: utc(e.target.value, zone) })}
              />
            ) : (
              <select
                value={f[k] || ""}
                onChange={(e) => {
                  pick("");
                  set({ ...f, [k]: e.target.value });
                }}
              >
                <option value="">{ru.Все2}</option>
                {[...new Set(all.map((x) => x.d[k]).filter(Boolean))].map(
                  (s) => (
                    <option key={s} value={s}>
                      {rows.find((x) => x.id === s)?.d.title || s}
                    </option>
                  ),
                )}
              </select>
            )}
          </label>
        ))}
      </div>
      <button onClick={() => pick("")}>
        {ru.ДоляБрака}
        {rate(cases)}
      </button>
      <button onClick={() => pick("#")}>
        {ru.СреднееЗакрытие}{" "}
        {closed.length
          ? (
              closed.reduce(
                (n, x) => n + Date.parse(x.d.closed) - Date.parse(x.d.time),
                0,
              ) /
              closed.length /
              3600000
            ).toFixed(1) + ru.Ч
          : ru.НетДанных}
      </button>
      <h2>{ru.ДиаграммаПарето}</h2>
      {total > 0 && (
        <ResponsiveContainer width="100%" height={240}>
          <ComposedChart data={chart}>
            <XAxis dataKey="name" />
            <YAxis />
            <YAxis yAxisId="right" orientation="right" domain={[0, 100]} />
            <Tooltip />
            <Bar dataKey={ru.Частота} fill="#008878" />
            <Line dataKey={ru.Процент} yAxisId="right" stroke="#d89021" />
          </ComposedChart>
        </ResponsiveContainer>
      )}
      <div className="row">
        {chart.map((s) => (
          <button key={s.name} onClick={() => pick(s.name)}>
            {s.name} · {s.Частота}
            {ru.Повторов}
            {s.Частота - 1}
          </button>
        ))}
      </div>
      <List
        p={p}
        items={
          focus === "#"
            ? closed
            : cases.filter(
                (x) =>
                  !focus ||
                  (x.d.signs || ru.БезПризнака).split(",").includes(focus),
              )
        }
      />
    </section>
  );
}
function Import({ p }: { p: Props }) {
  const [rows, set] = useState<Fields[]>([]),
    [map, bind] = useState<Fields>({}),
    [msg, warn] = useState(""),
    [busy, wait] = useState(false);
  const keys = ["bath", "param", "value", "unit", "time", "source", "method"];
  const seen = new Set(
    p.data.rows
      .filter((x) => x.k === "measure")
      .map((x) => [x.d.bath, x.d.param, x.d.time].join("|")),
  );
  const preview = rows.map((row) => {
    const d: Fields = Object.fromEntries(
      keys.map((k) => [k, row[map[k]] || ""]),
    );
    const bath =
      d.bath &&
      p.data.rows.find(
        (x) => x.k === "bath" && (x.id === d.bath || x.d.code === d.bath),
      );
    d.bath = bath ? bath.id : "";
    const date = new Date(d.time);
    if (
      /^\d{4}-\d\d-\d\dT.*(Z|[+-]\d\d:\d\d)$/.test(d.time) &&
      Number.isFinite(date.getTime()) &&
      date <= new Date()
    )
      d.time = date.toISOString();
    else d.time = "";
    const key = [d.bath, d.param, d.time].join("|");
    const error = !bath
      ? ru.Ванна
      : !d.time
        ? ru.ДатаISOСЧасовымПоясом
        : !d.source
          ? ru.Источник2
          : !Number.isFinite(num(d.value))
            ? ru.Число
            : !d.unit ||
                d.unit !==
                  (units[d.param] ||
                    p.data.rows.find(
                      (x) => x.k === "parameter" && x.d.title === d.param,
                    )?.d.unit)
              ? ru.Единица
              : seen.has(key)
                ? ru.Дубликат
                : "";
    seen.add(key);
    return { d, error };
  });
  return (
    <section>
      <details>
        <summary>{ru.ИмпортCSV}</summary>
        <input
          type="file"
          accept=".csv"
          onChange={async (e) => {
            set([]);
            const f = e.target.files?.[0];
            if (!f || f.size > 1000000) return warn(ru.До1МБ);
            const r = Papa.parse<Fields>(await f.text(), {
              header: true,
              skipEmptyLines: true,
            });
            if (r.errors.length || r.data.length > 500)
              return warn(ru.ПроверьтеСтолбцыИЛимит500Строк);
            set(r.data);
            bind(Object.fromEntries(keys.map((k) => [k, labels[k]])));
            warn("");
          }}
        />
        {rows.length > 0 && (
          <>
            <div className="gridForm">
              {keys.map((k) => (
                <label key={k}>
                  {labels[k]}
                  <select
                    value={map[k]}
                    onChange={(e) => bind({ ...map, [k]: e.target.value })}
                  >
                    <option value="">{ru.Выбрать}</option>
                    {Object.keys(rows[0]).map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
            {preview.map(({ d, error }, i) => (
              <p key={i}>
                {i + 2} · {d.param} {d.value} {d.unit} · {error || ru.Готово}
              </p>
            ))}
            <button
              disabled={busy || preview.some((x) => x.error)}
              onClick={async () => {
                if (!confirm(ru.ЗаписатьИзмерения)) return;
                wait(true);
                try {
                  for (const { d } of preview)
                    await api({
                      op: "save",
                      org: p.data.user.org,
                      row: { id: crypto.randomUUID(), v: 0, k: "measure", d },
                    });
                  set([]);
                  warn(ru.Импортировано + preview.length);
                } catch (e) {
                  warn(message(e));
                } finally {
                  wait(false);
                  await p.refresh();
                }
              }}
            >
              {ru.ПодтвердитьИмпорт}
            </button>
          </>
        )}
        {msg}
      </details>
    </section>
  );
}
export function Answer({ result: r }: { result: typeof example }) {
  return (
    <div>
      <h3>
        {ru.Качество}
        {r.imageQuality}
      </h3>
      <p>
        {ru.ВидноНаФото}
        {r.observations.join(", ") || ru.НетДанных}
      </p>
      <p>
        {ru.НеХватает}
        {r.missingData.join(", ")}
      </p>
      {r.hypotheses.map((h) => (
        <p key={h.title}>
          {h.title}
          {ru.За}
          {h.evidenceFor.join(", ")}
          {ru.Против} {h.evidenceAgainst.join(", ")} · {h.checkIds.join(", ")}
        </p>
      ))}
      <p>{r.questions.join(" ")}</p>
      <p>
        {r.limitations.join(", ")}
        {ru.ТребуетсяПроверкаТехнолога}
      </p>
    </div>
  );
}
function Chat({ p }: { p: Props }) {
  const { rows, settings, user } = p.data;
  const [mode, set] = useState(ru.РучнойПоиск),
    [context, choose] = useState(location.hash.split("?")[1] || ""),
    [query, type] = useState(""),
    [photo, image] = useState(""),
    [answers, answer] = useState<string[]>([]),
    [busy, wait] = useState(false),
    [error, warn] = useState("");
  const ref = rows.find((x) => x.id === context),
    controller = useRef<AbortController | null>(null),
    attempt = useRef({ key: "", id: "" });
  const docs = rows.filter(
      (x) => x.k === "doc" && x.d.status === ru.Утверждено && active(x),
    ),
    reg = docs.find((x) => x.id === settings.emergency);
  if (emergency(query) || emergency(JSON.stringify(ref?.d || {})))
    return (
      <section role="alert">
        {ru.ДиагностикаОстановленаОбратитесьКОтветственному}
        {settings.contact}
        {reg && (
          <button onClick={() => p.open(reg)}>
            {display(reg)} · {reg.d.version} · {reg.d.section}
          </button>
        )}
        <button
          onClick={() => {
            type("");
            choose("");
          }}
        >
          {ru.СброситьКонтекст}
        </button>
      </section>
    );
  const input = [
    ...new Set([
      ...signs.filter(
        (x) =>
          ref?.d.signs?.split(",").includes(x) ||
          query.toLowerCase().includes(x.toLowerCase()),
      ),
      ...answers,
    ]),
  ];
  const history = rows.filter((x) => x.k === "ai" && x.d.context === context);
  return (
    <section>
      <div className="row">
        {[ru.РучнойПоиск, ru.УчебныйПример, "OpenAI"].map((s) => (
          <button
            key={s}
            onClick={() => set(s)}
            className={s === mode ? "selected" : ""}
          >
            {s}
          </button>
        ))}
      </div>
      {mode === ru.УчебныйПример ? (
        <>
          <h2>{ru.УчебныйПримерТочки}</h2>
          <p>{ru.ФиксированныйРазборБезАнализаВашихФото}</p>
          <Answer result={example} />
        </>
      ) : (
        <>
          <label>
            {ru.Контекст}
            <select
              value={context}
              onChange={(e) => {
                choose(e.target.value);
                image("");
                answer([]);
              }}
            >
              <option value="">{ru.НеВыбран}</option>
              {rows
                .filter((x) => ["case", "bath"].includes(x.k))
                .map((x) => (
                  <option key={x.id} value={x.id}>
                    {display(x)}
                  </option>
                ))}
            </select>
          </label>
          <label>
            {ru.ВопросИлиПризнакиДляЛокальногоПоиска}
            <input value={query} onChange={(e) => type(e.target.value)} />
          </label>
          {mode === "OpenAI" &&
            (!p.data.ai ||
            settings.external !== ru.Да ||
            !can(user.rs, "ai") ? (
              <p>{ru.НетКлючаИлиРазрешенияДоступенРучной}</p>
            ) : (
              ref && (
                <>
                  <div className="row">
                    {[
                      ru.ЕстьПовторения,
                      ru.НетПовторений,
                      ru.ЕстьЭталон,
                      ru.НетЭталона,
                      ru.ЕстьОбщийПлан,
                      ru.НетОбщегоПлана,
                    ].map((s) => (
                      <button
                        key={s}
                        className={answers.includes(s) ? "selected" : ""}
                        onClick={() =>
                          answer(
                            answers.includes(s)
                              ? answers.filter((x) => x !== s)
                              : [...answers, s],
                          )
                        }
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                  <label>
                    {ru.Кадр}
                    <select
                      value={photo}
                      onChange={(e) => image(e.target.value)}
                    >
                      <option value="">{ru.БезФото}</option>
                      {(JSON.parse(ref.d.before || "[]") as Fields[]).map(
                        (x) => (
                          <option key={x.id} value={x.id}>
                            {x.label}
                          </option>
                        ),
                      )}
                    </select>
                  </label>
                  <p>
                    {ru.БудетОтправлено}
                    {input.join(", ") || ru.НеУстановлено}
                    {ru.ВопросыМожноПропуститьУбедитесьЧтоНа}
                  </p>
                  {photo && (
                    <Photos
                      data={p.data}
                      value={JSON.stringify([
                        { id: photo, label: ru.КОтправке },
                      ])}
                    />
                  )}
                  <button
                    className="primary"
                    disabled={busy}
                    onClick={async () => {
                      if (!confirm(ru.ПередатьПоказанныеМатериалыВOpenAI))
                        return;
                      wait(true);
                      warn("");
                      controller.current = new AbortController();
                      const key = JSON.stringify([ref.id, ref.v, input, photo]);
                      if (attempt.current.key !== key)
                        attempt.current = { key, id: crypto.randomUUID() };
                      try {
                        await api(
                          {
                            op: "ai",
                            org: user.org,
                            id: attempt.current.id,
                            version: ref.v,
                            context,
                            photo,
                            input,
                            consent: true,
                          },
                          controller.current.signal,
                        );
                        await p.refresh();
                      } catch (e) {
                        warn(message(e));
                      } finally {
                        wait(false);
                      }
                    }}
                  >
                    {ru.РазрешитьИОтправить}
                  </button>
                  {busy && (
                    <button onClick={() => controller.current?.abort()}>
                      {ru.Отмена}
                    </button>
                  )}
                  {error}
                  {history.map((x) => (
                    <details key={x.id} open={history[0] === x}>
                      <summary>
                        {format(x.at, settings.zone || "Europe/Moscow")} ·{" "}
                        {x.d.model}
                      </summary>
                      <Answer result={JSON.parse(x.d.result)} />
                      {(
                        JSON.parse(x.d.sources || "[]") as {
                          id: string;
                          v: number;
                          section: string;
                          version: string;
                          quote: string;
                        }[]
                      ).map((s) => {
                        const doc = docs.find(
                          (y) =>
                            y.id === s.id &&
                            y.v === s.v &&
                            y.d.section === s.section &&
                            y.d.version === s.version &&
                            y.d.process === ref.d.process &&
                            y.d.text.startsWith(s.quote),
                        );
                        return doc ? (
                          <button key={s.id} onClick={() => p.open(doc)}>
                            {ru.ДляСверки}
                            {display(doc)} · {s.version} · {s.section}
                          </button>
                        ) : null;
                      })}
                    </details>
                  ))}
                </>
              )
            ))}
          <h3>{ru.ЛокальныеИсточники}</h3>
          <List
            p={p}
            items={[
              ...docs,
              ...rows.filter(
                (x) =>
                  active(x) &&
                  (x.k === "case" ||
                    (x.k === "article" && x.d.status === ru.Утверждено)),
              ),
            ]
              .filter(
                (x) =>
                  x.id !== context &&
                  (!ref || x.d.process === ref.d.process) &&
                  query
                    .toLowerCase()
                    .split(/\s+/)
                    .every((w) =>
                      Object.values(x.d).join(" ").toLowerCase().includes(w),
                    ),
              )
              .slice(0, 10)}
          />
          <p>{ru.СопоставьтеНаблюденияИЗаписиСТехнологом}</p>
          {can(user.rs, "task") && (
            <button
              onClick={() =>
                confirm(ru.ОткрытьФормуПроверки) &&
                p.create("task", {
                  title: query || ru.СопоставитьНаблюдения,
                  bath: ref?.k === "bath" ? context : ref?.d.bath || "",
                  context,
                })
              }
            >
              {ru.СоздатьЗадачуНаПроверку}
            </button>
          )}
        </>
      )}
    </section>
  );
}
function Retention({ p }: { p: Props }) {
  const [items, set] = useState<Row[]>(),
    [msg, warn] = useState("");
  const org = p.data.user.org;
  async function review() {
    try {
      set(await api({ op: "expired", org }));
    } catch (e) {
      warn(message(e));
    }
  }
  return (
    <details>
      <summary>{ru.ХранениеИУдаление}</summary>
      <p>
        {ru.УдалениеДоступноДляНесвязанныхАрхивныхМатериалов}
        {p.data.settings.retention || ru.НеЗадан}
      </p>
      <button onClick={review}>{ru.ПроверитьАрхив}</button>
      {items?.length === 0 && <p>{ru.НетДоступныхДляУдаленияЗаписей}</p>}
      {items?.map((x) => (
        <button
          key={x.id}
          onClick={async () => {
            if (
              !confirm(
                ru.НеобратимоУдалитьВсеВерсииИНеиспользуемые +
                  display(x) +
                  "»?",
              )
            )
              return;
            try {
              await api({ op: "erase", org, id: x.id, v: x.v });
              await p.refresh();
              await review();
            } catch (e) {
              warn(message(e));
            }
          }}
        >
          {ru.Удалить}
          {display(x)}
        </button>
      ))}
      {msg}
    </details>
  );
}
function Audit({ p }: { p: Props }) {
  const [events, set] = useState<Fields[]>(),
    [msg, warn] = useState("");
  const actions: Fields = {
    erase: ru.УдалениеАрхива,
    login: ru.Вход,
    logout: ru.Выход,
    demo: ru.ДемонстрационныйВход,
    switch: ru.СменаПредприятия,
    register: ru.Регистрация,
    invite: ru.Приглашение,
    accept: ru.ПринятоПриглашение,
    roles: ru.СменаПрав,
    revoke: ru.ОтзывСеансов,
    forgot: ru.ЗапросКода,
    reset: ru.СменаПароля,
    telegram: ru.ВходЧерезTelegram,
    link: ru.ПривязкаTelegram,
  };
  return (
    <details>
      <summary>{ru.ЖурналДоступа}</summary>
      <button
        onClick={async () => {
          try {
            set(await api({ op: "audit", org: p.data.user.org }));
          } catch (e) {
            warn(message(e));
          }
        }}
      >
        {ru.ЗагрузитьПоследниеСобытия}
      </button>
      {msg}
      {events?.map((e, i) => (
        <p key={i}>
          {format(e.at, p.data.settings.zone || "Europe/Moscow")} · {e.actor} ·{" "}
          {actions[e.action]}
        </p>
      ))}
    </details>
  );
}
function Settings({ p }: { p: Props }) {
  const { user, members, limits, orgs, settings, rows } = p.data;
  const [email, set] = useState(""),
    [rs, select] = useState<string[]>([]),
    [msg, warn] = useState("");
  async function send(b: Fields) {
    try {
      await api(b);
      if (b.op === "link") sessionStorage.removeItem("telegram");
      if (b.op === "switch") location.reload();
      else {
        await p.refresh();
        warn(ru.ЗапросВыполнен);
      }
    } catch (e) {
      warn(message(e));
    }
  }
  const current = rows.find((x) => x.k === "settings");
  return (
    <section>
      <h2>{user.email}</h2>
      {user.rs.includes(roles[0]) && (
        <>
          <Audit p={p} />
          <Retention p={p} />
        </>
      )}
      {orgs.map((o) => (
        <button
          key={o.id}
          disabled={o.id === user.org}
          onClick={() => send({ op: "switch", org: o.id })}
        >
          {o.name}
        </button>
      ))}
      <p>{ru.БесплатныйСпециалистТехнологПредприятие}</p>
      <h3>
        {ru.Тариф}
        {limits.plan}»
      </h3>
      <p>
        {ru.Хранилище}
        {(p.data.used / 1048576).toFixed(2)} / {limits.storage}
        {ru.МБИИ}
        {p.data.calls} / {limits.ai}
      </p>
      {user.rs.includes(roles[0]) && (
        <>
          <p>
            {ru.Сотрудники}
            {members.length} / {limits.members}
          </p>
          <button
            onClick={() =>
              current
                ? p.open(current)
                : p.create("settings", { zone: "Europe/Moscow" })
            }
          >
            {ru.НастроитьПредприятие}
          </button>
          {settings.trial ? (
            <p>
              {ru.ПробныйПериодДо}{" "}
              {format(settings.trial, settings.zone || "Europe/Moscow")}
            </p>
          ) : (
            <button onClick={() => sendTrial()}>
              {ru.ПопробоватьТехнологНа14Дней}
            </button>
          )}
          {members.map((m) => (
            <div key={m.email}>
              <p>
                {m.email} · {m.roles}
              </p>
              {user.email !== m.email && (
                <>
                  <button
                    onClick={() => {
                      set(m.email);
                      select(m.roles.split(","));
                    }}
                  >
                    {ru.Выбрать}
                  </button>
                  <button
                    onClick={() =>
                      confirm(ru.ЗавершитьСеансы) &&
                      send({ op: "revoke", email: m.email })
                    }
                  >
                    {ru.ОтозватьСеансы}
                  </button>
                </>
              )}
            </div>
          ))}
          <label>
            {ru.ПочтаСотрудника}
            <input value={email} onChange={(e) => set(e.target.value)} />
          </label>
          <div className="row">
            {roles.map((s) => (
              <button
                key={s}
                className={rs.includes(s) ? "selected" : ""}
                onClick={() =>
                  select(
                    rs.includes(s) ? rs.filter((x) => x !== s) : [...rs, s],
                  )
                }
              >
                {s}
              </button>
            ))}
          </div>
          <button
            onClick={() =>
              send({
                op: members.some((x) => x.email === email) ? "roles" : "invite",
                email,
                roles: rs.join(","),
              })
            }
          >
            {members.some((x) => x.email === email)
              ? ru.ИзменитьПрава
              : ru.ОтправитьПриглашение}
          </button>
        </>
      )}
      {p.data.telegram &&
        !user.org.startsWith("demo") &&
        sessionStorage.getItem("telegram") && (
          <button
            onClick={() =>
              confirm(ru.ПривязатьTelegram) &&
              send({
                op: "link",
                code: sessionStorage.getItem("telegram") || "",
              })
            }
          >
            {ru.ПривязатьTelegram2}
          </button>
        )}
      <p>{msg}</p>
    </section>
  );
  async function sendTrial() {
    try {
      await api({
        op: "save",
        org: user.org,
        row: {
          id: "settings",
          k: "settings",
          v: current?.v || 0,
          d: { ...settings, trial: "1" },
        },
      });
      await p.refresh();
    } catch (e) {
      warn(message(e));
    }
  }
}
export function Tools({ page, p }: { page: string; p: Props }) {
  if (page === "article")
    return (
      <>
        <Atlas p={p} />
        <Search p={p} />
      </>
    );
  if (page === "doc")
    return (
      <>
        <button onClick={() => p.go("article")}>{ru.ОткрытьАтлас}</button>
        <Search p={p} />
      </>
    );
  if (page === "settings") return <Settings p={p} />;
  if (page === "chat") return <Chat p={p} />;
  if (page === "calc") return <Calculator />;
  if (page === "stats") return <Stats p={p} />;
  if (page === "measure" && can(p.data.user.rs, "measure"))
    return <Import p={p} />;
  if (page === "post")
    return (
      <section>
        <h2>{ru.ЛентаСообщества}</h2>
        <p>{ru.ПровереноМодераторомНеЯвляетсяРегламентом}</p>
        {p.data.feed.map((x) => (
          <div key={x.id}>
            <h3>{x.title}</h3>
            <pre>{x.text}</pre>
            <button
              onClick={() => p.create("report", { title: ru.Жалоба + x.id })}
            >
              {ru.Пожаловаться}
            </button>
          </div>
        ))}
        <button onClick={() => p.go("report")}>{ru.Жалобы}</button>
      </section>
    );
  return null;
}
