export type Fields = Record<string, string>;
export type Row = {
  id: string;
  k: string;
  v: number;
  d: Fields;
  by: string;
  at: string;
};
export const roles = [
  "Владелец",
  "Технолог",
  "Лаборант",
  "Оператор",
  "ОТК",
  "Наблюдатель",
];
export const kinds: Fields = {
  case: "Случай",
  issue: "Неполадка",
  article: "Статья",
  bath: "Ванна",
  site: "Площадка",
  shop: "Цех",
  line: "Линия",
  stage: "Этап",
  process: "Процесс",
  parameter: "Параметр",
  measure: "Измерение",
  norm: "Норматив",
  event: "Событие",
  task: "Проверка",
  change: "Проверить изменение",
  doc: "Документ",
  settings: "Настройки",
  post: "Публикация",
  ai: "Разбор ИИ",
  report: "Жалоба",
};
export const rights: Record<string, number[]> = {
  case: [1, 3, 4],
  issue: [1, 2, 3, 4],
  measure: [1, 2],
  event: [1, 2, 3],
  task: [1, 2, 4],
  settings: [0],
  post: [0, 1],
  report: [0, 1, 2, 3, 4, 5],
  ai: [1, 2, 3, 4],
};
export const can = (rs: string[], k: string) =>
  rs.some((r) => (rights[k] || [1]).includes(roles.indexOf(r)));
export const states = [
  "Черновик",
  "Открыт",
  "На проверке",
  "Ожидает повторного контроля",
  "Закрыт",
];
export const signs =
  "Точки,Раковины,Пятна,Шероховатость,Отслоение,Вздутие,Полосы,Матовость,Непрокрытые участки,Изменение цвета,Трещины,Пригар,Наросты,Разнотон".split(
    ",",
  );
export const processes =
  "Никелирование,Цинкование,Меднение,Хромирование,Лужение,Серебрение,Золочение,Кадмирование,Анодирование,Фосфатирование,Химическое никелирование,Пассивация,Обезжиривание,Травление,Олово-висмут,Подготовка поверхности,Активация,Химическое полирование,Окрашивание анодного слоя,Наполнение анодного слоя".split(
    ",",
  );
export const units: Fields = {
  Температура: "°C",
  pH: "ед. pH",
  "Сила тока": "А",
  "Плотность тока": "А/дм²",
  Напряжение: "В",
  Время: "мин",
  Площадь: "дм²",
  Толщина: "мкм",
  "Рабочий объём": "л",
  "Никель (Ni)": "г/л",
  "Хлориды (Cl⁻)": "г/л",
  "Борная кислота": "г/л",
  "Олово (Sn²⁺)": "г/л",
  "Висмут (Bi)": "г/л",
  "Свободная соляная кислота": "г/л",
  "Свободная азотная кислота": "г/л",
  "Свободная серная кислота": "г/л",
  "Растворённый алюминий": "г/л",
  "Золото в растворе (Au)": "г/л",
  Электропроводность: "мкСм/см",
  "Плотность раствора": "г/см³",
  "Содержание красителя": "г/л",
};
export const num = (s: string) =>
  /^-?\d+([.,]\d+)?$/.test(s) ? Number(s.replace(",", ".")) : NaN;
export const active = (x: Row) => x.d.archive !== "Да";
export const atTime = (rows: Row[], bath: string, t: string) =>
  Object.values(
    Object.fromEntries(
      rows
        .filter((x) => x.k === "measure" && x.d.bath === bath && x.d.time <= t)
        .sort((a, b) => a.d.time.localeCompare(b.d.time))
        .map((x) => [x.d.param, x]),
    ),
  );
export function currentNorm(rows: Row[], d: Fields, t: string) {
  const bath = rows.find((x) => x.k === "bath" && x.id === d.bath);
  if (!bath || !active(bath)) return;
  return rows
    .filter(
      (x) =>
        x.k === "norm" &&
        active(x) &&
        x.d.bath === d.bath &&
        x.d.param === d.param &&
        x.d.time <= t &&
        x.d.unit === d.unit &&
        rows.some(
          (y) =>
            y.k === "doc" &&
            active(y) &&
            y.id === x.d.doc &&
            (!y.d.process || y.d.process === bath.d.process) &&
            y.d.status === "Утверждено" &&
            String(y.v) === x.d.version,
        ),
    )
    .sort((a, b) => b.d.time.localeCompare(a.d.time))[0]?.d;
}
export function assess(rows: Row[], d: Fields, t: string) {
  const n = currentNorm(rows, d, t);
  if (!d.time) return "Нет измерения";
  if (!n) return "Нет норматива";
  if (n.hours && Date.parse(t) - Date.parse(d.time) > num(n.hours) * 3600000)
    return "Анализ просрочен";
  return num(d.value) < num(n.min) || num(d.value) > num(n.max)
    ? "Отклонение"
    : "В пределах";
}
export function rate(rows: Row[]) {
  const batches = new Map<string, string>();
  let covered = 0;
  for (const { d } of rows) {
    if (!d.batch || !d.total || !d.bad || num(d.total) <= 0) continue;
    const pair = [num(d.total), num(d.bad)].join("/");
    if (batches.has(d.batch) && batches.get(d.batch) !== pair)
      return "Противоречие в партии " + d.batch;
    batches.set(d.batch, pair);
    covered++;
  }
  if (!covered || covered !== rows.length)
    return "Недостаточно данных · охват " + covered + "/" + rows.length;
  let a = 0,
    b = 0;
  for (const pair of batches.values()) {
    const [n, m] = pair.split("/").map(Number);
    a += n;
    b += m;
  }
  return (
    ((100 * b) / a).toLocaleString("ru", { maximumFractionDigits: 2 }) +
    " % · " +
    b +
    " из " +
    a
  );
}
export function similar(a: Fields, b: Fields) {
  return [
    ...(a.signs || "")
      .split(",")
      .filter((s) => s && b.signs?.split(",").includes(s)),
    ...["process", "material", "equipment"]
      .filter((k) => a[k] && a[k] === b[k])
      .map((k) => a[k]),
  ];
}
export function seed() {
  const rows: Row[] = [];
  function add(k: string, id: string, d: Fields, h = 0) {
    const at = new Date(Date.now() - h * 3600000).toISOString();
    rows.push({ id, k, d: { time: at, ...d }, at, v: 1, by: "Учебный пример" });
  }
  add("site", "s1", { title: "Северная" });
  add("shop", "w1", { title: "Гальваника", site: "s1" });
  for (let i = 1; i <= 2; i++) {
    add("line", "l" + i, {
      title: "Линия 0" + i,
      shop: "w1",
      type: i === 1 ? "Автоматическая" : "Ручная",
    });
    add("bath", "b" + i, {
      title: processes[i - 1],
      process: processes[i - 1],
      line: "l" + i,
      code: "В-0" + i,
    });
    for (let j = 1; j <= 7; j++)
      add(
        "measure",
        "m" + i + j,
        {
          bath: "b" + i,
          param: "Температура",
          value: String(45 + i + (j % 4)),
          unit: "°C",
          source: "Учебный пример",
          evaluation: "Нет норматива",
        },
        j * 12,
      );
    add("task", "t" + i, {
      title:
        i === 1
          ? "Сверить журнал измерений"
          : "Проверить комплектность записей",
      bath: "b" + i,
      due: new Date(Date.now() - i * 86400000).toISOString(),
      status: "Назначена",
    });
  }
  for (let i = 0; i < 12; i++) {
    const j = i % 3 === 1 ? 2 : 1;
    add(
      "case",
      "D" + (124 - i),
      {
        title: [
          j === 1 ? "Точки после никелирования" : "Точки после цинкования",
          "Матовость на кромке",
          "Пятна на поверхности",
          "Шероховатость детали",
          "Отслоение покрытия",
        ][i % 5],
        signs: signs[[0, 7, 2, 3, 4][i % 5]],
        bath: "b" + j,
        line: "l" + j,
        process: processes[j - 1],
        batch: "У-" + (500 - i),
        status: states[(i + 1) % 5],
      },
      i * 7 + 1,
    );
  }
  for (const x of rows.filter((x) => x.k === "case")) {
    x.d.snapshot = JSON.stringify(
      atTime(rows, x.d.bath, x.d.time).map((m) => ({
        ...m.d,
        id: m.id,
        by: m.by,
        version: String(m.v),
      })),
    );
    if (x.d.status === "Закрыт")
      x.d.closed = new Date(Date.parse(x.d.time) + 3600000).toISOString();
  }
  return rows;
}
