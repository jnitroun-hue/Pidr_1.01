/** Адрес задаётся владельцем при сборке, никогда не читается из ссылки игрока. */
function laboratoryOrigin() {
  const configured = process.env.NEXT_PUBLIC_GALVANO_URL?.trim();
  if (!configured) return "";
  try {
    const url = new URL(configured);
    const local =
      process.env.NODE_ENV === "development" &&
      url.protocol === "http:" &&
      ["localhost", "127.0.0.1"].includes(url.hostname);
    if (
      (!local && url.protocol !== "https:") ||
      url.username ||
      url.password ||
      url.pathname !== "/" ||
      url.search ||
      url.hash
    )
      return "";
    return url.origin;
  } catch {
    return "";
  }
}
export const labOrigin = laboratoryOrigin();
