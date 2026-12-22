import { q, one, dir } from "./db";
import { readFile, writeFile } from "node:fs/promises";
import { check } from "./auth";
import sharp from "sharp";
export async function upload(org: string, f: File, limit: number) {
  check(f && f.size > 0 && f.size <= 8 * 1024 * 1024, "Допустимо до 8 МБ");
  const id = crypto.randomUUID();
  let data: Buffer = Buffer.from(await f.arrayBuffer()),
    mime = "";
  if (f.type.startsWith("image/")) {
    const image = sharp(data, { limitInputPixels: 24000000 });
    check(
      ["png", "jpeg", "webp"].includes((await image.metadata()).format || ""),
      "Требуется PNG, JPEG или WebP",
    );
    data = await image
      .rotate()
      .resize(2592, 2592, { fit: "inside", withoutEnlargement: true })
      .jpeg({ quality: 92 })
      .toBuffer();
    mime = "image/jpeg";
  } else if (
    /\.pdf$/i.test(f.name) &&
    data.subarray(0, 5).toString() === "%PDF-"
  )
    mime = "application/pdf";
  else if (
    /\.docx$/i.test(f.name) &&
    data.readUInt32LE() === 0x04034b50 &&
    data.includes(Buffer.from("word/document.xml"))
  ) {
    let size = 0;
    for (let i = 0; i < data.length - 46; i++)
      if (data.readUInt32LE(i) === 0x02014b50)
        size += data.readUInt32LE(i + 24);
    check(size > 0 && size < 32000000, "Слишком большой архив");
    mime =
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  } else if (/\.txt$/i.test(f.name) && !data.includes(0)) {
    new TextDecoder("utf-8", { fatal: true }).decode(data);
    mime = "text/plain";
  }
  check(mime, "Проверьте тип файла");
  check(
    Number(
      (await one("select sum(bytes) as n from files where org=?", org)).n,
    ) +
      data.length <=
      limit * 1048576,
    "Нет места",
  );
  await writeFile(dir + "/" + id, data, { flag: "wx" });
  await q(
    "insert into files values(?,?,?,?,?)",
    org,
    id,
    mime,
    String(data.length),
    "",
  );
  if (mime !== "image/jpeg") {
    await q(
      "insert into jobs(org,id,status,touched) values(?,?,'wait',?)",
      org,
      id,
      new Date().toISOString(),
    );
    if (!process.env.DATABASE_URL) await work(org, id);
  }
  return { id, mime };
}
export async function work(org: string, id: string) {
  if (
    !(await one(
      "update jobs set status='run',attempts=attempts+1,touched=? where org=? and id=? and attempts<3 and (status='wait' or (status='run' and touched<?)) returning id",
      new Date().toISOString(),
      org,
      id,
      new Date(Date.now() - 120000).toISOString(),
    ))
  )
    return;
  try {
    const f = await one("select * from files where org=? and id=?", org, id);
    check(f);
    const data = await readFile(dir + "/" + id);
    let content = "";
    if (f.mime === "application/pdf") {
      const { PDFParse } = await import("pdf-parse");
      const pdf = new PDFParse({ data });
      try {
        content = (await pdf.getText()).pages.map((p) => p.text).join("\f");
      } finally {
        await pdf.destroy();
      }
    } else if (f.mime === "text/plain") content = data.toString("utf8");
    else
      content = (
        await (await import("mammoth")).extractRawText({ buffer: data })
      ).value;
    await q(
      "update files set content=? where org=? and id=?",
      content.replaceAll("\0", "").slice(0, 500000),
      org,
      id,
    );
    await q("update jobs set status='done' where org=? and id=?", org, id);
  } catch {
    await q(
      "update jobs set status=case when attempts>=3 then 'error' else 'wait' end where org=? and id=?",
      org,
      id,
    );
  }
}
