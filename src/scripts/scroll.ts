import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";

gsap.registerPlugin(ScrollTrigger);

/* ---------------------------------------------------------------------------
   The scroll layer.

   One smooth scroll instance for the entire page. Two kinds
   of motion live here and they are kept apart on purpose:

     scroll-driven   GSAP timelines, scrubbed. Own the outer plane elements.
     ambient         one rAF loop writing CSS variables (--ax/--ay idle drift,
                     --px/--py pointer). Own the inner wrappers. Runs only
                     while its act is on screen.

   Under reduced motion none of this initialises. The page renders a complete
   static composition on its own.
--------------------------------------------------------------------------- */

const REDUCED = "(prefers-reduced-motion: reduce)";
const FINE = "(hover: hover) and (pointer: fine)";

const isFine = () => window.matchMedia(FINE).matches;
const q = <T extends HTMLElement>(sel: string, root: ParentNode = document) =>
  root.querySelector<T>(sel);
const qa = <T extends HTMLElement>(sel: string, root: ParentNode = document) =>
  Array.from(root.querySelectorAll<T>(sel));

let lenis: Lenis | null = null;

/* Pages change without a reload (Astro's ClientRouter), so everything this
   file starts is stopped again before the next page is swapped in: window
   listeners through one AbortSignal, the rest through the cleanups list. */
let ac: AbortController | null = null;
let cleanups: (() => void)[] = [];
const later = (fn: () => void) => cleanups.push(fn);
const live = () => !!ac && !ac.signal.aborted;

export function destroyPage() {
  ac?.abort();
  ac = null;
  cleanups.splice(0).reverse().forEach((fn) => {
    try {
      fn();
    } catch {}
  });
}

/** Stop smooth scrolling where it is, before a page change is captured. */
export function freezePage() {
  lenis?.stop();
}

export function initPage() {
  destroyPage();
  ac = new AbortController();
  const signal = ac.signal;
  initReveals();
  const select = initAlbums();
  if (window.matchMedia(REDUCED).matches) return;

  const audio = q<HTMLAudioElement>("#music");
  const pulse = q<HTMLElement>(".pulse");
  const cover = q("[data-hero]");
  if (audio && pulse && cover) {
    // RMS of Side A in 40 ms windows. Reading the media clock keeps seeks and loops in sync.
    const levels = "96642110067542124358763112101117664436675222432000866421100775432243577521121011176654366752224321118664311006754212435876321210111766443667522243210086633110023222123348552118643114437755432111322321866421100675421243587631121011176644366752224320008664211007754322435776211210111766543667522243311197343110078542124258733212101108733536853212432100865331100232221233495521186431144377554321025333218664211003321002334766211864311432775554210133200086642110077543224357752112101117665436675222432111966332110775421233595532121011086545277542124321008753221002232112334854211864311444746433211133232186642143311111100024347753211117674334432111101332866421443775432110233377532111144366455421113223328754213321111100002433865321100785433333211110133297343143276622211024338733211104437745522111322432865331332110100000254485532110087644233321111013328663313326844211002433865321100454765533211132243286642243311111000024347753211117674334432111101332973431432766222110243387332111044377455211113223218664214327753211104876643210111767433667522110133286642143377543111047766432101117664216675221322332966331332775321100495552321011086544277542111014329734314322222210004863532864311443775552211132243286642143211166532125334328643214332326674211101332866421333232665321243243286432144321166752113223328734314321106753212542432864320432232685321111133286533133223266532124339653211004447654432111322221866421433111665321253343286432144323266742111013328764213322326753212432432864211433211685421122243286633133211066532125434328643114332326754211111432875322432232665321243386432110045466553321113324328664214321111110004775643211111433110333210010133286642134311111000047756432111114331103332100101332865231332100111100495552331110043311124321011013328733314321101100004863632311110433110243110111121086642110067542124358763112101117664436675222432000866421100775432243577521121011176654366752224321119664211006754212435876311310111766443667522243200086642110077543224357752112101117665436675222432111";
    let last = -1;
    const beat = () => {
      if (cover.hasAttribute("data-rest")) return;
      const frame = Math.floor(audio.currentTime * 25) % levels.length;
      if (frame === last) return;
      const phase = Math.floor(frame / 100) % 5;
      if (last < 0 || phase !== Math.floor(last / 100) % 5) pulse.dataset.phase = String(phase);
      last = frame;
      pulse.style.scale = String(.91 + Number(levels[frame]) * .019);
    };
    const play = () => gsap.ticker.add(beat);
    const stop = () => gsap.ticker.remove(beat);
    if (!audio.paused) play();
    audio.addEventListener("playing", play, { signal });
    audio.addEventListener("pause", stop, { signal });
    later(stop);
  }

  if (isFine()) {
    lenis = new Lenis({duration:1.1});
    lenis.on("scroll", ScrollTrigger.update);
    const raf = (time: number) => lenis?.raf(time * 1000);
    gsap.ticker.add(raf);
    gsap.ticker.lagSmoothing(0);
    later(() => {
      gsap.ticker.remove(raf);
      lenis?.destroy();
      lenis = null;
    });
    ambient();
  }
  ScrollTrigger.config({ ignoreMobileResize: true });

  let ctx: gsap.Context | null = null;
  later(() => {
    ctx?.revert();
    ScrollTrigger.getAll().forEach((t) => t.kill());
  });
  const build = () => {
    if (!live()) return;
    ctx?.revert();
    ctx = gsap.context(() => {
      hero();
      work(select);
      const scene = q("#record .scene");
      if (scene) gsap.fromTo(scene, {rotation: -7, scale: .85}, {
        rotation: 4, scale: 1.04, ease: "none",
        scrollTrigger: { trigger: "#record", start: "top 85%", end: "bottom bottom", scrub: .6 },
      });
      close();
    });
    ScrollTrigger.refresh();
  };

  const start = () => {
    if (signal.aborted) return;
    build();
    lenis?.resize();
    thread();
    // The route may already have landed on a fragment before the scroll tracks were sized.
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: "instant" });
    if (document.readyState !== "complete")
      window.addEventListener("load", () => ScrollTrigger.refresh(), { once: true, signal });
  };
  if (document.fonts?.status === "loaded") start();
  else document.fonts?.ready.then(start).catch(start);


  // In-page links ride the smooth scroll instead of jumping.
  qa<HTMLAnchorElement>('a[href^="#"]:not(.thread__link)').forEach((a) => {
    a.addEventListener("click", (e) => {
      const target = document.getElementById(a.hash.slice(1));
      if (!target || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      history.replaceState(history.state, "", a.hash);
      target.tabIndex = -1;
      const focus = () => target.focus({ preventScroll: true });
      if (lenis) lenis.scrollTo(target, { duration: 1.15, onComplete: focus });
      else {
        focus();
        target.scrollIntoView({ behavior: "smooth" });
      }
    }, { signal });
  });

  let lastWidth = window.innerWidth;
  window.addEventListener(
    "resize",
    () => {
      if (window.innerWidth === lastWidth) return;
      lastWidth = window.innerWidth;
      build();
    },
    { signal },
  );
}

/* --- Act 1: the hero ------------------------------------------------------ */

function hero() {
  const root = q("[data-hero]");
  const pin = q("[data-hero-pin]");
  if (!root || !pin) return;

  const stacked = matchMedia("(max-aspect-ratio: 5/4), (max-width: 767px)").matches;
  gsap.set(root, { minHeight: "calc(max(100svh, 34rem) + 84svh)" });
  const tl = gsap.timeline({
    defaults: { ease: "none" },
    scrollTrigger: {
      trigger: root,
      start: "top top",
      end: () => "+=" + (root.offsetHeight - pin.offsetHeight),
      scrub: 0.45,
      invalidateOnRefresh: true,
    },
  });
  tl.fromTo("[data-hero-meta], [data-social]", { opacity: 1, y: 0 }, { opacity: 0, y: -14, duration: .22 }, 0)
    .to('[data-hero-line="0"]', { xPercent: -80, opacity: 0, duration: .55 }, 0)
    .to('[data-hero-line="1"]', { xPercent: -12, opacity: 0, duration: .36 }, .04)
    .to("[data-hero-figure]", { scale: 1.17, xPercent: 4, rotation: 4, duration: 1 }, 0)
    .to("[data-hero-beat]", { opacity: 1, y: stacked ? -10 : -24, duration: .4, ease: "power2.out" }, .52);
}

function initAlbums() {
  const tracks = qa("button[data-track]");
  const albums = qa("button[data-album]");
  const notes = qa("[data-notes]");
  const select = (index: number) => {
    tracks.forEach((track, i) => {
      track.setAttribute("aria-pressed", String(i === index));
      notes[i].hidden = albums[i].hidden = i !== index;
      if (i !== index) albums[i].setAttribute("aria-pressed", "false");
    });
  };
  tracks.forEach((track, i) => {
    track.onclick = () => select(i);
    const album = albums[i];
    album.onclick = () => album.setAttribute("aria-pressed", String(album.getAttribute("aria-pressed") !== "true"));
  });
  return select;
}

function work(select: (index: number) => void) {
  const root = q("[data-work]");
  const pin = q("[data-work-pin]");
  const count = qa("[data-track]").length;
  if (!root || !pin || count < 2 || pin.offsetHeight > innerHeight + 2) return;
  gsap.set(root, { minHeight: (100 + count * 48) + "svh" });
  let current = -1;
  ScrollTrigger.create({
    trigger: root,
    start: "top top",
    end: () => "+=" + (root.offsetHeight - pin.offsetHeight),
    onUpdate: ({ progress }) => {
      const index = Math.min(count - 1, Math.floor(progress * count));
      if (current !== index) select(index);
      current = index;
    },
  });
}

function close() {
  const root = q("[data-close]");
  if (!root) return;
  const lines = qa("[data-close-line]", root);
  const body = q("[data-close-body]", root);

  gsap.fromTo(
    lines,
    { yPercent: 40, opacity: 0 },
    {
      yPercent: 0,
      opacity: 1,
      stagger: 0.12,
      ease: "power3.out",
      scrollTrigger: { trigger: root, start: "top 75%", end: "top 20%", scrub: 0.6 },
    },
  );
  if (body)
    gsap.fromTo(
      body,
      { opacity: 0, y: 20 },
      { opacity: 1, y: 0, ease: "power2.out", scrollTrigger: { trigger: root, start: "top 55%", end: "top 15%", scrub: 0.6 } },
    );
}

/* --- Ambient loop --------------------------------------------------------- */

function ambient() {
  const heroPin = q("[data-hero-pin]");
  const closePin = q("[data-close-pin]");
  const magnet = q("[data-magnet]");
  const heroRoot = q("[data-hero]");
  const closeRoot = q("[data-close]");

  if (!heroRoot || !closeRoot || !heroPin || !closePin) return;

  // Pointer, normalised to -1..1 from the viewport centre, lerped.
  const target = { x: 0, y: 0 };
  const cur = { x: 0, y: 0 };
  // The light in the close, in viewport percent.
  const lightT = { x: 30, y: 60 };
  const light = { x: 30, y: 60 };
  let magnetRect: DOMRect | null = null;
  let px = 0, py = 0;

  window.addEventListener(
    "pointermove",
    (e) => {
      px = e.clientX;
      py = e.clientY;
      target.x = (e.clientX / window.innerWidth) * 2 - 1;
      target.y = (e.clientY / window.innerHeight) * 2 - 1;
      lightT.x = (e.clientX / window.innerWidth) * 100;
      lightT.y = (e.clientY / window.innerHeight) * 100;
    },
    { passive: true, signal: ac!.signal },
  );

  const t0 = performance.now();
  const tick = () => {
    const heroOn = !heroRoot.hasAttribute("data-rest");
    const closeOn = !closeRoot.hasAttribute("data-rest");
    if (!heroOn && !closeOn) return;
    const now = performance.now();
    const t = (now - t0) / 1000;

    if (heroOn) {
      cur.x += (target.x - cur.x) * 0.06;
      cur.y += (target.y - cur.y) * 0.06;
      // Idle drift: two slow sines, never in phase, so the planes breathe.
      const ax = Math.sin(t * 0.21) * 0.9 + Math.sin(t * 0.07) * 0.5;
      const ay = Math.cos(t * 0.17) * 0.8 + Math.sin(t * 0.11) * 0.4;
      heroPin.style.setProperty("--px", cur.x.toFixed(4));
      heroPin.style.setProperty("--py", cur.y.toFixed(4));
      heroPin.style.setProperty("--ax", ax.toFixed(4));
      heroPin.style.setProperty("--ay", ay.toFixed(4));
    }

    if (closeOn) {
      light.x += (lightT.x - light.x) * 0.08;
      light.y += (lightT.y - light.y) * 0.08;
      closePin.style.setProperty("--lx", `${light.x.toFixed(2)}%`);
      closePin.style.setProperty("--ly", `${light.y.toFixed(2)}%`);

      if (magnet) {
        if (!magnetRect || now % 30 < 16) magnetRect = magnet.getBoundingClientRect();
        const cx = magnetRect.left + magnetRect.width / 2;
        const cy = magnetRect.top + magnetRect.height / 2;
        const dx = px - cx;
        const dy = py - cy;
        const d = Math.hypot(dx, dy);
        const r = 140;
        const k = d < r ? (1 - d / r) * 0.35 : 0;
        magnet.style.transform = `translate3d(${(dx * k).toFixed(1)}px, ${(dy * k).toFixed(1)}px, 0)`;
      }
    }

  };
  gsap.ticker.add(tick);
  later(() => gsap.ticker.remove(tick));
}

/* --- Reveals -------------------------------------------------------------- */

function initReveals() {
  const els = qa("[data-reveal]");
  if (!els.length || window.matchMedia(REDUCED).matches || !("IntersectionObserver" in window)) return;
  els.forEach((el) => el.setAttribute("data-reveal-armed", ""));
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        e.target.setAttribute("data-reveal-on", "");
        io.unobserve(e.target);
      }
    },
    { rootMargin: "0px 0px -12% 0px" },
  );
  els.forEach((el) => io.observe(el));
  later(() => io.disconnect());
}

/* --- The thread (signature) ----------------------------------------------- */

function thread() {
  const nav = q("[data-thread]");
  const line = q<SVGLineElement & HTMLElement>("[data-thread-line]");
  const list = q("[data-thread-stops]");

  const paper = q("[data-paper]");
  const cover = q("[data-hero]");
  if (!nav || !line || !list) return;

  const stops = qa("[data-thread-stop]");
  if (!stops.length) return;
  nav.hidden = false;
  nav.setAttribute("data-thread-quiet", "");

  type Stop = { el: HTMLElement; li: HTMLElement; at: number };
  const rows: Stop[] = [];
  list.innerHTML = "";
  stops.forEach((el) => {
    const li = document.createElement("li");
    li.className = "thread__stop";
    const a = document.createElement("a");
    a.className = "thread__link";
    a.href = `#${el.id}`;
    a.textContent = el.dataset.threadStop || el.id;
    const dot = document.createElement("span");
    dot.className = "thread__dot";
    li.append(dot, a);
    list.append(li);
    a.addEventListener("click", (e) => {
      if (!lenis) return;
      e.preventDefault();
      lenis?.scrollTo(el, { offset: 0, duration: 1.4 });
    });
    rows.push({ el, li, at: 0 });
  });

  const measure = () => {
    const total = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const y = window.scrollY;
    rows.forEach((r) => {
      const top = r.el.getBoundingClientRect().top + y;
      r.at = Math.min(0.985, Math.max(0.01, top / total));
      r.li.style.setProperty("--at", r.at.toFixed(4));
    });
  };
  measure();
  ScrollTrigger.addEventListener("refresh", measure);
  later(() => ScrollTrigger.removeEventListener("refresh", measure));

  const update = () => {
    const total = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const p = Math.min(1, Math.max(0, window.scrollY / total));
    line.style.strokeDashoffset = String(1000 * (1 - p));
    nav.toggleAttribute("data-thread-on", p > 0.015 && (!cover || cover.getBoundingClientRect().bottom < innerHeight * 0.4));

    let current: Stop | null = null;
    rows.forEach((r) => {
      const stamped = p >= r.at - 0.012;
      r.li.toggleAttribute("data-stamped", stamped);
      if (stamped) current = r;
    });
    rows.forEach((r) => r.li.toggleAttribute("data-current", r === current));

    if (paper) {
      const rect = paper.getBoundingClientRect();
      const mid = window.innerHeight * 0.5;
      nav.toggleAttribute("data-thread-paper", rect.top < mid && (!!cover || rect.bottom > mid));
    }
  };
  update();
  ScrollTrigger.addEventListener("scrollEnd", update);
  later(() => ScrollTrigger.removeEventListener("scrollEnd", update));
  if (lenis) lenis.on("scroll", update);
  else window.addEventListener("scroll", update, { passive:true, signal:ac!.signal });
}
