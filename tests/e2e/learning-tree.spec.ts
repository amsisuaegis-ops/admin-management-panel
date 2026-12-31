import { test, expect, type Page } from "@playwright/test";

const managerEmail = process.env.LEARNING_E2E_MANAGER_EMAIL;
const managerPassword = process.env.LEARNING_E2E_MANAGER_PASSWORD;
const studentCode = process.env.LEARNING_E2E_STUDENT_CODE;
const studentPassword = process.env.LEARNING_E2E_STUDENT_PASSWORD;

for (const [name, value] of Object.entries({
  LEARNING_E2E_MANAGER_EMAIL: managerEmail,
  LEARNING_E2E_MANAGER_PASSWORD: managerPassword,
  LEARNING_E2E_STUDENT_CODE: studentCode,
  LEARNING_E2E_STUDENT_PASSWORD: studentPassword,
})) {
  if (!value) throw new Error(`${name} is required for learning-tree E2E.`);
}

async function signIn(page: Page, kind: "manager" | "student") {
  await page.goto("/login");
  if (kind === "student") {
    await page.getByRole("button", { name: "هنرجو" }).click();
    await page.getByLabel("کد هنرجویی").fill(studentCode!);
    await page.getByLabel("گذرواژه").fill(studentPassword!);
  } else {
    await page.getByRole("button", { name: "مدیر و کارکنان" }).click();
    await page.getByLabel("ایمیل حساب کاربری").fill(managerEmail!);
    await page.getByLabel("گذرواژه").fill(managerPassword!);
  }
  await page.getByRole("button", { name: "ورود امن" }).click();
}

test("manager can open the learning management workspace without mutating data", async ({ page }) => {
  await signIn(page, "manager");
  await page.waitForURL(url => url.pathname === "/" || url.pathname === "/learning-paths", { timeout: 20_000 });
  await page.goto("/learning-paths");
  await expect(page.getByRole("heading", { name: "مدیریت یادگیری" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "ساخت و تخصیص برنامه" })).toBeVisible();
  await expect(page.getByText("کتابخانه محتوا")).toBeVisible();
  await expect(page).not.toHaveURL(/\/login/);
});

test("student can open assigned learning and establish its Supabase Realtime websocket", async ({ page }) => {
  await signIn(page, "student");
  await page.waitForURL(url => url.pathname === "/my-training" || url.pathname === "/my-learning", { timeout: 20_000 });

  // Subscribe to the event only after leaving the training page so an earlier
  // socket cannot produce a false positive for the learning page.
  const realtimeSocket = page.waitForEvent("websocket", {
    predicate: socket => socket.url().includes("/realtime/v1/websocket"),
    timeout: 20_000,
  });
  await page.goto("/my-learning");
  await expect(page.getByRole("heading", { name: "اهداف و مسیر یادگیری" })).toBeVisible();
  await expect(page).not.toHaveURL(/\/login/);

  const socket = await realtimeSocket;
  expect(socket.url()).toContain("/realtime/v1/websocket");
});
