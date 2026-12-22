import { q, one, dir } from "./db";
import { unlink } from "node:fs/promises";
import { check } from "./auth";
import { Row, active, num } from "./core";
export function eligible(rows: Row[], days: string) {
  const cutoff = Date.now() - num(days) * 86400000;
  return rows.filter(
    (r) =>
      !active(r) &&
      ["doc", "article", "event", "issue", "change", "task"].includes(r.k) &&
      Date.parse(r.at) < cutoff &&
      !rows.some(
        (other) => other.id !== r.id && JSON.stringify(other.d).includes(r.id),
      ),
  );
}
export async function erase(org: string, email: string, row: Row) {
  const deleted = await q(
    "delete from records where org=? and id=? and (select max(v) from records where org=? and id=?)=cast(? as integer) returning body",
    org,
    row.id,
    org,
    row.id,
    String(row.v),
  );
  check(deleted.length, "Запись изменилась");
  const attachments = new Set<string>();
  for (const x of deleted) {
    const { d } = JSON.parse(x.body) as Row;
    if (d.file) attachments.add(d.file);
    for (const key of ["before", "after"])
      for (const f of JSON.parse(d[key] || "[]")) attachments.add(f.id);
  }
  for (const id of attachments) {
    if (!/^[a-f0-9-]{36}$/.test(id)) continue;
    const removed = await one(
      "delete from files where org=? and id=? and not exists(select 1 from records where org=? and body like ?) returning id",
      org,
      id,
      org,
      "%" + id + "%",
    );
    if (removed) {
      await q("delete from jobs where org=? and id=?", org, id);
      await unlink(dir + "/" + id);
    }
  }
  await q(
    "insert into audit values(?,?,?,?,?)",
    crypto.randomUUID(),
    org,
    email,
    "erase",
    new Date().toISOString(),
  );
}
