// Сторінка /account і зміна власного пароля (ADR 0011): вимога PM 07, AC-STAFF-16 і AC-STAFF-17
// (requirements/07-staff-management.md). AC ID у назвах — після PR «Специфікація» на зріз 07; кроків «Дано / Тоді» UAT поки немає.
//
// Зміна пароля — на ОДНОРАЗОВОМУ користувачі (createUatAccount, секретний ключ): паролі демо-акаунтів, на яких
// тримаються інші тести й UAT, не змінюємо. Тест сам вводить паролі у форми, тож trace у цьому файлі вимкнено (у
// трасі були б значення полів); на відео поля пароля — крапки. Користувача видаляє afterEach, залишок назве teardown.
// Перегляд сторінки ролями — лише читання, на станах входу з auth.setup.ts; там же знімки для docs/img/ (390 і 1280 px)
// — у test-results/, звідки їх бере артефакт CI.
import { randomBytes } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { cleanupRemembered, createUatAccount } from "./support/admin";
import { cleanScreenshot } from "./support/uat";

test.use({ trace: "off" });

const ROLES = [
  { role: "teacher1", email: "teacher1@example.test", label: "Employee" },
  { role: "manager1", email: "manager1@example.test", label: "Manager" },
  { role: "admin", email: "admin@example.test", label: "Administrator" },
] as const;

async function submitLogin(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

/** Форма пароля — у діалозі: кнопка рядка «Password» відкриває його, якщо він ще закритий. */
async function openPasswordDialog(page: Page) {
  const sheet = page.getByRole("dialog", { name: "Change password" });
  if (!(await sheet.isVisible())) await page.getByRole("button", { name: "Change password" }).click();
  await expect(sheet).toBeVisible();
}

async function fillPasswords(page: Page, current: string, next: string, confirm = next) {
  await openPasswordDialog(page);
  await page.getByLabel("Current password").fill(current);
  await page.getByLabel("New password", { exact: true }).fill(next);
  await page.getByLabel("Confirm new password").fill(confirm);
}

for (const { role, email, label } of ROLES) {
  test.describe(`account page for ${role}`, () => {
    test.use({ storageState: `playwright/.auth/${role}.json` });

    test(`opens from the sidebar and shows the ${label.toLowerCase()} details read-only`, async ({ page }) => {
      await page.goto("/");
      await page.getByRole("link", { name: /^Account: / }).click();
      await expect(page).toHaveURL(/\/account$/);
      await expect(page.getByRole("heading", { level: 1, name: "Account" })).toBeVisible();
      await expect(page.getByLabel("Email", { exact: true })).toHaveValue(email);
      await expect(page.getByRole("definition").filter({ hasText: new RegExp(`^${label}$`) })).toBeVisible();
      // Ім'я й email — лише для читання (AC-STAFF-12): на сторінці жодного поля вводу, пароль — у діалозі за кнопкою.
      await expect(page.locator("main input:not([type=hidden]):not([readonly])")).toHaveCount(0);
      await expect(page.getByRole("button", { name: "Change password" })).toBeVisible();
      await cleanScreenshot(page, test.info().outputPath(`account-1280-${role}.png`));
    });
  });
}

// Імена й email змінює адміністратор (AC-STAFF-11) — і свої теж, діалогом «Edit» з тією самою формою, що на картці
// працівника; решті — замочок і текст AC-STAFF-12. Лише відкриваємо й закриваємо діалог: зміну перевіряє staff.spec.ts.
test.describe("own name and email on the account page", () => {
  test.describe("administrator", () => {
    test.use({ storageState: "playwright/.auth/admin.json" });

    test("edits their own name and email from the account page", async ({ page }) => {
      await page.goto("/account");
      await expect(page.getByTestId("names-note")).toHaveCount(0);
      await page.getByRole("button", { name: "Edit", exact: true }).click();
      const dialog = page.getByRole("dialog", { name: "Edit name and email" });
      await expect(dialog.getByLabel("Email")).toHaveValue("admin@example.test");
      await dialog.getByRole("button", { name: "Close" }).click();
      await expect(dialog).toHaveCount(0);
    });
  });

  test.describe("manager", () => {
    test.use({ storageState: "playwright/.auth/manager1.json" });

    test("sees that only an administrator changes names and emails", async ({ page }) => {
      await page.goto("/account");
      await expect(page.getByTestId("names-note")).toHaveText("Only an administrator can change names and emails");
      await expect(page.getByRole("button", { name: "Edit", exact: true })).toHaveCount(0);
    });
  });
});

// Два сценарії вимоги PM 07: AC-STAFF-16 (правильний поточний і новий пароль на 12 знаків) і AC-STAFF-17 (неправильний
// поточний). AC називають teacher1@example.test, але його пароль тримає UAT і інші тести, тож та сама поведінка — на
// одноразовому акаунті.
test.describe("change own password", { tag: "@prod-writes" }, () => {
  test.afterEach(async () => {
    await cleanupRemembered();
  });

  test("AC-STAFF-16: correct current password and a 12-character new one: the change is confirmed, then only the new password signs in", async ({
    page,
  }) => {
    const user = await createUatAccount();
    const next = randomBytes(6).toString("hex");
    expect(next).toHaveLength(12);

    await submitLogin(page, user.email, user.password);
    await expect(page).not.toHaveURL(/\/login/);
    await page.goto("/account");

    await fillPasswords(page, user.password, next);
    await page.getByRole("button", { name: "Save new password" }).click();
    await expect(page.getByText("Your password has been changed")).toBeVisible();
    await expect(page.getByLabel("Current password")).toHaveValue("");
    // Ця сесія лишається: сторінка після зміни відкривається без входу.
    await page.goto("/account");
    await expect(page.getByRole("heading", { level: 1, name: "Account" })).toBeVisible();

    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/login/);

    await submitLogin(page, user.email, user.password);
    await expect(page.getByText("Incorrect email or password.")).toBeVisible();

    await submitLogin(page, user.email, next);
    await expect(page).not.toHaveURL(/\/login/);
    await expect(page.getByTestId("user-email")).toHaveText(user.email);
  });

  test("AC-STAFF-17: wrong current password: the change is refused and the old password still signs in", async ({ page }) => {
    const user = await createUatAccount();

    await submitLogin(page, user.email, user.password);
    await expect(page).not.toHaveURL(/\/login/);
    await page.goto("/account");

    // Поля перевіряє форма ще до відправки (рішення розробника, ADR 0011).
    await fillPasswords(page, user.password, "short", "short");
    await page.getByRole("button", { name: "Save new password" }).click();
    await expect(page.getByText("Use at least 8 characters.")).toBeVisible();

    await fillPasswords(page, `${user.password}-wrong`, `${user.password}-new`);
    await page.getByRole("button", { name: "Save new password" }).click();
    await expect(page.getByText("The current password is incorrect")).toBeVisible();
    await expect(page.getByLabel("Current password")).toHaveAttribute("aria-invalid", "true");
    await expect(page.getByText("Your password has been changed")).toHaveCount(0);

    // Хрестик закриває діалог і з набраним (Esc і клік повз — ні), далі вихід з бічної панелі.
    await page.getByRole("dialog").getByRole("button", { name: "Close" }).click();
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/login/);

    await submitLogin(page, user.email, user.password);
    await expect(page).not.toHaveURL(/\/login/);
    await expect(page.getByTestId("user-email")).toHaveText(user.email);
  });
});
