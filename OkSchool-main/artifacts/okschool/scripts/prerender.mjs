import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const dist = path.resolve(import.meta.dirname, "..", "dist");
const site = "https://okschool-s.onrender.com";
// Pick the API host from the build environment so it always matches where the
// frontend points at runtime. Override explicitly with PRERENDER_API_URL.
const apiBase = (
  process.env.PRERENDER_API_URL ||
  process.env.VITE_API_URL ||
  "https://okschool-back.onrender.com"
).replace(/\/$/, "");

const esc = (v) =>
  String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

/** Must stay in sync with slugify() in src/lib/seo.ts */
const slugify = (v) =>
  String(v ?? "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 80);

async function fetchJson(url, attempts = 3) {
  for (let i = 1; i <= attempts; i++) {
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch (err) {
      if (i === attempts) throw err;
      // Render free-tier instances sleep; back off before retrying.
      await new Promise((r) => setTimeout(r, i * 4000));
    }
  }
}

async function buildPage(template, { title, description, url, jsonLd, body }) {
  let html = template;

  html = html.replace(
    /<title>[\s\S]*?<\/title>/,
    `<title>${esc(title)} | OkSchool</title>`,
  );
  html = html.replace(
    /<meta name="description" content="[^"]*"\s*\/?>/,
    `<meta name="description" content="${esc(description)}" />`,
  );
  html = html.replace(
    /<meta property="og:title" content="[^"]*"\s*\/?>/,
    `<meta property="og:title" content="${esc(title)} | OkSchool" />`,
  );
  html = html.replace(
    /<meta property="og:description" content="[^"]*"\s*\/?>/,
    `<meta property="og:description" content="${esc(description)}" />`,
  );
  html = html.replace(
    /<meta property="og:url" content="[^"]*"\s*\/?>/,
    `<meta property="og:url" content="${esc(url)}" />`,
  );
  html = html.replace(
    /<meta name="twitter:title" content="[^"]*"\s*\/?>/,
    `<meta name="twitter:title" content="${esc(title)} | OkSchool" />`,
  );
  html = html.replace(
    /<meta name="twitter:description" content="[^"]*"\s*\/?>/,
    `<meta name="twitter:description" content="${esc(description)}" />`,
  );

  // Replace an existing canonical link, or insert one before </head>.
  html = /<link rel="canonical"/.test(html)
    ? html.replace(
        /<link rel="canonical" href="[^"]*"\s*\/?>/,
        `<link rel="canonical" href="${esc(url)}" />`,
      )
    : html.replace("</head>", `  <link rel="canonical" href="${esc(url)}" />\n  </head>`);

  // Inject JSON-LD before </head>
  if (jsonLd) {
    html = html.replace(
      "</head>",
      `  <script type="application/ld+json">${JSON.stringify(jsonLd)}</script>\n  </head>`,
    );
  }

  // Replace the empty React mount point with crawlable static content.
  html = html.replace(
    /<div id="root"><\/div>/,
    `<div id="root">${body}</div>`,
  );

  return html;
}

function referenceBody(article) {
  const pages = Array.isArray(article.pages) ? article.pages : [];

  const sections = pages
    .map((p, i) => {
      const facts = Array.isArray(p.facts) && p.facts.length
        ? `<div style="background:#f9fafb;border:1px solid #e5e7eb;border-radius:8px;padding:12px 16px;margin-top:16px"><strong style="font-size:13px;color:#374151">Quick facts</strong><ul style="margin:8px 0 0;padding-left:20px;font-size:14px;color:#4b5563">${p.facts
            .map((f) => `<li>${esc(f)}</li>`)
            .join("")}</ul></div>`
        : "";
      const img = p.image
        ? `<figure style="margin:16px 0"><img src="${esc(p.image)}" alt="${esc(p.heading ?? `Section ${i + 1}`)}" style="max-width:100%;border-radius:8px">${
            p.imageCaption ? `<figcaption style="font-size:13px;color:#6b7280;margin-top:8px">${esc(p.imageCaption)}</figcaption>` : ""
          }</figure>`
        : "";
      const content = String(p.content ?? "")
        .split("\n")
        .map((line) => {
          const t = line.trim();
          if (t === "") return "<br/>";
          if (/^[-•]\s+/.test(t)) return `<div style="padding-left:18px;margin:0 0 6px">• ${esc(t.replace(/^[-•]\s+/, ""))}</div>`;
          return `<p style="margin:0 0 10px">${esc(line)}</p>`;
        })
        .join("");
      return `
        <section style="margin-top:32px">
          <h2 style="font-size:22px;margin:0 0 12px">${i + 1}. ${esc(p.heading ?? `Section ${i + 1}`)}</h2>
          ${img}
          <div style="font-size:15px;color:#1f2937">${content}</div>
          ${facts}
        </section>`;
    })
    .join("");

  return `
    <header style="padding:16px 24px;border-bottom:1px solid #eee;display:flex;align-items:center;justify-content:space-between;font-family:sans-serif">
      <a href="${site}/" style="font-weight:700;font-size:18px;color:#c2410c;text-decoration:none">OkSchool</a>
      <a href="${site}/references" style="font-size:14px;color:#555;text-decoration:none">Articles</a>
    </header>
    <main style="max-width:960px;margin:0 auto;padding:32px 24px 64px;font-family:sans-serif;line-height:1.6;color:#1f2937">
      <p style="margin:0 0 12px"><a href="${site}/references" style="color:#c2410c;text-decoration:none">&larr; All articles</a></p>
      <h1 style="font-size:34px;margin:0 0 8px">${esc(article.title)}</h1>
      <p style="font-size:17px;color:#4b5563;margin:0 0 24px">${esc(article.description || "")}</p>
      ${sections}
      <p style="font-size:14px;color:#6b7280;margin-top:24px">Explore more topics on the <a href="${site}/references" style="color:#c2410c">OkSchool articles</a> page, and practise with <a href="${site}/mock-tests" style="color:#c2410c">mock tests</a>.</p>
      ${siteNav("refs")}
    </main>`;
}

/** Consistent internal-navigation footer rendered on every prerendered page so
 *  crawlers see the site structure and users can move around without the app. */
function siteNav(active) {
  const link = (href, label, key) =>
    `<a href="${site}${href}" style="font-size:14px;text-decoration:none;padding:6px 12px;border-radius:999px;${
      active === key ? "background:#c2410c;color:#fff;font-weight:700" : "color:#374151;background:#f3f4f6"
    }">${label}</a>`;
  return `<nav style="display:flex;flex-wrap:wrap;gap:8px;margin-top:36px;padding-top:20px;border-top:1px solid #e5e7eb">${
    link("/", "Home", "home") +
    link("/mock-tests", "Mock Tests", "mocks") +
    link("/references", "Articles", "refs") +
    link("/about", "About", "about")
  }</nav>`;
}

function documentBody(doc, url) {
  const price = doc.isFree ? "Free PDF download" : `Rs. ${doc.price ?? ""}`;
  const cat = String(doc.category).replace(/-/g, " ");
  return `
    <header style="padding:16px 24px;border-bottom:1px solid #eee;display:flex;align-items:center;justify-content:space-between;font-family:sans-serif">
      <a href="${site}/" style="font-weight:700;font-size:18px;color:#c2410c;text-decoration:none">OkSchool</a>
      <a href="${site}/mock-tests" style="font-size:14px;color:#555;text-decoration:none">Mock Tests</a>
    </header>
    <main style="max-width:960px;margin:0 auto;padding:32px 24px 64px;font-family:sans-serif;line-height:1.6;color:#1f2937">
      <p style="margin:0 0 12px"><a href="${site}/" style="color:#c2410c;text-decoration:none">&larr; Back to Home</a></p>
      <h1 style="font-size:32px;margin:0 0 8px">${esc(doc.title)}</h1>
      <p style="font-size:17px;color:#4b5563;margin:0 0 20px">${esc(doc.description || doc.title)}</p>
      <p style="margin:0 0 8px"><strong>Category:</strong> ${esc(cat)} &middot; <strong>File type:</strong> ${esc(doc.fileType)}</p>
      <p style="margin:0 0 24px"><strong>Access:</strong> ${esc(price)}</p>
      <p style="margin:0 0 16px;font-size:15px;color:#374151">${esc(doc.title)} is available on OkSchool as part of the ${esc(cat)} collection. ${
        doc.isFree
          ? "It is a free PDF download, ready to view and print for revision."
          : "Open the page to preview the material and download the editable Word version."
      } Use it alongside <a href="${site}/mock-tests" style="color:#c2410c">mock tests</a> and our <a href="${site}/references" style="color:#c2410c">study articles</a> for a complete revision setup.</p>
      <p style="margin:0 0 24px"><a href="${site}${url}" style="background:#c2410c;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;display:inline-block">Open ${esc(doc.title)}</a></p>
      ${siteNav("home")}
    </main>`;
}

/**
 * Render rewrites cannot proxy to an external host, so /sitemap.xml cannot be
 * served from the backend. Ship the generated sitemap as a static file instead
 * so documents uploaded after the last build are never silently omitted.
 */
async function writeSitemap() {
  try {
    const res = await fetch(`${apiBase}/api/sitemap.xml`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const xml = await res.text();
    await writeFile(path.join(dist, "sitemap.xml"), xml, "utf8");
    console.log(`[prerender] wrote sitemap.xml (${(xml.match(/<loc>/g) || []).length} urls)`);
  } catch (err) {
    console.warn(`[prerender] could not build sitemap.xml (${err.message}); keeping the static fallback.`);
  }
}

async function main() {
  console.log("[prerender] starting");

  let documents = [];
  let mocks = [];
  let references = [];
  try {
    [documents, mocks, references] = await Promise.all([
      fetchJson(`${apiBase}/api/documents`),
      fetchJson(`${apiBase}/api/mock-tests`),
      fetchJson(`${apiBase}/api/reference-articles`),
    ]);
  } catch (err) {
    // Never fail the build over prerendering; a missing page only costs SEO.
    console.warn(`[prerender] could not reach API (${err.message}); skipping prerender. Build still succeeds.`);
  }

  const template = await readFile(path.join(dist, "index.html"), "utf8");
  let count = 0;

  for (const doc of documents) {
    const slug = slugify(doc.title);
    if (!slug) continue;
    const url = `/study-material/${doc.id}/${slug}`;
    const title = doc.title;

    const html = await buildPage(template, {
      title,
      description: `${doc.description || doc.title} - free PDF download for students on OkSchool. Category: ${String(doc.category).replace(/-/g, " ")}.`,
      url: `${site}${url}`,
      body: documentBody(doc, url),
      jsonLd: {
        "@context": "https://schema.org",
        "@type": "LearningResource",
        name: doc.title,
        description: doc.description || doc.title,
        educationalLevel: "Class 10-12",
        learningResourceType: String(doc.category).replace(/-/g, " "),
        isAccessibleForFree: !!doc.isFree,
        inLanguage: "en",
        url: `${site}${url}`,
        provider: { "@type": "Organization", name: "OkSchool", url: site },
      },
    });

    // Write to both layouts so the page resolves whether the host supports
    // directory index resolution or explicit .html paths. Both carry the same
    // canonical URL so search engines treat them as one page.
    const baseDir = path.join(dist, "study-material", String(doc.id), slug);
    await mkdir(baseDir, { recursive: true });
    await writeFile(path.join(baseDir, "index.html"), html, "utf8");
    await writeFile(path.join(baseDir, `${slug}.html`), html, "utf8");
    count++;
  }

  for (const mock of mocks) {
    if (Number(mock.isUserGenerated) !== 0) continue;
    const slug = slugify(mock.title);
    if (!slug) continue;
    const url = `/mock-test/${mock.id}/${slug}`;
    const title = `${mock.title} Mock Test - ${mock.subject}`;

    const html = await buildPage(template, {
      title,
      description: `Attempt the ${mock.title} mock test: ${mock.questionCount} questions in ${mock.duration} minutes. ${mock.description}`,
      url: `${site}${url}`,
      body: `
        <header style="padding:16px 24px;border-bottom:1px solid #eee;font-family:sans-serif">
          <a href="${site}/" style="font-weight:700;font-size:18px;color:#c2410c;text-decoration:none">OkSchool</a>
        </header>
        <main style="max-width:960px;margin:0 auto;padding:32px 24px 64px;font-family:sans-serif;line-height:1.6;color:#1f2937">
          <p style="margin:0 0 12px"><a href="${site}/mock-tests" style="color:#c2410c;text-decoration:none">&larr; Back to Mock Tests</a></p>
          <h1 style="font-size:32px;margin:0 0 8px">${esc(mock.title)}</h1>
          <p style="font-size:17px;color:#4b5563;margin:0 0 20px">${esc(mock.description || "")}</p>
          <p style="margin:0 0 8px"><strong>Section:</strong> ${esc(mock.section)} &middot; <strong>Subject:</strong> ${esc(mock.subject)}</p>
          <p style="margin:0 0 12px"><strong>Questions:</strong> ${esc(mock.questionCount)} &middot; <strong>Duration:</strong> ${esc(mock.duration)} minutes</p>
          <p style="margin:0 0 16px;font-size:15px;color:#374151">Practice this ${esc(mock.subject)} test to simulate real exam conditions. After finishing you can review every question with its solution and download a PDF report. Browse the full list of available papers under <a href="${site}/mock-tests" style="color:#c2410c">Mock Tests</a>, and revise weak topics with our <a href="${site}/references" style="color:#c2410c">study articles</a>.</p>
          <p style="margin:0 0 24px"><a href="${site}${url}" style="background:#c2410c;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;display:inline-block">Start Mock Test</a></p>
          ${siteNav("mocks")}
        </main>`,
    });

    const baseDir = path.join(dist, "mock-test", String(mock.id), slug);
    await mkdir(baseDir, { recursive: true });
    await writeFile(path.join(baseDir, "index.html"), html, "utf8");
    await writeFile(path.join(baseDir, `${slug}.html`), html, "utf8");
    count++;
  }

  for (const ref of references) {
    const slug = String(ref.slug || slugify(ref.title));
    if (!slug) continue;
    const url = `/references/${slug}`;
    const title = ref.title;

    const html = await buildPage(template, {
      title,
      description: ref.description || `${title} - simple, visual explanations with quick facts on OkSchool.`,
      url: `${site}${url}`,
      body: referenceBody(ref),
      jsonLd: {
        "@context": "https://schema.org",
        "@type": "Article",
        headline: ref.title,
        description: ref.description || ref.title,
        keywords: ref.keywords || undefined,
        author: { "@type": "Organization", name: "OkSchool" },
        publisher: { "@type": "Organization", name: "OkSchool", url: site },
        url: `${site}${url}`,
      },
    });

    const baseDir = path.join(dist, "references", slug);
    await mkdir(baseDir, { recursive: true });
    await writeFile(path.join(baseDir, "index.html"), html, "utf8");
    await writeFile(path.join(baseDir, `${slug}.html`), html, "utf8");
    count++;
  }

  // The /references index page itself (crawlable landing page for the list).
  {
    const url = "/references";
    const topics = references
      .map(
        (ref) =>
          `<li style="margin:0 0 8px"><a href="${site}/references/${esc(ref.slug)}" style="color:#c2410c">${esc(ref.title)}</a>${
            ref.description ? ` <span style="color:#6b7280;font-size:14px">— ${esc(ref.description)}</span>` : ""
          }</li>`
      )
      .join("");
    const html = await buildPage(template, {
      title: "Articles",
      description:
        "Simple, visual study articles with quick facts - like a small encyclopedia on OkSchool. Read short, exam-focused explainers.",
      url: `${site}${url}`,
      body: `
        <header style="padding:16px 24px;border-bottom:1px solid #eee;display:flex;align-items:center;justify-content:space-between;font-family:sans-serif">
          <a href="${site}/" style="font-weight:700;font-size:18px;color:#c2410c;text-decoration:none">OkSchool</a>
        </header>
        <main style="max-width:960px;margin:0 auto;padding:32px 24px 64px;font-family:sans-serif;line-height:1.6;color:#1f2937">
          <h1 style="font-size:32px;margin:0 0 8px">Articles</h1>
          <p style="font-size:17px;color:#4b5563;margin:0 0 24px">Simple, visual explanations of study topics with quick facts - like a small encyclopedia.</p>
          <ul style="padding-left:20px">${topics || "<li style='color:#6b7280'>No topics yet.</li>"}</ul>
          ${siteNav("refs")}
        </main>`,
    });
    await mkdir(path.join(dist, "references"), { recursive: true });
    await writeFile(path.join(dist, "references", "index.html"), html, "utf8");
    count++;
  }

  console.log(`[prerender] generated ${count} pages (${documents.length} documents, ${mocks.length} public mocks, ${references.length} references)`);

  await writeSitemap();
}

main().catch((err) => {
  console.warn(`[prerender] failed: ${err.message}`);
  // Never fail the build because of prerendering.
});
