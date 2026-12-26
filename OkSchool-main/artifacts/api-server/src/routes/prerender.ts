import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, documentsTable, mockTestsTable, referenceArticlesTable } from "@workspace/db";

const router: IRouter = Router();

const SITE = "https://okschool-s.onrender.com";

const esc = (v: unknown): string =>
  String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const slugify = (v: unknown): string =>
  String(v ?? "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 80);

/**
 * Fetch the built SPA shell so prerendered pages keep their CSS/JS assets
 * and React hydration. Cached briefly to avoid a request per page load.
 */
let shellCache: { html: string; at: number } | null = null;
const SHELL_TTL = 5 * 60 * 1000;

async function getShell(): Promise<string> {
  if (shellCache && Date.now() - shellCache.at < SHELL_TTL) return shellCache.html;
  try {
    const res = await fetch(`${SITE}/`, { headers: { "User-Agent": "prerender" } });
    const html = await res.text();
    shellCache = { html, at: Date.now() };
    return html;
  } catch {
    // Fall back to a minimal shell so SEO output still works.
    return `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width, initial-scale=1.0" /></head><body><div id="root"></div></body></html>`;
  }
}

function render(shell: string, opts: {
  title: string;
  description: string;
  canonical: string;
  jsonLd?: Record<string, unknown>;
  body: string;
}) {
  let html = shell;

  html = html.replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(opts.title)} | OkSchool</title>`);
  html = html.replace(
    /<meta name="description" content="[^"]*"\s*\/?>/,
    `<meta name="description" content="${esc(opts.description)}" />`,
  );
  html = html.replace(
    /<meta property="og:title" content="[^"]*"\s*\/?>/,
    `<meta property="og:title" content="${esc(opts.title)} | OkSchool" />`,
  );
  html = html.replace(
    /<meta property="og:description" content="[^"]*"\s*\/?>/,
    `<meta property="og:description" content="${esc(opts.description)}" />`,
  );
  html = html.replace(
    /<meta property="og:url" content="[^"]*"\s*\/?>/,
    `<meta property="og:url" content="${esc(opts.canonical)}" />`,
  );
  html = html.replace(
    /<meta name="twitter:title" content="[^"]*"\s*\/?>/,
    `<meta name="twitter:title" content="${esc(opts.title)} | OkSchool" />`,
  );
  html = html.replace(
    /<meta name="twitter:description" content="[^"]*"\s*\/?>/,
    `<meta name="twitter:description" content="${esc(opts.description)}" />`,
  );

  html = /<link rel="canonical"/.test(html)
    ? html.replace(/<link rel="canonical" href="[^"]*"\s*\/?>/, `<link rel="canonical" href="${esc(opts.canonical)}" />`)
    : html.replace("</head>", `  <link rel="canonical" href="${esc(opts.canonical)}" />\n  </head>`);

  if (opts.jsonLd) {
    html = html.replace(
      "</head>",
      `  <script type="application/ld+json">${JSON.stringify(opts.jsonLd)}</script>\n  </head>`,
    );
  }

  html = html.replace(/<div id="root"><\/div>/, `<div id="root">${opts.body}</div>`);
  return html;
}

const wrapBody = (inner: string) => `
  <header style="padding:16px 24px;border-bottom:1px solid #eee;display:flex;align-items:center;justify-content:space-between;font-family:sans-serif">
    <a href="${SITE}/" style="font-weight:700;font-size:18px;color:#c2410c;text-decoration:none">OkSchool</a>
    <a href="${SITE}/mock-tests" style="font-size:14px;color:#555;text-decoration:none">Mock Tests</a>
  </header>
  <main style="max-width:960px;margin:0 auto;padding:32px 24px 64px;font-family:sans-serif;line-height:1.65;color:#1f2937">
    ${inner}
    <p style="font-size:14px;color:#6b7280;margin-top:24px">Free notes, investigatory projects, question papers and mock tests for students on OkSchool.</p>
  </main>`;

function sendHtml(res: any, html: string) {
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", "public, max-age=60");
  res.send(html);
}

/**
 * Express 5 (path-to-regexp v8) rejects optional ":param?" syntax, so each
 * route is registered twice: once with a slug and once without. The router is
 * already mounted under "/api", so paths must not repeat that prefix.
 */

/** Dynamic HTML for a document. */
async function documentPage(req: any, res: any): Promise<void> {
  try {
    const id = parseInt(req.params.id, 10);
    if (Number.isNaN(id)) {
      res.status(404);
      sendHtml(res, await getShell());
      return;
    }

    const [doc] = await db.select().from(documentsTable).where(eq(documentsTable.id, id));
    if (!doc) {
      res.status(404);
      sendHtml(res, await getShell());
      return;
    }

    const slug = slugify(doc.title);
    const canonical = `${SITE}/study-material/${id}/${slug}`;
    const category = String(doc.category).replace(/-/g, " ");
    const price = doc.isFree ? "Free PDF download" : `Rs. ${doc.price ?? ""}`;

    const html = render(await getShell(), {
      title: doc.title,
      description: `${doc.description || doc.title} - free PDF download for students on OkSchool. Category: ${category}.`,
      canonical,
      jsonLd: {
        "@context": "https://schema.org",
        "@type": "LearningResource",
        name: doc.title,
        description: doc.description || doc.title,
        educationalLevel: "Class 10-12",
        learningResourceType: category,
        isAccessibleForFree: !!doc.isFree,
        inLanguage: "en",
        url: canonical,
        provider: { "@type": "Organization", name: "OkSchool", url: SITE },
      },
      body: wrapBody(`
        <p style="margin:0 0 12px"><a href="${SITE}/" style="color:#c2410c;text-decoration:none">&larr; Back to Home</a></p>
        <h1 style="font-size:32px;margin:0 0 8px">${esc(doc.title)}</h1>
        <p style="font-size:17px;color:#4b5563;margin:0 0 20px">${esc(doc.description || doc.title)}</p>
        <p style="margin:0 0 8px"><strong>Category:</strong> ${esc(category)} &middot; <strong>File type:</strong> ${esc(doc.fileType)}</p>
        <p style="margin:0 0 24px"><strong>Access:</strong> ${esc(price)}</p>
        <p style="margin:0 0 24px"><a href="${SITE}${canonical.replace(SITE, "")}" style="background:#c2410c;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;display:inline-block">Open ${esc(doc.title)}</a></p>
        <p><a href="${SITE}/${category.replace(/\s+/g, "-")}" style="color:#c2410c;text-decoration:none">Browse more ${esc(category)}</a></p>
      `),
    });

    sendHtml(res, html);
  } catch (err) {
    console.error("Prerender document failed:", err);
    res.status(500).json({ error: "Prerender failed" });
  }
}

/** Dynamic HTML for an admin mock. */
async function mockPage(req: any, res: any): Promise<void> {
  try {
    const id = parseInt(req.params.id, 10);
    if (Number.isNaN(id)) {
      res.status(404);
      sendHtml(res, await getShell());
      return;
    }

    const [mock] = await db.select().from(mockTestsTable).where(eq(mockTestsTable.id, id));
    if (!mock || Number(mock.isUserGenerated) !== 0) {
      res.status(404);
      sendHtml(res, await getShell());
      return;
    }

    const slug = slugify(mock.title);
    const canonical = `${SITE}/mock-test/${id}/${slug}`;

    const html = render(await getShell(), {
      title: `${mock.title} Mock Test - ${mock.subject}`,
      description: `Attempt the ${mock.title} mock test: ${mock.questionCount} questions in ${mock.duration} minutes. ${mock.description}`,
      canonical,
      jsonLd: {
        "@context": "https://schema.org",
        "@type": "Quiz",
        name: mock.title,
        description: mock.description || mock.title,
        educationalLevel: "Class 10-12",
        about: mock.subject,
        numberOfQuestions: mock.questionCount,
        timeRequired: `PT${mock.duration}M`,
        url: canonical,
        provider: { "@type": "Organization", name: "OkSchool", url: SITE },
      },
      body: wrapBody(`
        <p style="margin:0 0 12px"><a href="${SITE}/mock-tests" style="color:#c2410c;text-decoration:none">&larr; Back to Mock Tests</a></p>
        <h1 style="font-size:32px;margin:0 0 8px">${esc(mock.title)}</h1>
        <p style="font-size:17px;color:#4b5563;margin:0 0 20px">${esc(mock.description || "")}</p>
        <p style="margin:0 0 8px"><strong>Section:</strong> ${esc(mock.section)} &middot; <strong>Subject:</strong> ${esc(mock.subject)}</p>
        <p style="margin:0 0 24px"><strong>Questions:</strong> ${esc(mock.questionCount)} &middot; <strong>Duration:</strong> ${esc(mock.duration)} minutes</p>
        <p style="margin:0"><a href="${SITE}${canonical.replace(SITE, "")}" style="background:#c2410c;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;display:inline-block">Start Mock Test</a></p>
      `),
    });

    sendHtml(res, html);
  } catch (err) {
    console.error("Prerender mock failed:", err);
    res.status(500).json({ error: "Prerender failed" });
  }
}

/** Dynamic HTML for a reference article (the full text, crawlable). */
async function referenceArticlePage(req: any, res: any): Promise<void> {
  try {
    const slug = String(req.params.slug ?? "");
    const [row] = await db
      .select()
      .from(referenceArticlesTable)
      .where(eq(referenceArticlesTable.slug, slug));
    if (!row) {
      res.status(404);
      sendHtml(res, await getShell());
      return;
    }

    let pages: Array<{ heading?: string; content?: string; image?: string; imageCaption?: string; facts?: string[] }> = [];
    try {
      pages = JSON.parse(row.pages);
    } catch {
      pages = [];
    }

    const canonical = `${SITE}/references/${row.slug}`;

    const sections = pages
      .map((p, i) => {
        const bullets = (p.facts?.length ? p.facts : [])
          .map((f) => `<li>${esc(f)}</li>`)
          .join("");
        const factsBlock = bullets
          ? `<div style="background:#f9fafb;border:1px solid #e5e7eb;border-radius:8px;padding:12px 16px;margin-top:16px"><strong style="font-size:13px;color:#374151">Quick facts</strong><ul style="margin:8px 0 0;padding-left:20px;font-size:14px;color:#4b5563">${bullets}</ul></div>`
          : "";
        const img = p.image
          ? `<figure style="margin:16px 0"><img src="${esc(p.image)}" alt="${esc(p.heading ?? `Section ${i + 1}`)}" style="max-width:100%;border-radius:8px">${
              p.imageCaption ? `<figcaption style="font-size:13px;color:#6b7280;margin-top:8px">${esc(p.imageCaption)}</figcaption>` : ""
            }</figure>`
          : "";
        return `
          <section style="margin-top:32px">
            <h2 style="font-size:22px;margin:0 0 12px">${i + 1}. ${esc(p.heading ?? `Section ${i + 1}`)}</h2>
            ${img}
            <div style="font-size:15px;color:#1f2937">${esc(p.content ?? "")
              .split("\n")
              .map((line) => {
                const trimmed = line.trim();
                if (trimmed === "") return "<br/>";
                if (/^[-•]\s+/.test(trimmed)) {
                  return `<div style="padding-left:18px;margin:0 0 6px">• ${esc(trimmed.replace(/^[-•]\s+/, ""))}</div>`;
                }
                return `<p style="margin:0 0 10px">${esc(line)}</p>`;
              })
              .join("")}</div>
            ${factsBlock}
          </section>`;
      })
      .join("");

    const html = render(await getShell(), {
      title: row.title,
      description: row.description || `${row.title} - simple, visual explanations with quick facts on OkSchool.`,
      canonical,
      jsonLd: {
        "@context": "https://schema.org",
        "@type": "Article",
        headline: row.title,
        description: row.description || row.title,
        keywords: row.keywords || undefined,
        author: { "@type": "Organization", name: "OkSchool" },
        publisher: { "@type": "Organization", name: "OkSchool", url: SITE },
        url: canonical,
      },
      body: wrapBody(`
        <p style="margin:0 0 12px"><a href="${SITE}/references" style="color:#c2410c;text-decoration:none">&larr; All reference topics</a></p>
        <h1 style="font-size:34px;margin:0 0 8px">${esc(row.title)}</h1>
        <p style="font-size:17px;color:#4b5563;margin:0 0 8px">${esc(row.description || "")}</p>
        ${row.keywords ? `<p style="font-size:13px;color:#6b7280;margin:0 0 24px">Topics: ${esc(row.keywords)}</p>` : `<p style="margin-bottom:24px"></p>`}
        ${sections}
      `),
    });

    sendHtml(res, html);
  } catch (err) {
    console.error("Prerender reference article failed:", err);
    res.status(500).json({ error: "Prerender failed" });
  }
}

/**
 * Live sitemap generated from the database so new documents and admin mocks
 * appear automatically. Without this, a static sitemap.xml silently omits
 * every document uploaded after the last build.
 */
let sitemapCache: { xml: string; at: number } | null = null;
const SITEMAP_TTL = 10 * 60 * 1000;

const STATIC_PAGES: Array<[string, string]> = [
  ["/", "1.0"],
  ["/mock-tests", "0.9"],
  ["/references", "0.9"],
  ["/about", "0.6"],
  ["/privacy-policy", "0.3"],
  ["/terms-of-service", "0.3"],
  ["/refund-cancellation", "0.3"],
];

/** GET /api/sitemap.xml */
router.get("/sitemap.xml", async (_req, res): Promise<void> => {
  try {
    if (sitemapCache && Date.now() - sitemapCache.at < SITEMAP_TTL) {
      res.setHeader("Content-Type", "application/xml; charset=utf-8");
      res.setHeader("Cache-Control", "public, max-age=300");
      res.send(sitemapCache.xml);
      return;
    }

    const [docs, mocks, refs] = await Promise.all([
      db.select().from(documentsTable),
      db.select().from(mockTestsTable),
      db.select().from(referenceArticlesTable),
    ]);

    const entries: Array<[string, string]> = [...STATIC_PAGES];

    for (const d of docs) {
      const slug = slugify(d.title);
      if (slug) entries.push([`/study-material/${d.id}/${slug}`, "0.9"]);
    }

    for (const m of mocks) {
      if (Number(m.isUserGenerated) !== 0) continue;
      const slug = slugify(m.title);
      if (slug) entries.push([`/mock-test/${m.id}/${slug}`, "0.7"]);
    }

    for (const r of refs) {
      entries.push([`/references/${r.slug}`, "0.9"]);
    }

    const today = new Date().toISOString().slice(0, 10);
    const xml =
      `<?xml version="1.0" encoding="UTF-8"?>\n` +
      `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
      entries
        .map(
          ([loc, priority]) =>
            `  <url>\n    <loc>${SITE}${loc}</loc>\n    <lastmod>${today}</lastmod>\n    <priority>${priority}</priority>\n  </url>`,
        )
        .join("\n") +
      `\n</urlset>\n`;

    sitemapCache = { xml, at: Date.now() };
    res.setHeader("Content-Type", "application/xml; charset=utf-8");
    res.setHeader("Cache-Control", "public, max-age=300");
    res.send(xml);
  } catch (err) {
    console.error("Sitemap generation failed:", err);
    res.status(500).type("application/xml").send(
      `<?xml version="1.0" encoding="UTF-8"?><error>failed</error>`,
    );
  }
});

router.get("/prerender/study-material/:id/:slug", documentPage);
router.get("/prerender/study-material/:id", documentPage);
router.get("/prerender/mock-test/:id/:slug", mockPage);
router.get("/prerender/mock-test/:id", mockPage);
router.get("/prerender/references/:slug", referenceArticlePage);

export default router;
