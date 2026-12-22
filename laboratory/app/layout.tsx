import { ru } from "./ru";
import "./style.css";
export const metadata = {
  title: ru.GalvanoAIКонтрольПокрытий,
  manifest: "/manifest.webmanifest",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru">
      <body>{children}</body>
    </html>
  );
}
