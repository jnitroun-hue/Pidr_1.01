import { writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { q } from "./lib/db";
import { work } from "./lib/files";
async function loop() {
  try {
    for (const j of await q(
      "select * from jobs where status='wait' or (status='run' and touched<?) limit 5",
      new Date(Date.now() - 120000).toISOString(),
    ))
      await work(j.org, j.id);
    await writeFile(join(tmpdir(), "worker-ready"), "ok");
  } catch {
    console.error("Ошибка очереди");
  } finally {
    setTimeout(loop, 2000);
  }
}
void loop();
