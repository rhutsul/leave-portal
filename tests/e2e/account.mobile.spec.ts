// /account на телефоні (ADR 0011, ADR 0008): посилання з мобільного меню поруч із Sign out; меню закривається, а
// фокус переходить на заголовок сторінки. Лише читання; без AC ID — у вимозі PM 07 про це AC немає. Знімок для docs/img/
// (390 px) — у test-results/, звідки його бере артефакт CI.
import { expect, test } from "@playwright/test";
import { cleanScreenshot } from "./support/uat";

test.use({ storageState: "playwright/.auth/teacher1.json", viewport: { width: 390, height: 844 } });

test("account opens from the mobile menu and fits the phone width", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Open menu" }).click();
  await page.getByRole("link", { name: /^Account: / }).click();
  await expect(page).toHaveURL(/\/account$/);
  const heading = page.getByRole("heading", { level: 1, name: "Account" });
  await expect(heading).toBeFocused();
  await expect(page.getByRole("button", { name: "Open menu" })).toBeVisible();
  // Без горизонтальної прокрутки сторінки (DESIGN.md, розділ 12).
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  await cleanScreenshot(page, test.info().outputPath("account-390-light.png"), true);
  // Пароль — у діалозі; кнопка й поля на дотику — 44 px заввишки (ADR 0008).
  const open = page.getByRole("button", { name: "Change password" });
  expect((await open.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  await open.click();
  // Діалог з'являється з масштабу 0.95 (DESIGN.md, розділ 11): міряємо, коли поява закінчилась.
  const dialog = page.getByRole("dialog", { name: "Change password" });
  await expect(dialog).toBeVisible();
  await dialog.evaluate((el) => Promise.all(el.getAnimations({ subtree: true }).map((a) => a.finished)));
  const box = await page.getByLabel("Current password").boundingBox();
  expect(box?.height).toBeGreaterThanOrEqual(44);
  await cleanScreenshot(page, test.info().outputPath("account-password-390-light.png"));
});
