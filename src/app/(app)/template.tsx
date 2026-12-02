"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { animatesPageIn, NAV_ALIASES, NAV_HREFS, navSection } from "@/lib/motion";
import { cn } from "@/lib/utils";

/** Розділ меню сторінки, показаної останньою; undefined — застосунок ще не показав жодної (перше завантаження). */
let shownSection: string | null | undefined;

// Новий вміст сторінки з'являється з підйомом на 6 px і проявленням (DESIGN.md, розділ 11) — лише після переходу між
// розділами меню. template.tsx перемонтовується на зміну першого сегмента адреси (зміна ?record= чи ?year= на тій
// самій сторінці — ні), тож вкладені сторінки з іншою адресою (/substitutions у «My requests», /on-behalf у
// «Decisions») порівнюємо за розділом. Перше завантаження показує сторінку з сервера одразу, без руху.
export default function Template({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [animate] = useState(() => animatesPageIn(shownSection, pathname));
  useEffect(() => {
    shownSection = navSection(pathname, NAV_HREFS, NAV_ALIASES);
  }, [pathname]);
  return <div className={cn("flex flex-col gap-6", animate && "animate-page-in")}>{children}</div>;
}
