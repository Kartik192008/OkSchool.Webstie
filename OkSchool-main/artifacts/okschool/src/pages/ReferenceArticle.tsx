import { useState, useEffect } from "react";
import { useParams, Link } from "wouter";
import { BookOpen, Loader2, ArrowLeft, ListChecks } from "lucide-react";
import { useSEO } from "@/lib/seo";
import { getArticle, type ReferenceArticle, type ReferenceArticlePage } from "@/lib/referenceArticles";

/** Stable slug for an in-page section anchor. */
function sectionId(index: number, heading: string): string {
  const base = (heading || `section-${index + 1}`)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return `sec-${index + 1}-${base}`;
}

/** Render plain-text content with newlines and simple "-" bullets preserved. */
function RichText({ text }: { text: string }) {
  const lines = (text || "").split("\n");
  return (
    <div className="space-y-2 text-[15px] leading-7 text-foreground/90">
      {lines.map((line, i) => {
        if (line.trim() === "") return <div key={i} className="h-1" />;
        const isBullet = /^\s*[-•]\s+/.test(line);
        return isBullet ? (
          <div key={i} className="pl-5 relative">
            <span className="absolute left-1.5 text-primary">•</span>
            <span>{line.replace(/^\s*[-•]\s+/, "")}</span>
          </div>
        ) : (
          <p key={i}>{line}</p>
        );
      })}
    </div>
  );
}

export function ReferenceArticle() {
  const { slug } = useParams<{ slug: string }>();
  const [article, setArticle] = useState<ReferenceArticle | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setNotFound(false);
      setArticle(null);
      const data = await getArticle(slug ?? "");
      if (cancelled) return;
      setArticle(data);
      if (!data) setNotFound(true);
      setLoading(false);
      window.scrollTo({ top: 0 });
    };
    if (slug) load();
    return () => {
      cancelled = true;
    };
  }, [slug]);

  const pages: ReferenceArticlePage[] = (article?.pages ?? []) as ReferenceArticlePage[];
  const heroImage = pages[0]?.image;

  useSEO({
    title: article?.title ?? "References",
    description:
      article?.description ||
      `Reference article on ${article?.title ?? "this topic"} — clear, visual explanations with quick facts.`,
    path: article ? `/references/${article.slug}` : undefined,
    image: heroImage ?? undefined,
    type: "article",
    noindex: !article,
    jsonLd: article
      ? {
          "@context": "https://schema.org",
          "@type": "Article",
          headline: article.title,
          description: article.description || undefined,
          image: heroImage || undefined,
          author: { "@type": "Organization", name: "OkSchool" },
          publisher: { "@type": "Organization", name: "OkSchool" },
        }
      : undefined,
    jsonLdId: "article",
  });

  if (loading) {
    return (
      <div className="container mx-auto px-4 py-20 text-center text-muted-foreground">
        <Loader2 className="h-8 w-8 animate-spin mx-auto mb-3" />
        Loading reference...
      </div>
    );
  }

  if (notFound || !article) {
    return (
      <div className="container mx-auto px-4 py-20 text-center">
        <BookOpen className="h-12 w-12 text-muted-foreground/40 mx-auto mb-4" />
        <h1 className="font-serif text-2xl font-bold mb-2">Reference not found</h1>
        <p className="text-muted-foreground mb-6">This topic doesn't exist or has been removed.</p>
        <Link
          href="/references"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-md border border-black bg-white text-black text-sm hover:shadow-[4px_4px_0px_0px_rgba(0,0,0)] transition"
        >
          <ArrowLeft className="h-4 w-4" /> Back to References
        </Link>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 lg:px-6 py-8">
      <Link
        href="/references"
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-6 transition-colors"
      >
        <ArrowLeft className="h-4 w-4" /> All References
      </Link>

      {/* Article header */}
      <header className="mb-8 pb-6 border-b-2 border-card-border">
        <h1 className="font-serif text-4xl sm:text-5xl font-bold text-foreground mb-3">{article.title}</h1>
        {article.description ? (
          <p className="text-lg text-muted-foreground max-w-3xl leading-relaxed">{article.description}</p>
        ) : null}
        <div className="flex flex-wrap gap-2 mt-4">
          {(article.keywords || "")
            .split(",")
            .map((k) => k.trim())
            .filter(Boolean)
            .map((k) => (
              <span key={k} className="text-xs bg-muted px-2.5 py-1 rounded-full text-muted-foreground">
                {k}
              </span>
            ))}
        </div>
      </header>

      <div className="grid lg:grid-cols-[220px_1fr] gap-8 items-start">
        {/* Table of contents */}
        <aside className="lg:sticky lg:top-24 hidden lg:block">
          <div className="bg-card border border-card-border rounded-xl p-4">
            <h2 className="text-sm font-bold text-foreground mb-3 flex items-center gap-1.5">
              <BookOpen className="h-4 w-4 text-primary" /> Contents
            </h2>
            <ol className="space-y-1.5 text-sm">
              {pages.map((p, i) => (
                <li key={i}>
                  <a
                    href={`#${sectionId(i, p.heading)}`}
                    className="text-muted-foreground hover:text-primary transition-colors truncate block"
                  >
                    {i + 1}. {p.heading || `Section ${i + 1}`}
                  </a>
                </li>
              ))}
            </ol>
          </div>
        </aside>

        {/* Full article body — every section on one page */}
        <article className="min-w-0">
          {pages.map((page, i) => {
            const id = sectionId(i, page.heading);
            return (
              <section key={id} id={id} className="mb-12 scroll-mt-24">
                <h2 className="font-serif text-2xl font-bold text-foreground mb-4 pb-2 border-b border-card-border">
                  {i + 1}. {page.heading || `Section ${i + 1}`}
                </h2>

                {page.image ? (
                  <figure className="mb-5">
                    <img
                      src={page.image}
                      alt={page.heading || article.title}
                      className="w-full rounded-xl border border-card-border"
                      loading="lazy"
                    />
                    {page.imageCaption ? (
                      <figcaption className="text-xs text-muted-foreground mt-2">
                        {page.imageCaption}
                      </figcaption>
                    ) : null}
                  </figure>
                ) : null}

                <RichText text={page.content || ""} />

                {page.facts && page.facts.length > 0 ? (
                  <div className="mt-6 bg-card border border-card-border rounded-xl p-4">
                    <h3 className="font-semibold text-foreground mb-3 flex items-center gap-2 text-sm">
                      <ListChecks className="h-4 w-4 text-primary" /> Quick Facts
                    </h3>
                    <ul className="space-y-2">
                      {page.facts.map((f, j) => (
                        <li key={j} className="text-sm text-foreground/90 flex gap-2">
                          <span className="text-primary shrink-0">•</span>
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </section>
            );
          })}

          {/* Back to top */}
          <div className="pt-6 border-t border-card-border">
            <Link
              href={`#${pages.length > 0 ? sectionId(0, pages[0].heading) : "#"}`}
              className="text-sm text-primary hover:underline inline-flex items-center gap-1"
              onClick={(e) => {
                e.preventDefault();
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
            >
              <ArrowLeft className="h-4 w-4" /> Back to top
            </Link>
          </div>
        </article>
      </div>
    </div>
  );
}
