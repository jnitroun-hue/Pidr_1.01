import Image from "next/image";
import { useState } from "react";
import { bases, finishes } from "../lib/routes";
import {
  atlas,
  relevant,
  credit,
  handbook,
  matching,
  Entry,
} from "../lib/atlas";
import { ZoomIn } from "lucide-react";
import type { Props } from "./workspace";
import { roles } from "../lib/core";
import { ru } from "./ru";

function Card({ item: x, p }: { item: Entry; p: Props }) {
  const c = credit(x);
  const [view, open] = useState(false);
  const [zoom, enlarge] = useState(false);
  return (
    <details className="defect">
      <summary>
        <Image
          src={c.src}
          loading={
            ["nickel", "pits", "niPores", "niGrain"].includes(x.photo)
              ? "eager"
              : "lazy"
          }
          alt={c.caption}
          width={460}
          height={260}
          sizes="(max-width:620px) 90vw, 350px"
        />

        <span>
          {[x.process, x.finish, x.material].filter(Boolean).join(" · ")} ·{" "}
          {x.photo === "zincBurn"
            ? ru.Схема
            : x.note
              ? ru.ПримерФото
              : ru.ФотоАтласа}
        </span>
        <b>{x.name}</b>
        <small>{ru.РазобратьПризнаки}</small>
      </summary>

      <p>{c.caption}</p>
      <button type="button" onClick={() => open(true)}>
        <ZoomIn />
        {ru.ОткрытьСнимок}
      </button>
      {view && (
        <dialog
          className="atlas-view"
          aria-label={x.name}
          ref={(el) => {
            if (el && !el.open) el.showModal();
          }}
          onClose={() => {
            open(false);
            enlarge(false);
          }}
        >
          <div className="row">
            <button
              type="button"
              onClick={(e) => e.currentTarget.closest("dialog")?.close()}
            >
              {ru.ЗакрытьСнимок}
            </button>
            <button type="button" onClick={() => enlarge(!zoom)}>
              {zoom ? ru.Вписать : ru.ИсходныйРазмер}
            </button>
          </div>
          <div className="pan">
            <Image
              className={zoom ? "native" : ""}
              unoptimized
              src={c.src}
              alt={c.caption}
              loading="eager"
              width={1600}
              height={900}
            />
          </div>
          <p>{c.caption}</p>
        </dialog>
      )}
      <small>
        © {c.author} ·{" "}
        <a href={c.href} target="_blank" rel="noreferrer">
          {c.journal} · {ru.Рисунок} {c.fig}
        </a>{" "}
        ·{" "}
        <a
          href="https://creativecommons.org/licenses/by/4.0/"
          target="_blank"
          rel="noreferrer"
        >
          CC BY 4.0
        </a>
      </small>

      {[
        [ru.КакОтличить, x.look],
        [ru.ВозможныеПричины, x.cause],
        [ru.ЧтоСверить, x.check],
        [ru.Устранение, x.fix],
      ].map(([label, value]) => (
        <div key={label}>
          <h3>{label}</h3>
          <p>{value}</p>
        </div>
      ))}
      {x.section && (
        <a href={x.link || handbook} target="_blank" rel="noreferrer">
          {!x.link ? "Nickel Institute · " : ""}
          {x.section} ↗
        </a>
      )}
      {p.data.user.rs.includes(roles[1]) && (
        <button
          onClick={() =>
            p.create("article", {
              title: x.name,
              process: x.process,
              material: x.material || "",
              signs: x.signs.join(","),
              distinct: x.look,
              text: [ru.СправочныйМатериал, x.cause, x.check, x.fix].join("\n"),
              source: [x.link || (x.section && handbook), c.href]
                .filter(Boolean)
                .join(" "),
            })
          }
        >
          {ru.ПодготовитьСтатью}
        </button>
      )}
    </details>
  );
}
export function Atlas({
  p,
  process,
  signs,
  finish,
  material,
}: {
  p: Props;
  process?: string;
  signs?: string[];
  finish?: string;
  material?: string;
}) {
  const [search, type] = useState(""),
    [filter, select] = useState(""),
    [variant, choose] = useState(""),
    [base, pick] = useState("");
  const rows = signs
    ? matching(process || "", signs, finish, material)
    : atlas.filter(
        (x) =>
          (!filter || filter === x.process) &&
          relevant(x, variant, base) &&
          search
            .toLowerCase()
            .replaceAll("ё", "е")
            .trim()
            .split(/\s+/)
            .every((w) =>
              [
                x.name,
                x.process,
                x.material,
                x.finish,
                ...x.signs,
                x.look,
                x.cause,
                x.check,
                x.fix,
              ]
                .join(" ")
                .toLowerCase()
                .replaceAll("ё", "е")
                .includes(w),
            ),
      );
  if (signs && !rows.length) return null;
  return (
    <section className="atlas">
      <h2>
        {ru.АтласДефектов} · {rows.length}
      </h2>
      <p>{ru.СправочныйМатериал}</p>
      {!signs && (
        <div className="row">
          <input
            aria-label={ru.НайтиДефект}
            placeholder={ru.НайтиДефект}
            value={search}
            onChange={(e) => type(e.target.value)}
          />
          <select
            aria-label={ru.ВсеПокрытия}
            value={filter}
            onChange={(e) => {
              select(e.target.value);
              choose("");
              pick("");
            }}
          >
            <option value="">{ru.ВсеПокрытия}</option>
            {[...new Set(atlas.map((x) => x.process))].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          {finishes[filter] && (
            <select
              aria-label={ru.Варианты}
              value={variant}
              onChange={(e) => choose(e.target.value)}
            >
              <option value="">{ru.Варианты}</option>
              {finishes[filter].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          )}
          {bases[filter] && (
            <select
              aria-label={ru.Основы}
              value={base}
              onChange={(e) => pick(e.target.value)}
            >
              <option value="">{ru.Основы}</option>
              {bases[filter].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          )}
        </div>
      )}
      <div className="tiles">
        {rows.map((x) => (
          <Card p={p} key={x.name} item={x} />
        ))}
      </div>
      {!rows.length && (
        <button
          onClick={() => {
            type("");
            select("");
            choose("");
            pick("");
          }}
        >
          {ru.СброситьПоиск}
        </button>
      )}
    </section>
  );
}
