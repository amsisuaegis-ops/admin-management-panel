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

function captureRouteErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  // app/error.tsx reports caught React route failures through this diagnostic.
  page.on("console", message => {
    if (
      message.type() === "error" &&
      (message.text().includes("Application route error:") ||
        message.text().includes("Learning section render error:"))
    ) {
      errors.push(message.text());
    }
  });
  return errors;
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

test("manager can open the learning management workspace without uncaught browser errors", async ({ page }) => {
  const pageErrors = captureRouteErrors(page);
  await signIn(page, "manager");
  await page.waitForURL(url => url.pathname === "/" || url.pathname === "/learning-paths", { timeout: 20_000 });
  await page.goto("/learning-paths");
  await expect(page.getByRole("heading", { name: "مدیریت یادگیری" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "ساخت و تخصیص برنامه" })).toBeVisible();
  await expect(page.getByText("کتابخانه محتوا")).toBeVisible();
  await expect(page).not.toHaveURL(/\/login/);
  await expect(page.getByRole("heading", { name: "مشکلی در بارگذاری صفحه پیش آمد" })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: /خطا در بخش/ })).toHaveCount(0);
  await expect(page.getByText(/مجموعه‌های آموزشی بارگذاری نشد|دریافت اطلاعات برنامه‌های هنرجویان کامل نشد/)).toHaveCount(0);
  expect(pageErrors, "Manager route and its isolated sections must not throw or report a caught render error").toEqual([]);
});

function parseSocketFrame(payload: string | Buffer): Record<string, unknown> | null {
  try {
    const value = JSON.parse(typeof payload === "string" ? payload : payload.toString("utf8"));
    return value && typeof value === "object" ? value as Record<string, unknown> : null;
  } catch {
    return null;
  }
}

async function waitForRealtimeJoinAcknowledgement(page: Page, timeout = 20_000) {
  let socket: import("@playwright/test").WebSocket | undefined;
  const joinRefs = new Set<string>();

  return new Promise<import("@playwright/test").WebSocket>((resolve, reject) => {
    const cleanup = () => {
      clearTimeout(timer);
      page.off("websocket", onSocket);
      socket?.off("framesent", onSent);
      socket?.off("framereceived", onReceived);
      socket?.off("close", onClose);
    };

    const timer = setTimeout(() => {
      cleanup();
      reject(new Error("Supabase Realtime channel did not acknowledge its join."));
    }, timeout);

    const onSent = (payload: string | Buffer) => {
      const frame = parseSocketFrame(payload);
      if (frame?.event === "phx_join" && typeof frame.ref === "string") joinRefs.add(frame.ref);
    };

    const onReceived = (payload: string | Buffer) => {
      const frame = parseSocketFrame(payload);
      const response = frame?.payload as Record<string, unknown> | undefined;
      if (frame?.event === "phx_reply" && typeof frame.ref === "string" && joinRefs.has(frame.ref) && response?.status === "ok" && socket) {
        const acknowledgedSocket = socket;
        cleanup();
        resolve(acknowledgedSocket);
      }
    };

    const onClose = () => {
      cleanup();
      reject(new Error("Supabase Realtime websocket closed before channel join was acknowledged."));
    };

    const onSocket = (candidate: import("@playwright/test").WebSocket) => {
      if (!candidate.url().includes("/realtime/v1/websocket")) return;
      socket = candidate;
      // Attach frame handlers synchronously inside the page websocket event,
      // before the page can send its first phx_join frame.
      socket.on("framesent", onSent);
      socket.on("framereceived", onReceived);
      socket.on("close", onClose);
    };

    page.on("websocket", onSocket);
  });
}

test("student can open assigned learning and establish its Supabase Realtime websocket without uncaught browser errors", async ({ page }) => {
  const pageErrors = captureRouteErrors(page);
  await signIn(page, "student");
  await page.waitForURL(url => url.pathname === "/my-training" || url.pathname === "/my-learning", { timeout: 20_000 });

  // Arm the listener before navigation so the channel-join acknowledgement
  // cannot race ahead of the test's frame listeners.
  const realtimeJoin = waitForRealtimeJoinAcknowledgement(page);
  await page.goto("/my-learning");
  await expect(page.getByRole("heading", { name: "اهداف و مسیر یادگیری" })).toBeVisible();
  await expect(page).not.toHaveURL(/\/login/);

  // A WebSocket upgrade alone is insufficient: require Supabase to accept
  // the channel join (phx_reply status=ok) before calling Realtime connected.
  const socket = await realtimeJoin;
  expect(socket.url()).toContain("/realtime/v1/websocket");
  await expect(page.getByRole("heading", { name: "مشکلی در بارگذاری صفحه پیش آمد" })).toHaveCount(0);
  expect(pageErrors, "Student route must not throw or report a caught route error").toEqual([]);
});
