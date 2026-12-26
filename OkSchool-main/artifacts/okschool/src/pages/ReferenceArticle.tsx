import { useState, useEffect } from "react";
import { useParams, Link } from "wouter";
import { BookOpen, Loader2, ArrowLeft, ChevronLeft, ChevronRight, ListChecks } from "lucide-react";
import { useSEO } from "@/lib/seo";
import { getArticle, type ReferenceArticle, type ReferenceArticlePage } from "@/lib/referenceArticles";

/** Render plain-text content with newlines preserved. */
function RichText({ text }: { text: string }) {
  const lines = (text || "").split("\n");
  return (
    <div className="space-y-2 text-foreground/90 leading-relaxed">
      {lines.map((line, i) =>
        line.trim() === "" ? <div key={i} className="h-2" /> : <p key={i}>{line}</p>
      )}
    </div>
  );
}

export function ReferenceArticle() {
  const { slug } = useParams<{ slug: string }>();
  const [article, setArticle] = useState<ReferenceArticle | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [pageIdx, setPageIdx] = useState(0);

  const pages: ReferenceArticlePage[] = (article?.pages ?? []) as ReferenceArticlePage[];

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setNotFound(false);
      setPageIdx(0);
      const data = await getArticle(slug ?? "");
      if (cancelled) return;
      setArticle(data);
      if (!data) setNotFound(true);
      setLoading(false);
    };
    if (slug) load();
    return () => {
      cancelled = true;
    };
  }, [slug]);

  const currentPage = pages[pageIdx];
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
    <div className="container mx-auto px-4 lg:px-6 py-10">
      <Link
        href="/references"
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-6 transition-colors"
      >
        <ArrowLeft className="h-4 w-4" /> All References
      </Link>

      {/* Header */}
      <header className="mb-6">
        <h1 className="font-serif text-4xl font-bold text-foreground mb-3">{article.title}</h1>
        {article.description ? (
          <p className="text-lg text-muted-foreground max-w-3xl">{article.description}</p>
        ) : null}
        <div className="flex flex-wrap gap-2 mt-4">
          {(article.keywords || "")
            .split(",")
            .map((k) => k.trim())
            .filter(Boolean)
            .slice(0, 6)
            .map((k) => (
              <span key={k} className="text-xs bg-muted px-2.5 py-1 rounded-full text-muted-foreground">
                {k}
              </span>
            ))}
        </div>
      </header>

      {/* Page tabs (Wikipedia-style multi-page) */}
      {pages.length > 1 && (
        <div className="flex gap-1 flex-wrap border-b border-card-border mb-6 overflow-x-auto">
          {pages.map((p, i) => (
            <button
              key={i}
              onClick={() => setPageIdx(i)}
              className={`px-4 py-2 text-sm rounded-t-lg transition-colors whitespace-nowrap ${
                i === pageIdx
                  ? "bg-card border-x border-t border-card-border border-b-transparent -mb-px font-medium text-foreground"
                  : "text-muted-foreground hover:bg-muted/50"
              }`}
            >
              {i + 1}. {p.heading || `Page ${i + 1}`}
            </button>
          ))}
        </div>
      )}

      {/* Active page */}
      {currentPage ? (
        <article className="max-w-3xl">
          <h2 className="font-serif text-2xl font-semibold text-foreground mb-4">
            {currentPage.heading || `Page ${pageIdx + 1}`}
          </h2>

          {currentPage.image ? (
            <figure className="mb-5">
              <img
                src={currentPage.image}
                alt={currentPage.heading || article.title}
                className="w-full rounded-xl border border-card-border"
                loading="lazy"
              />
              {currentPage.imageCaption ? (
                <figcaption className="text-xs text-muted-foreground mt-2">{currentPage.imageCaption}</figcaption>
              ) : null}
            </figure>
          ) : null}

          <RichText text={currentPage.content || ""} />

          {currentPage.facts && currentPage.facts.length > 0 && (
            <div className="mt-6 bg-card border border-card-border rounded-xl p-4">
              <h3 className="font-semibold text-foreground mb-3 flex items-center gap-2 text-sm">
                <ListChecks className="h-4 w-4 text-primary" /> Quick Facts
              </h3>
              <ul className="space-y-2">
                {currentPage.facts.map((f, i) => (
                  <li key={i} className="text-sm text-foreground/90 flex gap-2">
                    <span className="text-primary shrink-0">•</span>
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Prev / next page controls */}
          {pages.length > 1 && (
            <div className="flex items-center justify-between mt-8 pt-4 border-t border-card-border">
              <button
                onClick={() => setPageIdx((i) => Math.max(0, i - 1))}
                disabled={pageIdx === 0}
                className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground disabled:opacity-40 transition-colors"
              >
                <ChevronLeft className="h-4 w-4" /> {pages[pageIdx - 1]?.heading || "Previous"}
              </button>
              <span className="text-xs text-muted-foreground">
                Page {pageIdx + 1} of {pages.length}
              </span>
              <button
                onClick={() => setPageIdx((i) => Math.min(pages.length - 1, i + 1))}
                disabled={pageIdx === pages.length - 1}
                className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground disabled:opacity-40 transition-colors"
              >
                {pages[pageIdx + 1]?.heading || "Next"} <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </article>
      ) : (
        <p className="text-muted-foreground">This reference has no content yet.</p>
      )}
    </div>
  );
}
