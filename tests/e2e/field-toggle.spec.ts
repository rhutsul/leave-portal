// Пауза анімації фону на /login і /welcome (ADR 0014, DESIGN.md — FieldToggle): кнопка в шапці ставить cookie
// `field=off` і `data-field="off"` на <html>; сервер читає cookie, тож після перезавантаження пауза лишається, а кнопка
// йде за атрибутом. Правило дизайну, не AC PM: тому без AC ID. Лише читання: нічого не подаємо й не входимо (стан
// входу — стартовий, без сесії).
import { expect, test, type Page } from "@playwright/test";

async function fieldCookie(page: Page) {
  return (await page.context().cookies()).find((cookie) => cookie.name === "field")?.value;
}

for (const path of ["/login", "/welcome"]) {
  test(`pauses and resumes the background animation on ${path}, and the pause survives a reload`, async ({ page }) => {
    await page.goto(path);
    const html = page.locator("html");
    const toggle = page.getByRole("button", { name: "Background animation" });

    // Спершу поле рухається: кнопка натиснута, атрибута й cookie немає.
    await expect(toggle).toHaveAttribute("aria-pressed", "true");
    await expect(toggle).toHaveAttribute("title", "Pause background animation");
    await expect(html).not.toHaveAttribute("data-field", "off");

    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-pressed", "false");
    await expect(toggle).toHaveAttribute("title", "Play background animation");
    await expect(html).toHaveAttribute("data-field", "off");
    expect(await fieldCookie(page)).toBe("off");

    // Сервер читає cookie: після перезавантаження пауза вже в розмітці, кнопка — у тому самому стані.
    await page.reload();
    await expect(html).toHaveAttribute("data-field", "off");
    await expect(toggle).toHaveAttribute("aria-pressed", "false");

    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-pressed", "true");
    await expect(html).not.toHaveAttribute("data-field", "off");
    expect(await fieldCookie(page)).toBeUndefined();
  });
}
