import { Row, active } from "./core";
import { q } from "./db";
const concepts = [
  /точк|точеч|питтинг|порис/,
  /раковин|углублен/,
  /пятн|потемн|цвет/,
  /шерох|неровн|бугрист/,
  /отсло|адгези|сцеплен/,
  /вздут|пузыр/,
  /полос|развод/,
  /матов|блеск/,
  /непокры|пропуск/,
  /температур|нагрев|охлажд/,
  /кислотност|ph/,
  /анализ|измерен|замер/,
  /подвес|креплен/,
  /фильтр|очистк/,
  /никел/,
  /цинк/,
];
export function vector(s: string) {
  return concepts.map((re) => Number(re.test(s.toLowerCase())));
}
export function localMatch(s: string, query: string) {
  const body = s.toLowerCase().replaceAll("ё", "е");
  return query
    .toLowerCase()
    .replaceAll("ё", "е")
    .trim()
    .split(/\s+/)
    .every((w) =>
      body.includes(
        w.length > 5
          ? w.replace(
              /(ами|ями|ого|ая|ия|ий|ов|ах|ые|ой|ам|ом|а|и|ы|у|е|я)$/,
              "",
            )
          : w,
      ),
    );
}
export async function search(org: string, rows: Row[], query: string) {
  const docs = rows.filter(
    (x) =>
      ["doc", "article"].includes(x.k) &&
      active(x) &&
      x.d.status === "Утверждено",
  );
  const hits = new Set<string>();
  if (process.env.DATABASE_URL) {
    for (const x of await q(
      "select id,v from records where org=? and k in ('doc','article') and to_tsvector('russian',body) @@ plainto_tsquery('russian',?)",
      org,
      query,
    ))
      if (docs.some((d) => d.id === x.id && d.v === Number(x.v)))
        hits.add(x.id);
    const v = vector(query);
    if (process.env.PGVECTOR === "1" && v.includes(1)) {
      const candidates = docs
        .map((x) => ({
          id: x.id,
          vec: JSON.stringify(vector(Object.values(x.d).join(" "))),
        }))
        .filter((x) => x.vec.includes("1"));
      for (const x of await q(
        "select id from jsonb_to_recordset(cast(? as jsonb)) as c(id text,vec text) where (vec::vector <=> cast(? as vector))<0.7 order by vec::vector <=> cast(? as vector)",
        JSON.stringify(candidates),
        JSON.stringify(v),
        JSON.stringify(v),
      ))
        hits.add(x.id);
    }
  }
  for (const d of docs)
    if (localMatch(Object.values(d.d).join(" "), query)) hits.add(d.id);
  return [...hits].map((id) => docs.find((x) => x.id === id)!);
}
