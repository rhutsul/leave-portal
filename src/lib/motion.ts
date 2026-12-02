/**
 * Чиста логіка руху в застосунку (DESIGN.md, розділ 11), окремо від компонентів, щоб перевірити тестами без DOM.
 */

/**
 * Куди стає підсвітка меню. `clicked` — пункт, на який щойно натиснули, і адреса (шлях + параметри), з якої
 * натиснули. Поки адреса та сама, перехід ще йде — підсвітка вже на натиснутому. Будь-яка інша адреса означає, що
 * перехід завершився або його перебив інший (зміна року на /balances, «Назад»), — тоді підсвітка за шляхом.
 */
export function highlightTarget(clicked: { href: string; from: string } | null, location: string, pathname: string): string {
  return clicked && clicked.from === location ? clicked.href : pathname;
}

/** Пункти головного меню (`SidebarNav`), за всіх ролей разом: розділи застосунку для підсвітки й руху. */
export const NAV_HREFS = ["/", "/requests", "/balances", "/calendar", "/decisions", "/register", "/substitutes", "/staff"] as const;

/**
 * Сторінки, вкладені в розділ, хоч їхня адреса й не починається з адреси пункту (DESIGN.md, `AppNav`): «My
 * substitutions» — частина «My requests», заявка від імені («On behalf») — частина «Decisions». Адреси лишаються
 * старими, щоб посилання не ламались.
 */
export const NAV_ALIASES: Readonly<Record<string, string>> = { "/substitutions": "/requests", "/on-behalf": "/decisions" };

const within = (path: string, base: string) => path === base || path.startsWith(`${base}/`);

/**
 * Пункт меню, якому належить шлях: сам пункт або найглибший, чий шлях — початок цього (/requests/new → /requests,
 * /calendar/manage → /calendar, /staff/deputies → /staff); вкладена сторінка з `aliases` — пункт свого розділу
 * (/on-behalf/… → /decisions). «/» — лише сама Overview, інакше він був би розділом кожної сторінки. Немає такого —
 * null: підсвітки немає.
 */
export function navSection(path: string, hrefs: readonly string[], aliases: Readonly<Record<string, string>> = {}): string | null {
  const alias = Object.keys(aliases).find((base) => within(path, base));
  if (alias) return hrefs.includes(aliases[alias]) ? aliases[alias] : null;
  if (hrefs.includes(path)) return path;
  const parents = hrefs.filter((href) => href !== "/" && path.startsWith(`${href}/`));
  return parents.sort((a, b) => b.length - a.length)[0] ?? null;
}

/**
 * Чи анімувати появу сторінки (`(app)/template.tsx`): лише коли змінився розділ меню. Перехід усередині розділу —
 * My requests → New request чи My substitutions, Decisions → On behalf, Employees → Deputies — без руху, хоч
 * template і перемонтовується на зміну першого сегмента адреси. `previous` — розділ попередньої сторінки (undefined —
 * перше завантаження: без руху).
 */
export function animatesPageIn(previous: string | null | undefined, path: string): boolean {
  return previous !== undefined && previous !== navSection(path, NAV_HREFS, NAV_ALIASES);
}

/**
 * Кадр числа, що «докручується»: частка `t` від 0 до 1 з ease-out, до `decimals` знаків. toFixed(-0.001) дає "-0.00",
 * тож нуль — без знака. Останній кадр (`t` = 1) — саме `target`.
 */
export function countUpText(target: number, t: number, decimals: number): string {
  const text = (target * (1 - (1 - Math.min(1, Math.max(0, t))) ** 3)).toFixed(decimals);
  return Number(text) === 0 ? (0).toFixed(decimals) : text;
}
