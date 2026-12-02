"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { DEPUTY_MESSAGES, deputyEnd, deputyField, type DeputyField } from "@/lib/staff/deputy";
import { messageOfDbError, uuidOf } from "@/lib/staff/employee";
import { isCalendarDate } from "@/lib/leave/time";
import { createClient } from "@/lib/supabase/server";

export type DeputyActionState = { message: string; done: boolean };

/** Стан форми «Assign a deputy»: помилка й поле, під яким її показати (null — над полями). */
export type AssignDeputyState = { message: string; field: DeputyField | null };

const failed = (message: string): AssignDeputyState => ({ message, field: deputyField(message) });

async function signedIn() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/login");
  return supabase;
}

function date(formData: FormData, name: string): string | null {
  const value = formData.get(name);
  return typeof value === "string" && isCalendarDate(value) ? value : null;
}

/**
 * Заступник відсутнього менеджера на період (AC-STAFF-09): лише адміністратор — база перевіряє право першим кроком,
 * і в обхід сторінки теж (AC-STAFF-14). Успіх — назад до списку з `?assigned=<id>`: панель закривається, над списком
 * «Deputy assigned.», новий рядок спалахує (DESIGN.md розділ 6).
 */
export async function assignDeputy(_prev: AssignDeputyState, formData: FormData): Promise<AssignDeputyState> {
  const managerId = uuidOf(formData.get("manager_id"));
  const deputyId = uuidOf(formData.get("deputy_id"));
  const start = date(formData, "start");
  const end = deputyEnd(start, formData.get("end"));
  if (!managerId) return failed(DEPUTY_MESSAGES.noManager);
  if (!deputyId) return failed(DEPUTY_MESSAGES.noDeputy);
  if (!start || !end) return failed(DEPUTY_MESSAGES.noDates);

  const supabase = await signedIn();
  const { data: id, error } = await supabase.rpc("assign_deputy", {
    p_manager_id: managerId,
    p_deputy_id: deputyId,
    p_start: start,
    p_end: end,
  });
  if (error) return failed(messageOfDbError(error));
  revalidatePath("/staff/deputies");
  redirect(`/staff/deputies?assigned=${id}`);
}

/** Прибрати призначення: рішення, які заступник уже ухвалив, лишаються (D9). */
export async function removeDeputy(_prev: DeputyActionState, formData: FormData): Promise<DeputyActionState> {
  const id = Number(formData.get("assignment_id"));
  if (!Number.isInteger(id) || id <= 0) return { message: "The change was not saved. Please try again.", done: false };
  const supabase = await signedIn();
  const { error } = await supabase.rpc("remove_deputy", { p_assignment_id: id });
  if (error) return { message: messageOfDbError(error), done: false };
  revalidatePath("/staff/deputies");
  return { message: "", done: true };
}
