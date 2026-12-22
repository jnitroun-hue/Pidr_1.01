import { test, expect } from "@playwright/test";
test("Внешний атлас на телефоне и создание черновика", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.request.post("/api", {
    headers: { "x-galvano": "1" },
    data: { op: "demo", role: "Все роли", org: "demo1" },
  });
  await page.goto("/#article");
  await expect(page.locator(".tiles details")).toHaveCount(24);
  const images = page.locator(".tiles img");
  await expect(images).toHaveCount(24);
  for (const image of await images.all()) {
    await image.scrollIntoViewIfNeeded();
    await expect
      .poll(() => image.evaluate((el) => (el as HTMLImageElement).naturalWidth))
      .toBeGreaterThan(0);
  }
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.locator(".atlas").screenshot({
    path: "docs/atlas-overview.png",
    style: "nav{display:none!important}",
  });
  await page.setViewportSize({ width: 360, height: 800 });
  const filter = page.getByLabel("Все покрытия", { exact: true });
  await filter.selectOption("Олово-висмут");
  const base = page.getByLabel("Все материалы основы");
  await base.selectOption("Латунь");
  await expect(page.locator(".tiles summary")).toContainText("на латуни");
  await filter.selectOption("Анодирование");
  await base.selectOption("Алюминий");
  await page
    .getByLabel("Все варианты обработки")
    .selectOption("Чёрный краситель");
  await expect(page.locator(".tiles summary")).toContainText(
    "чёрного окрашивания",
  );
  await filter.selectOption("Цинкование");
  await expect(page.locator(".tiles details")).toHaveCount(3);
  const search = page.getByPlaceholder("Поиск по признаку или причине");
  await search.fill("бугорки");
  await page.locator(".tiles summary").click();
  await expect(
    page.locator('.tiles a[href="https://doi.org/10.3390/met12040621"]'),
  ).toBeVisible();
  await page.getByRole("button", { name: "Увеличить снимок" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByText("Размер 100 %").click();
  await expect
    .poll(() =>
      dialog.locator(".pan").evaluate((el) => el.scrollWidth > el.clientWidth),
    )
    .toBe(true);
  await dialog.getByText("Закрыть снимок").click();
  await expect(dialog).toHaveCount(0);
  await filter.selectOption("");
  await search.fill("пригар по кромке");
  await expect(page.locator(".tiles details")).toHaveCount(1);
  await page.getByText("Пригар по кромке", { exact: true }).click();
  await expect(
    page.getByText("Возможные причины", { exact: true }),
  ).toBeVisible();
  await expect(page.getByText("CC BY 4.0", { exact: true })).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(360);
  await page.locator(".atlas").screenshot({
    path: "docs/atlas.png",
    style: "nav{display:none!important}",
  });
  await page.getByText("Создать черновик статьи", { exact: true }).click();
  await expect(page.getByLabel("Название", { exact: true })).toHaveValue(
    "Пригар по кромке",
  );
  await expect(
    page.getByRole("combobox", { name: "Статус", exact: true }),
  ).toHaveValue("Черновик");
});
test("Материал основы и вариант обработки в карточке оператора", async ({
  page,
}) => {
  await page.request.post("/api", {
    headers: { "x-galvano": "1" },
    data: { op: "demo", role: "Оператор", org: "demo1" },
  });
  await page.goto("/");
  await page.getByText("Зафиксировать брак", { exact: true }).click();
  await page
    .getByLabel("Название", { exact: true })
    .fill("Контрольный образец");
  await page.getByRole("button", { name: "Пятна", exact: true }).click();
  const details = page.getByText("Детали партии и процесса", { exact: true });
  await details.click();
  const process = page.getByRole("combobox", { name: "Процесс", exact: true });
  await process.selectOption("Анодирование");
  const variant = page.getByRole("combobox", {
    name: "Вариант обработки",
    exact: true,
  });
  await variant.selectOption("Чёрный краситель");
  const material = page.getByLabel("Материал основы", { exact: true });
  await material.fill("Д16Т");
  await expect(page.locator(".tiles summary")).toContainText(
    "чёрного окрашивания",
  );
  await expect(page.getByRole("status")).toContainText("Сохранено");
  await page.reload();
  await details.click();
  await expect(variant).toHaveValue("Чёрный краситель");
  await expect(material).toHaveValue("Д16Т");
  await process.selectOption("Олово-висмут");
  await material.fill("Латунь");
  await expect(page.locator(".tiles summary")).toContainText("на латуни");
  await expect(page.getByRole("status")).toContainText("Сохранено");
});
test("Кадр с эмулятора видеоустройства до и после сохранения", async ({
  page,
}) => {
  await page.request.post("/api", {
    headers: { "x-galvano": "1" },
    data: { op: "demo", role: "Оператор", org: "demo1" },
  });
  await page.goto("/");
  await page.getByText("Зафиксировать брак", { exact: true }).click();
  // Детерминированный видеопоток для проверки захвата без драйвера устройства.
  await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 1280;
    canvas.height = 720;
    const ctx = canvas.getContext("2d")!;
    const stream = canvas.captureStream(10);
    const timer = setInterval(() => {
      ctx.fillStyle = "#778899";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = "#172c35";
      ctx.fillRect(300, 220, 80, 40);
      if (!stream.active) clearInterval(timer);
    }, 100);
    navigator.mediaDevices.getUserMedia = async () => stream;
  });
  await page.getByRole("button", { name: "Микроскоп", exact: true }).click();
  await expect(page.getByRole("button", { name: "Снять кадр" })).toBeEnabled();
  await page.evaluate(() => {
    Object.assign(window, {
      testStream: document.querySelector("video")?.srcObject,
    });
  });
  await page.getByRole("button", { name: "Снять кадр" }).click();
  await expect(page.locator("canvas")).toBeVisible();
  expect(
    await page.evaluate(
      () =>
        (window as unknown as { testStream: MediaStream }).testStream.active,
    ),
  ).toBe(false);
  await page.getByRole("button", { name: "Прикрепить", exact: true }).click();
  await expect(
    page.getByRole("img", { name: "Микроскоп" }).first(),
  ).toBeVisible();
  await expect(page.getByRole("status")).toContainText("Сохранено");
  await page.reload();
  await expect(
    page.getByRole("img", { name: "Микроскоп" }).first(),
  ).toBeVisible();
});
test("Telegram WebView с имитацией SDK", async ({ page }) => {
  await page.route("https://telegram.org/js/**", (route) =>
    route.fulfill({
      contentType: "text/javascript",
      body: 'window.Telegram={WebApp:{initData:"demo",colorScheme:"dark",ready(){document.body.dataset.ready="yes"},expand(){document.body.dataset.expanded="yes"},isVersionAtLeast(){return false}}}',
    }),
  );
  await page.goto("/telegram");
  await expect(page.locator("body")).toHaveAttribute("data-ready", "yes");
  await expect(page.locator("body")).toHaveAttribute("data-expanded", "yes");
  await expect(
    page.getByText("Войти через Telegram", { exact: true }),
  ).toBeVisible();
  await page.getByText("Открыть демо", { exact: true }).click();
  await expect(page.locator("h1")).toHaveText("Обзор цеха");
  await expect(page.locator(".app")).toHaveClass(/dark/);
});
