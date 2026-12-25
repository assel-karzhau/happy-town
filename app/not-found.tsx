import Link from "next/link";
import { getTeacherMessages } from "../lib/i18n/server";

export default async function NotFound() {
  const { t } = await getTeacherMessages();
  return <main className="not-found-page"><section className="section-card error-state">
    <h1>{t("Страница не найдена")}</h1>
    <p>{t("Возможно, ссылка устарела или у вас нет доступа к этой записи.")}</p>
    <Link className="btn" href="/">{t("На главную")}</Link>
  </section></main>;
}
