"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useActionState, useId, useState } from "react";
import { ChevronLeft, CircleAlert, Plus, UsersRound } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { DatePickerField } from "@/components/ui/date-picker";
import { EmptyState } from "@/components/ui/empty-state";
import { FieldError } from "@/components/ui/field-error";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { closeUnlessDraft, Sheet, SheetBody, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { SubmitButton } from "@/components/ui/submit-button";
import type { DeputyField } from "@/lib/staff/deputy";
import { assignDeputy, type AssignDeputyState } from "./actions";

/** Людина в списку вибору: ім'я, під ним підказка (email, у відсутнього менеджера — ще й кількість посад). */
export interface DeputyOption {
  id: string;
  name: string;
  hint: string;
}

const INITIAL: AssignDeputyState = { message: "", field: null };

/** Є що загубити: вибрана людина чи дата, ще не збережені (приховані поля форми не порожні). */
function hasDraft(popup: Element | null): boolean {
  return [...(popup?.querySelectorAll<HTMLInputElement>('form input[type="hidden"]') ?? [])].some((input) => input.value !== "");
}

function PersonSelect({
  label,
  people,
  value,
  onChange,
  error,
}: {
  label: string;
  people: DeputyOption[];
  value: string | null;
  onChange: (id: string | null) => void;
  error: string | null;
}) {
  const id = useId();
  const items = people.map((p) => ({ value: p.id, label: p.name }));
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Select value={value} items={items} onValueChange={(v) => onChange(v ? String(v) : null)}>
        {/* Обов'язкове — для зчитувача (`aria-required`), без `required`: інакше браузер показав би свою підказку
            замість нашої помилки під полем (DESIGN.md, розділ 6; рев'ю CodeRabbit). */}
        <SelectTrigger id={id} className="w-full" aria-required="true" aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-error` : undefined}>
          <SelectValue placeholder="Choose a person…" />
        </SelectTrigger>
        <SelectContent>
          {people.map((p) => (
            <SelectItem key={p.id} value={p.id}>
              <span className="flex min-w-0 flex-col">
                <span>{p.name}</span>
                <span className="text-xs text-muted-foreground">{p.hint}</span>
              </span>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <FieldError id={`${id}-error`} message={error} />
    </div>
  );
}

function AssignDeputyForm({ managers, deputies, today, onBack }: { managers: DeputyOption[]; deputies: DeputyOption[]; today: string; onBack: () => void }) {
  const ids = useId();
  const [state, action] = useActionState(assignDeputy, INITIAL);
  const [manager, setManager] = useState<string | null>(null);
  const [deputy, setDeputy] = useState<string | null>(null);
  const [dates, setDates] = useState<string[]>([]);
  const errorOf = (field: DeputyField) => (state.field === field ? state.message : null);
  const periodError = errorOf("period");
  // Сам собі заступником бути не може: у «Deputy» немає вибраного відсутнього менеджера.
  const deputyOptions = deputies.filter((p) => p.id !== manager);
  return (
    <form action={action} className="flex min-h-full flex-col gap-5" data-testid="assign-deputy-form">
      <input type="hidden" name="manager_id" value={manager ?? ""} />
      <input type="hidden" name="deputy_id" value={deputy ?? ""} />
      <input type="hidden" name="start" value={dates[0] ?? ""} />
      <input type="hidden" name="end" value={dates[1] ?? dates[0] ?? ""} />
      {state.message && !state.field && (
        <Alert variant="destructive" role="alert">
          <CircleAlert />
          <AlertDescription>{state.message}</AlertDescription>
        </Alert>
      )}
      <PersonSelect
        label="Absent manager"
        people={managers}
        value={manager}
        onChange={(id) => {
          setManager(id);
          if (id === deputy) setDeputy(null);
        }}
        error={errorOf("manager")}
      />
      <PersonSelect label="Deputy" people={deputyOptions} value={deputy} onChange={setDeputy} error={errorOf("deputy")} />
      <div className="flex flex-col gap-1.5">
        <Label id={`${ids}-period`}>Period</Label>
        <DatePickerField
          mode="range"
          value={dates}
          onChange={setDates}
          today={today}
          placeholder="Choose the first and the last day"
          // Діапазон із підсумком днів довший за одну дату: поле на всю ширину панелі, щоб підпис не обрізався.
          className="sm:max-w-none"
          labelledBy={`${ids}-period`}
          describedBy={periodError ? `${ids}-period-error ${ids}-hint` : `${ids}-hint`}
          invalid={Boolean(periodError)}
        />
        <p id={`${ids}-hint`} className="text-xs text-muted-foreground">
          Both days are included.
        </p>
        <FieldError id={`${ids}-period-error`} message={periodError} />
      </div>
      <div className="sticky bottom-0 z-10 -mx-5 mt-auto flex items-center justify-end gap-2 border-t border-border bg-popover/95 px-5 py-3.5 backdrop-blur-md max-md:grid max-md:grid-cols-[auto_1fr] max-md:pb-[calc(0.875rem+env(safe-area-inset-bottom))] max-md:*:h-11">
        <Button type="button" variant="ghost" onClick={onBack}>
          Back
        </Button>
        <SubmitButton pendingLabel="Assigning…">Assign deputy</SubmitButton>
      </div>
    </form>
  );
}

const LIST = "/staff/deputies";

/**
 * Основна дія сторінки: посилання на `?assign=1` (працює й у новій вкладці), але клік відкриває панель одразу, без
 * запиту до сервера — адресу змінює `history.pushState`, а панель стежить за нею через `useSearchParams`.
 */
export function AssignDeputyLink() {
  return (
    <Link
      href={`${LIST}?assign=1`}
      scroll={false}
      className={buttonVariants()}
      onClick={(event) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
        event.preventDefault();
        window.history.pushState(null, "", `${LIST}?assign=1`);
      }}
    >
      <Plus />
      Assign deputy
    </Link>
  );
}

/**
 * «Assign a deputy» (AC-STAFF-09; D9, D13) — робоча панель справа над списком заступників, відкрита, поки в адресі
 * `?assign=1`. Дані форми вже на сторінці, тож відкриття й закриття — лише зміна адреси без запиту до сервера
 * (`history.pushState` / `replaceState`), з анімацією `Sheet` в обидва боки: відсутній менеджер (той, хто відповідає хоч за одну посаду), заступник
 * (активний менеджер, не сам відсутній) і період — `DatePickerField` `range`, обидві дати включно. Помилка поля — під
 * полем, решта (перетин, право) — над полями; тексти бази. Esc і клік повз не закривають панель, поки щось вибрано;
 * «Back» і хрестик — завжди. Телефон (ADR 0008) — на весь екран, дії прикріплені внизу.
 */
export function AssignDeputySheet({ managers, deputies, today }: { managers: DeputyOption[]; deputies: DeputyOption[]; today: string }) {
  const open = useSearchParams().get("assign") === "1";
  const close = () => window.history.replaceState(null, "", LIST);
  const ready = managers.length > 0 && deputies.length > 0;
  return (
    <Sheet open={open} onOpenChange={closeUnlessDraft(close, hasDraft)}>
      <SheetContent className="max-md:max-w-none max-md:border-0">
        <SheetHeader
          className="border-b-0"
          closeClassName="max-md:hidden"
          leading={
            <Button variant="ghost" size="icon" className="-ml-2 size-11 md:hidden" aria-label="Back to deputies" onClick={close}>
              <ChevronLeft className="size-5" />
            </Button>
          }
        >
          <SheetTitle className="text-lg leading-6">Assign a deputy</SheetTitle>
          <SheetDescription className="whitespace-normal">
            On these days the deputy decides the records of all the manager&apos;s positions. The manager keeps their rights.
          </SheetDescription>
        </SheetHeader>
        <SheetBody className="flex flex-col pt-1 pb-0">
          {ready ? (
            <AssignDeputyForm managers={managers} deputies={deputies} today={today} onBack={close} />
          ) : (
            <EmptyState
              titleAs="h2"
              icon={<UsersRound className="size-5" aria-hidden="true" />}
              title="No managers to choose from"
              text="A deputy is assigned to a manager of at least one position, and the deputy is another manager. Add managers in Employees first."
              action={
                <Link href="/staff" className={buttonVariants({ variant: "outline" })}>
                  Employees
                </Link>
              }
            />
          )}
        </SheetBody>
      </SheetContent>
    </Sheet>
  );
}
