import { chromium, expect, test } from "@playwright/test";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { dirname } from "node:path";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const testDir = dirname(fileURLToPath(import.meta.url));
const extensionPath = resolve(testDir, "../../dist");

test("built extension manifest points to generated assets", async () => {
  const manifest = JSON.parse(await readFile(resolve(extensionPath, "manifest.json"), "utf8"));

  expect(manifest.manifest_version).toBe(3);
  expect(existsSync(resolve(extensionPath, manifest.background.service_worker))).toBe(true);
  expect(existsSync(resolve(extensionPath, manifest.content_scripts[0].js[0]))).toBe(true);
  expect(existsSync(resolve(extensionPath, manifest.side_panel.default_path))).toBe(true);
  expect(existsSync(resolve(extensionPath, manifest.options_page))).toBe(true);
});

test("loads the unpacked extension and opens options", async () => {
  test.skip(!process.env.PRISM_EXTENSION_E2E, "Set PRISM_EXTENSION_E2E=1 after installing Playwright browsers.");

  const context = await chromium.launchPersistentContext("", {
    headless: false,
    args: [`--disable-extensions-except=${extensionPath}`, `--load-extension=${extensionPath}`]
  });

  try {
    const [serviceWorker] = context.serviceWorkers();
    const worker = serviceWorker ?? (await context.waitForEvent("serviceworker"));
    const extensionId = new URL(worker.url()).host;
    const page = await context.newPage();

    await page.goto(`chrome-extension://${extensionId}/options.html`);
    await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();
    await page.getByLabel("Model").fill("gpt-5.5");
    await page.getByRole("button", { name: "Save settings" }).click();
    await expect(page.getByText("Saved")).toBeVisible();
  } finally {
    await context.close();
  }
});
