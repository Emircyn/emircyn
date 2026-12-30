// One canonical host. The zone's redirect settings are not in this repo, so the
// Worker does it: http and www both answer with a single 301 to https apex.
// Everything else is the static build.
const CANONICAL_HOST = "emircyn.com";

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    // Only this domain is folded. Preview URLs on workers.dev and local dev
    // are served as they are, so a version can be checked before it ships.
    const ours = url.hostname === CANONICAL_HOST || url.hostname.endsWith(`.${CANONICAL_HOST}`);
    if (ours && (url.protocol === "http:" || url.hostname !== CANONICAL_HOST)) {
      url.protocol = "https:";
      url.hostname = CANONICAL_HOST;
      url.port = "";
      return Response.redirect(url.toString(), 301);
    }
    const response = url.pathname === "/" ? await root(request, env, url) : await env.ASSETS.fetch(request);
    if (ours || response.status === 302) return response;
    // A preview is not a second copy of the site as far as search is concerned.
    const marked = new Response(response.body, response);
    marked.headers.set("X-Robots-Tag", "noindex");
    return marked;
  },
};

// The bare address is a page, not a redirect: it answers with the English
// home, whose canonical link still names /en/, so a link to emircyn.com stays
// emircyn.com wherever it is pasted. A browser that asks for Turkish first is
// sent to /tr/ instead. Crawlers send no Accept-Language and get the page.
async function root(request, env, url) {
  const first = (request.headers.get("accept-language") || "").split(",")[0].trim().toLowerCase();
  if (first === "tr" || first.startsWith("tr-")) {
    return new Response(null, { status: 302, headers: { Location: new URL("/tr/", url).toString(), Vary: "Accept-Language" } });
  }
  const page = await env.ASSETS.fetch(new Request(new URL("/en/", url), request));
  const response = new Response(page.body, page);
  response.headers.append("Vary", "Accept-Language");
  return response;
}
