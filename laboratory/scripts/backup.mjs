import { DatabaseSync, backup } from "node:sqlite";
import { mkdir, copyFile } from "node:fs/promises";
import { resolve } from "node:path";
const src = resolve(process.argv[2] || ".data"),
  dst = resolve(process.argv[3] || "backup-" + Date.now());
await mkdir(dst);
const db = new DatabaseSync(src + "/local.db", { readOnly: true });
await backup(db, dst + "/local.db");
db.close();
const copy = new DatabaseSync(dst + "/local.db");
if (copy.prepare("pragma integrity_check").get().integrity_check !== "ok")
  throw Error("Нарушена целостность");
for (const { id } of copy.prepare("select id from files").all()) {
  if (!/^[a-f0-9-]{36}$/.test(id)) throw Error("Недопустимый путь");
  await copyFile(src + "/" + id, dst + "/" + id);
}
copy.exec("delete from sessions;delete from tokens");
console.log(
  "Проверено версий",
  copy.prepare("select count(*) as n from records").get().n,
);
copy.close();
