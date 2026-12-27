import { useState, useEffect, useRef } from "react";
import { useLocation } from "wouter";
import { Search, FileText, Lock } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { supabase } from "@/lib/supabase";
import { Link } from "wouter";
import { API_BASE } from "@/lib/api";
import { useSEO, documentUrl } from "@/lib/seo";
import { listArticles, type ReferenceArticleSummary } from "@/lib/referenceArticles";
const CATEGORIES = [
  { id: "notes", label: "Notes" },
  { id: "investigatory-projects", label: "Investigatory Projects" },
  { id: "question-papers", label: "Question Papers" },
  { id: "free-book-pdfs", label: "Free Book PDFs" },
  { id: "practical-files-class-12", label: "Practical Files Class 12" },
] as const;

export function Home() {
  const [activeTab, setActiveTab] = useState("notes");
  const [activeSub, setActiveSub] = useState<string | null>(null);
  const [searchVal, setSearchVal] = useState("");
  const [docs, setDocs] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [, setLocation] = useLocation();
  const homeTimerRef = useRef<number | null>(null);

  const [thumbnailBlobs, setThumbnailBlobs] = useState<Record<number, string>>({});
  const [refTopics, setRefTopics] = useState<ReferenceArticleSummary[]>([]);

  // Subcategories present in the current category (unique, in first-seen order)
  const subcategories = Array.from(
    new Set(docs.map((d) => (d as any).subcategory).filter((s) => s != null && String(s).trim() !== ""))
  ).map((s) => String(s).trim());

  const visibleDocs = activeSub ? docs.filter((d) => String((d as any).subcategory ?? "").trim() === activeSub) : docs;

  useSEO({
    title: "",
    description:
      "OkSchool — free notes, investigatory projects, question papers and mock tests for students. Download PDFs free, editable Word files at low cost.",
    path: "/",
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: "OkSchool",
      url: "https://okschool-s.onrender.com",
      description:
        "Free notes, projects and mock tests for students. Download PDF free, editable Word file for ₹20-₹30.",
      potentialAction: {
        "@type": "SearchAction",
        target: "https://okschool-s.onrender.com/search?q={search_term_string}",
        "query-input": "required name=search_term_string",
      },
    },
    jsonLdId: "website",
  });

  useEffect(() => {
    fetchDocuments();
    listArticles().then(setRefTopics);
    setActiveSub(null);
  }, [activeTab]);

  useEffect(() => {
    docs.forEach((doc) => {
      const thumbnailUrl = (doc as any).thumbnail_url;
      if (!thumbnailUrl || thumbnailBlobs[doc.id]) return;
      fetch(thumbnailUrl)
        .then((res) => {
          if (!res.ok) throw new Error("failed");
          return res.blob();
        })
        .then((blob) => {
          const url = URL.createObjectURL(blob);
          setThumbnailBlobs((prev) => ({ ...prev, [doc.id]: url }));
        })
        .catch(() => {});
    });
  }, [docs]);

  const fetchDocuments = async () => {
    setIsLoading(true);
    try {
      const { data, error } = await supabase
        .from('documents')
        .select('*')
        .eq('category', activeTab);
      
      if (error) throw error;
      setDocs(data || []);
    } catch (error) {
      console.error('Error fetching documents:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchVal.trim()) setLocation(`/search?q=${encodeURIComponent(searchVal.trim())}`);
  };

  return (
    <>
    <div>
  {/* Hero */}
  <section className="relative overflow-hidden px-4 py-16 text-center">
    <div className="absolute inset-0 -z-10 hero-bg" />
    <div className="relative z-10">
          <h1 className="text-5xl md:text-6xl font-serif font-bold text-foreground leading-tight mb-4">
            Free notes &amp; projects<br />for every student.
          </h1>
          <p className="text-muted-foreground text-lg mb-8">
            Download PDF free. Get editable Word file for just ₹20–₹30.
          </p>
          <form onSubmit={handleSearch} className="flex justify-center">
            <div className="relative w-full max-w-lg">
              <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
              <Input
                type="search"
                placeholder="Search notes, projects, papers..."
                className="pl-10 h-11 bg-card border-border rounded-full text-base shadow-sm transition-all focus:shadow-md focus:ring-2 focus:ring-primary/20"
                value={searchVal}
                onChange={(e) => setSearchVal(e.target.value)}
                data-testid="input-hero-search"
              />
            </div>
          </form>
        </div>
      </section>

      {/* Tab navigation */}
      <div className="border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 sticky top-16 z-40">
        <div className="container mx-auto overflow-x-auto">
          <div className="flex gap-2 whitespace-nowrap">
            {CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                onClick={() => setActiveTab(cat.id)}
                className={`px-4 py-2 rounded-md border border-black bg-white text-black text-sm hover:shadow-[4px_4px_0px_0px_rgba(0,0,0)] transition duration-200 ${
                  activeTab === cat.id ? "shadow-[4px_4px_0px_0px_rgba(0,0,0)]" : ""
                }`}
                data-testid={`tab-${cat.id}`}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>
        {/* Subcategory chips — horizontally scrollable, one row per category */}
        {subcategories.length > 0 && (
          <div className="container mx-auto pt-2 pb-1 overflow-x-auto">
            <div className="flex gap-2 whitespace-nowrap">
              <button
                onClick={() => setActiveSub(null)}
                className={`px-3 py-1 rounded-full border text-xs transition ${
                  activeSub === null
                    ? "border-primary bg-primary text-primary-foreground font-medium"
                    : "border-black bg-white text-black hover:shadow-[2px_2px_0px_0px_rgba(0,0,0)]"
                }`}
              >
                All {CATEGORIES.find((c) => c.id === activeTab)?.label}
              </button>
              {subcategories.map((sub) => (
                <button
                  key={sub}
                  onClick={() => setActiveSub(sub)}
                  className={`px-3 py-1 rounded-full border text-xs transition ${
                    activeSub === sub
                      ? "border-primary bg-primary text-primary-foreground font-medium"
                      : "border-black bg-white text-black hover:shadow-[2px_2px_0px_0px_rgba(0,0,0)]"
                  }`}
                  data-testid={`subcat-${sub}`}
                >
                  {sub}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Document grid */}
      <section className="container mx-auto px-4 py-10">
        {isLoading ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="bg-card rounded-lg h-64 animate-pulse" />
            ))}
          </div>
        ) : !visibleDocs || visibleDocs.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 text-center">
            <FileText className="h-14 w-14 text-muted-foreground/40 mb-4" />
            <h3 className="font-serif text-xl font-medium text-foreground mb-1">
              No {activeSub ? activeSub : CATEGORIES.find((c) => c.id === activeTab)?.label} documents yet
            </h3>
            <p className="text-muted-foreground text-sm">Documents will appear here once uploaded by the admin.</p>
            {activeSub && (
              <button onClick={() => setActiveSub(null)} className="mt-4 text-sm text-primary underline">
                Show all {CATEGORIES.find((c) => c.id === activeTab)?.label}
              </button>
            )}
          </div>
        ) : (
          <div className="max-h-[70vh] overflow-y-auto pr-1">
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
              {visibleDocs.map((doc) => (
                <Link href={documentUrl(doc.id, doc.title)} key={doc.id} data-testid={`card-document-${doc.id}`}>
                  <div className="group bg-card border border-card-border rounded-xl overflow-hidden hover:shadow-lg transition-all duration-200 cursor-pointer h-full">
                    <div className="relative bg-muted aspect-[3/4] flex items-center justify-center">
                      {thumbnailBlobs[doc.id] ? (
                        <img
                          src={thumbnailBlobs[doc.id]}
                          alt={doc.title}
                          className="w-full h-full object-cover"
                        />
                      ) : (doc as any).thumbnail_url ? (
                        <img
                          src={(doc as any).thumbnail_url}
                          alt={doc.title}
                          className="w-full h-full object-cover"
                          onLoad={() => {
                            setThumbnailBlobs((prev) => {
                              if (prev[doc.id]) return prev;
                              return { ...prev, [doc.id]: (doc as any).thumbnail_url };
                            });
                          }}
                          onError={(e) => {
                            (e.target as HTMLImageElement).style.display = 'none';
                          }}
                        />
                      ) : (
                        <FileText className="h-12 w-12 text-muted-foreground/40" />
                      )}
                      <span className={`absolute top-2 left-2 text-[10px] font-bold px-1.5 py-0.5 rounded ${doc.isFree ? "bg-green-100 text-green-700" : "bg-primary text-primary-foreground"}`}>
                        {doc.isFree ? "FREE" : `${doc.price ?? ""}`}
                      </span>
                    </div>
                    <div className="p-3">
                      <div className="flex flex-wrap items-center gap-1 mb-1">
                        <Badge variant="outline" className="text-[10px] capitalize">
                          {doc.category.replace(/-/g, " ")}
                        </Badge>
                        {(doc as any).subcategory && (
                          <Badge className="text-[10px] bg-primary/10 text-primary border-0">
                            {(doc as any).subcategory}
                          </Badge>
                        )}
                      </div>
                      <p className="text-sm font-medium text-foreground line-clamp-2 transition-colors">
                        {doc.title}
                      </p>
                      <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{doc.description}</p>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}
      </section>

      {refTopics.length > 0 && (
        <section className="container mx-auto px-4 py-10 bg-muted/30 rounded-2xl mb-10">
          <h2 className="font-serif text-2xl font-bold mb-6 text-center">Popular Articles</h2>
          <div className="grid md:grid-cols-3 gap-4">
            {refTopics.slice(0, 6).map((ref) => (
              <Link href={`/references/${ref.slug}`} key={ref.id}>
                <div className="bg-card p-5 rounded-xl border hover:border-primary transition-all">
                  <h3 className="font-medium text-foreground mb-1">{ref.title}</h3>
                  <p className="text-sm text-muted-foreground line-clamp-2">{ref.description}</p>
                </div>
              </Link>
            ))}
          </div>
          <div className="text-center mt-8">
            <Link href="/references"><Button variant="outline">Browse All Articles</Button></Link>
          </div>
        </section>
      )}
    </div>
    </>
  );
}
