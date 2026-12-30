// With astro preview running. Set CHROME_CHANNEL=chrome to use installed Chrome.
import assert from "node:assert/strict";
import { chromium } from "playwright-core";

const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL });
try {
  const baseURL = process.argv[2] || "http://localhost:4321";
  const errors = [];
  for (const [width, height, locale, projects] of [[1440, 900, "tr", "projeler"], [390, 844, "en", "projects"]]) {
    const page = await browser.newPage({ baseURL, viewport: { width, height } });
    page.on("pageerror", err => errors.push(err.message));
    await page.goto("/" + locale + "/");
    await page.waitForSelector("[data-work-pin]");
    await page.waitForFunction(() => +getComputedStyle(document.querySelector(".role")).opacity > .98);
    assert(await page.locator(".figure").evaluate(img => img.naturalWidth > 0));
    assert(await page.locator("audio").evaluate(a => a.paused));
    await page.route("**/media/side-a.mp3*", route => route.abort(), { times: 1 });
    await page.locator(".sound").click();
    await page.waitForFunction(() => !!document.querySelector("audio").error);
    assert(await page.locator(".sound").isVisible());
    await page.locator(".sound").click();
    await page.waitForFunction(() => !!document.querySelector(".pulse").style.scale);
    await page.waitForFunction(() => document.querySelector("audio").currentTime > 0);
    await page.locator(".sound").click();
    assert(await page.locator("audio").evaluate(a => a.paused));
    const nav = page.locator("[data-bar] nav");
    const onCover = await nav.boundingBox();
    await page.evaluate(() => scrollTo(0, document.querySelector("#work").offsetTop - innerHeight * .8));
    assert(await page.locator("[data-bar]").evaluate(el =>
      getComputedStyle(el).backgroundColor === getComputedStyle(document.querySelector("#hero")).backgroundColor
    ), "Cover navigation must mask the moving portrait");
    await page.evaluate(() => document.querySelector(".cue").click());
    await page.waitForFunction(() => Math.abs(document.querySelector("#work").getBoundingClientRect().top) < 2);
    await page.waitForSelector(".player:not([inert])");
    const onWork = await nav.boundingBox();
    assert.equal(onWork.height,onCover.height);
    assert.equal(onWork.width,onCover.width);
    assert.equal((await page.locator(".player").boundingBox()).y,0);
    await page.waitForSelector("#work:focus");
    await page.waitForFunction(() => {
      const d = document.querySelector(".album .disc");
      return d.getBoundingClientRect().right > d.parentElement.getBoundingClientRect().right - 18;
    });
    await page.evaluate(async () => {
      const work = document.querySelector("#work");
      for (const ratio of [1.1,3,1.1]) {
        scrollTo({top:work.offsetTop + innerHeight * ratio, behavior:"instant"});
        await new Promise(requestAnimationFrame);
      }
    });
    await page.waitForSelector('[data-slug="formadas"]:visible');
    assert(await page.evaluate(() => document.querySelector(".scene").getBoundingClientRect().top >= innerHeight));
    await page.evaluate(() => scrollTo({top:document.querySelector("#work").offsetTop + innerHeight * .65,behavior:"instant"}));
    await page.waitForSelector('[data-slug="parley"]:visible');
    await page.locator("[data-track]").last().click();
    const album = page.locator("[data-album]:visible");
    assert.equal(await album.getAttribute("data-slug"), "formadas");
    await album.click({position:{x:80,y:90}});
    assert.equal(await album.getAttribute("aria-pressed"), "true");
    await page.waitForFunction(() => document.querySelector("[data-album]:not([hidden]) img").naturalWidth > 0);
    await page.locator(".play").click();
    await page.waitForSelector('.sound[aria-pressed="true"]');

    await page.locator(".work__all").click();
    await page.waitForURL("/" + locale + "/" + projects + "/");
    assert.equal(await page.locator(".shop li a").count(), 6);
    await page.waitForSelector('.play[aria-pressed="true"]');
    assert(await page.locator("audio").evaluate(a => !a.paused));
    await page.locator(".play").click();
    await page.locator(".shop button").last().click();
    await page.waitForSelector(".shop.list");
    await page.locator('.shop [data-slug="parley"] a').click();
    await page.waitForSelector(".dhero__name");
    assert.equal(await page.locator(".dhero__name").innerText(), "Parley");
    await page.locator(".monitor .buttons button").first().click();
    await page.waitForSelector(".monitor:not(.phone)");
    await page.locator(".monitor .buttons button").last().click();
    await page.waitForSelector(".monitor.phone");
    await page.waitForFunction(() => document.querySelector(".shot:not([hidden]) img")?.naturalWidth > 0);
    await page.locator(".shot:visible").click();
    await page.waitForFunction(() => document.querySelector("dialog[open] img")?.naturalWidth > 0);
    await page.keyboard.press("Escape");
    await page.locator(".forward").click();
    assert.equal(await page.locator(".transport output").innerText(), "02 / 05");
    await page.locator(".play-steps").click();
    await page.waitForSelector('.play-steps[aria-pressed="true"]');
    await page.locator(".sides button").last().click();
    await page.waitForSelector("#stack:visible");
    assert.equal(await page.locator(".play-steps").getAttribute("aria-pressed"), "false");
    await page.locator(".decisions summary").last().click();
    await page.waitForSelector(".decisions details:last-child[open]");
    assert(await page.evaluate(() => document.documentElement.scrollWidth === innerWidth));
    await page.locator(".langs a:not([aria-current])").click();
    await page.waitForFunction(lang => document.documentElement.lang !== lang, locale);
    assert(page.url().endsWith("/parley/"));
    await nav.locator(".link").last().click();
    await page.waitForFunction(() => Math.abs(document.querySelector("#record")?.getBoundingClientRect().top) < 2 && !!document.querySelector("[data-track]").onclick);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/" + locale + "/");
    await page.waitForSelector(".sound:visible");
    await page.waitForFunction(() => !!document.querySelector("[data-track]").onclick);
    assert.equal(await page.locator(".pin-spacer").count(), 0);
    await page.locator("[data-track]").nth(1).click();
    assert.equal(await page.locator("[data-album]:visible").getAttribute("data-slug"), "parley");
    await page.locator('[href="#record"]').click();
    assert.equal(await page.locator("#record .sheet h3").count(), 2);
    assert.equal(await page.locator('a[download], a[href$=".pdf" i], .print-cv').count(), 0);
    await page.locator('[href="#contact"]').click();
    for (const selector of ["[data-close-line]", ".address a", "#work-heading", "#about-heading"]) {
      const selection = await page.locator(selector).first().evaluate(el => {
        const style = getComputedStyle(el, "::selection");
        return [style.color, style.backgroundColor];
      });
      assert.deepEqual(selection, selector === "#work-heading"
        ? ["rgb(11, 10, 10)", "rgb(255, 218, 40)"]
        : ["rgb(255, 218, 40)", "rgb(11, 10, 10)"]);
    }
    assert.equal(await page.locator(".address a").getAttribute("href"),"mailto:iletisim@emircyn.com");
    await page.waitForSelector("[data-bar][data-cover]");
    assert(await page.evaluate(() => document.documentElement.scrollWidth === innerWidth));
    await page.close();
  }
  assert.deepEqual(errors, []);
  console.log("Portfolio checks passed");
} finally {
  await browser.close();
}
