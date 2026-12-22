const { TELEGRAM_BOT_TOKEN: token, APP_URL: origin } = process.env;
async function api(method, body) {
  const res = await fetch(
    "https://api.telegram.org/bot" + token + "/" + method,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15000),
    },
  );
  const json = await res.json();
  if (!res.ok || !json.ok) throw Error();
  return json.result;
}
try {
  if (
    !token ||
    !origin ||
    new URL(origin).protocol !== "https:" ||
    new URL(origin).origin !== origin
  )
    throw Error();
  const url = origin + "/telegram";
  const bot = await api("getMe", {});
  const before = await api("getChatMenuButton", {});
  console.log(
    "Бот @" + bot.username + " · " + url + " · текущее меню " + before.type,
  );
  if (process.argv[2] === "--apply") {
    if (!process.argv[3] || process.argv[3].replace(/^@/, "") !== bot.username)
      throw Error();
    if (
      !(
        await fetch(origin + "/api?health", {
          signal: AbortSignal.timeout(12000),
        })
      ).ok
    )
      throw Error();
    if (!(await fetch(url, { signal: AbortSignal.timeout(12000) })).ok)
      throw Error();
    await api("setChatMenuButton", {
      menu_button: {
        type: "web_app",
        text: "Открыть Galvano",
        web_app: { url },
      },
    });
    if ((await api("getChatMenuButton", {})).web_app?.url !== url)
      throw Error();
    console.log("Меню проверено · https://t.me/" + bot.username);
  }
} catch {
  console.error(
    "Не удалось проверить настройки. Проверьте HTTPS, токен, имя бота и доступ к Telegram.",
  );
  process.exitCode = 1;
}
