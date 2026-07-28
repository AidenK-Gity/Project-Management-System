import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(err.message));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  (page as unknown as { _errors: string[] })._errors = errors;
});

async function createProject(page: import("@playwright/test").Page, name: string) {
  await page.getByRole("button", { name: "New project" }).click();
  await page.getByPlaceholder("Project name").fill(name);
  await page.getByRole("button", { name: "Create" }).click();
  await expect(page.getByText(name, { exact: true })).toBeVisible();
}

test("home screen loads and shows the empty-state new-project tile", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("button", { name: "New project" })).toBeVisible();
});

test("create a project widget and open it into the canvas", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Kitchen Remodel");

  await page.getByText("Kitchen Remodel", { exact: true }).click();
  await expect(page.getByText("← Projects")).toBeVisible();
  await expect(page.locator('button[title="Text box"]')).toBeVisible();
});

test("golden path: add a text box, a sticky note, draw a stroke, and drag an item", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Map It Out");
  await page.getByText("Map It Out", { exact: true }).click();

  const canvasRoot = page.locator('[style*="touch-action: none"]').first();
  await expect(canvasRoot).toBeVisible();
  const box = (await canvasRoot.boundingBox())!;

  // Add a text box: select the text tool, click to place it, type, blur.
  await page.locator('button[title="Text box"]').click();
  await canvasRoot.click({ position: { x: 200, y: 150 } });
  const activeText = page.locator('[contenteditable="true"]').first();
  await activeText.click();
  await activeText.type("Design layout");
  await page.keyboard.press("Escape");
  await expect(page.getByText("Design layout")).toBeVisible();

  // Add a sticky note.
  await page.locator('button[title="Sticky note"]').click();
  await canvasRoot.click({ position: { x: 450, y: 150 } });
  await page.keyboard.press("Escape");

  // Draw a freehand stroke with the pen tool — should produce a filled SVG path.
  await page.locator('button[title="Draw"]').click();
  await page.mouse.move(box.x + 250, box.y + 350);
  await page.mouse.down();
  await page.mouse.move(box.x + 320, box.y + 380, { steps: 6 });
  await page.mouse.move(box.x + 380, box.y + 340, { steps: 6 });
  await page.mouse.up();
  await expect(page.locator("svg path[fill]").first()).toBeVisible();

  // Drag the text box and confirm it actually moved (free-floating positioning).
  await page.locator('button[title="Select / move (V)"]').click();
  // One level up from the contentEditable div is the ItemView wrapper —
  // the actual positioned/draggable box for this item.
  const textBox = page.getByText("Design layout").locator("..");
  const before = (await textBox.boundingBox())!;
  await page.mouse.move(before.x + before.width / 2, before.y + before.height / 2);
  await page.mouse.down();
  await page.mouse.move(before.x + before.width / 2 + 120, before.y + before.height / 2 + 80, { steps: 8 });
  await page.mouse.up();
  const after = (await textBox.boundingBox())!;
  expect(Math.abs(after.x - before.x)).toBeGreaterThan(50);

  const errors = (page as unknown as { _errors: string[] })._errors;
  expect(errors, `console/page errors: ${errors.join("\n")}`).toEqual([]);
});

test("undo removes the last item and a reload restores persisted state", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Persistence Check");
  await page.getByText("Persistence Check", { exact: true }).click();

  const canvasRoot = page.locator('[style*="touch-action: none"]').first();
  await page.locator('button[title="Sticky note"]').click();
  await canvasRoot.click({ position: { x: 200, y: 200 } });
  const note = page.locator('[contenteditable="true"]').first();
  await note.click();
  await note.type("Remember this");
  await page.keyboard.press("Escape");
  await expect(page.getByText("Remember this")).toBeVisible();

  // Ctrl+Z should undo the note creation itself (one gesture = one undo step).
  await page.keyboard.press("Control+z");
  await expect(page.getByText("Remember this")).not.toBeVisible();

  await page.keyboard.press("Control+Shift+z");
  await expect(page.getByText("Remember this")).toBeVisible();

  // Saves are debounced (see PersistedProjectDoc's SAVE_DEBOUNCE_MS) —
  // give it a moment to flush to IndexedDB before reloading. There's also
  // a best-effort flush-on-unload safeguard for the case where a reload
  // happens before the debounce fires, but the test itself shouldn't
  // depend on unload-timing being reliable under automation.
  await page.waitForTimeout(600);

  // Reload: data lives in IndexedDB (BrowserPlatform), not React state, so
  // this proves the doc's update log actually persisted, not just that the
  // in-memory Y.Doc still had it.
  await page.reload();
  await page.getByText("Persistence Check", { exact: true }).click();
  await expect(page.getByText("Remember this")).toBeVisible();
});

test("dock mode toggles to a compact panel and back to the full board", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Dock Check");

  await page.locator('button[title="Dock to side (Ctrl/Cmd+Shift+D)"]').click();
  await expect(page.getByText("Dock Check")).toBeVisible();
  await expect(page.getByPlaceholder(/Quick capture/)).toBeVisible();
  await expect(page.getByRole("button", { name: "New project" })).not.toBeVisible();

  await page.locator('button[title="Expand"]').click();
  await expect(page.getByRole("button", { name: "New project" })).toBeVisible();
});
