import { finishes } from "./routes";
import { q, one } from "./db";
import { check } from "./auth";
import {
  Row,
  Fields,
  can,
  kinds,
  roles,
  atTime,
  assess,
  num,
  units,
  states,
  active,
} from "./core";
import { z } from "zod";
export const record = z.object({
  id: z.string().regex(/^[a-zA-Z0-9-]{1,60}$/),
  k: z.string(),
  v: z.number().int().nonnegative(),
  d: z.record(z.string().regex(/^[a-zA-Z0-9_]+$/), z.string().max(510000)),
});
export async function list(org: string): Promise<Row[]> {
  return (
    await q(
      "select body from records r where org=? and v=(select max(v) from records h where h.id=r.id and h.org=r.org) order by body",
      org,
    )
  )
    .map((x) => JSON.parse(x.body))
    .sort((a, b) => b.at.localeCompare(a.at));
}
export const control = [
  "result",
  "after",
  "effect",
  "evidence",
  "reproduced",
  "control",
  "controlBy",
  "controlTime",
];
export const investigation = [
  "cause",
  "confirmed",
  "plan",
  "owner",
  "due",
  "hypothesis",
  "for",
  "against",
  "missing",
  "verdict",
  "action",
  "issues",
  "reason",
  "closed",
  "extra",
];
export async function save(
  u: { org: string; email: string; rs: string[] },
  input: unknown,
  rows: Row[],
  internal = false,
) {
  const { id, k, v, d } = record.parse(input),
    prev = rows.find((x) => x.id === id),
    old = prev?.d || {},
    at = new Date().toISOString();
  const tech = u.rs.includes(roles[1]);
  check(
    Object.hasOwn(kinds, k) &&
      can(u.rs, k) &&
      (!prev || prev.k === k) &&
      (internal || k !== "ai"),
  );
  check(
    (prev?.v || 0) === v,
    "Конфликт версий. Скопируйте ввод и откройте запись заново",
  );
  check(!["constructor", "prototype"].includes(id));
  check(k === "settings" || id !== "settings");
  if (!prev && k !== "settings")
    check(z.uuid().safeParse(id).success, "Некорректный номер записи");
  if (
    [
      "site",
      "shop",
      "line",
      "stage",
      "process",
      "parameter",
      "bath",
      "event",
      "issue",
      "change",
      "report",
    ].includes(k)
  )
    check(d.title?.trim(), "Укажите название");
  if (k === "bath")
    check(
      d.process &&
        d.code &&
        d.line &&
        !rows.some((x) => x.k === "bath" && x.id !== id && x.d.code === d.code),
      "Нужны линия, процесс и уникальный код",
    );
  if (
    k === "case" &&
    d.bath &&
    (old.bath !== d.bath || old.line !== d.line || old.process !== d.process)
  ) {
    const bath = rows.find((x) => x.id === d.bath && x.k === "bath");
    check(
      bath && bath.d.line === d.line && bath.d.process === d.process,
      "Сверьте линию и процесс по паспорту ванны",
    );
  }
  if (k === "settings" && d.retention)
    check(
      Number.isSafeInteger(num(d.retention)) && num(d.retention) > 0,
      "Укажите срок хранения в целых днях",
    );
  if (k === "post")
    check(
      ["Черновик", "Одобрено владельцем", "Опубликовано", "Отозвано"].includes(
        d.status,
      ),
    );
  if (k === "doc" || k === "article")
    check(["Черновик", "Утверждено", "Отозвано"].includes(d.status));
  if (k === "settings") {
    check(id === "settings");
    new Intl.DateTimeFormat("ru", { timeZone: d.zone || "Europe/Moscow" });
  }
  for (const date of [d.due, d.end])
    if (date) check(new Date(date).toISOString() === date, "Неверная дата");
  if (d.variants)
    z.array(
      z.record(
        z.enum(["hypothesis", "for", "against", "missing", "plan", "verdict"]),
        z.string().max(5000),
      ),
    )
      .max(20)
      .parse(JSON.parse(d.variants));
  if (k !== "case") delete d.snapshot;
  if (k !== "doc") delete d.file;
  if (k !== "ai") delete d.sources;
  if (k === "case")
    check(d.time && d.time <= at, "Проверьте время появления дефекта");
  if (k === "article" && d.before && d.before !== "[]")
    check(d.rights?.trim(), "Укажите права на фотографии");
  if (k === "doc" && d.status === "Утверждено")
    check(d.version?.trim() && d.section?.trim(), "Укажите версию и раздел");
  if (d.issues)
    for (const issue of d.issues.split(","))
      check(rows.some((x) => x.id === issue && x.k === "issue"));
  if (k === "bath") {
    if (d.correction) {
      const linked = rows.find(
        (x) =>
          x.id === d.correction &&
          x.k === "doc" &&
          active(x) &&
          x.d.status === "Утверждено" &&
          x.d.process === d.process &&
          x.d.version &&
          x.d.section,
      );
      check(linked, "Выберите утверждённую инструкцию по этому процессу");
      if (old.correction === d.correction)
        check(
          old.correctionVersion === String(linked.v),
          "Редакция изменилась. Снимите привязку, сохраните паспорт и подтвердите новую редакцию.",
        );
      d.correctionVersion = String(linked.v);
    } else delete d.correctionVersion;
  }
  if (k === "bath" && d.fillVolume)
    check(
      num(d.fillVolume) > 0 &&
        (!d.volume || num(d.fillVolume) <= num(d.volume)),
      "Рабочий объём должен быть положительным и не превышать вместимость",
    );
  if (
    k === "bath" &&
    old.process &&
    d.process !== old.process &&
    rows.some((x) => x.d.bath === id && ["measure", "norm"].includes(x.k))
  )
    check(
      false,
      "Для другого процесса создайте новый паспорт, чтобы сохранить историю анализов",
    );
  if (k === "bath" && d.volume) check(num(d.volume) > 0, "Проверьте объём");
  if (k === "task") check(d.due && d.title, "Укажите срок и название проверки");
  if (k === "parameter")
    check(
      d.title && d.unit && !Object.hasOwn(units, d.title),
      "Требуется новый параметр и единица",
    );
  if (k === "settings" && d.emergency)
    check(
      rows.some(
        (x) =>
          x.k === "doc" &&
          x.id === d.emergency &&
          active(x) &&
          x.d.status === "Утверждено",
      ),
    );
  if (d.time)
    check(new Date(d.time).toISOString() === d.time, "Проверьте время");
  if (d.bath)
    check(
      rows.some((x) => x.k === "bath" && x.id === d.bath),
      "Ванна не найдена",
    );
  if (k === "case") {
    check(states.includes(d.status));
    if (d.finish)
      check(
        finishes[d.process]?.includes(d.finish),
        "Сверьте вариант обработки с процессом",
      );
    if (!tech) {
      const allowed = [
        ...(u.rs.includes(roles[3])
          ? [
              "title",
              "time",
              "bath",
              "line",
              "process",
              "signs",
              "batch",
              "total",
              "bad",
              "material",
              "finish",
              "prep",
              "layers",
              "equipment",
              "placement",
              "repeat",
              "stage",
              "changes",
              "before",
              "shift",
              "type",
              "location",
              "description",
            ]
          : []),
        ...(u.rs.includes(roles[4]) ? control : []),
        "comment",
      ];
      for (const key of new Set([...Object.keys(old), ...Object.keys(d)]))
        if (!allowed.includes(key) && key !== "status")
          check((d[key] || "") === (old[key] || ""));
      if (!prev || d.status !== old.status)
        check(
          u.rs.includes(roles[3]) &&
            states.slice(0, 2).includes(d.status) &&
            (!prev || states.slice(0, 2).includes(old.status)),
        );
      check(old.status !== "Закрыт");
    }
    if (old.status === "Закрыт" && d.status !== old.status)
      check(
        d.reason?.trim() && d.reason !== old.reason,
        "Укажите новую причину открытия",
      );
    if (d.status === "Закрыт")
      d.closed = old.status === "Закрыт" ? old.closed : at;
    else delete d.closed;
    if (d.confirmed === "Да")
      check(
        d.cause?.trim() && d.verdict?.trim(),
        "Укажите причину и итог проверки",
      );
    for (const n of [d.total, d.bad])
      if (n)
        check(
          Number.isSafeInteger(num(n)) && num(n) >= 0,
          "Проверьте количество",
        );
    if (d.total && d.bad)
      check(num(d.total) >= num(d.bad), "Брак превышает объём проверки");
    if (control.slice(0, -2).some((key) => d[key] !== old[key])) {
      check(u.rs.includes(roles[4]) || tech);
      d.controlBy = u.email;
      d.controlTime = at;
    } else {
      d.controlBy = old.controlBy || "";
      d.controlTime = old.controlTime || "";
    }
    if (!prev || d.bath !== old.bath || d.time !== old.time)
      d.snapshot = JSON.stringify(
        atTime(rows, d.bath, d.time).map((x) => ({
          ...x.d,
          evaluation: assess(rows, x.d, d.time),
          by: x.by,
          id: x.id,
          version: String(x.v),
        })),
      );
    else d.snapshot = old.snapshot || "[]";
  }
  for (const key of ["before", "after"])
    if (d[key]) {
      const photos = z
        .array(z.object({ id: z.uuid(), label: z.string().max(50) }))
        .max(5)
        .parse(JSON.parse(d[key]));
      for (const f of photos)
        check(
          await one(
            "select id from files where org=? and id=? and mime='image/jpeg'",
            u.org,
            f.id,
          ),
        );
    }
  if (k === "measure" || k === "norm") {
    check(
      d.bath &&
        d.param &&
        d.time &&
        d.unit &&
        d.unit ===
          (units[d.param] ||
            rows.find((x) => x.k === "parameter" && x.d.title === d.param)?.d
              .unit),
      "Проверьте ванну, дату и единицы",
    );
    check(
      rows.some((x) => x.k === "bath" && active(x) && x.id === d.bath),
      "Выберите действующую ванну",
    );
    if (k === "measure") {
      check(
        Number.isFinite(num(d.value)) && d.source?.trim() && d.time <= at,
        "Проверьте значение, источник и дату",
      );
      check(
        !rows.some(
          (x) =>
            x.k === k &&
            x.id !== id &&
            ["bath", "param", "time"].every((f) => x.d[f] === d[f]),
        ),
        "Повтор измерения",
      );
      d.evaluation = assess(rows, d, d.time);
    } else {
      const doc = rows.find(
        (x) =>
          x.k === "doc" &&
          x.id === d.doc &&
          active(x) &&
          x.d.status === "Утверждено",
      );
      check(
        doc &&
          (!doc.d.process ||
            doc.d.process === rows.find((x) => x.id === d.bath)?.d.process) &&
          num(d.min) <= num(d.max) &&
          !rows.some(
            (x) =>
              x.k === "norm" &&
              active(x) &&
              x.id !== id &&
              x.d.bath === d.bath &&
              x.d.param === d.param &&
              x.d.time === d.time,
          ) &&
          (!d.hours || num(d.hours) > 0),
        "Нужен применимый документ и корректные границы",
      );
      d.version = String(doc.v);
    }
  }
  if (k === "doc") {
    const f = await one(
      "select f.content from files f join jobs j on j.id=f.id and j.org=f.org where f.org=? and f.id=? and j.status='done'",
      u.org,
      d.file || "",
    );
    check(f, "Загрузите документ");
    d.text = f.content;
  }
  if (["article", "doc"].includes(k)) {
    if (d.status === "Утверждено") {
      check(
        tech && d.title?.trim() && d.text?.trim() && d.process,
        "Укажите название, текст и процесс",
      );
      d.review = u.email + " · " + at;
    } else delete d.review;
  }
  if (k === "task" && old.due && old.due !== d.due)
    check(d.reason && old.reason !== d.reason, "Укажите причину переноса");
  if (k === "post") {
    check(
      !/https?:|@|www\.|\d{5}|\//i.test(d.title + d.text),
      "Удалите ссылки и идентификаторы",
    );
    if (d.status !== "Черновик" && d.status !== "Опубликовано")
      check(u.rs.includes(roles[0]));
    check(d.title?.trim() && d.text?.trim(), "Укажите название и текст");
    if (d.status === "Опубликовано")
      check(
        old.status === "Одобрено владельцем" &&
          old.text === d.text &&
          old.title === d.title &&
          tech,
        "Сначала одобрение владельца, затем модерация",
      );
  }
  const row = { id, k, d, v: v + 1, at, by: u.email };
  check(
    await one(
      "insert into records values(?,?,?,?,?) on conflict do nothing returning id",
      u.org,
      id,
      k,
      String(row.v),
      JSON.stringify(row),
    ),
    "Конфликт версий",
  );
  return row;
}
