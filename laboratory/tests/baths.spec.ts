import { test, expect } from "@playwright/test";
test("Все ванны · методички, два объёма и анализ без утверждённой нормы", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.request.post("/api", {
    headers: { "x-galvano": "1" },
    data: { op: "demo", role: "Все роли", org: "demo1" },
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Все ванны", exact: true }).click();
  await expect(page.locator(".guide-row")).toHaveCount(15);
  await expect(page.locator(".tank").filter({ hasText: "ДЕМО-" })).toHaveCount(
    15,
  );
  const filter = page.getByLabel("Направление покрытия");
  await filter.selectOption("Анодирование");
  await expect(page.locator(".tank")).toHaveCount(6);
  await expect(
    page.locator(".tank").filter({ hasText: "Вместимость 80 л" }),
  ).toHaveCount(2);
  await expect(
    page.locator(".tank").filter({ hasText: "Вместимость 40 л" }),
  ).toHaveCount(4);
  await filter.selectOption("Никелирование");
  await expect(
    page.locator(".tank").filter({ hasText: "Вместимость 40 л" }),
  ).toHaveCount(2);
  await expect(
    page.locator(".tank").filter({ hasText: "Вместимость 8 л" }),
  ).toHaveCount(0);
  await filter.selectOption("Золочение");
  await expect(
    page.locator(".tank").filter({ hasText: "Вместимость 8 л" }),
  ).toHaveCount(3);
  await filter.selectOption("");
  await expect(
    page.locator(".tank").filter({ hasText: "ДЕМО-АН-01" }),
  ).toContainText("80 л");
  await expect(
    page.locator(".tank").filter({ hasText: "ДЕМО-ЗЛ-01" }),
  ).toContainText("8 л");
  const sn = page
    .locator(".guide-row")
    .filter({ hasText: "Олово-висмут" })
    .first();
  await sn.locator("summary").first().click();
  await expect(sn).toContainText("18 л");
  await expect(sn).toContainText("карта 51");
  await expect(page.locator(".guide-row").first()).toContainText("60 л");
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(360);
  await page.locator("#bath-guides").screenshot({
    path: "docs/bath-guides.png",
    style: "nav{display:none!important}",
  });
  await sn.getByText("Создать паспорт по шаблону").click();
  await expect(page.getByLabel("Вместимость ванны, л")).toHaveValue("20");
  await expect(page.getByLabel("Рабочий объём, л")).toHaveValue("18");
  await page
    .getByRole("combobox", { name: "Линия", exact: true })
    .selectOption("l1");
  await page.getByRole("button", { name: "Сохранить", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Сохранено");
  await page
    .getByRole("navigation")
    .getByRole("button", { name: "Главная", exact: true })
    .click();
  await page.getByRole("button", { name: "Все ванны", exact: true }).click();
  const tank = page
    .locator(".tank")
    .filter({ hasText: "ОВ-01", hasNotText: "ДЕМО-" })
    .first();
  await tank.getByRole("combobox").selectOption("Олово (Sn²⁺)");
  await tank.getByText("Внести анализ").click();
  await expect(page.getByLabel("Единица", { exact: true })).toHaveValue("г/л");
  await page.getByLabel("Значение", { exact: true }).fill("1,23");
  await page.getByLabel("Метод", { exact: true }).fill("Тестовая методика");
  await page.getByLabel("Источник", { exact: true }).fill("Учебный пример");
  await page.getByRole("button", { name: "Сохранить", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Сохранено");
  await page
    .getByRole("navigation")
    .getByRole("button", { name: "Главная", exact: true })
    .click();
  await page.getByRole("button", { name: "Все ванны", exact: true }).click();
  await expect(tank).toContainText("1,23 г/л");
  await expect(tank).toContainText("Нет норматива");
});
test("Утверждённая методика, ограничение объёма и отзыв редакции", async ({
  page,
}) => {
  const http = page.request,
    org = "demo2",
    headers = { "x-galvano": "1", "x-org": org };
  const post = (data: object) =>
    http.post("/api", { headers, data: { org, ...data } });
  await post({ op: "demo", role: "Все роли" });
  const { rows } = await (await http.get("/api")).json();
  const tank = rows.find(
    (x: { d: { code: string } }) => x.d.code === "ДЕМО-Н-01",
  );
  const save = (row: object) => post({ op: "save", row });
  expect(
    (await save({ ...tank, d: { ...tank.d, fillVolume: "61" } })).ok(),
  ).toBe(false);
  const file = await (
    await http.post("/api", {
      headers,
      multipart: {
        file: {
          name: "study.txt",
          mimeType: "text/plain",
          buffer: Buffer.from("Учебная проверка отзыва редакции"),
        },
      },
    })
  ).json();
  await post({ op: "job", id: file.id });
  const doc = {
    id: crypto.randomUUID(),
    k: "doc",
    v: 0,
    d: {
      file: file.id,
      title: "Проверка редакции",
      version: "А",
      section: "1",
      process: "Никелирование",
      status: "Утверждено",
    },
  };
  expect((await save(doc)).ok()).toBe(true);
  expect(
    (await save({ ...tank, d: { ...tank.d, correction: doc.id } })).ok(),
  ).toBe(true);
  const norm = {
    id: crypto.randomUUID(),
    k: "norm",
    v: 0,
    d: {
      bath: tank.id,
      param: "pH",
      unit: "ед. pH",
      time: "2020-01-01T00:00:00.000Z",
      min: "1",
      max: "2",
      doc: doc.id,
    },
  };
  expect((await save(norm)).ok()).toBe(true);
  await page.goto("/#all-baths");
  const selected = page.locator(".tank").filter({ hasText: "ДЕМО-Н-01" });
  await expect(selected).toContainText("Рабочий диапазон 1–2");
  await expect(selected).toContainText(
    "Инструкция по корректировке · Проверка редакции",
  );
  expect(
    (await save({ ...doc, v: 1, d: { ...doc.d, status: "Отозвано" } })).ok(),
  ).toBe(true);
  await page.reload();
  await expect(selected).toContainText("Нет действующего норматива");
  await expect(selected).toContainText("не привязана");
  await expect(selected).not.toContainText("Проверка редакции");
});
test("Оператор читает методички без изменения нормативов", async ({ page }) => {
  await page.request.post("/api", {
    headers: { "x-galvano": "1" },
    data: { op: "demo", role: "Оператор", org: "demo2" },
  });
  await page.goto("/#all-baths");
  await expect(page.locator(".tank").first()).toBeVisible();
  await expect(
    page.locator(".bath-board").getByRole("button", {
      name: /Задать норматив|Внести анализ|Создать паспорт/,
    }),
  ).toHaveCount(0);
  await expect(page.locator("#bath-guides a").first()).toHaveAttribute(
    "href",
    /protect.gost.ru/,
  );
});
