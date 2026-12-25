import Link from "next/link";
import { LIST_PAGE } from "../lib/http/list-limit";
import { getTeacherMessages } from "../lib/i18n/server";

export async function ShowMore({ limit }: { limit: number }) {
  const { t } = await getTeacherMessages();
  return <div className="show-more"><Link className="btn secondary" href={`?limit=${limit + LIST_PAGE * 2}`} scroll={false}>{t("Показать ещё")}</Link></div>;
}
