import {
  Fields,
  Row,
  states,
  processes,
  units,
  active,
  roles,
} from "../lib/core";
import { finishes } from "../lib/routes";
export type Data = {
  demo: boolean;
  user: { email: string; name: string; org: string; rs: string[] };
  rows: Row[];
  settings: Fields;
  links: Fields;
  orgs: Fields[];
  members: Fields[];
  feed: Fields[];
  telegram: boolean;
  ai: boolean;
  calls: number;
  used: number;
  limits: { plan: string; storage: number; members: number; ai: number };
};
export const labels: Fields = {
  title: "Название",
  time: "Дата и время",
  bath: "Ванна",
  line: "Линия",
  process: "Процесс",
  batch: "Партия",
  total: "Проверено, шт.",
  bad: "Брак, шт.",
  finish: "Вариант обработки",
  material: "Материал основы",
  prep: "Подготовка поверхности",
  layers: "Последовательность покрытий",
  equipment: "Оборудование",
  placement: "Подвеска или барабан",
  repeat: "Повторяемость",
  stage: "Стадия обнаружения",
  changes: "Предшествующие изменения",
  shift: "Смена",
  type: "Тип линии",
  location: "Расположение на детали",
  description: "Наблюдения",
  result: "Оценка",
  effect: "Что изменилось",
  evidence: "Подтверждающие замеры",
  reproduced: "Результат воспроизведён",
  control: "Повторный контроль",
  cause: "Причина",
  confirmed: "Причина подтверждена",
  plan: "План проверок",
  owner: "Ответственный",
  due: "Срок",
  hypothesis: "Гипотеза",
  for: "Аргументы за",
  against: "Аргументы против",
  missing: "Не хватает данных",
  verdict: "Итог проверки",
  action: "Что сделали",
  issues: "Связанные неполадки",
  reason: "Причина переноса или открытия",
  comment: "Обсуждение",
  status: "Статус",
  site: "Площадка",
  shop: "Цех",
  code: "Код",
  volume: "Вместимость ванны, л",
  fillVolume: "Рабочий объём, л",
  grade: "Марка продукта и обозначение паспорта",
  electrolyte: "Тип электролита",
  doc: "Документ",
  correction: "Инструкция по корректировке",
  param: "Параметр",
  unit: "Единица",
  value: "Значение",
  method: "Метод",
  source: "Источник",
  min: "Минимум",
  max: "Максимум",
  hours: "Срок анализа, ч",
  text: "Текст",
  category: "Категория",
  approval: "Согласование",
  metric: "Показатель успеха",
  beforeBatch: "Партии до",
  afterBatch: "Партии после",
  bias: "Искажающие факторы",
  decision: "Решение",
  end: "Конец периода",
  synonyms: "Синонимы",
  distinct: "Отличительные признаки",
  rights: "Права на фото",
  similar: "Похожие дефекты",
  section: "Раздел",
  version: "Версия",
  zone: "Часовой пояс IANA",
  external: "Внешний анализ",
  contact: "Ответственный при аварии",
  emergency: "Аварийный документ",
  retention: "Срок хранения, дней",
  archive: "В архиве",
  signs: "Признаки",
  review: "Проверил",
  evaluation: "Оценка при вводе",
  controlBy: "Контроль выполнил",
  controlTime: "Дата контроля",
  closed: "Закрытие",
  case: "Исходный случай",
  extra: "Другие гипотезы, аргументы, проверки и итоги",
  context: "Контекст",
  model: "Модель",
  input: "Переданные признаки",
  template: "Версия шаблона",
  email: "Электронная почта",
  pass: "Пароль",
  name: "Предприятие",
  role: "Роль",
  org: "Организация",
  roles: "Права",
  from: "С",
  to: "По",
};
export const forms: Fields = {
  case: "title description line bath time batch",
  issue: "title category bath time description cause action",
  article:
    "title process synonyms distinct similar material equipment cause text source rights status",
  bath: "title code line process volume fillVolume electrolyte grade owner equipment doc correction",
  site: "title",
  shop: "title site",
  line: "title shop type",
  stage: "title line bath process",
  process: "title",
  parameter: "title unit method",
  measure: "bath param value unit time method source",
  norm: "bath param unit min max hours time doc",
  event: "title bath category time batch action owner",
  task: "title bath owner due reason status verdict",
  change:
    "title bath time end hypothesis approval metric beforeBatch afterBatch effect bias decision",
  doc: "title version process section status",
  settings: "zone external emergency contact retention",
  post: "title text status",
  report: "title text",
};
export const details =
  "process finish location repeat stage shift material prep layers type equipment placement total bad changes".split(
    " ",
  );
export const dates = "time end due from to closed controlTime".split(" ");
export const numberFields =
  "total bad min max hours volume fillVolume value retention".split(" ");
export const control =
  "result after effect evidence reproduced control controlBy controlTime".split(
    " ",
  );
export const investigation =
  "cause confirmed plan owner due hypothesis for against missing verdict action issues reason closed extra".split(
    " ",
  );
export function options(
  key: string,
  r: Row,
  rows: Row[],
): string[] | undefined {
  const kinds: Fields = {
    emergency: "doc",
    correction: "doc",
    doc: "doc",
    line: "line",
    site: "site",
    shop: "shop",
    bath: "bath",
  };
  if (kinds[key])
    return rows
      .filter(
        (x) =>
          x.k === kinds[key] &&
          active(x) &&
          (key !== "correction" || x.d.process === r.d.process) &&
          (!["emergency", "doc", "correction"].includes(key) ||
            x.d.status === "Утверждено"),
      )
      .map((x) => x.id);
  if (key === "status")
    return (
      {
        case: states,
        doc: ["Черновик", "Утверждено", "Отозвано"],
        article: ["Черновик", "Утверждено", "Отозвано"],
        post: ["Черновик", "Одобрено владельцем", "Опубликовано", "Отозвано"],
        task: ["Назначена", "Выполнена"],
      } as Record<string, string[]>
    )[r.k];
  if (["archive", "confirmed", "reproduced", "external"].includes(key))
    return ["Нет", "Да"];
  return (
    {
      finish: finishes[r.d.process] || [],
      role: ["Все роли", ...roles],
      process: [
        ...processes,
        ...rows
          .filter((x) => x.k === "process" && active(x))
          .map((x) => x.d.title),
      ],
      param: [
        ...Object.keys(units),
        ...rows
          .filter((x) => x.k === "parameter" && active(x))
          .map((x) => x.d.title),
      ],
      result: ["Помогло", "Частично", "Не помогло", "Не проверено"],
      type: ["Ручная", "Автоматическая"],
      category:
        r.k === "issue"
          ? ["Оборудование", "Электролит", "Другое"]
          : [
              "Обслуживание",
              "Фильтрация",
              "Замена материалов",
              "Корректировка",
              "Простой",
              "Смена партии",
            ],
    } as Record<string, string[]>
  )[key];
}
export const display = (x: Row) =>
  [
    x.d.code,
    x.d.title ||
      [x.d.param, x.d.value, x.d.unit].filter(Boolean).join(" ") ||
      x.id.slice(0, 7),
  ]
    .filter(Boolean)
    .join(" · ");
export const format = (s: string, zone: string) =>
  s
    ? new Date(s).toLocaleString("ru-RU", {
        timeZone: zone,
        dateStyle: "short",
        timeStyle: "short",
      })
    : "—";
export const local = (s: string, zone: string) =>
  s
    ? new Date(s)
        .toLocaleString("sv-SE", { timeZone: zone })
        .replace(" ", "T")
        .slice(0, 16)
    : "";
export function utc(s: string, zone: string) {
  if (!s) return "";
  let n = Date.parse(s + "Z");
  for (let i = 0; i < 2; i++)
    n +=
      Date.parse(s + "Z") -
      Date.parse(local(new Date(n).toISOString(), zone) + "Z");
  return new Date(n).toISOString();
}
export async function api(b?: object, signal?: AbortSignal) {
  const r = await fetch("/api", {
    method: b ? "POST" : "GET",
    headers: { "Content-Type": "application/json", "x-galvano": "1" },
    body: b ? JSON.stringify(b) : undefined,
    signal,
    cache: "no-store",
  });
  const x = await r.json();
  if (!r.ok) throw Error(x.error);
  return x;
}
export const message = (e: unknown) =>
  e instanceof Error && !/fetch|network|abort|json/i.test(e.message)
    ? e.message
    : "Запрос прерван. Проверьте сеть и повторите.";
