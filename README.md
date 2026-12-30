<a href="https://emircyn.com/en/"><img src="public/og-image.jpg" alt="Emircan Erdemci · Full Stack AI Engineer · Ankara, Türkiye" width="100%"></a>

<p align="center">
  <a href="https://emircyn.com/en/"><strong>Portfolio</strong></a> &nbsp;·&nbsp;
  <a href="https://emircyn.com/tr/">Türkçe</a> &nbsp;·&nbsp;
  <a href="https://www.linkedin.com/in/emircyn/">LinkedIn</a> &nbsp;·&nbsp;
  <a href="mailto:iletisim@emircyn.com">iletisim@emircyn.com</a>
</p>

I’m **Emircan**, a full stack AI engineer based in Ankara. I work on the frontend at [InspireIT](https://inspireit.com.tr/). My own projects often start with a question. Which players wore both clubs’ shirts? Which shop has my size at the best price after discounts?

I build the interfaces, write the APIs and work out how to get the data behind those answers. Lately I’ve been exploring how a chat interface can show what an AI tool is doing while the answer is still coming in.

## Selected work

<p align="center">
  <a href="https://emircyn.com/en/projects/porch/"><img src="docs/porch.png" alt="Porch case study" width="32%"></a>
  <a href="https://emircyn.com/en/projects/parley/"><img src="docs/parley.png" alt="Parley case study" width="32%"></a>
  <a href="https://emircyn.com/en/projects/formadas/"><img src="docs/formadas.png" alt="Formadaş case study" width="32%"></a>
</p>

| Project | What I built | Links |
| --- | --- | --- |
| [Porch](https://emircyn.com/en/projects/porch/) | A link page editor with a live phone preview, click analytics and Stripe subscriptions in test mode. | [Demo](https://porch.emircan-erdemci.workers.dev/) · [Code](https://github.com/Emircyn/porch) |
| [Parley](https://emircyn.com/en/projects/parley/) | A Nuxt chat app that streams replies from Workers AI and displays forecasts and calculations as interactive cards. | [Demo](https://parley.emircan-erdemci.workers.dev/) · [Code](https://github.com/Emircyn/parley) |
| [Formadaş](https://emircyn.com/en/projects/formadas/) | A football search tool that uses a local SQLite index of Wikidata records to find players two clubs have in common. | [Play](https://formadas.com/) |
| [Offhanger](https://emircyn.com/en/projects/offhanger/) | A Python pipeline and Next.js storefront that compare stock, price history and checkout prices across several clothing stores. | [Visit](https://offhanger.com/) |
| [InspireIT](https://emircyn.com/en/projects/inspireit/) | A custom WordPress theme and plugins for a company site that editors maintain in Turkish and English. | [Visit](https://inspireit.com.tr/) |
| [emircyn.com](https://emircyn.com/en/projects/emircyn/) | This portfolio. I turned each project into a record sleeve you can flip and each technical walkthrough into a two-sided cassette. | [Explore](https://emircyn.com/en/projects/) |

<details>
<summary><strong>Inside the portfolio</strong> · Motion, audio and publishing</summary>

### How it works

The headphones in the portrait inspired the record collection. On the [homepage](https://emircyn.com/en/#work), scroll or pick a title to change records. Flip the sleeve to see the product. Open a project to switch between desktop and phone previews or follow a request through the stack on the cassette.

- **Motion.** CSS keeps the poster and record collection in place. GSAP ScrollTrigger ties the animation to scrolling, and Lenis smooths the mouse wheel. Touch scrolling stays native. The site respects reduced motion preferences.
- **Sound.** The 80-second cinematic loop starts on request. The portrait’s light bars follow amplitude samples taken every 40 ms. The animation reads the audio clock, so seeking keeps the visuals in sync. Astro preserves the audio element between pages.
- **Content.** Each [project file](src/content/projects/) holds both languages and the steps in the walkthrough. [Shared interface copy](src/i18n/translations/) lives separately.
- **Publishing.** Astro builds 16 pages in [English](https://emircyn.com/en/) and [Turkish](https://emircyn.com/tr/). Each has a canonical URL, language alternates, structured data and a sharing card. Cloudflare Workers Builds deploys `master` to [emircyn.com](https://emircyn.com/). The [sitemap](https://emircyn.com/sitemap-index.xml) lists both languages.

</details>

<details>
<summary><strong>Run and test locally</strong></summary>

### Development

Use Node.js 22 and Bun. The repository includes a Bun lockfile.

```sh
git clone https://github.com/Emircyn/emircyn.git
cd emircyn
bun install --frozen-lockfile
bun run dev
```

Open [localhost:4321/en/](http://localhost:4321/en/) or [localhost:4321/tr/](http://localhost:4321/tr/).

### Production preview

Stop the development server, then build and serve the static output.

```sh
bun run build
bun run preview
```

In another terminal, run the browser checks from the repository root. Both scripts accept a preview URL as their first argument if Astro picks a different port.

```sh
npx playwright-core install chromium
node scripts/check.mjs
node scripts/seo.mjs
```

If Chrome is already installed, set `CHROME_CHANNEL=chrome` and skip the Chromium download. The first script checks navigation, playback recovery, device previews and reduced motion. The second checks the sitemap and page metadata with JavaScript disabled.

Run `node scripts/og.mjs` to regenerate sharing cards or `node scripts/icons.mjs` to rebuild the icons from the EE mark. Rebuild the site after changing generated assets.

</details>

The code is available under the [MIT license](LICENSE). The portrait, photographs, project screenshots and site copy are excluded from that license.
