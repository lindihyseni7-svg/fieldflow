import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAEklEQVR4nGP4z8CAFWEXHbQSACj/P8Fu7N9hAAAAAElFTkSuQmCC", "base64");

/** Every page has to work with a screen reader and may not be wider than the window. */
async function look(page: Page, name: string) {
  await expect(page.getByRole("heading", { level: 1 }).last()).toBeVisible();
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect.soft(violations.map(({ id, nodes }) => `${name}: ${id} ${nodes[0]?.html}`)).toEqual([]);
  expect.soft(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${name} is too wide`).toBeLessThanOrEqual(0);
  if (process.env.SCREENSHOTS) await page.screenshot({ path: `${process.env.SCREENSHOTS}/${name}.png` });
}

test("a worker does a whole job without a connection", async ({ page, context }) => {
  await page.goto("/");
  await look(page, "welcome");
  await page.getByRole("button", { name: "Try it as a worker" }).click();
  await expect(page.getByRole("link", { name: /Install a water heater/ })).toBeVisible();
  await look(page, "jobs");
  // The web app needs a moment to put itself into the browser.
  await expect.poll(() => page.evaluate(async () => (await (await caches.open("fieldflow-1")).keys()).filter(({ url }) => /\.(js|ttf)/.test(url)).length)).toBeGreaterThan(3);

  await context.setOffline(true);
  await page.getByRole("link", { name: /Install a water heater/ }).click();
  await page.getByRole("button", { name: "Start the work" }).click();
  await expect(page.getByText(/Working since/)).toBeVisible({ timeout: 10_000 });
  await expect(page.getByRole("status").getByText("The office can’t be reached. You can go on working. 1 entry waits on this phone.")).toBeVisible();
  await page.getByRole("checkbox", { name: "Turn off the water" }).click();
  await page.getByLabel("Note for the office").fill("The old heater was full of chalk");
  await page.getByRole("button", { name: "Add the note" }).click();
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Add a photo" }).click();
  await (await chooser).setFiles({ name: "heater.png", mimeType: "image/png", buffer: png });
  await expect(page.getByLabel("Photo 1, waits on this phone").locator("img")).toBeVisible();
  await look(page, "job-offline");

  // Even when the phone was switched off in between.
  await page.reload();
  await expect(page.getByRole("status").getByText("4 entries wait on this phone")).toBeVisible();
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
  await expect(page.getByText("The report is ready when this phone has a connection.")).toBeVisible({ timeout: 10_000 });

  await context.setOffline(false);
  await expect(page.getByRole("link", { name: "Open the report for the customer" })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText("on this phone")).toHaveCount(0);
  await look(page, "job-done");
  const report = context.waitForEvent("page");
  await page.getByRole("link", { name: "Open the report for the customer" }).click();
  const customer = await report;
  await expect(customer.getByText("New heater mounted and tested.")).toBeVisible();
  await expect(customer.getByText("B. Dodona")).toBeVisible();
  await expect(customer.getByRole("img", { name: "Photo 1 of the work" })).toBeVisible();
  expect(await customer.getByRole("img", { name: "Photo 1 of the work" }).evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
  await look(customer, "report");
  await customer.close();

  // The other side: the office sees all of it.
  await page.getByRole("link", { name: "Back" }).click();
  await page.getByRole("link", { name: "Me", exact: true }).click();
  await look(page, "me");
  await page.getByRole("button", { name: "Go on as the office" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Mira Hoti" })).toBeVisible();
  await page.getByRole("link", { name: "Jobs" }).click();
  await page.getByRole("radio", { name: "Done", exact: true }).click();
  await page.getByRole("link", { name: /Install a water heater/ }).click();
  await expect(page.getByText("The old heater was full of chalk")).toBeVisible();
});

test("the office makes a team and plans a job, and changes it while the worker is away", async ({ browser }) => {
  const desk = await browser.newContext({ viewport: { width: 1360, height: 850 } });
  const office = await desk.newPage();
  await office.goto("/");
  await look(office, "wide-welcome");
  await office.getByRole("button", { name: "Create a team" }).click();
  const stamp = Date.now();
  await office.getByLabel("Name of the company or team").fill("Hoti Water");
  await office.getByLabel("Your name").fill("Mira Hoti");
  await office.getByLabel("Email").fill(`mira.${stamp}@example.com`);
  await office.getByLabel("Password").fill("a long password");
  await office.getByRole("button", { name: "Create the team" }).click();
  await office.getByRole("link", { name: "Team" }).click();
  const code = (await office.getByText(/^[A-Z0-9]{8}$/).textContent())!;
  await look(office, "team");

  const pocket = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: "dark" });
  const worker = await pocket.newPage();
  await worker.goto("/sign-in?mode=join");
  await worker.getByLabel("Code from your office").fill(code.toLowerCase());
  await worker.getByLabel("Your name").fill("Driton");
  await worker.getByLabel("Email").fill(`driton.${stamp}@example.com`);
  await worker.getByLabel("Password").fill("a long password");
  await look(worker, "join-dark");
  await worker.getByRole("button", { name: "Join the team" }).click();
  await expect(worker.getByText("No jobs for you.")).toBeVisible();

  await office.getByRole("link", { name: "Jobs" }).click();
  await office.getByRole("button", { name: "New job" }).click();
  await office.getByLabel("What has to be done?").fill("Leak in the kitchen");
  await office.getByLabel("Customer", { exact: true }).fill("Nora Osmani");
  await office.getByLabel("Address").fill("Rr. Luan Haradinaj 40");
  await office.getByLabel("Time").fill("930");
  await office.getByRole("button", { name: "Add a point" }).click();
  await office.getByLabel("Point 1").fill("Find the leak");
  // A reload gets the worker who has just joined.
  await expect(office.getByRole("radio", { name: "Driton" })).toBeVisible({ timeout: 30_000 });
  await office.getByRole("radio", { name: "Driton" }).click();
  await look(office, "edit");
  await office.getByRole("button", { name: "Save the job" }).click();
  await expect(office.getByRole("link", { name: /09:30.*Leak in the kitchen/s })).toBeVisible();

  await expect(worker.getByRole("link", { name: /Leak in the kitchen/ })).toBeVisible({ timeout: 30_000 });
  await worker.getByRole("link", { name: /Leak in the kitchen/ }).click();
  await look(worker, "job-dark");
  await pocket.setOffline(true);
  await worker.getByLabel("Note for the office").fill("I am at the door");
  await worker.getByRole("button", { name: "Add the note" }).click();
  await office.getByRole("button", { name: "Cancel the job" }).click();
  await expect(office.getByText("No open jobs.")).toBeVisible();
  await pocket.setOffline(false);
  await expect(worker.getByRole("status").getByText("The office has cancelled this job. You wrote: “I am at the door”")).toBeVisible({ timeout: 30_000 });
  await look(worker, "refused-dark");
  await worker.getByRole("button", { name: "I have read it" }).click();
  await expect(worker.getByText("You wrote")).toHaveCount(0);

  await office.getByRole("link", { name: "Me", exact: true }).click();
  await office.getByRole("button", { name: "Delete the account" }).click();
  await office.getByRole("button", { name: "Yes, delete it" }).click();
  await expect(office.getByRole("button", { name: "Create a team" })).toBeVisible();
  await desk.close();
  await pocket.close();
});

test("the office looks at the demo on a wide screen", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 1360, height: 850 } });
  const page = await context.newPage();
  await page.goto("/");
  await page.getByRole("button", { name: "Try it as the office" }).click();
  await expect(page.getByText("Nobody has this job yet").first()).toBeVisible();
  await look(page, "wide-jobs");
  await page.getByRole("link", { name: "Team" }).click();
  await expect(page.getByText("0 of 2 done today")).toBeVisible();
  await context.close();
});
