import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Browser, type Page } from "@playwright/test";

const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAEklEQVR4nGP4z8CAFWEXHbQSACj/P8Fu7N9hAAAAAElFTkSuQmCC", "base64");
const wide = { width: 1360, height: 850 };

/** Every page has to work with a screen reader and may not be wider than the window. */
async function look(page: Page, name: string) {
  await expect(page.getByRole("heading", { level: 1 }).last()).toBeVisible();
  // The cards fade in, and half a colour has too little contrast.
  await page.waitForTimeout(900);
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect.soft(violations.map(({ id, nodes }) => `${name}: ${id} ${nodes[0]?.html}`)).toEqual([]);
  expect.soft(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${name} is too wide`).toBeLessThanOrEqual(0);
  if (process.env.SCREENSHOTS) await page.screenshot({ path: `${process.env.SCREENSHOTS}/${name}.png` });
}

/** The tests need no pictures from the servers of OpenStreetMap. */
async function open(browser: Browser, options: Parameters<Browser["newContext"]>[0] = {}) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, ...options });
  await context.route("https://tile.openstreetmap.org/**", (route) => route.fulfill({ contentType: "image/png", body: png }));
  return { context, page: await context.newPage() };
}
const demo = async (page: Page, side: "worker" | "office") => {
  await page.goto("/");
  await page.getByRole("button", { name: side === "worker" ? "Try it as a worker" : "Try it as the office" }).click();
  await expect(page.getByRole("heading", { level: 1, name: side === "worker" ? /Driton/ : /Mira/ })).toBeVisible();
};

test("a worker does a whole job without a connection", async ({ browser }) => {
  const { context, page } = await open(browser);
  await page.goto("/");
  await look(page, "welcome");
  await demo(page, "worker");
  await look(page, "today");
  // The web app needs a moment to put itself into the browser.
  await expect.poll(() => page.evaluate(async () => (await (await caches.open("fieldflow-1")).keys()).filter(({ url }) => /\.(js|ttf)/.test(url)).length)).toBeGreaterThan(3);

  await context.setOffline(true);
  await page.getByRole("link", { name: /Install a water heater/ }).click();
  // The first page has the same button, so the job has to be open.
  await expect(page.getByRole("heading", { level: 1, name: "Install a water heater" })).toBeVisible();
  await page.getByRole("button", { name: "Accept the job" }).click();
  await page.getByRole("button", { name: "I’m on my way" }).click();
  await page.getByRole("button", { name: "I’m here" }).click({ timeout: 10_000 });
  await page.getByRole("button", { name: "Start the work" }).click({ timeout: 10_000 });
  await expect(page.getByText(/Working since/)).toBeVisible({ timeout: 10_000 });
  await expect(page.getByRole("status").getByText("The office can’t be reached. You can go on working. 4 entries wait on this phone.")).toBeVisible();
  await page.getByRole("checkbox", { name: "Turn off the water" }).click();
  await page.getByLabel("Note for the team").last().fill("The old heater was full of chalk");
  await page.getByRole("button", { name: "Add the note" }).click();
  await page.getByRole("button", { name: "Add material" }).click();
  await page.getByLabel("What did you use?").fill("Safety valve");
  await page.getByLabel("Amount").fill("2");
  await page.getByLabel("Price for one, in euro").fill("12,50");
  await page.getByRole("button", { name: "Add it" }).click();
  await expect(page.getByText("25.00 €").first()).toBeVisible();
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Add a photo" }).click();
  await (await chooser).setFiles({ name: "heater.png", mimeType: "image/png", buffer: png });
  await expect(page.getByLabel("Photo 1, waits on this phone").locator("img")).toBeVisible();
  await look(page, "job-offline");

  // Even when the phone was switched off in between.
  await page.reload();
  await expect(page.getByRole("status").getByText("8 entries wait on this phone")).toBeVisible();
  await expect(page.getByRole("checkbox", { name: "Turn off the water" })).toBeChecked();
  await page.getByRole("button", { name: "Finish the job" }).click();
  await page.getByLabel("What was done?").fill("New heater mounted and tested.");
  const field = (await page.getByRole("img", { name: /Field for the signature/ }).boundingBox())!;
  await page.mouse.move(field.x + 40, field.y + 60);
  await page.mouse.down();
  for (let step = 0; step < 12; step++) await page.mouse.move(field.x + 40 + step * 18, field.y + 60 + (step % 2 ? 24 : -24));
  await page.mouse.up();
  await page.getByLabel("Name of the person who signs").fill("B. Dodona");
  await look(page, "finish");
  await page.getByRole("button", { name: "Finish the job" }).click();
  await expect(page.getByRole("status").getByText("9 entries wait on this phone")).toBeVisible({ timeout: 10_000 });

  await context.setOffline(false);
  await expect(page.getByText("on this phone")).toHaveCount(0, { timeout: 30_000 });
  await look(page, "job-done");
  const report = context.waitForEvent("page");
  await page.getByRole("link", { name: "Open the page" }).click();
  const customer = await report;
  await expect(customer.getByText("New heater mounted and tested.")).toBeVisible();
  await expect(customer.getByText("B. Dodona")).toBeVisible();
  await expect(customer.getByText("Safety valve")).toBeVisible();
  expect(await customer.getByRole("img", { name: "Photo 1 of the work" }).evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
  await look(customer, "report");
  await customer.locator("label[for=s5]").click();
  await customer.getByLabel("What was good, and what was not?").fill("Very clean work");
  await customer.getByRole("button", { name: "Send to the team" }).click();
  await expect(customer.getByText("Very clean work")).toBeVisible();
  await customer.close();

  // The other side: the office sees all of it.
  await page.getByRole("link", { name: "Back" }).click();
  await page.getByRole("link", { name: "Me", exact: true }).click();
  await look(page, "me");
  await page.getByRole("button", { name: "Go on as the office" }).click();
  await expect(page.getByRole("heading", { level: 1, name: /Mira/ })).toBeVisible();
  await page.getByRole("link", { name: "Jobs", exact: true }).click();
  await page.getByRole("radio", { name: "Done", exact: true }).click();
  await page.getByRole("link", { name: /Install a water heater/ }).click();
  await expect(page.getByText("The old heater was full of chalk").first()).toBeVisible();
  await expect(page.getByText("Very clean work").first()).toBeVisible();
  await context.close();
});

test("a team starts, and the office cancels a job while the worker is away", async ({ browser }) => {
  const { context: desk, page: office } = await open(browser, { viewport: wide });
  await office.goto("/");
  await look(office, "wide-welcome");
  await office.getByRole("button", { name: "Create a team" }).click();
  const stamp = Date.now();
  await office.getByLabel("Name of the company or team").fill("Hoti Water");
  await office.getByLabel("Your name").fill("Mira Hoti");
  await office.getByLabel("Email").fill(`mira.${stamp}@example.com`);
  await office.getByLabel("Password").fill("a long password");
  await look(office, "wide-sign-in");
  await office.getByRole("button", { name: "Create the team" }).click();
  // The browser goes back to the first page a moment after the menu can be seen.
  await office.waitForURL("/");
  await expect(office.getByRole("heading", { level: 1, name: /Mira/ })).toBeVisible();
  await office.getByRole("link", { name: "Team", exact: true }).click();
  const code = (await office.getByText(/^[A-Z0-9]{8}$/).textContent())!;
  await look(office, "wide-team");

  const { context: pocket, page: worker } = await open(browser, { colorScheme: "dark" });
  await worker.goto(`/sign-in?mode=join&code=${code}`);
  await expect(worker.getByLabel("Code from your office")).toHaveValue(code);
  await worker.getByLabel("Your name").fill("Driton");
  await worker.getByLabel("Email").fill(`driton.${stamp}@example.com`);
  await worker.getByLabel("Password").fill("a long password");
  await look(worker, "join-dark");
  await worker.getByRole("button", { name: "Join the team" }).click();
  await expect(worker.getByRole("heading", { level: 1, name: /Driton/ })).toBeVisible();

  await office.getByRole("button", { name: "Change skills and days" }).click({ timeout: 30_000 });
  await office.getByRole("button", { name: "Water" }).click();
  await office.getByLabel("Tools in the car").fill("Pipe press");
  await office.getByRole("button", { name: "Save", exact: true }).click();
  await expect(office.getByText("Pipe press")).toBeVisible();
  await office.getByRole("link", { name: "New job" }).or(office.getByRole("button", { name: "New job" })).first().click();
  await office.getByLabel("What has to be done?").fill("Leak in the kitchen");
  await office.getByLabel("Customer", { exact: true }).fill("Nora Osmani");
  await office.getByLabel("Address").fill("Rr. Luan Haradinaj 40");
  await office.getByLabel("Time", { exact: true }).fill("930");
  await office.getByLabel("What has to come along?").fill("Pipe press");
  await office.getByRole("button", { name: "Add a point" }).click();
  await office.getByLabel("Point 1").fill("Find the leak");
  await office.getByRole("button", { name: "Best fit: Driton" }).click();
  await expect(office.getByRole("radio", { name: "Driton" })).toBeChecked();
  await look(office, "wide-edit");
  await office.getByRole("button", { name: "Save the job" }).click();
  await expect(office.getByRole("heading", { level: 1, name: "Team" })).toBeVisible();
  await office.getByRole("link", { name: "Jobs", exact: true }).click();

  await expect(worker.getByRole("link", { name: /Leak in the kitchen/ }).first()).toBeVisible({ timeout: 30_000 });
  await worker.getByRole("link", { name: /Leak in the kitchen/ }).first().click();
  await look(worker, "job-dark");
  await pocket.setOffline(true);
  await worker.getByLabel("Note for the team").last().fill("I am at the door");
  await worker.getByRole("button", { name: "Add the note" }).click();
  await office.getByRole("link", { name: /09:30.*Leak in the kitchen/s }).click();
  await office.getByRole("button", { name: "Cancel the job" }).click();
  await office.getByRole("button", { name: "Yes, cancel it" }).click();
  await expect(office.getByText("Cancelled").first()).toBeVisible();
  await pocket.setOffline(false);
  await expect(worker.getByRole("status").getByText("The office has cancelled this job. You wrote: “I am at the door”")).toBeVisible({ timeout: 30_000 });
  await look(worker, "refused-dark");
  await worker.getByRole("button", { name: "I have read it" }).click();
  await expect(worker.getByText("You wrote")).toHaveCount(0);

  await office.getByRole("link", { name: /Mira Hoti Hoti Water/ }).click();
  await office.getByRole("button", { name: "Delete the account" }).click();
  await office.getByRole("button", { name: "Yes, delete it" }).click();
  await expect(office.getByRole("button", { name: "Create a team" })).toBeVisible();
  await desk.close();
  await pocket.close();
});

test("the office plans the day on the board, in the week and on the map", async ({ browser }) => {
  const { context, page } = await open(browser, { viewport: { width: 1360, height: 1250 } });
  await demo(page, "office");
  await look(page, "wide-today");
  await page.getByRole("link", { name: /^Dispatch/ }).click();
  await look(page, "wide-day");

  // Pull "Seal the bathroom window" into the column of Blerim, to two o'clock.
  const slip = page.getByRole("button", { name: /Seal the bathroom window/ });
  const start = (await slip.boundingBox())!;
  const column = (await page.getByText("Blerim Krasniqi").first().boundingBox())!;
  const seven = (await page.getByText("7:00", { exact: true }).boundingBox())!;
  const target = { x: column.x + 40, y: seven.y + 9 + 7 * 62 + 18 };
  await page.mouse.move(start.x + 30, start.y + 20);
  await page.mouse.down();
  await page.mouse.move(target.x, target.y - 40, { steps: 8 });
  await page.mouse.move(target.x, target.y, { steps: 4 });
  await page.mouse.up();
  await expect(page.getByRole("button", { name: /^14:00 Seal the bathroom window/ })).toBeVisible();

  // Or press a job, and see who fits best and why.
  await page.getByRole("button", { name: /Offer for a new bathroom/ }).click();
  await expect(page.getByText("Best fit")).toBeVisible();
  await expect(page.getByText("Knows water").first()).toBeVisible();
  await look(page, "wide-assign");
  await page.getByRole("button", { name: "Give the job" }).first().click();
  await expect(page.getByText("Best fit")).toHaveCount(0);

  await page.getByRole("radio", { name: "Week" }).click();
  await look(page, "wide-week");
  await page.getByRole("radio", { name: "Map" }).click();
  await expect(page.getByText("Blerim Krasniqi shares the way to the customer.")).toBeVisible();
  await page.getByRole("button", { name: /^Radiator stays cold/ }).click();
  await expect(page.getByText("Has the job now")).toBeVisible();
  await look(page, "wide-map");
  await context.close();
});

test("a customer asks for a visit, and the office answers", async ({ browser }) => {
  const { context, page } = await open(browser, { viewport: wide });
  await demo(page, "office");
  await page.getByRole("link", { name: "Customers" }).click();
  await look(page, "wide-customers");
  const opened = context.waitForEvent("page");
  await page.getByRole("link", { name: "Open the page" }).click();
  const customer = await opened;
  await look(customer, "request");
  await customer.getByLabel("What has to be done?").fill("Water drips from the ceiling");
  await customer.getByLabel("Your name").fill("Era Gashi");
  await customer.getByLabel("Address").fill("Rr. e Dibrës 3");
  await customer.getByLabel("Phone").fill("+383 40 000 000");
  await customer.getByRole("button", { name: "Send the request" }).click();
  await look(customer, "request-sent");
  await customer.getByLabel("Your message").fill("Please be quick");
  await customer.getByRole("button", { name: "Send", exact: true }).click();
  await expect(customer.getByText("Please be quick")).toBeVisible();

  await page.getByRole("link", { name: /^News/ }).click();
  await look(page, "wide-news");
  await page.getByRole("link", { name: /Era Gashi asked for a visit/ }).click();
  await expect(page.getByRole("heading", { name: "Plan this request" })).toBeVisible();
  await page.getByRole("radio", { name: "Message to the customer" }).click();
  await page.getByLabel("Message to the customer").last().fill("We come tomorrow");
  await page.getByRole("button", { name: /^Send/ }).last().click();
  await expect(customer.getByText("We come tomorrow")).toBeVisible({ timeout: 40_000 });
  await context.close();
});

test("devices, team and reports", async ({ browser }) => {
  const { context, page } = await open(browser, { viewport: wide });
  await demo(page, "office");
  await page.getByRole("link", { name: "Devices" }).click();
  await look(page, "wide-devices");
  await page.getByRole("button", { name: "New device" }).click();
  await page.getByLabel("What is it?").fill("Solar pump");
  await page.getByLabel("Customer", { exact: true }).fill("Nora Osmani");
  await page.getByLabel("Address").fill("Rr. Luan Haradinaj 40");
  await page.getByLabel("Built in on").fill("1.2.2020");
  await page.getByLabel("Months between two services").fill("12");
  await look(page, "wide-device-edit");
  await page.getByRole("button", { name: "Save the device" }).click();
  await page.getByRole("link", { name: /Solar pump.*Service was due/s }).click();
  await expect(page.getByRole("img", { name: /QR code/ })).toBeVisible();
  await look(page, "wide-device");
  await page.getByRole("button", { name: "Plan a service" }).click();
  await expect(page.getByLabel("What has to be done?")).toHaveValue("Service: Solar pump");
  await page.getByRole("link", { name: "Team", exact: true }).click();
  await expect(page.getByText("Works now: Blocked drain")).toBeVisible();
  await look(page, "wide-people");
  await page.getByRole("link", { name: "Reports" }).click();
  await look(page, "wide-reports");
  const file = page.waitForEvent("download");
  await page.getByRole("button", { name: "Save as a table" }).click();
  expect((await file).suggestedFilename()).toMatch(/^report-.*\.csv$/);
  await page.goto("/credits");
  await look(page, "wide-credits");
  await context.close();
});

test("every page of the office fits on a dark phone", async ({ browser }) => {
  const { context, page } = await open(browser, { colorScheme: "dark" });
  await demo(page, "office");
  for (const [name, path] of [["today", "/"], ["dispatch", "/plan"], ["week", "/plan?view=week"], ["map", "/plan?view=map"], ["jobs", "/jobs"], ["customers", "/customers"], ["devices", "/devices"], ["reports", "/reports"], ["news", "/news"], ["new-job", "/job/edit"], ["more", "/me"]] as const) {
    await page.goto(path);
    await look(page, `phone-${name}-dark`);
  }
  await context.close();
});
