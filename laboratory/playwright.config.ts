import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "tests",
  testMatch: "**/*.spec.ts",
  workers: 1,
  timeout: 120000,
  expect: { timeout: 20000 },
  use: {
    baseURL: "http://127.0.0.1:3100",
    launchOptions: {
      args: [
        "--disable-backgrounding-occluded-windows",
        "--disable-renderer-backgrounding",
        "--disable-background-timer-throttling",
        "--use-fake-device-for-media-stream",
        "--use-fake-ui-for-media-stream",
      ],
    },
    channel: process.platform === "win32" ? "msedge" : undefined,
  },
  webServer: {
    command: "npm run dev -- -p 3100",
    url: "http://127.0.0.1:3100/api?health",
    timeout: 150000,
    env: {
      DATA_DIR: ".data-test/" + Date.now(),
      DATABASE_URL: "",
      NEXT_DIST: ".next-test",
      SMTP_URL: "smtp://127.0.0.1:3102",
      OPENAI_API_KEY: "",
      OPENAI_MODEL: "",
      TELEGRAM_BOT_TOKEN: "local-fixture",
      APP_URL: "http://127.0.0.1:3100",
      DEMO: "1",
    },
  },
});
