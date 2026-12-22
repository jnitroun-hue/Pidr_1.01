// Разрешаем только один явно выбранный сайт игры. По умолчанию встраивание выключено.
const configured = process.env.PIDR_ORIGIN?.trim();
const parent = configured ? new URL(configured) : null;
if (
  parent &&
  (configured !== parent.origin ||
    (parent.protocol !== "https:" &&
      !(
        process.env.NODE_ENV === "development" &&
        parent.protocol === "http:" &&
        ["127.0.0.1", "localhost"].includes(parent.hostname)
      )))
) {
  throw new Error(
    "PIDR_ORIGIN должен содержать только HTTPS-адрес игры без пути",
  );
}
export default {
  env: { NEXT_PUBLIC_PIDR_ORIGIN: parent?.origin || "" },
  distDir: process.env.NEXT_DIST === ".next-test" ? ".next-test" : ".next",
  serverExternalPackages: ["pg", "mammoth", "pdf-parse", "sharp", "nodemailer"],
  devIndicators: false,
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          {
            key: "Content-Security-Policy",
            value: `frame-ancestors 'self' https://web.telegram.org${parent ? " " + parent.origin : ""}; object-src 'none'; base-uri 'self'`,
          },
          { key: "Referrer-Policy", value: "no-referrer" },
        ],
      },
    ];
  },
};
