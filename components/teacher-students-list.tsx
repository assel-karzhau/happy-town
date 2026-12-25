"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronRight, Search } from "lucide-react";
import { useI18n } from "./i18n-provider";
import { teacherMessage, type TeacherMessage } from "../lib/i18n/teacher";
import type { getTeacherStudents } from "../lib/repositories/teacher-pages.repository";

const homeworkLabel: Record<string, TeacherMessage> = { ASSIGNED: "Задано", COMPLETED: "Выполнено", PARTIALLY_COMPLETED: "Частично выполнено", NOT_COMPLETED: "Не выполнено", CHECKED: "Проверено" };
const percent = (value: number | null) => value === null ? "—" : `${value}%`;
const initials = (name: string) => name.split(" ").map(part => part[0]).slice(0, 2).join("");

export function TeacherStudentsList({ data }: { data: Awaited<ReturnType<typeof getTeacherStudents>> }) {
  const { locale } = useI18n();
  const t = (key: TeacherMessage) => teacherMessage(locale, key);
  const [query, setQuery] = useState("");
  const [groupId, setGroupId] = useState("");
  const groups = [...new Map(data.map(item => [item.groupId, item.group])).entries()];
  const students = data.filter(item => (!groupId || item.groupId === groupId) && item.name.toLowerCase().includes(query.trim().toLowerCase()));
  return <>
    <div className="page-toolbar">
      <label className="search"><Search size={16} /><input value={query} onChange={event => setQuery(event.target.value)} placeholder={t("Поиск учеников")} aria-label={t("Поиск учеников")} /></label>
      <select aria-label={t("Группа")} value={groupId} onChange={event => setGroupId(event.target.value)}><option value="">{t("Все группы")}</option>{groups.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select>
    </div>
    {!students.length && <p className="muted">{t("Никого не найдено.")}</p>}
    <div className="student-table">
      <div className="student-table-head"><span>{t("Ученик")}</span><span>{t("Группа")}</span><span>{t("Посещаемость")}</span><span>{t("Последний тест")}</span><span>{t("Домашняя работа")}</span><span>{t("Отзыв")}</span><span /></div>
      {students.map(student => <div className="student-table-row" key={student.id}><div><span className="avatar">{initials(student.name)}</span><b>{student.name}</b></div><span>{student.group}</span><strong>{percent(student.attendancePercent)}</strong><strong>{percent(student.lastTest)}</strong><span>{student.homeworkStatus && homeworkLabel[student.homeworkStatus] ? t(homeworkLabel[student.homeworkStatus]) : "—"}</span><span>{student.lastReview ?? "—"}</span><Link href={`/teacher/students/${student.id}`} aria-label={student.name}><ChevronRight /></Link></div>)}
    </div>
    <div className="teacher-student-grid">{students.map(student => <Link href={`/teacher/students/${student.id}`} key={student.id}><article className="teacher-student-card"><div className="student-card-main"><span className="avatar teacher-avatar">{initials(student.name)}</span><div><h3>{student.name}</h3><p>{student.group} · {student.level}</p></div></div><dl><div><dt>{t("Посещаемость")}</dt><dd>{percent(student.attendancePercent)}</dd></div><div><dt>{t("Последний тест")}</dt><dd>{percent(student.lastTest)}</dd></div></dl></article></Link>)}</div>
  </>;
}
