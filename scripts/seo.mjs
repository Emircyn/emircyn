import assert from "node:assert/strict";
import { chromium } from "playwright-core";

const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL });
try {
  const baseURL = process.argv[2] || "http://localhost:4321";
  const page = await browser.newPage({ baseURL, javaScriptEnabled:false });
  const get = async path => {
    const r = await page.request.get(path);
    assert.equal(r.status(), 200, path);
    return r;
  };
  assert.match(await (await get("/robots.txt")).text(), /Sitemap: https:\/\/emircyn\.com\/sitemap-index\.xml/);
  assert.match(await (await get("/sitemap-index.xml")).text(), /sitemap-0\.xml/);
  const xml = await (await get("/sitemap-0.xml")).text();
  const entries = [...xml.matchAll(/<url><loc>(.*?)<\/loc>(.*?)<\/url>/gs)];
  const titles = new Set(), descriptions = new Set();
  assert.equal(entries.length,16);
  for (const [,url,links] of entries) {
    const {pathname} = new URL(url);
    const [,lang,list,id] = pathname.split("/");
    const r = await page.goto(pathname, {waitUntil:"domcontentloaded"});
    assert.equal(r.status(),200,url);
    assert.doesNotMatch(r.headers()["x-robots-tag"] || "", /noindex/);
    const attr = (sel,name="content") => page.locator(sel).getAttribute(name,{timeout:3000});
    assert.equal(await attr("html","lang"),lang);
    assert.equal(await attr("link[rel=canonical]","href"),url);
    assert.equal(await attr('meta[property="og:url"]'),url);
    assert.match(await attr('meta[name=robots]'),/^index,follow/);
    for (const l of ["en","tr","x-default"]) {
      const href = await attr('link[hreflang="'+l+'"]',"href");
      assert(links.includes('hreflang="'+l+'" href="'+href+'"'));
      assert.equal(href, url.replace(/\/(en|tr)\//,l==="tr"?"/tr/":"/en/").replace(/\/(projects|projeler)\//,l==="tr"?"/projeler/":"/projects/"));
    }
    assert.equal(await page.locator("h1").count(),1,url);
    assert.equal(await page.locator('a[download],a[href$=".pdf" i]').count(),0);
    const schema = (await page.locator('script[type="application/ld+json"]').allTextContents()).map(JSON.parse);
    assert(schema.some(o=>o["@type"]===(id?"CreativeWork":list?"CollectionPage":"ProfilePage")),url);
    assert(await attr('meta[property="og:image:alt"]'));
    const image = new URL(await attr('meta[property="og:image"]'));
    assert.match((await get(image.pathname+image.search)).headers()["content-type"],/image\/jpeg/);
    titles.add(await page.title());
    descriptions.add(await attr("meta[name=description]"));
  }
  assert.equal(titles.size,entries.length);
  assert.equal(descriptions.size,entries.length);
  console.log(baseURL, entries.length, "SEO checks passed");
} finally {
  await browser.close();
}
