"use client";

import { useState } from "react";
import { Pause, Play } from "lucide-react";
import { FIELD_ATTRIBUTE, FIELD_COOKIE, preferenceCookie } from "@/lib/preferences";
import { Button } from "./button";

/**
 * Пауза анімації фону на `/login` і `/welcome` (ADR 0014): поле частинок лишається на місці застиглим кадром, як із
 * `prefers-reduced-motion`, — без циклу кадрів, погойдування й відштовхування від курсора; на `/welcome` форми
 * змінюються за прокруткою одразу, без перельоту. На паузі — cookie `field=off` і `data-field="off"` на `<html>`, тож
 * і наступні сторінки відкриваються застиглими. Перемикач: назва стала, стан — `aria-pressed` (як `PasswordInput`);
 * підказка для миші каже дію. `initialOff` — cookie, яку прочитав сервер, тож кнопка збігається з його розміткою.
 */
export function FieldToggle({ initialOff }: { initialOff: boolean }) {
  const [off, setOff] = useState(initialOff);

  function toggle() {
    const next = !off;
    setOff(next);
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
