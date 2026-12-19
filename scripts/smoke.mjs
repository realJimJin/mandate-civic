import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
try {
  for (const width of [1440, 390]) {
    const page = await browser.newPage({ viewport: { width, height: 960 } });
    page.setDefaultTimeout(30000);
    await page.goto(
      `http://127.0.0.1:${Number(process.env.SMOKE_PORT || 3000)}`,
      { waitUntil: "networkidle" },
    );
    await page.screenshot({ path: "/tmp/m" + width + ".png" });
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await page.locator("button.vote").first().click();
    await page.getByText("House Clerk · Roll 515").waitFor();
    await page.keyboard.press("Escape");
    await page.getByText("View all").click();
    assert.equal(await page.locator("button.vote").count(), 103);
    await page.getByLabel("Vote filter").selectOption("Not Voting");
    assert.equal(await page.locator("button.vote").count(), 3);
    await page.getByRole("button", { name: "Compare", exact: true }).click();
    await page.getByText("Blind comparison").click();
    assert.equal(await page.getByText("Morgan Vale").count(), 0);
    await page.getByText("Reveal identities & sources").click();
    await page.getByText("Morgan Vale").waitFor();
    await page.getByLabel("Search directory").click();
    await page.locator("input").fill("Dawne");
    await page.locator(".item").first().click();
    await page.getByText("Sponsored dockets").waitFor();
    if (width === 390) await page.getByLabel("Toggle navigation").click();
    await page.getByText("Research assistant").click();
    await page.getByLabel("Research question").fill("education");
    await page
      .locator("form")
      .getByRole("button", { name: "Research", exact: true })
      .click();
    await page.getByText("House Clerk · Roll 510", { exact: false }).waitFor();
    const side = async (name) => {
      if (width === 390) await page.getByLabel("Toggle navigation").click();
      await page.locator("aside").getByText(name, { exact: true }).click();
    };
    const fits = async () =>
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
    await page.getByText("Local AI + keyword search").waitFor();
    await page.getByText("Housing commitment", { exact: true }).click();
    await page.getByText(/reported final passage/).waitFor();
    await fits();
    await side("Find my government");
    await page.getByText("Try Boston Public Library").click();
    await page.getByText("Lydia Edwards").waitFor();
    await page.screenshot({ path: "/tmp/find" + width + ".png" });
    await fits();
    await page.locator("button.item").first().click();
    await page
      .getByRole("button", { name: "Legislation", exact: true })
      .click();
    await page.getByText("Cosponsored", { exact: true }).click();
    await page.locator(".measure").first().waitFor();
    await fits();
    await page.getByRole("button", { name: "Finance", exact: true }).click();
    await page.locator(".bar").first().click();
    await page.getByText("2020 filing totals").waitFor();
    await page.getByLabel("Fiscal year").selectOption("2023");
    await page.screenshot({ path: "/tmp/finance" + width + ".png" });
    await fits();
    await side("Promise ledger");
    await page.getByText("$850,000 approved", { exact: true }).waitFor();
    await fits();
    await side("Follow the money");
    await page.getByLabel("Campaign", { exact: true }).selectOption("A000148");
    assert.equal(await page.getByText("$850,000 approved").count(), 0);
    await fits();
    await page.getByLabel("中文 · Family civic lab").click();
    await page.getByText("$183,614", { exact: true }).waitFor();
    await fits();
    await page.getByText("繁體中文", { exact: true }).click();
    await page.getByText("家庭公民課堂", { exact: true }).waitFor();
    await page.getByRole("button", { name: /Housing/ }).click();
    await page.getByText(/The grant was signed later/).waitFor();
    await fits();
    await page.getByRole("button", { name: /Climate/ }).click();
    await page.getByText(/Campaign statement/).click();
    await page.getByText(/Ayanna knows/).waitFor();
    await fits();
    console.log(width, "ok");
  }
} finally {
  await browser.close();
}
