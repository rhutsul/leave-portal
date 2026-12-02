"use client";

import { useState } from "react";
import { Pause, Play } from "lucide-react";
import { FIELD_ATTRIBUTE, FIELD_COOKIE, preferenceCookie } from "@/lib/preferences";
import { Button } from "./button";

/**
 * Вимикач анімації фону на `/login` і `/welcome` (ADR 0014): поле частинок three.js важке для слабкої системи, а
 * автоматика (ADR 0007, 0008) не вимикає повне поле на настільному. Вимкнено — cookie `field=off` і `data-field="off"`
 * на `<html>`: поле розмонтовується одразу, а наступні сторінки сервер віддає без нього й без чанка three.
 * Перемикач: назва стала, стан — `aria-pressed` (як `PasswordInput`); підказка для миші каже дію.
 * `initialOff` — cookie, яку прочитав сервер, тож кнопка збігається з його розміткою.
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
      title={off ? "Turn on background animation" : "Turn off background animation"}
      onClick={toggle}
    >
      {off ? <Play /> : <Pause />}
    </Button>
  );
}
