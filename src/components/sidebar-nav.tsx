"use client";

import Link, { useLinkStatus } from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import {
  CalendarDays,
  ChartColumn,
  ClipboardCheck,
  FileSpreadsheet,
  House,
  IdCard,
  List,
  UsersRound,
} from "lucide-react";
import { markHydrated, Tick } from "@/components/ui/motion";
import { highlightTarget, NAV_ALIASES, NAV_HREFS, navSection } from "@/lib/motion";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

type NavHref = (typeof NAV_HREFS)[number];
type NavGroup = "me" | "team" | "admin";

// Пункти за групами (DESIGN.md, `AppNav`): своє — без підпису, «Team» — менеджеру й адміністратору, «Admin» — лише
// адміністратору. Рідкісні сторінки — не пункти, а частини розділів (кнопка в шапці розділу, шлях назад на самій
// сторінці; підсвітка — на пункті розділу, navSection і NAV_ALIASES): «New request» і «My substitutions» — у «My
// requests», «Request on behalf» (вимога 08) — у «Decisions», «Deputies» (вимога 07) — в «Employees». `deciders` — лише
// manager і admin: «Decisions», «Register» (реєстр погоджених відсутностей, ADR 0012) і «Substitutes» (списки замін,
// вимога 06); `admin` — лише адміністратор: «Employees» (керування працівниками, вимога 07, AC-STAFF-13). Матриця прав —
// requirements/product.md.
const LINKS: { href: NavHref; label: string; icon: ReactNode; group: NavGroup; deciders?: true; admin?: true }[] = [
  { href: "/", label: "Overview", icon: <House />, group: "me" },
  { href: "/requests", label: "My requests", icon: <List />, group: "me" },
  { href: "/balances", label: "Balances", icon: <ChartColumn />, group: "me" },
  { href: "/calendar", label: "School calendar", icon: <CalendarDays />, group: "me" },
  { href: "/decisions", label: "Decisions", icon: <ClipboardCheck />, group: "team", deciders: true },
  { href: "/register", label: "Register", icon: <FileSpreadsheet />, group: "team", deciders: true },
  { href: "/substitutes", label: "Substitutes", icon: <UsersRound />, group: "team", deciders: true },
  { href: "/staff", label: "Employees", icon: <IdCard />, group: "admin", admin: true },
];

const GROUPS: { id: NavGroup; label: string | null }[] = [
  { id: "me", label: null },
  { id: "team", label: "Team" },
  { id: "admin", label: "Admin" },
];

/**
 * Підпис групи пунктів. Згорнута панель — замість слова тонка лінія тієї самої висоти (рядок не стрибає), слово
 * лишається для зчитувача екрана (назва групи `role="group"`).
 */
function GroupLabel({ id, label, collapsed }: { id: string; label: string; collapsed: boolean }) {
  return (
    <div className="relative mt-3 flex h-7 items-center px-2.5">
      <span
        id={id}
        className={cn(
          "text-xs font-medium text-muted-foreground transition-opacity duration-(--duration-fast) ease-out",
          collapsed && "opacity-0",
        )}
      >
        {label}
      </span>
      <span
        aria-hidden="true"
        className={cn(
          "absolute inset-x-2 top-1/2 h-px bg-border transition-opacity duration-(--duration-fast) ease-out",
          !collapsed && "opacity-0",
        )}
      />
    </div>
  );
}

/**
 * Іконка пункту, а поки перехід на його сторінку ще чекає сервера — спінер на її місці (useLinkStatus). Спінер
 * з'являється лише через 100 ms, щоб швидкий перехід не блимав; розмір той самий, тож рядок не зсувається.
 */
function NavIcon({ icon }: { icon: ReactNode }) {
  const { pending } = useLinkStatus();
  return (
    <span className="relative grid size-4 shrink-0 place-items-center">
      <span className={cn("contents", pending && "*:animate-pending-out")}>{icon}</span>
      {pending && (
        <span aria-hidden="true" className="absolute inset-0.5 animate-pending-in">
          <span className="block size-full rounded-full border-2 border-current border-r-transparent motion-safe:animate-spin" />
        </span>
      )}
      {/* Спінер зчитувач екрана не бачить; про очікування каже постійна жива область (DESIGN.md, розділ 7). */}
      <span role="status" className="sr-only">
        {pending ? "Loading…" : ""}
      </span>
    </span>
  );
}

/** Лічильник пункту: у розгорнутій панелі — праворуч у рядку, у згорнутій — маленька «пігулка» на іконці. */
function Counter({ value, label, collapsed, className }: { value: number; label: string; collapsed: boolean; className: string }) {
  return (
    <span
      className={cn(
        "grid place-items-center rounded-full font-semibold tabular-nums",
        collapsed
          ? "absolute top-0.5 left-6 h-4 min-w-4 px-1 text-[11px] leading-none ring-2 ring-sidebar"
          : "ml-auto h-5 min-w-5 px-1.5 text-[11px]",
        className,
      )}
    >
      <Tick value={value} />
      <span className="sr-only"> {label}</span>
    </span>
  );
}

/**
 * canDecide — роль manager чи admin: лише їм пункт «Decisions» (матриця прав requirements/product.md). Лічильники:
 * у «My requests» — власні записи, що чекають рішення; у «Decisions» — ті, що чекають рішення цього користувача
 * (на primary, DESIGN.md, AppNav). `collapsed` — згорнута панель: лише іконки, назва — у підказці й для зчитувача
 * екрана (текст лишається в посиланні, лише прозорий), посилання працюють так само.
 */
export function SidebarNav({
  awaiting,
  toDecide,
  canDecide,
  isAdmin = false,
  collapsed,
}: {
  awaiting: number;
  toDecide: number;
  canDecide: boolean;
  /** Роль admin: пункт «Employees» (AC-STAFF-13). */
  isAdmin?: boolean;
  collapsed: boolean;
}) {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const location = search ? `${pathname}?${search}` : pathname;
  // Підсвітка — одна смуга під пунктами, що плавно їде до натиснутого одразу, ще до відповіді сервера (DESIGN.md,
  // розділ 11). `clicked` — куди їде зараз; після переходу знову йде за адресою.
  const [clicked, setClicked] = useState<{ href: string; from: string } | null>(null);
  // Адреса змінилась (перехід завершився, «Назад», redirect після подання, інший перехід перебив цей — наприклад,
  // зміна року на /balances) — натиснутий пункт уже не потрібен.
  const [seen, setSeen] = useState(location);
  if (seen !== location) {
    setSeen(location);
    setClicked(null);
  }
  const visible = LINKS.filter((l) => (!l.deciders || canDecide) && (!l.admin || isAdmin));
  const hrefs = visible.map((l) => l.href);
  const target = navSection(highlightTarget(clicked, location, pathname), hrefs, NAV_ALIASES);
  // Розділ поточної сторінки: на /requests/new і /substitutions — «My requests» (aria-current="true", а "page" — лише
  // сама сторінка пункту).
  const section = navSection(pathname, hrefs, NAV_ALIASES);
  const groupIds = useId();

  // Перший рендер застосунку позаду: далі CountUp «докручує» числа після переходів (motion.tsx).
  useEffect(() => markHydrated(), []);
  const nav = useRef<HTMLElement>(null);
  const [box, setBox] = useState<{ top: number; height: number; animate: boolean } | null>(null);

  useLayoutEffect(() => {
    const link = nav.current?.querySelector<HTMLElement>(`[data-href="${target}"]`);
    // Перший замір — без руху: смуга просто стає на місце підсвітки з розмітки сервера.
    setBox((was) => (link ? { top: link.offsetTop, height: link.offsetHeight, animate: was !== null } : null));
  }, [target, collapsed]);

  return (
    <nav ref={nav} aria-label="Main" className="relative flex flex-col gap-0.5">
      {box && (
        <span
          aria-hidden="true"
          className={cn(
            "absolute inset-x-0 top-0 rounded-md bg-sidebar-accent",
            box.animate && "transition-transform duration-(--duration-base) ease-out",
          )}
          style={{ height: box.height, transform: `translateY(${box.top}px)` }}
        />
      )}
      {GROUPS.map((group) => {
        const links = visible.filter((l) => l.group === group.id);
        if (links.length === 0) return null;
        const labelId = `${groupIds}-${group.id}`;
        // Працівник бачить лише свою групу — без підписів; підпис групи «me» не потрібен ніде.
        return (
          <div key={group.id} role="group" aria-labelledby={group.label ? labelId : undefined} className="flex flex-col gap-0.5">
            {group.label && <GroupLabel id={labelId} label={group.label} collapsed={collapsed} />}
            {links.map(({ href, label, icon }) => {
              const active = target === href;
              return (
                <Tooltip key={href} disabled={!collapsed}>
                  <TooltipTrigger
                    render={
                      <Link
                        href={href}
                        data-href={href}
                        aria-current={pathname === href ? "page" : section === href ? "true" : undefined}
                        onClick={(event) => {
                          const plain = !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey && event.button === 0;
                          if (plain && !event.defaultPrevented) setClicked({ href, from: location });
                        }}
                        className={cn(
                          "relative flex h-9 items-center gap-2.5 rounded-md px-2.5 text-sm font-medium whitespace-nowrap transition-colors duration-(--duration-fast) ease-out [&_svg]:size-4 [&_svg]:shrink-0",
                          active
                            ? // Поки смугу не виміряно (розмітка сервера), підсвітку дає сам пункт.
                              cn("text-sidebar-accent-foreground", !box && "bg-sidebar-accent")
                            : "text-sidebar-foreground hover:bg-accent hover:text-accent-foreground",
                        )}
                      />
                    }
                  >
                    <NavIcon icon={icon} />
                    <span
                      className={cn(
                        "transition-opacity duration-(--duration-fast) ease-out",
                        collapsed && "pointer-events-none opacity-0",
                      )}
                    >
                      {label}
                    </span>
                    {href === "/requests" && awaiting > 0 && (
                      <Counter
                        value={awaiting}
                        label="awaiting decision"
                        collapsed={collapsed}
                        className="bg-status-awaiting text-status-awaiting-foreground"
                      />
                    )}
                    {href === "/decisions" && toDecide > 0 && (
                      <Counter
                        value={toDecide}
                        label="awaiting your decision"
                        collapsed={collapsed}
                        className="bg-primary text-primary-foreground"
                      />
                    )}
                  </TooltipTrigger>
                  <TooltipContent side="right">{label}</TooltipContent>
                </Tooltip>
              );
            })}
          </div>
        );
      })}
    </nav>
  );
}
