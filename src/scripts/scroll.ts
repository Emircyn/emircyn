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
    const levels = "26687776666677766554467665555555556664336766657776666666666666555777766665655544566666666655443232111778767766667776665556766656555667776655776655677767776666666665677666676655555444456666555555466554467877776666666665436776665665544566666655422677766677766676766665665556667777665446776665543225666647877776666677766554477776666665578777767766667777677666666676666777666777666666666777766776776887888898878877778787766668877767777667777777887777887777888887877777788787777777777777777777766655466666578877776667666665555677766776655888787777666678776888778877777777777678877777766666667766666658776667798888777777877776688777777777777777777877788888888777888888777778877877767887777787777665555677765788777776777777765557887777676668888777777777888888888787777777787777788777777777778777777678889888888787877777766766556776655666654444555543332577665676766677666666655545555556544324555555422110100007887887767777777655577777667667688878778888777887788878777787778887777887777777776777777776655776765888888877778777766667877777777777888777777777898877888878888877788887788887888876688777766655567777689998787678777766655777777776666788887777777777777899878878887777877777777777766666666667777887887879999999898899988888898888888888788888777777779888788999889888888887887888888888877988888877777788776899999898888888888888888888888888999888988878988888988988888888888788788888788777788888888777777887799989988888899888888899988888888887788888777899888898899888998888888888888888888889988987877667878878999988888899888888888888888888788888888878788888899888887888888888877888888888888898887877776898866999998999988888888889888888888888888887887778988888899988978888888777788888888887798899888788889899889999999889899888888888888899888899999998888899988998998989998889888878888888877888898888887777776668887777777777777666678767775566787777667776677888777887777777677777777777777766555667766654444666665466555555555545443210100000000003444333332110000004555554555555555444321000000000034444445444444333";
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
