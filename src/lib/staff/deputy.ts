// Заступники (вимога PM 07, AC-STAFF-09, -10, -14, -19; D9 openspec/changes/impl-staff-management/design.md). Право й
// правила — у базі (private.assign_deputy, private.acting_manager_ids); тут — стан призначення словом і тексти.

import { isCalendarDate } from "@/lib/leave/time";

export const DEPUTY_MESSAGES = {
  // AC-STAFF-19
  none: "No deputies assigned",
  // Розробник (D9) — ті самі тексти, що в базі.
  noDates: "Choose the dates of the deputy assignment",
  noManager: "Choose the absent manager",
  noDeputy: "Choose the deputy",
} as const;

export type DeputyState = "current" | "upcoming" | "ended";

/** Права заступника діють, поки сьогодні (Київ) у межах періоду, обидві дати включно (уточнення 2026-11-24). */
export function deputyState(start: string, end: string, today: string): DeputyState {
  if (today < start) return "upcoming";
  if (today > end) return "ended";
  return "current";
}

export const DEPUTY_STATE_LABELS: Record<DeputyState, string> = {
  current: "Current",
  upcoming: "Upcoming",
  ended: "Ended",
};

const STATE_ORDER: Record<DeputyState, number> = { current: 0, upcoming: 1, ended: 2 };

/**
 * Порядок списку: спершу чинні, далі майбутні, завершені — останніми; усередині стану — новіші за початком періоду
 * вище (як досі весь список). Чинні й майбутні — те, з чим адміністратор працює, завершені — історія.
 */
export function sortDeputies<T extends { start_date: string; end_date: string }>(rows: readonly T[], today: string): T[] {
  return [...rows].sort((a, b) => {
    const byState = STATE_ORDER[deputyState(a.start_date, a.end_date, today)] - STATE_ORDER[deputyState(b.start_date, b.end_date, today)];
    return byState || b.start_date.localeCompare(a.start_date);
  });
}

export type DeputyField = "manager" | "deputy" | "period";

/** Тексти бази (private.assign_deputy), що стосуються одного поля форми: решта (перетин, право) — над полями. */
const FIELD_OF_MESSAGE: Record<string, DeputyField> = {
  [DEPUTY_MESSAGES.noManager]: "manager",
  "Choose a manager of at least one position": "manager",
  [DEPUTY_MESSAGES.noDeputy]: "deputy",
  "A manager can't be their own deputy": "deputy",
  "A deputy must be a manager": "deputy",
  [DEPUTY_MESSAGES.noDates]: "period",
  "The end date must be on or after the start date": "period",
};

/** Поле, під яким показати помилку, або null — помилка всієї дії (Alert над полями, DESIGN.md розділ 6). */
export function deputyField(message: string): DeputyField | null {
  return FIELD_OF_MESSAGE[message] ?? null;
}

/**
 * Кінець періоду з поля форми: відсутнє чи порожнє поле — одноденне призначення (день початку); будь-що інше, що не є
 * датою календаря (зокрема файл), — null, і дія відповідає «noDates», а не тихо зберігає один день.
 */
export function deputyEnd(start: string | null, raw: FormDataEntryValue | null): string | null {
  if (raw === null || raw === "") return start;
  return typeof raw === "string" && isCalendarDate(raw) ? raw : null;
}
