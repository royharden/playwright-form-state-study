import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(fileURLToPath(import.meta.url));
const html = fs.readFileSync(path.join(root, "form.html"), "utf8");
const browsersPath = process.env.PLAYWRIGHT_BROWSERS_PATH;

function fail(message) {
  console.error(message);
  process.exitCode = 1;
}

function listeningSockets() {
  const found = [];
  for (const file of ["/proc/net/tcp", "/proc/net/tcp6"]) {
    let text = "";
    try {
      text = fs.readFileSync(file, "utf8");
    } catch {
      continue;
    }
    for (const line of text.split("\n").slice(1)) {
      const parts = line.trim().split(/\s+/);
      if (parts.length > 3 && parts[3] === "0A") found.push(`${file}:${parts[1]}`);
    }
  }
  return found;
}

async function requireRole(page, role, name) {
  const locator = page.getByRole(role, { name, exact: true });
  if ((await locator.count()) !== 1 || !(await locator.isVisible())) {
    throw new Error(`expected one visible ${role} named ${JSON.stringify(name)}`);
  }
}

async function requireAbsent(page, role, name) {
  const locator = page.getByRole(role, { name, exact: true });
  if ((await locator.count()) !== 0) {
    throw new Error(`expected no ${role} named ${JSON.stringify(name)}`);
  }
}

async function focusName(page) {
  for (let step = 0; step < 3; step += 1) {
    const id = await page.evaluate(() => document.activeElement?.id);
    if (id === "name") return;
    await page.keyboard.press("Shift+Tab");
  }
  throw new Error("could not focus Name with the keyboard");
}

function pinnedShellPath() {
  return path.join(
    browsersPath,
    "chromium_headless_shell-1248",
    "chrome-headless-shell-linux64",
    "chrome-headless-shell",
  );
}

const packageJson = JSON.parse(fs.readFileSync(path.join(root, "node_modules", "playwright-core", "package.json"), "utf8"));
const browsersJson = JSON.parse(fs.readFileSync(path.join(root, "node_modules", "playwright-core", "browsers.json"), "utf8"));
const shellDescriptor = browsersJson.browsers.find((browser) => browser.name === "chromium-headless-shell");

if (packageJson.version !== "1.64.1" || shellDescriptor?.revision !== "1248") {
  fail(`package provenance mismatch: playwright-core ${packageJson.version}, headless revision ${shellDescriptor?.revision}`);
} else if (!browsersPath) {
  fail("PLAYWRIGHT_BROWSERS_PATH is required");
} else if (chromium.executablePath() !== path.join(browsersPath, "chromium-1248", "chrome-linux64", "chrome")) {
  fail(`chromium.executablePath() is not pinned revision 1248: ${chromium.executablePath()}`);
} else if (!fs.existsSync(pinnedShellPath())) {
  fail(`pinned headless shell is not installed: ${pinnedShellPath()}`);
} else {
  const shellPath = pinnedShellPath();
  const requests = [];
  const urls = [];
  const beforeListen = new Set(listeningSockets());
  let browser;
  let context;
  let page;
  try {
    browser = await chromium.launch({
      headless: true,
      chromiumSandbox: true,
      args: [
        "--disable-background-networking",
        "--disable-component-update",
        "--disable-sync",
        "--disable-default-apps",
        "--disable-extensions",
        "--no-first-run",
        "--no-default-browser-check",
      ],
    });
    context = await browser.newContext();
    page = await context.newPage();
    page.on("request", (request) => requests.push(request.url()));
    page.on("framenavigated", (frame) => {
      if (frame === page.mainFrame()) urls.push(frame.url());
    });
    await page.setContent(html, { waitUntil: "load" });
    if (page.url() !== "about:blank") throw new Error(`unexpected url ${page.url()}`);

    await page.keyboard.press("Tab");
    if (await page.evaluate(() => document.activeElement?.id) !== "name") {
      throw new Error("first Tab did not focus Name");
    }
    await page.keyboard.press("Tab");
    if (await page.evaluate(() => document.activeElement?.id) !== "save") {
      throw new Error("second Tab did not focus Save");
    }
    await page.keyboard.press("Shift+Tab");
    if (await page.evaluate(() => document.activeElement?.id) !== "name") {
      throw new Error("Shift+Tab did not return to Name");
    }

    await page.keyboard.press("Enter");
    await requireRole(page, "alert", "Name is required");
    await requireAbsent(page, "status", "Saved: Ada");

    await focusName(page);
    await page.keyboard.type("   ");
    await page.keyboard.press("Enter");
    await requireRole(page, "alert", "Name is required");
    await requireAbsent(page, "status", "Saved: Ada");

    await focusName(page);
    await page.keyboard.press("Control+A");
    await page.keyboard.press("Backspace");
    await page.keyboard.type("Ada");
    await page.keyboard.press("Enter");
    await requireAbsent(page, "alert", "Name is required");
    await requireRole(page, "status", "Saved: Ada");
    await requireRole(page, "textbox", "Name");
    await requireRole(page, "button", "Save");

    await focusName(page);
    await page.keyboard.press("Control+A");
    await page.keyboard.press("Backspace");
    await page.keyboard.press("Enter");
    await requireRole(page, "alert", "Name is required");
    await requireAbsent(page, "status", "Saved: Ada");
    if ((await page.locator("#success").textContent()) !== "") {
      throw new Error("blank resubmit left stale success text");
    }

    await page.evaluate(() => {
      document.getElementById("error").hidden = true;
    });
    let negativeFailed = false;
    try {
      await requireRole(page, "alert", "Name is required");
    } catch {
      negativeFailed = true;
    }
    if (!negativeFailed) throw new Error("negative control did not fail");

    if (requests.length !== 0) throw new Error(`network requests: ${requests.join(" ")}`);
    if (!urls.every((url) => url === "about:blank")) throw new Error(`navigation: ${urls.join(" ")}`);
    const added = listeningSockets().filter((row) => !beforeListen.has(row));
    if (added.length !== 0) throw new Error(`listener opened: ${added.join(" ")}`);

    console.log(JSON.stringify({
      status: "pass",
      requests: requests.length,
      url: page.url(),
      negativeControl: "failed-as-required",
      shell: shellPath,
    }));
  } finally {
    await page?.close().catch(() => {});
    await context?.close().catch(() => {});
    await browser?.close().catch(() => {});
  }
}
