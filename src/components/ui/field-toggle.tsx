"use client";

import { useSyncExternalStore } from "react";
import { Pause, Play } from "lucide-react";
import { FIELD_ATTRIBUTE, FIELD_COOKIE, preferenceCookie } from "@/lib/preferences";
import { Button } from "./button";

/** На паузі зараз: атрибут на `<html>`, який ставлять сервер (cookie) і ця кнопка. */
const pausedNow = () => document.documentElement.getAttribute(FIELD_ATTRIBUTE) === "off";

function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: [FIELD_ATTRIBUTE] });
  return () => observer.disconnect();
}

/**
 * Пауза анімації фону на `/login` і `/welcome` (ADR 0014): поле частинок лишається на місці застиглим кадром, як із
 * `prefers-reduced-motion`, — без циклу кадрів, погойдування й відштовхування від курсора; на `/welcome` форми
 * змінюються за прокруткою одразу, без перельоту. На паузі — cookie `field=off` і `data-field="off"` на `<html>`, тож
 * і наступні сторінки відкриваються застиглими. Перемикач: назва стала, стан — `aria-pressed` (як `PasswordInput`);
 * підказка для миші каже дію. Стан кнопки — сам атрибут `data-field` на `<html>` (одне джерело правди): `initialOff` —
 * cookie, яку прочитав сервер, лише для розмітки сервера; після гідрації кнопка йде за атрибутом, тож не розходиться з
 * ним, навіть якщо паузу перемкнули, поки вантажилась ця сторінка.
 */
export function FieldToggle({ initialOff }: { initialOff: boolean }) {
  const off = useSyncExternalStore(subscribe, pausedNow, () => initialOff);

  function toggle() {
    const next = !pausedNow();
    document.cookie = preferenceCookie(FIELD_COOKIE, next ? "off" : null);
    if (next) document.documentElement.setAttribute(FIELD_ATTRIBUTE, "off");
    else document.documentElement.removeAttribute(FIELD_ATTRIBUTE);
  }

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-sm"
      aria-label="Background animation"
      aria-pressed={!off}
      title={off ? "Play background animation" : "Pause background animation"}
      onClick={toggle}
    >
      {off ? <Play /> : <Pause />}
    </Button>
  );
}
