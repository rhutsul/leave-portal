import Link from "next/link";
import { redirect } from "next/navigation";
import { CircleCheck, Plus, TriangleAlert, UserRoundCheck, X } from "lucide-react";
import { groupHistories } from "@/components/record-history";
import { Alert, AlertAction, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { HoursBar } from "@/components/ui/hours-bar";
import { RecordSubstituteNote } from "@/components/ui/substitute-note";
import { LeaveTypeTag } from "@/components/ui/leave-type-tag";
import { PageHeader } from "@/components/ui/page-header";
import { isRecordStatus, StatusBadge } from "@/components/ui/status-badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { daysToHundredths, formatSplit, isLimitedType, overBalanceWarnings } from "@/lib/leave/balance";
import { CALENDAR_MESSAGES, clipBlocks, closureOn, toClosure } from "@/lib/leave/calendar";
import { CancellationMarkView } from "@/components/ui/cancellation-mark";
import { cancellationMark, canRequestCancellation } from "@/lib/leave/cancellation";
import { employeeActions } from "@/lib/leave/decision";
import { blocksOnDate } from "@/lib/leave/schedule";
import {
  closedDayName,
  isLeaveType,
  LEAVE_TYPES,
  positionLabel,
  type PositionSchedule,
  type RecordStatus,
} from "@/lib/leave/request";
import {
  formatBlocks,
  formatDateLong,
  formatMonth,
  formatRange,
  isCalendarDate,
  isoWeekday,
  kyivDate,
  TIME_MESSAGES,
  WEEKDAY_SHORT,
} from "@/lib/leave/time";
import { cn } from "@/lib/utils";
import { createClient } from "@/lib/supabase/server";
import { loadOwnPositions } from "./new/load-positions";
import { loadRecordSubstitutes, substituteLookup } from "./load-record-substitutes";
import { RecordActions } from "./record-actions";

const TABS: { id: string; label: string; statuses: RecordStatus[] | null }[] = [
  { id: "all", label: "All", statuses: null },
  { id: "awaiting", label: "Awaiting decision", statuses: ["awaiting"] },
  { id: "returned", label: "Returned for revision", statuses: ["returned"] },
  { id: "approved", label: "Approved", statuses: ["approved"] },
  { id: "closed", label: "Rejected and cancelled", statuses: ["rejected", "cancelled"] },
];

/** "Tue 3" — у таблиці, згрупованій за місяцем (DESIGN.md, розділ 1). */
function dayLabel(date: string) {
  return `${WEEKDAY_SHORT[isoWeekday(date) - 1]} ${Number(date.slice(8))}`;
}

// «My requests» (AC-LEAVE-14): лише власні записи — view public.my_leave_records фільтрує за auth.uid(),
// бо RLS показує менеджеру ще й записи його посад. Список (рішення PM у
// mkozlovskyi-ops/course-staff-management-spec#15), новіші дати згори, групи за місяцем; вкладки фільтрують за
// статусом; тип і статус — завжди словом (#14 там само).
export default async function MyRequestsPage({ searchParams }: PageProps<"/requests">) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/login");

  const { submitted, status, skipped, over, balance, record, cancellation } = await searchParams;
  const openId = openRecordId(record);
  // Щойно попрошене скасування (D9): /requests/<id>/cancel повертає сюди з id запису — повідомлення й спалах рядка.
  const requestedId = openRecordId(cancellation);
  const today = kyivDate(new Date());
  const tab = TABS.find((t) => t.id === status) ?? TABS[0];
  // Дати заявки без робочих годин, які не прийнято (AC-LEAVE-21) — з redirect після подання.
  const skippedDates = typeof skipped === "string" ? skipped.split(",").filter(isCalendarDate) : [];
  // Перевищення залишку на момент подання (AC-BALANCE-08, AC-BALANCE-15, AC-BALANCE-17): "тип:частка:залишок" у сотих.
  const balanceWarnings = typeof over === "string" ? overBalanceWarnings(over) : [];

  const [{ data: rows, error }, positions, closures, cancellations] = await Promise.all([
    supabase
      .from("my_leave_records")
      .select(
        "id, request_id, position_id, date, start_min, end_min, minutes, leave_type, status, position_title, division_name, employee_comment, manager_comment, paid_days, unpaid_days, created_at",
      )
      .order("date", { ascending: false })
      .order("start_min", { ascending: true })
      .order("request_id", { ascending: false }),
    // Розклад дня для смуги годин і форми зміни годин; збій — смуга на всю ширину, форма каже, що розклад не
    // завантажився (години перевірить server action).
    loadOwnPositions(supabase, data.claims.sub).catch((): PositionSchedule[] | null => null),
    // Закриття шкільного календаря: скорочений день обрізає розклад дати (мітка «Whole day», форма зміни годин —
    // AC-CAL-04, AC-CAL-05), а закрита дата з щойно поданої заявки пояснюється текстом AC-CAL-03. Збій — без них.
    supabase
      .from("school_closures")
      .select("id, name, start_date, end_date, closes_at")
      .then(({ data: rows, error: closuresError }) => (closuresError ? [] : (rows ?? []).map(toClosure))),
    loadCancellations(supabase, data.claims.sub),
  ]);
  const blocksOf = (positionId: number, date: string) =>
    clipBlocks(
      blocksOnDate(positions?.find((p) => p.id === positionId)?.blocks ?? [], date),
      closureOn(closures, date),
    );
  // Чому дату не прийнято: закрита школою (AC-CAL-03, AC-CAL-16) чи без робочих годин (AC-LEAVE-21). Без
  // розкладу (не завантажився) closedDayName пояснює лише закриття цілими днями.
  const skippedReason = (date: string) => {
    const closed = closedDayName(positions ?? [], date, closures);
    return closed ? CALENDAR_MESSAGES.closedDay(closed) : TIME_MESSAGES.noWorkingHours;
  };
  const scheduleOf = (positionId: number, date: string) => {
    if (!positions) return { failed: true as const };
    const blocks = blocksOf(positionId, date);
    return { failed: false as const, text: blocks.length ? formatBlocks(blocks) : null };
  };

  const records = (rows ?? []).filter((r) => r.status && isRecordStatus(r.status));
  const count = (statuses: RecordStatus[] | null) =>
    records.filter((r) => !statuses || statuses.includes(r.status as RecordStatus)).length;
  const shown = records.filter((r) => !tab.statuses || tab.statuses.includes(r.status as RecordStatus));
  // Записи щойно поданої заявки (найбільший request_id) після redirect спалахують один раз.
  const newest = submitted === "1" && records.length > 0 ? Math.max(...records.map((r) => r.request_id!)) : null;
  // «Request submitted» — лише поки всі записи щойно поданої заявки чекають рішення: інакше текст уже неправда.
  const justSubmitted = awaitsDecision(records, newest);

  // Історія показаних записів з іменами тих, хто вирішував, одним запитом (public.record_histories, AC-DECIDE-15):
  // profiles за RLS показує лише власний профіль. Збій — повідомлення в деталях запису, а не порожня історія.
  const historyResult =
    shown.length > 0
      ? await supabase.rpc("record_histories", { p_record_ids: shown.map((r) => r.id!) })
      : { data: [], error: null };
  const histories = historyResult.error ? null : groupHistories(historyResult.data ?? []);
  // Заміна й позначка підвищення показаних записів (AC-SUBST-02, AC-SUBST-03, AC-SUBST-08); збій — без рядка заміни.
  const substituteOf = substituteLookup(await loadRecordSubstitutes(supabase, shown.map((r) => r.id!)));

  const months = new Map<string, typeof shown>();
  for (const r of shown) {
    const month = r.date!.slice(0, 7);
    months.set(month, [...(months.get(month) ?? []), r]);
  }

  const newRequest = (
    <Link href="/requests/new" className={buttonVariants()}>
      <Plus />
      New request
    </Link>
  );
  // «My substitutions» — частина розділу «My requests» (окремого пункту меню немає, DESIGN.md `AppNav`): лише в шапці,
  // порожній стан лишає одну дію.
  const headerActions = (
    <>
      <Link href="/substitutions" className={buttonVariants({ variant: "outline" })}>
        <UserRoundCheck />
        My substitutions
      </Link>
      {newRequest}
    </>
  );

  return (
    <>
      <PageHeader
        title="My requests"
        description="Each record is one position on one date. Your managers decide on each record separately."
        actions={headerActions}
      />

      {justSubmitted && (
        <Alert variant="info" role="status">
          <CircleCheck />
          <AlertTitle>Request submitted</AlertTitle>
          <AlertDescription>
            Each record is now awaiting a decision.
            {skippedDates.map((d) => (
              <span key={d} className="block">
                {formatDateLong(d)} was not accepted: {skippedReason(d)}
              </span>
            ))}
            {balance === "unchecked" && (
              <span className="block">Your balance could not be checked for this request.</span>
            )}
          </AlertDescription>
          <AlertAction>
            <Link href="/requests" aria-label="Dismiss" className={buttonVariants({ variant: "ghost", size: "icon-sm" })}>
              <X />
            </Link>
          </AlertAction>
        </Alert>
      )}

      <CancellationRequestedAlert show={requestedId !== null} />

      {justSubmitted &&
        balanceWarnings.map((w, i) => (
          // Попередження не зупинило заявку — виглядає як попередження, а не помилка (рішення PM,
          // mkozlovskyi-ops/course-staff-management-spec#16); текст — дослівно з AC.
          <Alert key={i} variant="warning" role="status">
            <TriangleAlert />
            <AlertDescription>{w}</AlertDescription>
          </Alert>
        ))}

      {error ? (
        <Alert variant="destructive" role="alert">
          <AlertDescription>The records could not be loaded. Please reload the page.</AlertDescription>
        </Alert>
      ) : records.length === 0 ? (
        <EmptyState
          title="No leave records yet"
          text="Your records will appear here after you submit a request."
          action={newRequest}
        />
      ) : (
        <>
          <nav aria-label="Filter by status" className="flex flex-wrap gap-1.5">
            {TABS.map((t) => {
              const active = t.id === tab.id;
              return (
                <Link
                  key={t.id}
                  href={t.id === "all" ? "/requests" : `/requests?status=${t.id}`}
                  aria-current={active ? "page" : undefined}
                  className={buttonVariants({
                    variant: "ghost",
                    size: "sm",
                    className: cn(active && "bg-sidebar-accent text-sidebar-accent-foreground hover:bg-sidebar-accent"),
                  })}
                >
                  {t.label}
                  <span className="text-xs tabular-nums text-muted-foreground">{count(t.statuses)}</span>
                </Link>
              );
            })}
          </nav>

          {months.size === 0 ? (
            <EmptyState title="No records here" text="Records with this status will appear here." />
          ) : (
            <div className="overflow-x-auto rounded-lg border border-border bg-card max-md:overflow-visible max-md:border-0 max-md:bg-transparent">
              <Table stack>
                <TableHeader className="bg-muted">
                  <TableRow className="hover:bg-transparent">
                    <TableHead>Date</TableHead>
                    <TableHead>Position</TableHead>
                    <TableHead>Hours</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="w-px">
                      <span className="sr-only">Actions</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                {[...months.entries()].map(([month, items]) => (
                  // Кожен місяць — окрема група рядків із заголовком, щоб зчитувач екрана пов'язав дату з місяцем.
                  <TableBody key={month}>
                    <TableRow className="border-t hover:bg-transparent">
                      <TableHead scope="rowgroup" colSpan={6} className="h-auto bg-background py-2">
                        {formatMonth(month)}
                      </TableHead>
                    </TableRow>
                    {items.map((r) => {
                      const blocks = blocksOf(r.position_id!, r.date!);
                      const dayStart = blocks.length ? Math.min(...blocks.map((b) => b.start)) : r.start_min!;
                      const dayEnd = blocks.length ? Math.max(...blocks.map((b) => b.end)) : r.end_min!;
                      const range = formatRange(r.start_min!, r.end_min!);
                      const wholeDay = blocks.length > 0 && r.start_min === dayStart && r.end_min === dayEnd;
                      const split = splitOf(r);
                      const type = r.leave_type && isLeaveType(r.leave_type) ? LEAVE_TYPES[r.leave_type] : "";
                      const position = positionLabel(r.division_name ?? "", r.position_title ?? "");
                      const recordStatus = r.status as RecordStatus;
                      const { mark, canRequest, managerComment } = cancellationView(r, cancellations?.get(r.id!), today);
                      const substitute = substituteOf(r.id!);
                      return (
                        <TableRow
                          key={r.id}
                          data-testid="leave-record"
                          data-record-row={r.id}
                          className={cn(flashes(r, newest, requestedId) && "animate-row-flash")}
                        >
                          <TableCell className="whitespace-nowrap tabular-nums">{dayLabel(r.date!)}</TableCell>
                          <TableCell className="whitespace-normal lg:whitespace-nowrap">{position}</TableCell>
                          <TableCell>
                            <HoursBar
                              start={r.start_min!}
                              end={r.end_min!}
                              dayStart={dayStart}
                              dayEnd={dayEnd}
                              label={wholeDay ? `Whole day · ${range}` : range}
                            />
                            <RecordSubstituteNote substitute={substitute} className="mt-1.5" />
                          </TableCell>
                          <TableCell>
                            <LeaveTypeTag type={r.leave_type ?? ""} variant="inline" />
                            {split && <span className="mt-1 block text-xs tabular-nums text-muted-foreground">{split}</span>}
                          </TableCell>
                          <TableCell>
                            <StatusBadge status={recordStatus} />
                            <CancellationMarkView mark={mark} />
                            {/* Скасований менеджером — його примітка замість коментаря погодження (той — в історії). */}
                            {managerComment && (
                              <span
                                data-testid="manager-comment"
                                className="mt-1 block max-w-64 break-words whitespace-pre-line text-xs text-muted-foreground"
                              >
                                Manager: “{managerComment}”
                              </span>
                            )}
                          </TableCell>
                          <TableCell data-cell="end" className="w-px align-top">
                            <RecordActions
                              recordId={r.id!}
                              label={`${r.date} ${range}`}
                              actions={employeeActions(recordStatus)}
                              canRequestCancel={canRequest}
                              start={r.start_min!}
                              end={r.end_min!}
                              schedule={scheduleOf(r.position_id!, r.date!)}
                              details={{
                                date: formatDateLong(r.date!),
                                hours: range,
                                meta: type ? `${position} · ${type}` : position,
                                status: r.status as RecordStatus,
                                employeeComment: r.employee_comment,
                                managerComment: r.manager_comment,
                                split,
                                cancellation: mark,
                                substitute,
                              }}
                              history={histories ? (histories.get(r.id!) ?? []) : null}
                              initialDetails={r.id === openId}
                            />
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                ))}
              </Table>
            </div>
          )}
        </>
      )}
    </>
  );
}

type Supabase = Awaited<ReturnType<typeof createClient>>;

type CancelColumns = {
  id: number;
  cancel_reason: string | null;
  cancel_request_id: number | null;
  cancel_declined_comment: string | null;
  cancel_note: string | null;
};

/**
 * Скасування погоджених записів (D10): окремим запитом, бо view my_leave_records не змінюємо (D13). Збій — null: без
 * позначок і без пункту «Request cancellation», решта сторінки працює.
 */
async function loadCancellations(supabase: Supabase, userId: string): Promise<Map<number, CancelColumns> | null> {
  const { data, error } = await supabase
    .from("leave_records")
    .select("id, cancel_reason, cancel_request_id, cancel_declined_comment, cancel_note")
    .eq("employee_id", userId);
  return error ? null : new Map((data ?? []).map((c) => [c.id, c]));
}

/**
 * Що показати на записі (позначка, відхилення, примітка) і чи можна попросити скасування (AC-CANCEL-01, -03, -05, -08).
 * Скасований менеджером — його примітка замість коментаря погодження (той лишається в історії).
 */
function cancellationView(
  r: { date: string | null; status: string | null; manager_comment: string | null },
  cancel: CancelColumns | undefined,
  today: string,
) {
  const status = r.status as RecordStatus;
  const record = {
    date: r.date ?? "",
    status,
    cancelReason: cancel?.cancel_reason ?? null,
    cancelRequestId: cancel?.cancel_request_id ?? null,
  };
  const mark = cancellationMark(status, cancel);
  return {
    mark,
    canRequest: cancel !== undefined && canRequestCancellation(record, today),
    managerComment: mark?.kind === "note" ? null : r.manager_comment,
  };
}

/** Рядок спалахує один раз: записи щойно поданої заявки чи запис, щодо якого щойно попросили скасування. */
function flashes(r: { request_id: number | null; id: number | null }, newest: number | null, requestedId: number | null) {
  return r.request_id === newest || r.id === requestedId;
}

/** Щойно попрошене скасування (D9, D12): Alert info з галочкою над списком. */
function CancellationRequestedAlert({ show }: { show: boolean }) {
  if (!show) return null;
  return (
    <Alert variant="info" role="status">
      <CircleCheck />
      <AlertTitle>Cancellation requested</AlertTitle>
      <AlertDescription>The record stays Approved until your manager confirms the cancellation.</AlertDescription>
      <AlertAction>
        <Link href="/requests?status=approved" aria-label="Dismiss" className={buttonVariants({ variant: "ghost", size: "icon-sm" })}>
          <X />
        </Link>
      </AlertAction>
    </Alert>
  );
}

/** «Open record» на діаграмі Overview: /requests?record=<id> одразу відкриває деталі цього запису; інше — нічого. */
function openRecordId(param: string | string[] | undefined): number | null {
  return typeof param === "string" && /^\d+$/.test(param) ? Number(param) : null;
}

/** Розподіл погодженого запису (AC-BALANCE-18, AC-BALANCE-19) — завжди текстом. */
function splitOf(r: {
  status: string | null;
  leave_type: string | null;
  paid_days: number | null;
  unpaid_days: number | null;
}): string | null {
  const unpaid = r.unpaid_days == null ? 0 : daysToHundredths(r.unpaid_days);
  return r.status === "approved" && unpaid > 0 && r.leave_type && isLimitedType(r.leave_type)
    ? formatSplit(r.leave_type, daysToHundredths(r.paid_days ?? 0), unpaid)
    : null;
}

/**
 * Чи всі записи заявки requestId ще «Awaiting decision» (банер «Request submitted» після redirect каже саме це: «Each
 * record is now awaiting a decision»). Скасований чи вже вирішений запис — банера немає (рев'ю CodeRabbit PR 147).
 */
function awaitsDecision(records: readonly { request_id: number | null; status: string | null }[], requestId: number | null): boolean {
  const own = records.filter((r) => r.request_id === requestId);
  return requestId !== null && own.length > 0 && own.every((r) => r.status === "awaiting");
}
