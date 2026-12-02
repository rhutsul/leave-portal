"use client";

import { useSearchParams } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { closeUnlessDraft, Sheet, SheetBody, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { ChangePasswordForm } from "./change-password-form";

const ACCOUNT = "/account";
const OPEN = `${ACCOUNT}?password=1`;

/** Є що загубити: набраний пароль у будь-якому з трьох полів. */
function hasDraft(popup: Element | null): boolean {
  return [...(popup?.querySelectorAll<HTMLInputElement>("form input") ?? [])].some((input) => input.value !== "");
}

/**
 * Дія рядка «Password»: відкриває панель одразу, без запиту до сервера (`history.pushState`, як «Assign deputy»,
 * DESIGN.md — адмінська форма з кількох полів).
 */
export function ChangePasswordButton() {
  return (
    <Button type="button" variant="outline" size="sm" className="pointer-coarse:h-11" onClick={() => window.history.pushState(null, "", OPEN)}>
      Change password
    </Button>
  );
}

/**
 * «Change password» (ADR 0011) — панель справа над сторінкою акаунта, відкрита, поки в адресі `?password=1`.
 * Esc і клік повз не закривають її, поки щось набрано; хрестик і «Back» на телефоні — завжди. Після успіху панель
 * лишається відкритою з підтвердженням AC-STAFF-16 і порожньою формою. Телефон (ADR 0008) — на весь екран.
 */
export function ChangePasswordSheet() {
  const open = useSearchParams().get("password") === "1";
  const close = () => window.history.replaceState(null, "", ACCOUNT);
  return (
    <Sheet open={open} onOpenChange={closeUnlessDraft(close, hasDraft)}>
      <SheetContent className="max-md:max-w-none max-md:border-0">
        <SheetHeader
          className="border-b-0"
          closeClassName="max-md:hidden"
          leading={
            <Button variant="ghost" size="icon" className="-ml-2 size-11 md:hidden" aria-label="Back to account" onClick={close}>
              <ChevronLeft className="size-5" />
            </Button>
          }
        >
          <SheetTitle className="text-lg leading-6">Change password</SheetTitle>
          <SheetDescription className="whitespace-normal">You stay signed in here; other devices are signed out.</SheetDescription>
        </SheetHeader>
        <SheetBody className="pt-1">
          <ChangePasswordForm />
        </SheetBody>
      </SheetContent>
    </Sheet>
  );
}
