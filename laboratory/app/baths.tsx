import { useState } from "react";
import { FlaskConical, BookOpen, TestTubeDiagonal } from "lucide-react";
import {
  active,
  assess,
  atTime,
  can,
  currentNorm,
  units,
  type Row,
  type Fields,
} from "../lib/core";
import { common, findGuide, guides, standards, type Guide } from "../lib/baths";
import type { Props } from "./workspace";
import { format } from "./model";

function Sources({ ids }: { ids: string[] }) {
  return (
    <div className="source-list">
      {ids.map((key) => {
        const [name, url, scope] = standards[key];
        return (
          <div key={key}>
            <a target="_blank" rel="noreferrer" href={url}>
              ГОСТ {name} ↗
            </a>
            <p>{scope}</p>
          </div>
        );
      })}
    </div>
  );
}
function volume(d: { volume?: string; fillVolume?: string }) {
  return [
    d.volume ? "Вместимость " + d.volume + " л" : "Вместимость не указана",
    d.fillVolume
      ? "В работе " + d.fillVolume + " л"
      : "Рабочий объём не указан",
  ].join(" · ");
}
function GuideText({ g }: { g: Guide }) {
  return (
    <div className="guide-text">
      <p>{g.scope}</p>
      <h3>
        {g.card
          ? "Справочно · ГОСТ 9.305-84 · карта " + g.card
          : "Данные для подтверждения"}
      </h3>
      <p>{g.reference}</p>
      <h3>Что сверить с лабораторией</h3>
      <p>{g.control}</p>
      <p>{g.params.join(" · ")}</p>
      {["ЗЛ-01", "ХП-01"].includes(g.code) && (
        <a
          href="https://stacks.cdc.gov/view/cdc/209302/cdc_209302_DS1.pdf#page=18"
          target="_blank"
          rel="noreferrer"
        >
          Раздельное хранение кислот и цианидов · CDC ↗
        </a>
      )}
      <details>
        <summary>Стандарты по процессу</summary>
        <Sources ids={["a", "b", "9.916", "12.3.008", ...g.sources]} />
      </details>
    </div>
  );
}
export function Instructions({
  p,
  bath,
  param,
}: {
  p: Props;
  bath: Row;
  param: string;
}) {
  const { rows, settings, user } = p.data;
  const now = new Date().toISOString();
  const last = atTime(rows, bath.id, now).find((x) => x.d.param === param)?.d;
  const unit =
    last?.unit ||
    units[param] ||
    rows.find((x) => x.k === "parameter" && x.d.title === param)?.d.unit ||
    "";
  const n = currentNorm(rows, { bath: bath.id, param, unit }, now);
  const doc = n && rows.find((x) => x.id === n.doc);
  const zone = settings.zone || "Europe/Moscow";
  const status = last ? assess(rows, last, now) : "Нет измерения";
  const correction = rows.find(
    (x) =>
      x.k === "doc" &&
      x.id === bath.d.correction &&
      String(x.v) === bath.d.correctionVersion &&
      active(x) &&
      x.d.status === "Утверждено" &&
      x.d.process === bath.d.process &&
      x.d.section &&
      x.d.version,
  );
  const fields = { bath: bath.id, param, unit };
  return (
    <div className="lab-status">
      <b>
        {param} · {status}
      </b>
      <p>
        {last
          ? last.value +
            " " +
            unit +
            " · " +
            format(last.time, zone) +
            " · " +
            (last.method || "Метод не указан")
          : "Результат не внесён"}
      </p>
      {n && doc ? (
        <>
          <p>
            Рабочий диапазон {n.min}–{n.max} {unit} · с {format(n.time, zone)}
            {n.hours ? " · срок " + n.hours + " ч" : ""}
          </p>
          <button type="button" onClick={() => p.open(doc)}>
            {doc.d.title} · версия {doc.d.version || doc.v} ·{" "}
            {doc.d.section || "Раздел не указан"}
          </button>
        </>
      ) : (
        <p>Нет действующего норматива для этой ванны и единицы измерения.</p>
      )}
      {correction ? (
        <button type="button" onClick={() => p.open(correction)}>
          Инструкция по корректировке · {correction.d.title} · версия{" "}
          {correction.d.version} · {correction.d.section}
        </button>
      ) : (
        <p>Действующая инструкция по корректировке не привязана.</p>
      )}
      {status === "Отклонение" && (
        <p role="alert">
          Сверьте пробу, метод, единицы и время. Передайте результат технологу.
          Корректировка допускается только по утверждённой инструкции для этой
          ванны. После выполненной операции внесите событие и повторный анализ.
        </p>
      )}
      {status === "Анализ просрочен" && (
        <p>Для оценки текущего состояния нужен новый анализ.</p>
      )}
      <div className="row">
        {can(user.rs, "measure") && (
          <button type="button" onClick={() => p.create("measure", fields)}>
            <TestTubeDiagonal />
            Внести анализ
          </button>
        )}
        {can(user.rs, "norm") && (
          <button type="button" onClick={() => p.create("norm", fields)}>
            Задать норматив
          </button>
        )}
        {can(user.rs, "task") && (
          <button
            type="button"
            onClick={() =>
              p.create("task", {
                bath: bath.id,
                title: "Проверить " + param + " · " + bath.d.title,
              })
            }
          >
            Назначить проверку
          </button>
        )}
        {can(user.rs, "event") && (
          <button
            type="button"
            onClick={() =>
              p.create("event", {
                bath: bath.id,
                category: "Корректировка",
                title: "Корректировка · " + param,
              })
            }
          >
            Записать выполненную корректировку
          </button>
        )}
      </div>
    </div>
  );
}
function Tank({ p, b }: { p: Props; b: Row }) {
  const guide = findGuide(b.d);
  const [param, choose] = useState(guide?.params[0] || "pH");
  const { rows } = p.data;
  const names = [
    ...new Set([
      ...(guide?.params || []),
      ...rows
        .filter((x) => x.d.bath === b.id && active(x))
        .map((x) => x.d.param)
        .filter(Boolean),
      ...Object.keys(units),
      ...rows
        .filter((x) => x.k === "parameter" && active(x))
        .map((x) => x.d.title),
    ]),
  ];
  return (
    <section className="tank">
      <small>
        {b.d.code} · {b.d.process}
      </small>
      <h2>{b.d.title}</h2>
      <p>{volume(b.d)}</p>
      <label>
        Контролируемый параметр
        <select value={param} onChange={(e) => choose(e.target.value)}>
          {names.map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </label>
      <Instructions p={p} bath={b} param={param} />
      <button onClick={() => p.open(b)}>Паспорт и история</button>
      {guide && (
        <details>
          <summary>Методичка по процессу</summary>
          <GuideText g={guide} />
        </details>
      )}
    </section>
  );
}
export function BathGuide({ d }: { d: Fields }) {
  const g = findGuide(d);
  return g ? (
    <details>
      <summary>Методичка · {g.title}</summary>
      <GuideText g={g} />
    </details>
  ) : null;
}
export function Baths({ p }: { p: Props }) {
  const [search, type] = useState("");
  const [group, pick] = useState("");
  const { rows, user } = p.data;
  const match = (s: string) =>
    s
      .toLowerCase()
      .replaceAll("ё", "е")
      .includes(search.trim().toLowerCase().replaceAll("ё", "е"));
  const tanks = rows.filter(
    (b) =>
      b.k === "bath" &&
      active(b) &&
      (!group || (findGuide(b.d)?.group || b.d.process) === group) &&
      match(
        [
          b.d.code,
          b.d.title,
          b.d.process,
          b.d.electrolyte,
          findGuide(b.d)?.group,
        ].join(" "),
      ),
  );
  tanks.sort(
    (a, b) =>
      Number(!!b.d.guide) - Number(!!a.d.guide) ||
      a.d.code.localeCompare(b.d.code, "ru"),
  );
  const templates = guides.filter(
    (g) =>
      (!group || group === g.group) &&
      match(
        [g.title, g.group, g.process, g.code, g.scope, ...g.params].join(" "),
      ),
  );
  return (
    <div className="bath-board">
      <section>
        <h2>Контроль по паспортам · {tanks.length}</h2>
        <p>
          Для каждой ванны выберите показатель. Оценка учитывает только
          утверждённую версию документа и срок анализа.
        </p>
        <label>
          Направление покрытия
          <select value={group} onChange={(e) => pick(e.target.value)}>
            <option value="">Все направления</option>
            {[...new Set(guides.map((g) => g.group))].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <input
          aria-label="Поиск ванны или методички"
          placeholder="Код, название или процесс"
          value={search}
          onChange={(e) => type(e.target.value)}
        />
        <div className="row">
          <button
            onClick={() =>
              document.getElementById("bath-guides")?.scrollIntoView()
            }
          >
            <BookOpen />
            Методички и ГОСТы
          </button>
          <button onClick={() => p.go("bath")}>Паспорта ванн</button>
          {can(user.rs, "doc") && (
            <button onClick={() => p.create("doc")}>Загрузить техкарту</button>
          )}
        </div>
      </section>
      <div className="tank-grid">
        {tanks.map((b) => (
          <Tank key={b.id} b={b} p={p} />
        ))}
      </div>
      {!tanks.length && (
        <p>
          Подходящих действующих паспортов нет. Ниже доступны шаблоны для
          технолога.
        </p>
      )}
      <section id="bath-guides">
        <h2>Методички и ГОСТы · {templates.length}</h2>
        <p>
          Справочная подборка для РФ на 19.12.2026. Шаблоны не создают рабочих
          нормативов. Каждый паспорт привяжите к своей линии и подтвердите
          объёмы. Состав и номер карты проверьте по документации предприятия.
        </p>
        <details>
          <summary>Общие стандарты и методы контроля</summary>
          <Sources ids={common} />
        </details>
        <details>
          <summary>Проверка анализа и корректировка</summary>
          <ol>
            <li>
              Сверьте код ванны, методику, единицы, температуру пробы, время
              отбора и источник. Для pH проверьте запись о калибровке прибора.
            </li>
            <li>
              Уточните форму пересчёта. Массовая доля в сырье, содержание
              металла в растворе и состав покрытия — три отдельных результата.
            </li>
            <li>
              При отсутствии нормы, расхождении или просрочке передайте запись
              технологу. Используйте применимую утверждённую инструкцию с
              номером версии и раздела. При отсутствии инструкции корректировку
              не проводить.
            </li>
            <li>
              В журнале события зафиксируйте фактически выполненное действие и
              документ. Для проверки результата создайте новый замер, сохранив
              исходный.
            </li>
          </ol>
        </details>
        {templates.map((g) => (
          <details key={g.code} className="guide-row">
            <summary>
              {g.title}
              <small>
                {g.group} · {volume(g)}
              </small>
            </summary>
            <GuideText g={g} />
            {can(user.rs, "bath") && (
              <button
                onClick={() => {
                  let code = g.code;
                  for (
                    let i = 2;
                    rows.some((x) => x.k === "bath" && x.d.code === code);
                    i++
                  )
                    code = g.code + "-" + i;
                  p.create("bath", {
                    code,
                    title: g.title,
                    process: g.process,
                    volume: g.volume || "",
                    fillVolume: g.fillVolume || "",
                    guide: g.code,
                    electrolyte: g.electrolyte || "",
                  });
                }}
              >
                <FlaskConical />
                Создать паспорт по шаблону
              </button>
            )}
          </details>
        ))}
        {!templates.length && (
          <button
            onClick={() => {
              type("");
              pick("");
            }}
          >
            Сбросить поиск
          </button>
        )}
      </section>
    </div>
  );
}
