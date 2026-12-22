import { spawn } from "node:child_process";
import { resolve } from "node:path";

const children = [];
function launch(cwd, port, env) {
  const child = spawn(
    process.execPath,
    [
      resolve(cwd, "node_modules/next/dist/bin/next"),
      "dev",
      ...(cwd === "laboratory" ? ["--webpack"] : []),
      "-H",
      "127.0.0.1",
      "-p",
      String(port),
    ],
    { cwd, env: { ...process.env, ...env }, stdio: "inherit" },
  );
  children.push(child);
  child.once("exit", (code) => {
    process.exitCode = code || process.exitCode || 0;
    for (const other of children)
      if (child !== other && !other.killed) other.kill();
  });
}
launch("laboratory", 3020, {
  PIDR_ORIGIN: "http://127.0.0.1:3001",
  APP_URL: "http://127.0.0.1:3020",
  DATABASE_URL: "",
  DEMO: "1",
  DATA_DIR: ".data-pidr-demo",
  TELEGRAM_BOT_TOKEN: "",
  OPENAI_API_KEY: "",
  SMTP_URL: "",
});
launch(".", 3001, { NEXT_PUBLIC_GALVANO_URL: "http://127.0.0.1:3020" });
for (const signal of ["SIGINT", "SIGTERM"])
  process.on(signal, () => children.forEach((child) => child.kill()));
