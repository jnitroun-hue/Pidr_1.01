const { chromium } = require("../laboratory/node_modules/@playwright/test");
(async () => {
  const browser = await chromium.launch({
    channel: process.platform === "win32" ? "msedge" : undefined,
    headless: true,
  });
  try {
    const page = await browser.newPage({
      viewport: { width: 360, height: 800 },
    });
    page.setDefaultTimeout(45000);
    page.on("pageerror", (e) => console.log(e.message.slice(0, 200)));

    await page.route("**/*", (route) => {
      const url = new URL(route.request().url());
      if (url.hostname !== "127.0.0.1") return route.abort();
      if (url.port === "3001" && url.pathname.startsWith("/api/"))
        return route.fulfill({
          json:
            url.pathname === "/api/user/me"
              ? {
                  success: true,
                  user: {
                    id: 12345,
                    firstName: "Пример",
                    username: "demo",
                    coins: 0,
                  },
                }
              : { success: false },
        });
      return route.continue();
    });
    await page.goto("http://127.0.0.1:3001/profile", {
      timeout: 150000,
      waitUntil: "domcontentloaded",
    });
    const lab = page.getByRole("button", { name: "ЛАБОРАТОРИЯ", exact: true });
    await lab.waitFor();
    await lab.evaluate((el) => el.scrollIntoView({ block: "center" }));
    await lab.click({ trial: true });
    await page.waitForTimeout(800);
    await page.addStyleTag({
      content: "nextjs-portal{display:none!important}",
    });
    await lab.evaluate((el) => el.scrollIntoView({ block: "center" }));
    await page.mouse.move(8, 8);
    await page.waitForTimeout(3000);
    const b = await lab.boundingBox(),
      s = await page
        .getByRole("button", { name: "СЛОТЫ", exact: true })
        .boundingBox();

    if (b.x <= s.x || Math.abs(b.y - s.y) > 1 || b.x + b.width > 360)
      throw Error("Неверное положение кнопки");
    await page.screenshot({ path: "laboratory/docs/pidr-profile.png" });
    await lab.click();
    const f = page.frameLocator('iframe[title="Лаборатория Galvano AI"]');
    await f.getByText("Открыть демо", { exact: true }).click();
    await f.getByRole("button", { name: "Все ванны", exact: true }).click();
    await f.getByLabel("Направление покрытия").selectOption("Анодирование");
    await f.locator(".tank").nth(5).waitFor();
    if ((await f.locator(".tank").count()) !== 6)
      throw Error("Проверьте ванны анодирования");
    await page.screenshot({ path: "laboratory/docs/pidr-laboratory.png" });
    await f
      .locator(".tank")
      .first()
      .getByRole("button", { name: "Внести анализ" })
      .click();
    await f.getByLabel("Значение", { exact: true }).fill("1,23");
    let prompted = false;
    page.once("dialog", async (d) => {
      prompted = true;
      await d.dismiss();
    });
    await page.getByText("В профиль", { exact: true }).click();
    await page.waitForTimeout(550);
    if (!prompted || !page.url().endsWith("/laboratory"))
      throw Error("Нет защиты несохранённого анализа");
    page.once("dialog", (d) => d.accept());
    await page.evaluate(() =>
      window.dispatchEvent(
        new CustomEvent("pidr:back-request", { cancelable: true }),
      ),
    );
    await lab.waitFor();
    console.log("Возврат в профиль", page.url());
  } catch (e) {
    console.log(String(e).slice(0, 500));
    const p = browser.contexts()[0]?.pages()[0];
    if (p)
      console.log(
        (await p.locator("body").innerText({ timeout: 3000 })).slice(0, 660),
      );
    process.exitCode = 1;
  } finally {
    await browser.close();
  }
})();
