import { strict as assert } from "node:assert";
import { q, one } from "../lib/db";
import { seed, roles } from "../lib/core";
import { list, save } from "../lib/save";
import { upload, work } from "../lib/files";
import { search } from "../lib/search";
async function main() {
  const db = new URL(process.env.DATABASE_URL || "");
  assert.equal(db.hostname, "127.0.0.1");
  assert.equal(db.pathname, "/galvano_test");
  assert.equal(process.env.DATA_DIR, ".data-test/pg");
  const org = crypto.randomUUID();
  const u = { org, email: "qa@example.invalid", rs: roles };
  await q("insert into orgs values(?,?)", org, "Испытание");
  for (const x of seed())
    await q(
      "insert into records values(?,?,?,1,?)",
      org,
      x.id,
      x.k,
      JSON.stringify(x),
    );
  const rows = await list(org);
  assert.equal(rows.filter((x) => x.k === "case").length, 12);
  const f = await upload(
    org,
    new File(["Учебный пример. Никелирование."], "sample.txt", {
      type: "text/plain",
    }),
    10,
  );
  assert.equal(
    (await one("select status from jobs where org=? and id=?", org, f.id))
      .status,
    "wait",
  );
  await work(org, f.id);
  const doc = await save(
    u,
    {
      k: "doc",
      id: crypto.randomUUID(),
      v: 0,
      d: {
        file: f.id,
        title: "Учебный пример",
        version: "1",
        section: "1",
        process: "Никелирование",
        status: "Утверждено",
      },
    },
    rows,
  );
  assert.equal((await search(org, [doc], "никелирование"))[0]?.id, doc.id);
  assert.equal((await list(crypto.randomUUID())).length, 0);
  console.log(
    "Проверены PostgreSQL, задание, версии, полнотекстовый и векторный поиск",
  );
}
main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e.name);
    process.exit(1);
  });
