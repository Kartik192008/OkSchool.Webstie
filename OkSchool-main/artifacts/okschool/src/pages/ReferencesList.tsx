import { useState, useEffect } from "react";
import { Link } from "wouter";
import { BookOpen, Search, Loader2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { useSEO } from "@/lib/seo";
import { listArticles, type ReferenceArticleSummary } from "@/lib/referenceArticles";

export function ReferencesList() {
  const [articles, setArticles] = useState<ReferenceArticleSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");

  useSEO({
    title: "Reference Topics",
    description:
      "Simple, visual explanations of common study topics with quick facts - like a small encyclopedia. Browse reference topics on OkSchool.",
    path: "/references",
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: "OkSchool References",
      description: "Reference topics with simple, visual explanations and quick facts.",
      url: "https://okschool-s.onrender.com/references",
    },
    jsonLdId: "references-index",
  });

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      const data = await listArticles(q || undefined);
      if (cancelled) return;
      setArticles(data);
      setLoading(false);
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [q]);

  return (
    <div className="container mx-auto px-4 lg:px-6 py-10">
      <div className="max-w-2xl mb-8">
        <h1 className="font-serif text-3xl font-bold text-foreground mb-2 flex items-center gap-3">
          <BookOpen className="h-7 w-7 text-primary" />
          References
        </h1>
        <p className="text-muted-foreground">
          Simple, visual explanations of common topics — like a small encyclopedia.
          Pick a topic on the left, flip through its pages.
        </p>
      </div>

      <div className="grid lg:grid-cols-[320px_1fr] gap-6 items-start">
        {/* Sidebar list */}
        <aside className="space-y-4 lg:sticky lg:top-20">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search topics..."
              className="pl-10 bg-card"
            />
          </div>

          <div className="bg-card border border-card-border rounded-xl overflow-hidden max-h-[70vh] overflow-y-auto">
            {loading ? (
              <div className="p-6 text-center text-muted-foreground text-sm">
                <Loader2 className="h-5 w-5 animate-spin mx-auto mb-2" />
                Loading topics...
              </div>
            ) : articles.length === 0 ? (
              <div className="p-6 text-center text-muted-foreground text-sm">
                {q ? "No topics match your search." : "No reference topics yet."}
              </div>
            ) : (
              <ul className="divide-y divide-card-border">
                {articles.map((a) => (
                  <li key={a.id}>
                    <Link
                      href={`/references/${a.slug}`}
                      className="block px-4 py-3 hover:bg-muted/40 transition-colors group"
                    >
                      <p className="font-medium text-foreground group-hover:text-primary transition-colors">
                        {a.title}
                      </p>
                      {a.description ? (
                        <p className="text-xs text-muted-foreground line-clamp-2 mt-0.5">{a.description}</p>
                      ) : null}
                      <p className="text-xs text-muted-foreground/70 mt-1">
                        {a.pageCount} page{a.pageCount !== 1 ? "s" : ""}
                      </p>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>

        {/* Content hint */}
        <div className="hidden lg:flex items-start justify-center bg-card border border-dashed border-card-border rounded-xl p-10 text-center">
          <div>
            <BookOpen className="h-10 w-10 text-muted-foreground/40 mx-auto mb-3" />
            <p className="text-muted-foreground text-sm max-w-sm">
              Choose a topic from the list to read it page by page. Each topic can have
              multiple pages with images and quick facts, just like a small encyclopedia.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
