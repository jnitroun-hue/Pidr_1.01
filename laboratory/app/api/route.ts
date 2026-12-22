import { eligible, erase } from "../../lib/retention";
import { search } from "../../lib/search";
import { auth, check, current, demo } from "../../lib/auth";
import { one, q, dir } from "../../lib/db";
import { readFile } from "node:fs/promises";
import { list, save } from "../../lib/save";
import { upload } from "../../lib/files";
import { can, roles, signs, Fields } from "../../lib/core";
import { analyze, emergency } from "../../lib/ai";
import { z } from "zod";
import { createHmac } from "node:crypto";
const headers = { "Cache-Control": "private, no-store" };
const json = (x: unknown, status = 200) =>
  Response.json(x, { headers, status });
function fail(e: unknown) {
  const m = e instanceof Error ? e.message : "";
  if (!m.startsWith("!"))
    console.error("Ошибка обработки", e instanceof Error ? e.name : "запрос");
  return json(
    {
      error: m.startsWith("!")
        ? m.slice(1)
        : "Проверьте данные и повторите запрос",
    },
    400,
  );
}
function signature(key: string, id: string, exp: string) {
  return createHmac("sha256", key)
    .update(id + ":" + exp)
    .digest("hex");
}
export async function GET(req: Request) {
  try {
    const p = new URL(req.url).searchParams;
    if (p.has("health")) {
      await q("select 1");
      return json({ ok: true });
    }
    const u = await current();
    if (!u) return json({ demo, telegram: !!process.env.TELEGRAM_BOT_TOKEN });
    const id = p.get("file") || "",
      exp = p.get("exp") || "";
    if (id) {
      check(+exp > Date.now() && signature(u.id, id, exp) === p.get("sig"));
      const f = await one(
        "select mime from files where org=? and id=?",
        u.org,
        id,
      );
      check(f);
      return new Response(new Uint8Array(await readFile(dir + "/" + id)), {
        headers: {
          ...headers,
          "Content-Type": f.mime,
          "Content-Disposition":
            f.mime === "image/jpeg" || f.mime === "application/pdf"
              ? "inline"
              : "attachment",
          "Content-Security-Policy": "sandbox",
        },
      });
    }
    if (p.has("history"))
      return json(
        (
          await q(
            "select body from records where org=? and id=? order by v desc",
            u.org,
            p.get("history") || "",
          )
        ).map((x) => JSON.parse(x.body)),
      );
    const rows = await list(u.org),
      settings = rows.find((x) => x.k === "settings")?.d || {};
    const files = await q("select id,bytes from files where org=?", u.org);
    const until = String(Date.now() + 900000);
    const feed = (
      await q(
        "select body from records r where k='post' and v=(select max(v) from records h where h.id=r.id and h.org=r.org)",
      )
    )
      .map((x) => JSON.parse(x.body))
      .filter((x) => x.d.status === "Опубликовано")
      .map((x) => ({ title: x.d.title, text: x.d.text, id: x.id }));
    return json({
      demo,
      user: { email: u.email, name: u.name, org: u.org, rs: u.rs },
      rows,
      settings,
      feed,
      telegram: !!process.env.TELEGRAM_BOT_TOKEN,
      ai: !!(process.env.OPENAI_API_KEY && process.env.OPENAI_MODEL),
      limits: quota(settings),
      used: files.reduce((a, f) => a + Number(f.bytes), 0),
      calls: (await one("select count(*) as n from calls where org=?", u.org))
        .n,
      links: Object.fromEntries(
        files.map((f) => [
          f.id,
          "/api?file=" +
            f.id +
            "&exp=" +
            until +
            "&sig=" +
            signature(u.id, f.id, until),
        ]),
      ),
      orgs: await q(
        "select id,name from members join orgs on org=id where email=?",
        u.email,
      ),
      members: u.rs.includes(roles[0])
        ? await q("select email,roles from members where org=?", u.org)
        : [],
    });
  } catch (e) {
    return fail(e);
  }
}
function quota(d: Fields) {
  const i =
    d.trial && Date.parse(d.trial) > Date.now()
      ? 2
      : Math.max(
          0,
          ["Бесплатный", "Специалист", "Технолог", "Предприятие"].indexOf(
            process.env.PLAN || "",
          ),
        );
  return {
    plan: ["Бесплатный", "Специалист", "Технолог", "Предприятие"][i],
    storage: Number(process.env.STORAGE_MB || [100, 500, 2000, 10000][i]),
    members: Number(process.env.SEATS || [5, 10, 25, 100][i]),
    ai: Number(process.env.AI_LIMIT || [5, 25, 100, 500][i]),
  };
}
export async function POST(req: Request) {
  try {
    check(
      req.headers.get("x-galvano") === "1" &&
        (!req.headers.get("origin") ||
          new URL(req.headers.get("origin")!).host === req.headers.get("host")),
    );
    check(
      Number(req.headers.get("content-length")) < 9000000,
      "Слишком большой запрос",
    );
    const u = await current(),
      file = req.headers.get("content-type")?.includes("multipart");
    const b = file ? { op: "upload" } : await req.json();
    if (
      [
        "register",
        "demo",
        "login",
        "logout",
        "switch",
        "accept",
        "invite",
        "forgot",
        "reset",
        "revoke",
        "roles",
        "telegram",
        "link",
      ].includes(b.op)
    ) {
      if (b.op === "invite" && u)
        check(
          Number(
            (await one("select count(*) as n from members where org=?", u.org))
              .n,
          ) <
            quota((await list(u.org)).find((x) => x.k === "settings")?.d || {})
              .members,
          "Лимит сотрудников",
        );
      await auth(
        z.record(z.string(), z.string().max(4096)).parse(b),
        u,
        async (org) =>
          quota((await list(org)).find((x) => x.k === "settings")?.d || {})
            .members,
      );
      const actor = u || (await current());
      if (actor)
        await q(
          "insert into audit values(?,?,?,?,?)",
          crypto.randomUUID(),
          actor.org,
          actor.email,
          b.op,
          new Date().toISOString(),
        );
      return json({ ok: true });
    }
    check(
      u && u.org === (file ? req.headers.get("x-org") : b.org),
      "Сеанс изменён, обновите страницу",
    );
    const rows = await list(u.org),
      settings = rows.find((x) => x.k === "settings")?.d || {},
      limits = quota(settings);
    if (b.op === "expired" || b.op === "erase") {
      check(u.rs.includes(roles[0]));
      const candidates = eligible(rows, settings.retention);
      if (b.op === "expired") return json(candidates);
      const target = candidates.find((x) => x.id === b.id && x.v === b.v);
      check(target, "Запись изменилась или связана с другим объектом");
      await erase(u.org, u.email, target);
      return json({ ok: true });
    }
    if (b.op === "audit") {
      check(u.rs.includes(roles[0]));
      return json(
        await q(
          "select actor,action,at from audit where org=? order by at desc limit 50",
          u.org,
        ),
      );
    }
    if (b.op === "search")
      return json(
        await search(u.org, rows, z.string().min(1).max(200).parse(b.query)),
      );
    if (file) {
      check(can(u.rs, "case"));
      return json(
        await upload(
          u.org,
          (await req.formData()).get("file") as File,
          limits.storage,
        ),
      );
    }
    if (b.op === "job") {
      const j = await one(
        "select j.status,f.content from files f join jobs j on j.org=f.org and j.id=f.id where f.org=? and f.id=?",
        u.org,
        b.id,
      );
      check(j);
      return json(j);
    }
    if (b.op === "ai") {
      check(
        can(u.rs, "ai") &&
          settings.external === "Да" &&
          b.consent === true &&
          process.env.OPENAI_API_KEY &&
          process.env.OPENAI_MODEL,
        "Нет разрешения или ключа",
      );
      const input = z
        .array(
          z.enum([
            ...signs,
            "Есть повторения",
            "Нет повторений",
            "Не установлено",
            "Есть эталон",
            "Нет эталона",
            "Есть общий план",
            "Нет общего плана",
          ]),
        )
        .max(15)
        .parse(b.input)
        .join(", ");
      const ref = rows.find(
        (x) => x.id === b.context && ["case", "bath"].includes(x.k),
      );
      check(
        ref && !emergency(JSON.stringify(ref.d)) && !emergency(input),
        "Остановлено. Проверьте контекст и аварийный регламент",
      );
      const id = z.uuid().parse(b.id);
      let photo = "";
      if (b.photo) {
        check(
          JSON.parse(ref.d.before || "[]").some(
            (x: Fields) => x.id === b.photo,
          ) &&
            (await one(
              "select id from files where org=? and id=? and mime='image/jpeg'",
              u.org,
              b.photo,
            )),
        );
        photo =
          "data:image/jpeg;base64," +
          (await readFile(dir + "/" + b.photo)).toString("base64");
      }
      check(
        ref.v === b.version,
        "Контекст изменился. Обновите страницу для проверки материала",
      );
      const done = rows.find((x) => x.id === id && x.k === "ai");
      if (done) {
        check(
          done.d.context === ref.id &&
            done.d.version === String(ref.v) &&
            done.d.input === input &&
            done.d.photo === (b.photo || ""),
        );
        return json(done);
      }
      check(
        await one(
          "insert into calls select ?,?,? where (select count(*) from calls where org=?) < cast(? as integer) and (select count(*) from calls where org=? and at>?)<4 on conflict do nothing returning id",
          u.org,
          id,
          new Date().toISOString(),
          u.org,
          String(limits.ai),
          u.org,
          new Date(Date.now() - 60000).toISOString(),
        ),
        "Лимит ИИ или повтор запроса",
      );
      try {
        const result = await analyze(
          input || "Не установлено",
          photo,
          req.signal,
          true,
        );
        return json(
          await save(
            u,
            {
              id,
              k: "ai",
              v: 0,
              d: {
                title: "Проверено по схеме",
                model: process.env.OPENAI_MODEL,
                template: "1",
                sources: JSON.stringify(
                  rows
                    .filter(
                      (x) =>
                        x.k === "doc" &&
                        x.d.status === "Утверждено" &&
                        x.d.archive !== "Да" &&
                        x.d.process === ref.d.process &&
                        x.d.version &&
                        x.d.section &&
                        x.d.text?.trim(),
                    )
                    .slice(0, 5)
                    .map((x) => ({
                      id: x.id,
                      v: x.v,
                      version: x.d.version,
                      section: x.d.section,
                      quote: x.d.text.slice(0, 180),
                    })),
                ),
                context: ref.id,
                version: String(ref.v),
                photo: b.photo || "",
                input,
                result: JSON.stringify(result),
              },
            },
            rows,
            true,
          ),
        );
      } catch (e) {
        await q("delete from calls where org=? and id=?", u.org, id);
        throw e;
      }
    }
    check(b.op === "save");
    if (b.row?.k === "settings")
      b.row.d.trial =
        settings.trial ||
        (b.row.d.trial
          ? new Date(Date.now() + 14 * 86400000).toISOString()
          : "");
    return json(await save(u, b.row, rows));
  } catch (e) {
    return fail(e);
  }
}
