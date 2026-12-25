"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, ListChecks, Loader2, X } from "lucide-react";
import { useI18n } from "./i18n-provider";
import { useEscape } from "./use-escape";
import { teacherMessage, type TeacherMessage } from "../lib/i18n/teacher";
import { apiErrorMessage } from "../lib/i18n/api-errors";

type Row = { studentId: string; name: string; value: string };
type Props =
  | { kind: "test"; recordId: string; title: string; maxScore: number; rows: Row[] }
  | { kind: "homework" | "word"; recordId: string; title: string; rows: Row[] };

const options: Record<"homework" | "word", Array<[string, TeacherMessage]>> = {
  homework: [["ASSIGNED", "Задано"], ["COMPLETED", "Выполнено"], ["PARTIALLY_COMPLETED", "Частично выполнено"], ["NOT_COMPLETED", "Не выполнено"], ["CHECKED", "Проверено"]],
  word: [["NEW", "Новое"], ["LEARNING", "Изучает"], ["NEEDS_REVIEW", "Нужно повторить"], ["MASTERED", "Освоено"], ["CONFIDENT", "Уверенно использует"]],
};
const titles: Record<Props["kind"], TeacherMessage> = { test: "Результаты", homework: "Статусы учеников", word: "Прогресс по слову" };

/** Per-student results of a test, homework statuses or word progress. */
export function TeacherEntries(props: Props) {
  const { locale } = useI18n();
  const t = (key: TeacherMessage) => teacherMessage(locale, key);
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEscape(() => setOpen(false));

  function show() {
    setValues(Object.fromEntries(props.rows.map(row => [row.studentId, row.value])));
    setMessage("");
    setOpen(true);
  }

  async function send(studentId: string, value: string) {
    const [action, data] = props.kind === "test"
      ? ["saveTestResult", { testId: props.recordId, studentId, score: Number(value), maxScore: props.maxScore }]
      : props.kind === "homework"
        ? ["saveHomeworkStatus", { homeworkId: props.recordId, studentId, status: value }]
        : ["saveWordProgress", { wordId: props.recordId, studentId, status: value }];
    const response = await fetch("/api/teacher/actions", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action, data }) });
    const result = await response.json();
    if (!response.ok) throw new Error(apiErrorMessage(locale, result, t("Не удалось сохранить")));
  }

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      for (const row of props.rows) {
        const value = values[row.studentId];
        if (value !== "" && value !== row.value) await send(row.studentId, value);
      }
      setOpen(false);
      setMessage(t("Сохранено"));
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : t("Не удалось сохранить"));
    } finally {
      setBusy(false);
    }
  }

  return <div className="teacher-entries">
    <button type="button" className="btn secondary" onClick={show}><ListChecks size={16} />{t(titles[props.kind])}</button>
    {open && <div className="dialog-layer">
      <form className="record-edit-dialog section-card entries-dialog" onSubmit={save} role="dialog" aria-modal="true" aria-label={props.title}>
        <header><div><span className="eyebrow">{t(titles[props.kind])}</span><h2>{props.title}</h2></div><button className="icon-btn" type="button" aria-label={t("Закрыть")} onClick={() => setOpen(false)}><X size={18} /></button></header>
        <div className="entries-list">
          {!props.rows.length && <p className="muted">{t("В этой группе пока нет учеников.")}</p>}
          {props.rows.map(row => <label key={row.studentId}><span>{row.name}</span>
            {props.kind === "test"
              ? <input type="number" min="0" max={props.maxScore} step="0.5" value={values[row.studentId] ?? ""} onChange={event => setValues(previous => ({ ...previous, [row.studentId]: event.target.value }))} />
              : <select value={values[row.studentId] ?? ""} onChange={event => setValues(previous => ({ ...previous, [row.studentId]: event.target.value }))}>{options[props.kind].map(([value, label]) => <option key={value} value={value}>{t(label)}</option>)}</select>}
          </label>)}
        </div>
        {message && <p role="alert">{message}</p>}
        <footer><button className="btn secondary" type="button" onClick={() => setOpen(false)} disabled={busy}>{t("Отмена")}</button><button className="btn" disabled={busy || !props.rows.length}>{busy ? <Loader2 className="spin" /> : <Check size={17} />}{t("Сохранить")}</button></footer>
      </form>
    </div>}
    {!open && message && <span className="record-action-message" role="status">{message}</span>}
  </div>;
}
