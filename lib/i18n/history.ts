import type { Locale } from "./messages";

const titles: Record<string, { ru: string; en: string }> = {
  STUDENT_CREATED: { ru: "Начало обучения", en: "Studies started" },
  PARENT_LINKED: { ru: "Добавлена связь с родителем", en: "Parent linked" },
  PARENT_UNLINKED: { ru: "Изменена связь с родителем", en: "Parent link removed" },
  GROUP_ENROLLED: { ru: "Поступление в группу", en: "Joined a group" },
  GROUP_TRANSFERRED: { ru: "Перевод в другую группу", en: "Moved to another group" },
  GROUP_COMPLETED: { ru: "Завершение группы", en: "Group completed" },
  TEACHER_CHANGED: { ru: "Смена преподавателя", en: "Teacher changed" },
  BOOK_CHANGED: { ru: "Смена учебника", en: "Textbook changed" },
  LEVEL_CHANGED: { ru: "Переход на новый уровень", en: "Moved to a new level" },
  UNIT_COMPLETED: { ru: "Завершение раздела", en: "Unit completed" },
  TEST_COMPLETED: { ru: "Важный тест завершён", en: "Important test completed" },
  REVIEW_PUBLISHED: { ru: "Опубликован ежемесячный отзыв", en: "Monthly review published" },
  STUDENT_ARCHIVED: { ru: "Обучение приостановлено", en: "Studies paused" },
  STUDENT_RESTORED: { ru: "Обучение возобновлено", en: "Studies resumed" },
};

export const historyTitle = (locale: Locale, eventType: string, fallback: string) => titles[eventType]?.[locale] ?? fallback;
