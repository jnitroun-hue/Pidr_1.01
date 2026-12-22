import { SignJWT, jwtVerify } from "jose";
import { q, one } from "./db";
import { guides } from "./baths";
import { seed, roles } from "./core";
import {
  randomBytes,
  createHash,
  createHmac,
  timingSafeEqual,
} from "node:crypto";
import { hash, compare } from "bcryptjs";
import { cookies } from "next/headers";
import { z } from "zod";
import { createTransport } from "nodemailer";
export const demo =
  process.env.NODE_ENV !== "production" && process.env.DEMO !== "0";
export function check(v: unknown, msg = "Нет доступа"): asserts v {
  if (!v) throw new Error("!" + msg);
}
const token = () => randomBytes(32).toString("hex");
const digest = (s: string) => createHash("sha256").update(s).digest("hex");
const expire = (seconds = 86400) =>
  new Date(Date.now() + seconds * 1000).toISOString();
async function sessionSecret() {
  const configured = process.env.SESSION_SECRET;
  if (configured && configured.length >= 32)
    return new TextEncoder().encode(configured);
  await q(
    "insert into app_config(name,value) values('session',?) on conflict do nothing",
    token(),
  );
  return new TextEncoder().encode(
    (await one("select value from app_config where name='session'")).value,
  );
}
async function cookieId() {
  const raw = (await cookies()).get("galvano")?.value;
  if (!raw) return "";
  try {
    const { payload } = await jwtVerify(raw, await sessionSecret(), {
      algorithms: ["HS256"],
      issuer: "galvano",
      audience: "session",
    });
    return payload.jti ? digest(payload.jti) : "";
  } catch {
    return "";
  }
}
export async function current() {
  const sid = await cookieId();
  if (!sid) return;
  const m = await one(
    "select s.*,m.roles,o.name from sessions s join members m on m.email=s.email and m.org=s.org join orgs o on o.id=s.org where s.id=? and expires>?",
    sid,
    expire(0),
  );
  if (!m || (!demo && m.org.startsWith("demo"))) return;
  return {
    ...m,
    email: m.email,
    org: m.org,
    name: m.name,
    id: sid,
    rs: m.roles.split(","),
  };
}
async function session(email: string, org?: string) {
  const m = org
    ? await one("select * from members where email=? and org=?", email, org)
    : await one("select * from members where email=?", email);
  check(m, "Проверьте данные для входа");
  const id = token();
  await q(
    "insert into sessions values(?,?,?,?)",
    digest(id),
    email,
    m.org,
    expire(),
  );
  const jar = await cookies();
  await q("delete from sessions where id=?", await cookieId());
  const jwt = await new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setIssuer("galvano")
    .setAudience("session")
    .setJti(id)
    .setExpirationTime("1d")
    .sign(await sessionSecret());
  jar.set("galvano", jwt, {
    httpOnly: true,
    sameSite: process.env.APP_URL?.startsWith("https://") ? "none" : "lax",
    partitioned: process.env.APP_URL?.startsWith("https://"),
    secure: process.env.APP_URL?.startsWith("https://"),
    path: "/",
    maxAge: 86400,
  });
}
export async function auth(
  b: Record<string, string>,
  u: Awaited<ReturnType<typeof current>>,
  seats: (org: string) => Promise<number>,
) {
  const { op, org, pass = "", name = "", code = "" } = b;
  const email = (b.email || "").trim().toLowerCase();
  if (["login", "forgot", "reset", "accept", "register"].includes(op)) {
    const key = digest(email + ":" + op);
    check(
      await one(
        "insert into attempts select ?,?,? where (select count(*) from attempts where subject=? and at>?)<10 returning id",
        token(),
        key,
        expire(0),
        key,
        expire(-600),
      ),
      "Слишком много попыток. Повторите через 10 минут",
    );
  }
  if (op === "demo") {
    check(demo && ["demo1", "demo2"].includes(org));
    const rs =
      b.role === "Все роли" ? roles : roles.filter((x) => x === b.role);
    check(rs.length);
    const mail =
      "role" +
      (rs.length > 1 ? 6 : roles.indexOf(rs[0])) +
      "@" +
      org +
      ".invalid";
    if (
      await one(
        "insert into orgs values(?,?) on conflict do nothing returning id",
        org,
        org === "demo1" ? "Север · Демо" : "Спектр · Демо",
      )
    ) {
      for (const r of seed())
        await q(
          "insert into records values(?,?,?,1,?) on conflict do nothing",
          org,
          r.id,
          r.k,
          JSON.stringify(r),
        );
    }
    // Стабильные ключи добавляют паспорта в ранее созданное демо, сохраняя правки.
    for (const g of guides) {
      const row = {
        id:
          "training-" +
          createHash("sha256").update(g.code).digest("hex").slice(0, 16),
        k: "bath",
        v: 1,
        at: new Date().toISOString(),
        by: "Учебный пример",
        d: {
          line: "l2",
          code: "ДЕМО-" + g.code,
          title: g.title,
          process: g.process,
          guide: g.code,
          electrolyte: g.electrolyte || "",
          volume: g.volume || "",
          fillVolume: g.fillVolume || "",
        },
      };
      const stored = await one(
        "select body from records where org=? and id=? order by v desc limit 1",
        org,
        row.id,
      );
      if (stored) {
        const prev = JSON.parse(stored.body);
        if (
          prev.v !== 1 ||
          prev.by !== "Учебный пример" ||
          prev.d.guide !== g.code
        )
          continue;
        if (
          prev.d.title === g.title &&
          prev.d.volume === row.d.volume &&
          (prev.d.electrolyte || "") === row.d.electrolyte
        )
          continue;
        row.v = 2;
      }
      await q(
        "insert into records values(?,?,?,?,?) on conflict do nothing",
        org,
        row.id,
        row.k,
        String(row.v),
        JSON.stringify(row),
      );
    }
    await q(
      "insert into users(email,pass) values(?,'-') on conflict do nothing",
      mail,
    );
    await q(
      "insert into members values(?,?,?) on conflict do nothing",
      org,
      mail,
      rs.join(","),
    );
    await session(mail, org);
  } else if (op === "logout") {
    if (u) await q("delete from sessions where id=?", u.id);
    (await cookies()).delete("galvano");
  } else if (op === "switch") {
    check(u);
    await session(u.email, org);
  } else if (op === "revoke" || op === "roles") {
    check(u && u.rs.includes(roles[0]) && email !== u.email);
    if (op === "roles") {
      check(b.roles && b.roles.split(",").every((x) => roles.includes(x)));
      await q(
        "update members set roles=? where org=? and email=?",
        b.roles,
        u.org,
        email,
      );
    }
    await q("delete from sessions where org=? and email=?", u.org, email);
  } else if (op === "telegram" || op === "link") {
    const t = process.env.TELEGRAM_BOT_TOKEN;
    check(t, "Telegram не настроен");
    const p = new URLSearchParams(code),
      sig = Buffer.from(p.get("hash") || "", "hex");
    check(
      new Set(p.keys()).size === Array.from(p.keys()).length &&
        /^[a-f0-9]{64}$/.test(p.get("hash") || ""),
      "Повторно откройте приложение в Telegram",
    );
    p.delete("hash");
    const data = Array.from(p.keys())
      .sort()
      .map((k) => k + "=" + p.get(k))
      .join("\n");
    const mac = createHmac(
      "sha256",
      createHmac("sha256", "WebAppData").update(t).digest(),
    )
      .update(data)
      .digest();
    check(
      mac.length === sig.length &&
        timingSafeEqual(mac, sig) &&
        Math.abs(Date.now() / 1000 - Number(p.get("auth_date"))) < 300,
    );
    const tg = String(JSON.parse(p.get("user") || "{}").id);
    check(/^\d+$/.test(tg));
    const linked = await one("select email from users where telegram=?", tg);
    if (op === "telegram")
      check(
        linked,
        "Сначала войдите по почте и привяжите Telegram в настройках.",
      );
    else
      check(
        u && !u.org.startsWith("demo") && (!linked || linked.email === u.email),
        "Этот Telegram уже привязан или используется демонстрационный вход",
      );
    check(
      await one(
        "insert into tokens(id,kind,expires) values(?,'tg',?) on conflict do nothing returning id",
        mac.toString("hex"),
        expire(300),
      ),
    );
    if (op === "link" && u)
      await q("update users set telegram=? where email=?", tg, u.email);
    else await session(linked.email);
  } else {
    check(
      z.email().safeParse(email).success && !email.endsWith(".invalid"),
      "Проверьте почту",
    );
    const person = await one("select * from users where email=?", email);
    if (op === "invite" || op === "forgot") {
      if (op === "invite")
        check(
          u?.rs.includes(roles[0]) &&
            b.roles &&
            b.roles.split(",").every((x) => roles.includes(x)),
        );
      if (op === "forgot" && !person) return;
      check(
        process.env.SMTP_URL,
        "Настройте SMTP или запустите почтовый сервер Compose",
      );
      const id = token();
      await q(
        "insert into tokens values(?,?,?,?,?,?)",
        digest(id),
        op,
        email,
        u?.org || "",
        b.roles || "",
        expire(3600),
      );
      await createTransport(process.env.SMTP_URL).sendMail({
        from: process.env.MAIL_FROM || "app@galvano.local",
        to: email,
        subject: "Galvano AI · Код на один час",
        text:
          "Код для формы " +
          (op === "invite" ? "приглашения" : "восстановления") +
          " " +
          id,
      });
      return;
    }
    check(
      pass.length >= 10 && Buffer.byteLength(pass) <= 72,
      "Пароль от 10 символов до 72 байт",
    );
    if (op === "login") {
      check(person && (await compare(pass, person.pass)), "Проверьте данные");
      await session(email);
      return;
    }
    if (op === "reset" || op === "accept") {
      if (op === "accept" && person)
        check(await compare(pass, person.pass), "Введите действующий пароль");
      const a = await one(
        "delete from tokens where id=? and kind=? and email=? and expires>? returning *",
        digest(code),
        op === "accept" ? "invite" : "forgot",
        email,
        expire(0),
      );
      check(a, "Код недействителен или истёк");
      if (op === "reset") {
        await q(
          "update users set pass=? where email=?",
          await hash(pass, 12),
          email,
        );
        await q("delete from sessions where email=?", email);
        await session(email);
        return;
      }
      check(
        Number(
          (await one("select count(*) as n from members where org=?", a.org)).n,
        ) < (await seats(a.org)),
        "Лимит сотрудников",
      );
      if (!person)
        await q(
          "insert into users(email,pass) values(?,?)",
          email,
          await hash(pass, 12),
        );
      await q(
        "insert into members values(?,?,?) on conflict do nothing",
        a.org,
        email,
        a.roles,
      );
      await session(email, a.org);
      return;
    }
    check(
      op === "register" && name.trim() && !person,
      "Укажите новое имя и свободную почту",
    );
    const id = crypto.randomUUID();
    await q(
      "insert into users(email,pass) values(?,?)",
      email,
      await hash(pass, 12),
    );
    await q("insert into orgs values(?,?)", id, name);
    await q(
      "insert into members values(?,?,?)",
      id,
      email,
      roles.slice(0, 5).join(","),
    );
    await session(email, id);
  }
}
