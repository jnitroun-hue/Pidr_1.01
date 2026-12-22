"use client";
import { Baths } from "./baths";
import { ru } from "./ru";
import { useState, useEffect, useRef, useSyncExternalStore } from "react";
import {
  LayoutDashboard,
  FlaskConical,
  BookOpen,
  ChartNoAxesCombined,
  ClipboardList,
  Settings,
  Plus,
  ChevronRight,
  Sun,
  Moon,
  Camera,
  TestTubeDiagonal,
  Clock3,
  TriangleAlert,
  ScanSearch,
  Calculator,
  Users,
  Ellipsis,
  LogOut,
  Layers,
  Activity,
  NotebookPen,
  MessagesSquare,
  RefreshCw,
} from "lucide-react";
import { Data, api, display, format, labels, message } from "./model";
import {
  Row,
  Fields,
  active,
  can,
  kinds,
  roles,
  states,
  assess,
  atTime,
} from "../lib/core";
import Editor from "./editor";
import { Tools, exportRows } from "./tools";
const nav = [
  ["home", ru.Главная, LayoutDashboard],
  ["bath", ru.Ванны, FlaskConical],
  ["new", ru.НовыйСлучай, Plus],
  ["case", ru.Журнал, ClipboardList],
  ["more", ru.Ещё, Ellipsis],
  ["measure", ru.Измерения, TestTubeDiagonal],
  ["task", ru.Проверки, Clock3],
  ["issue", ru.Неполадки, TriangleAlert],
  ["event", ru.События, NotebookPen],
  ["change", ru.Улучшения, Activity],
  ["stats", ru.Аналитика, ChartNoAxesCombined],
  ["article", ru.БазаЗнаний, BookOpen],
  ["doc", ru.Документы, Layers],
  ["chat", ru.СпроситьТехнологаИИ, MessagesSquare],
  ["calc", ru.Калькуляторы, Calculator],
  ["post", ru.Сообщество, Users],
  ["settings", ru.Настройки, Settings],
] as const;
const modes: Fields = {
  demo: ru.ОткрытьДемо,
  login: ru.Войти,
  register: ru.СоздатьПредприятие,
  accept: ru.ПринятьПриглашение,
  forgot: ru.ЗапроситьКод,
  reset: ru.ВосстановитьДоступ,
};
function Logo() {
  return (
    <div className="logo">
      <span>
        <Layers size={24} />
      </span>
      Galvano <b>AI</b>
    </div>
  );
}
export type Props = {
  data: Data;
  go: (page: string, id?: string) => void;
  create: (k: string, d?: Fields) => void;
  refresh: () => Promise<Data>;
  open: (x: Row) => void;
};
function Login({
  data,
  refresh,
}: {
  data: Data;
  refresh: () => Promise<Data>;
}) {
  const [op, set] = useState(data.demo ? "demo" : "login"),
    [error, warn] = useState(""),
    [busy, wait] = useState(false);
  async function submit(b: Fields) {
    wait(true);
    warn("");
    try {
      await api(b);
      if (b.op === "telegram") sessionStorage.removeItem("telegram");
      if (op === "forgot") {
        set("reset");
        warn(ru.ЕслиПочтаЗарегистрированаПроверьтеВходящие);
      } else await refresh();
    } catch (e) {
      warn(message(e));
    } finally {
      wait(false);
    }
  }
  return (
    <div className="login">
      <section>
        <Logo />
        <h1>{ru.КонтрольПокрытий}</h1>
        <p>{ru.РабочееПространствоГальваническогоЦеха}</p>
        <div className="row">
          {Object.keys(modes)
            .filter((x) => x !== op && (data.demo || x !== "demo"))
            .map((x) => (
              <button
                key={x}
                onClick={() => {
                  set(x);
                  warn("");
                }}
              >
                {modes[x]}
              </button>
            ))}
        </div>
        <hr />
        <form
          key={op}
          onSubmit={(e) => {
            e.preventDefault();
            submit({
              ...(Object.fromEntries(new FormData(e.currentTarget)) as Fields),
              op,
            });
          }}
        >
          {op === "demo" ? (
            <>
              <p className="tag">{ru.УчебныйПримерСинтетическиеДанные}</p>
              <label>
                {ru.Предприятие}
                <select name="org">
                  <option value="demo1">{ru.Север}</option>
                  <option value="demo2">{ru.Спектр}</option>
                </select>
              </label>
              <label>
                {ru.Роль}
                <select name="role">
                  {[ru.ВсеРоли, ...roles].map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
            </>
          ) : (
            [
              "email",
              ...(op === "register" ? ["name"] : []),
              ...(["accept", "reset"].includes(op) ? ["code"] : []),
              ...(op !== "forgot" ? ["pass"] : []),
            ].map((x) => (
              <label key={x}>
                {labels[x]}
                <input
                  name={x}
                  type={
                    x === "pass" ? "password" : x === "email" ? "email" : "text"
                  }
                  required
                />
              </label>
            ))
          )}
          {error && <p role="alert">{error}</p>}
          <button disabled={busy} className="primary">
            {busy ? ru.Проверка : modes[op]}
            <ChevronRight />
          </button>
        </form>
        {data.telegram && sessionStorage.getItem("telegram") && (
          <p>{ru.ВходИзTelegram}</p>
        )}
        {data.telegram && sessionStorage.getItem("telegram") && (
          <button
            onClick={() =>
              submit({
                op: "telegram",
                code: sessionStorage.getItem("telegram") || "",
              })
            }
          >
            {ru.ВойтиЧерезTelegram}
          </button>
        )}
      </section>
    </div>
  );
}
export function List({ items, p }: { items: Row[]; p: Props }) {
  const { rows, settings } = p.data;
  return items.length ? (
    <div>
      {items.map((x) => {
        const bath = rows.find((y) => y.id === x.d.bath),
          s = x.d.status || x.d.evaluation || x.d.category;
        return (
          <button key={x.id} className="item" onClick={() => p.open(x)}>
            <span className="itemIcon">
              {x.k === "bath" ? (
                <FlaskConical />
              ) : x.k === "task" ? (
                <Clock3 />
              ) : (
                <ScanSearch />
              )}
            </span>
            <span className="grow">
              {display(x)}
              <small>
                {[
                  kinds[x.k] + " №" + x.id.slice(0, 7),
                  bath?.d.code,
                  x.k === "bath"
                    ? rows.find((y) => y.id === x.d.line)?.d.title
                    : format(
                        x.d.due || x.d.time || x.at,
                        settings.zone || "Europe/Moscow",
                      ),
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </small>
            </span>
            {s && <span className={"tag s" + states.indexOf(s)}>● {s}</span>}
            <ChevronRight size={18} />
          </button>
        );
      })}
    </div>
  ) : (
    <p className="empty">{ru.ЗаписейПокаНет}</p>
  );
}
function watchRoute(onRoute: () => void) {
  window.addEventListener("hashchange", onRoute);
  window.addEventListener("popstate", onRoute);
  return () => {
    window.removeEventListener("hashchange", onRoute);
    window.removeEventListener("popstate", onRoute);
  };
}
function currentRoute() {
  return location.hash.slice(1) || "home";
}
export default function Page() {
  const [data, set] = useState<Data>(),
    route = useSyncExternalStore(watchRoute, currentRoute, () => "home"),
    [error, warn] = useState(""),
    [dark, theme] = useState(false),
    [offline, network] = useState(false),
    [query, search] = useState(""),
    [archive, toggle] = useState(false),
    [draft, start] = useState<Row>();
  const busy = useRef(false);
  async function refresh() {
    const d: Data = await api();
    set(d);
    warn("");
    return d;
  }
  useEffect(() => {
    const update = () => {
      const tg = new URLSearchParams(location.hash.slice(1)).get(
        "tgWebAppData",
      );
      if (tg) {
        sessionStorage.setItem("telegram", tg);
        window.history.replaceState(null, "", "#home");
      }

      search("");
      toggle(false);
    };
    const online = () => network(!navigator.onLine);
    function initial() {
      theme(
        localStorage.theme
          ? localStorage.theme === "dark"
          : window.Telegram?.WebApp.colorScheme === "dark",
      );
      online();
      update();
      refresh().catch((e) => warn(message(e)));
      if ("serviceWorker" in navigator)
        navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
    initial();
    const host = process.env.NEXT_PUBLIC_PIDR_ORIGIN;
    const embedded = host && window.parent !== window;
    const handleHost = (event: MessageEvent) => {
      if (!embedded || event.origin !== host || event.source !== window.parent)
        return;
      if (event.data === "pidr:exit-lab") {
        const dirty = document.querySelector('[data-dirty="yes"]');
        window.parent.postMessage(
          dirty ? "galvano:dirty" : "galvano:exit",
          host,
        );
      }
    };
    if (embedded) {
      window.addEventListener("message", handleHost);
      window.parent.postMessage("galvano:ready", host);
    }
    window.addEventListener("hashchange", update);
    window.addEventListener("popstate", update);
    window.addEventListener("offline", online);
    window.addEventListener("online", online);
    return () => {
      window.removeEventListener("hashchange", update);
      window.removeEventListener("popstate", update);
      window.removeEventListener("offline", online);
      window.removeEventListener("message", handleHost);
      window.removeEventListener("online", online);
    };
  }, []);
  if (!data)
    return (
      <main>
        {error ? (
          <button onClick={() => location.reload()}>
            {error}
            {ru.Повторить}
          </button>
        ) : (
          ru.Загрузка
        )}
      </main>
    );
  if (!data.user) return <Login data={data} refresh={refresh} />;
  const { rows, user, settings } = data,
    [page, id] = route.split("?")[0].split("/"),
    zone = settings.zone || "Europe/Moscow";
  const all = (k: string) => rows.filter((x) => x.k === k && active(x));
  function go(k: string, id?: string) {
    if (
      document.querySelector('[data-dirty="yes"]') &&
      !confirm(ru.ПокинутьФормуБезСохранения)
    )
      return;
    window.history.pushState(null, "", "#" + k + (id ? "/" + id : ""));
    window.dispatchEvent(new HashChangeEvent("hashchange"));
    window.scrollTo(0, 0);
  }
  function open(x: Row) {
    go(x.k, x.id);
  }
  async function create(k: string, d: Fields = {}) {
    if (busy.current) return;
    const r: Row = {
      k,
      id: k === "settings" ? "settings" : crypto.randomUUID(),
      v: 0,
      by: user.email,
      at: new Date().toISOString(),
      d: {
        ...(["measure", "event", "case", "issue", "change", "norm"].includes(k)
          ? { time: new Date().toISOString() }
          : {}),
        ...(["article", "doc", "post", "case"].includes(k)
          ? { status: states[0] }
          : k === "task"
            ? { status: ru.Назначена }
            : {}),
        ...d,
      },
    };
    if (k === "case") {
      busy.current = true;
      try {
        const saved = await api({ op: "save", org: user.org, row: r });
        await refresh();
        open(saved);
      } catch (e) {
        warn(message(e));
      } finally {
        busy.current = false;
      }
    } else {
      start(r);
      go(k, r.id);
    }
  }
  const p = { data, refresh, go, create, open };
  const current =
    rows.find((r) => r.id === id && r.k === page) ||
    (draft?.id === id ? draft : undefined);
  const now = new Date().toISOString(),
    late = all("task").filter(
      (x) => x.d.due && x.d.due < now && x.d.status !== ru.Выполнена,
    ),
    deviations = all("bath")
      .flatMap((b) => atTime(rows, b.id, now))
      .filter((x) =>
        [ru.Отклонение, ru.АнализПросрочен].includes(assess(rows, x.d, now)),
      ),
    cases = all("case");
  const tools = [
    "calc",
    "stats",
    "chat",
    "settings",
    "measure",
    "post",
    "doc",
    "article",
  ];
  const title =
    page === "all-baths"
      ? "Все ванны"
      : nav.find((x) => x[0] === page)?.[1] || kinds[page] || ru.Главная;
  const filtered = rows.filter(
    (x) =>
      x.k === page &&
      (!route.endsWith("?focus") ||
        (page === "case"
          ? ![states[0], states[4]].includes(x.d.status)
          : (page === "task" ? late : deviations).includes(x))) &&
      (archive || active(x)) &&
      query
        .toLowerCase()
        .split(/\s+/)
        .every(
          (w) =>
            Object.values(x.d).join(" ").toLowerCase().includes(w) ||
            x.id.includes(w),
        ),
  );
  function menu(mobile: boolean) {
    return nav
      .filter(([k], i) => (mobile ? i < 5 : !["new", "more"].includes(k)))
      .map(([k, s, I]) => (
        <button
          key={k}
          className={page === k ? "selected" : k === "new" ? "new" : ""}
          onClick={() =>
            k === "new"
              ? can(user.rs, "case") &&
                !user.rs.every((x) => [roles[4], roles[5]].includes(x))
                ? create("case")
                : go("case?search")
              : go(k)
          }
        >
          <I size={21} />
          {k === "new" && !user.rs.some((x) => [roles[1], roles[3]].includes(x))
            ? ru.ПоискСлучаев
            : s}
        </button>
      ));
  }
  const canAdd =
    can(user.rs, page) &&
    !(
      page === "case" && !user.rs.some((x) => [roles[1], roles[3]].includes(x))
    );
  return (
    <div className={dark ? "app dark" : "app"}>
      <aside>
        <Logo />
        {menu(false)}
      </aside>
      <nav>{menu(true)}</nav>
      <main>
        <header>
          <span className="grow">
            <b>{user.name}</b>{" "}
            <small>
              {user.rs.length > 5 ? ru.ВсеРоли : user.rs.join(", ")} · {zone}
            </small>
          </span>
          {user.org.startsWith("demo") && (
            <span className="tag">{ru.УчебныйПример}</span>
          )}
          <button
            title={ru.Обновить}
            onClick={() => refresh().catch((e) => warn(message(e)))}
          >
            <RefreshCw />
          </button>
          <button
            title={ru.СменитьТему}
            onClick={() => {
              theme(!dark);
              localStorage.theme = dark ? "light" : "dark";
            }}
          >
            {dark ? <Sun /> : <Moon />}
          </button>
          <button
            title={ru.Выйти}
            onClick={async () => {
              if (confirm(ru.ЗавершитьСеанс)) {
                await api({ op: "logout" });
                location.replace("#home");
                location.reload();
              }
            }}
          >
            <LogOut />
          </button>
        </header>
        {offline && (
          <p role="alert">{ru.НетСетиЗагрузкаИСохранениеНедоступны}</p>
        )}
        {error && <p role="alert">{error}</p>}
        {current ? (
          <Editor key={current.id} initial={current} p={p} />
        ) : id ? (
          <section>
            {ru.ЗаписьНедоступна}{" "}
            <button onClick={() => go("home")}>{ru.НаГлавную}</button>
          </section>
        ) : (
          <>
            <div className="heading">
              <h1>{page === "home" ? ru.ОбзорЦеха : title}</h1>
              {page === "home" && (
                <span>
                  {new Date().toLocaleDateString("ru", {
                    day: "numeric",
                    month: "long",
                    weekday: "long",
                    timeZone: zone,
                  })}
                </span>
              )}
            </div>
            {page === "home" ? (
              <>
                <div className="actions">
                  {user.rs.some((x) => [roles[1], roles[3]].includes(x)) && (
                    <button className="primary" onClick={() => create("case")}>
                      <Camera />
                      {ru.ЗафиксироватьБрак}
                    </button>
                  )}
                  {can(user.rs, "measure") && (
                    <button onClick={() => create("measure")}>
                      <TestTubeDiagonal />
                      {ru.ВнестиАнализ}
                    </button>
                  )}
                  <button onClick={() => go("all-baths")}>
                    <FlaskConical />
                    Все ванны
                  </button>
                </div>
                <div className="metrics">
                  {[
                    [
                      ru.ВРаботе,
                      cases.filter(
                        (x) => ![states[0], states[4]].includes(x.d.status),
                      ),
                      "case",
                    ],
                    [ru.Просрочено, late, "task"],
                    [ru.ОтклоненияИСроки, deviations, "measure"],
                  ].map(([s, list, k], i) => (
                    <button
                      key={String(s)}
                      onClick={() => go(String(k) + "?focus")}
                    >
                      <span>{String(s)}</span>
                      <strong className={i === 1 ? "amber" : ""}>
                        {list.length}
                      </strong>
                      {i === 0 ? (
                        <ClipboardList />
                      ) : i === 1 ? (
                        <Clock3 />
                      ) : (
                        <Activity />
                      )}
                    </button>
                  ))}
                </div>
                <div className="dashboard">
                  <section>
                    <div className="heading">
                      <h2>{ru.ПоследниеСлучаи}</h2>
                      <button onClick={() => go("case")}>
                        {ru.Все}
                        <ChevronRight />
                      </button>
                    </div>
                    <List items={cases.slice(0, 6)} p={p} />
                  </section>
                  <div>
                    <section>
                      <h2>{ru.ПросроченныеПроверки}</h2>
                      <List items={late} p={p} />
                    </section>
                    <section>
                      <h2>{ru.КонтрольВанн}</h2>
                      {deviations.length ? (
                        <List items={deviations} p={p} />
                      ) : (
                        <p>{ru.ОтклоненийПоЗаданнымНормативамНет}</p>
                      )}
                      <button onClick={() => go("bath")}>
                        {ru.ПаспортаВанн}
                        <ChevronRight />
                      </button>
                    </section>
                  </div>
                </div>
              </>
            ) : page === "more" ? (
              <section className="more">{menu(false)}</section>
            ) : (
              <>
                {page === "all-baths" && <Baths p={p} />}
                {["bath", "doc"].includes(page) && (
                  <button onClick={() => go("all-baths")}>
                    <FlaskConical />
                    Все ванны · Методички и ГОСТы
                  </button>
                )}
                {["bath", "settings"].includes(page) && (
                  <div className="row">
                    {[
                      "site",
                      "shop",
                      "line",
                      "stage",
                      "process",
                      "parameter",
                      "norm",
                      "event",
                      "issue",
                      "change",
                    ].map((x) => (
                      <button key={x} onClick={() => go(x)}>
                        {kinds[x]}
                      </button>
                    ))}
                  </div>
                )}
                {tools.includes(page) && <Tools page={page} p={p} />}
                {kinds[page] && page !== "settings" && (
                  <section>
                    <div className="row">
                      {route.endsWith("?focus") && (
                        <button onClick={() => go(page)}>
                          {ru.ПоказатьВсе}
                        </button>
                      )}
                      {canAdd && (
                        <button
                          className="primary"
                          onClick={() => create(page)}
                        >
                          <Plus />{" "}
                          {page === "case"
                            ? ru.ЗафиксироватьБрак
                            : page === "measure"
                              ? ru.ВнестиАнализ
                              : ru.Добавить}
                        </button>
                      )}
                      <input
                        className="grow"
                        placeholder={ru.ПоискПоЗаписям}
                        autoFocus={route.endsWith("?search")}
                        aria-label={ru.Поиск}
                        value={query}
                        onChange={(e) => search(e.target.value)}
                      />
                      <button onClick={() => toggle(!archive)}>
                        {archive ? ru.ТолькоАктивные : ru.САрхивом}
                      </button>
                      <button
                        disabled={!filtered.length}
                        onClick={() => exportRows(filtered)}
                      >
                        {ru.СкачатьCSV}
                      </button>
                    </div>
                    <div className="cards">
                      <List items={filtered} p={p} />
                    </div>
                    {filtered.length ? (
                      <div className="desktopTable">
                        <table>
                          <thead>
                            <tr>
                              {[
                                ru.Запись,
                                ru.ВаннаИлиПроцесс,
                                ru.Дата,
                                ru.Автор,
                                ru.Состояние,
                              ].map((s) => (
                                <th key={s}>{s}</th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {filtered.map((x) => (
                              <tr key={x.id}>
                                <td>
                                  <button onClick={() => open(x)}>
                                    {display(x)}
                                  </button>
                                  <small>№{x.id.slice(0, 7)}</small>
                                </td>
                                <td>
                                  {rows.find((b) => b.id === x.d.bath)?.d
                                    .code ||
                                    x.d.process ||
                                    "—"}
                                </td>
                                <td>{format(x.d.time || x.at, zone)}</td>
                                <td>{x.by}</td>
                                <td>
                                  {x.d.status ||
                                    x.d.evaluation ||
                                    x.d.category ||
                                    "—"}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <p className="desktopTable">{ru.ЗаписейПокаНет}</p>
                    )}
                  </section>
                )}
              </>
            )}
          </>
        )}
      </main>
    </div>
  );
}
