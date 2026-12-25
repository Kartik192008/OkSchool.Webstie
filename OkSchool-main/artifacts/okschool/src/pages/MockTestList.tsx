import { useState, useEffect, useMemo } from "react";
import { Clock, FileText, Play, ChevronRight, ChevronLeft, User, Shield, Lock, Crown, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Link } from "wouter";
import { useListMockTests } from "@workspace/api-client-react";
import { supabase } from "@/lib/supabase";
import { API_BASE } from "@/lib/api";
import { listFolders, purchasedSections, buyFolder, type MockTestFolder } from "@/lib/mockTestFolders";

type MockTest = {
  id: number;
  title: string;
  description: string;
  subject: string;
  section: string;
  duration: number;
  questionCount: number;
  correctMarks: number;
  incorrectMarks: number;
  unattemptedMarks: number;
  isUserGenerated: number;
  isFree?: number;
  userId?: string;
  createdAt: string;
};

export function MockTestList() {
  const { data: adminTests, isLoading: adminLoading } = useListMockTests({
    query: { queryKey: ["mock-tests"] },
  });

  const [userTests, setUserTests] = useState<MockTest[]>([]);
  const [userLoading, setUserLoading] = useState(true);
  const [selectedSection, setSelectedSection] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"admin" | "my">("admin");

  const getUserId = async (): Promise<string | null> => {
    try {
      const { data } = await supabase.auth.getSession();
      return data?.session?.user?.id || null;
    } catch {
      return null;
    }
  };

  const [folders, setFolders] = useState<MockTestFolder[]>([]);
  const [purchased, setPurchased] = useState<Set<string>>(new Set());
  const [buying, setBuying] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    const fetchUserTests = async () => {
      const userId = await getUserId();
      if (!userId) {
        setUserLoading(false);
        return;
      }
      try {
        const res = await fetch(`${API_BASE}/api/mock-tests/user?userId=${encodeURIComponent(userId)}`);
        if (res.ok) {
          const data = await res.json();
          setUserTests(data);
        }
      } catch {
        setUserTests([]);
      } finally {
        setUserLoading(false);
      }
    };
    fetchUserTests();
  }, []);

  // Load folder config + the user's purchased sections in parallel.
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      const [folderList, uid] = await Promise.all([listFolders(), getUserId()]);
      if (cancelled) return;
      setFolders(folderList);
      if (uid) setPurchased(await purchasedSections(uid));
    };
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  const folderMap = useMemo(() => {
    const m = new Map<string, MockTestFolder>();
    for (const f of folders) m.set(f.section, f);
    return m;
  }, [folders]);

  // A folder is "paid" when configured with a price. A test is startable when
  // its folder is free, or it is a free preview, or the folder was purchased.
  const canStart = (test: { section: string; isFree?: number }): boolean => {
    if (activeTab === "my") return true; // the user's own tests are always open
    const folder = folderMap.get(test.section);
    const isPaid = !!folder && folder.isPaid === 1 && (folder.price ?? 0) > 0;
    if (!isPaid) return true;
    if (test.isFree === 1) return true;
    return purchased.has(test.section);
  };

  const handleBuy = async (section: string, price: number) => {
    setBuying(true);
    const result = await buyFolder(section, price);
    setBuying(false);
    if (result.ok) {
      setPurchased((prev) => new Set(prev).add(section));
      toast({
        title: result.alreadyPurchased ? "Already unlocked" : "Payment successful!",
        description: result.alreadyPurchased ? `You already have access to ${section}.` : `${section} mock tests are now unlocked.`,
      });
    } else if (result.message !== "Payment cancelled.") {
      toast({ title: result.message ?? "Payment failed", variant: "destructive" });
    }
  };

  const tests = activeTab === "admin" ? (adminTests ?? []) : userTests;
  const isLoading = activeTab === "admin" ? adminLoading : userLoading;

  return (
    <div className="container px-4 py-10 max-h-[calc(100dvh-160px)] overflow-y-auto">
      <div className="w-full">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="font-serif text-3xl font-bold mb-2">Mock Tests</h1>
            <p className="text-muted-foreground">Choose a test to start practicing.</p>
          </div>
          <div className="flex items-center gap-2 bg-muted rounded-lg p-1">
            <button
              onClick={() => setActiveTab("admin")}
              className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                activeTab === "admin"
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Shield className="h-4 w-4 mr-1 inline" /> Official Tests
            </button>
            <button
              onClick={() => setActiveTab("my")}
              className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                activeTab === "my"
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <User className="h-4 w-4 mr-1 inline" /> My Tests
            </button>
          </div>
        </div>

        {isLoading ? (
          <div className="animate-pulse space-y-4">
            <div className="h-32 bg-muted rounded-lg" />
            <div className="h-32 bg-muted rounded-lg" />
            <div className="h-32 bg-muted rounded-lg" />
          </div>
        ) : !tests || tests.length === 0 ? (
          <div className="bg-card border border-card-border rounded-xl p-12 text-center">
            <FileText className="h-16 w-16 text-muted-foreground/40 mx-auto mb-4" />
            <h2 className="font-serif text-xl font-semibold mb-2">
              {activeTab === "admin" ? "No Official Tests Available" : "No Custom Tests Yet"}
            </h2>
            <p className="text-muted-foreground">
              {activeTab === "admin"
                ? "Check back later for new practice tests."
                : "Create your own mock tests from the Generate tab."}
            </p>
            {activeTab === "my" && (
              <Link href="/generate-mock" className="mt-4 inline-block">
                <Button>Create a Test</Button>
              </Link>
            )}
          </div>
        ) : (
          <>
            {selectedSection ? (
              (() => {
                const secTests = tests.filter((t) => t.section === selectedSection);
                const folder = folderMap.get(selectedSection);
                const isPaidFolder = !!folder && folder.isPaid === 1 && (folder.price ?? 0) > 0;
                const unlocked = !isPaidFolder || purchased.has(selectedSection);
                return (
                  <div>
                    <button
                      onClick={() => setSelectedSection(null)}
                      className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-4 transition-colors"
                    >
                      <ChevronLeft className="h-4 w-4" /> All Sections
                    </button>
                    <div className="flex items-start justify-between gap-4 mb-2">
                      <div className="flex items-center gap-2">
                        <h2 className="font-serif text-2xl font-bold">{selectedSection}</h2>
                        {isPaidFolder && (
                          <Badge className={unlocked ? "bg-green-100 text-green-700" : "bg-amber-100 text-amber-700"}>
                            <Crown className="h-3 w-3 mr-1" /> {unlocked ? "Premium · Unlocked" : "Premium"}
                          </Badge>
                        )}
                      </div>
                      <span className="text-sm text-muted-foreground shrink-0">
                        {secTests.length} test{secTests.length !== 1 ? "s" : ""} available
                      </span>
                    </div>
                    {folder?.description ? (
                      <p className="text-muted-foreground mb-4 max-w-3xl">{folder.description}</p>
                    ) : null}

                    {isPaidFolder && !unlocked && (
                      <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-2 text-sm text-amber-800">
                          <Lock className="h-4 w-4" />
                          <span>
                            {secTests.filter((t) => t.isFree !== 1).length} tests are locked. Buy the {selectedSection} pack to unlock them all
                            {secTests.some((t) => t.isFree === 1) ? " (free previews stay open)" : ""}.
                          </span>
                        </div>
                        <Button onClick={() => handleBuy(selectedSection, folder!.price ?? 0)} disabled={buying}>
                          <Crown className="h-4 w-4 mr-2" />
                          {buying ? "Processing..." : `Unlock for ₹${Math.round((folder!.price ?? 0) / 100)}`}
                        </Button>
                      </div>
                    )}

                    <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-6 max-h-[calc(100dvh-260px)] overflow-y-auto pr-2">
                      {secTests.map((test) => {
                        const startable = canStart(test);
                        return (
                          <div key={test.id} className="bg-card border border-card-border rounded-xl p-6 hover:shadow-md transition-shadow">
                            <div className="flex items-start justify-between mb-4">
                              <div className="flex-1">
                                <div className="flex items-center gap-2 mb-2">
                                  <h2 className="font-serif text-xl font-semibold">{test.title}</h2>
                                  {test.isUserGenerated ? (
                                    <Badge variant="secondary" className="text-xs">
                                      <User className="h-3 w-3 mr-1" /> Custom
                                    </Badge>
                                  ) : test.isFree === 1 ? (
                                    <Badge className="bg-green-100 text-green-700 text-xs">
                                      <CheckCircle2 className="h-3 w-3 mr-1" /> Free
                                    </Badge>
                                  ) : null}
                                </div>
                                <p className="text-sm text-muted-foreground mb-4">{test.description}</p>
                              </div>
                              <Badge variant="outline" className="shrink-0">
                                {test.subject}
                              </Badge>
                            </div>
                            <div className="flex items-center gap-4 text-sm text-muted-foreground mb-6">
                              <div className="flex items-center gap-1.5">
                                <FileText className="h-4 w-4" />
                                <span>{test.questionCount} Questions</span>
                              </div>
                              <div className="flex items-center gap-1.5">
                                <Clock className="h-4 w-4" />
                                <span>{test.duration} min</span>
                              </div>
                            </div>
                            {startable ? (
                              <Link href={`/mock-test/${test.id}`}>
                                <Button className="w-full">
                                  <Play className="h-4 w-4 mr-2" />
                                  Start Test
                                </Button>
                              </Link>
                            ) : (
                              <Button className="w-full" onClick={() => handleBuy(selectedSection, folder!.price ?? 0)} disabled={buying}>
                                <Lock className="h-4 w-4 mr-2" />
                                {buying ? "Processing..." : `Unlock for ₹${Math.round((folder!.price ?? 0) / 100)}`}
                              </Button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })()
            ) : (
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 max-h-[calc(100dvh-240px)] overflow-y-auto pr-2">
                {Object.keys(
                  tests.reduce<Record<string, (typeof tests)[number][]>>((acc, test) => {
                    const section = test.section || "General";
                    if (!acc[section]) acc[section] = [];
                    acc[section].push(test);
                    return acc;
                  }, {})
                ).map((section) => {
                  const folder = folderMap.get(section);
                  const isPaid = !!folder && folder.isPaid === 1 && (folder.price ?? 0) > 0;
                  const unlocked = !isPaid || purchased.has(section);
                  return (
                    <button
                      key={section}
                      onClick={() => setSelectedSection(section)}
                      className="bg-card border border-card-border rounded-xl p-6 text-left hover:shadow-md transition-shadow"
                    >
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <h2 className="font-serif text-xl font-semibold truncate">{section}</h2>
                          {isPaid && (
                            <Badge className={unlocked ? "bg-green-100 text-green-700 shrink-0" : "bg-amber-100 text-amber-700 shrink-0"}>
                              {unlocked ? <CheckCircle2 className="h-3 w-3 mr-1" /> : <Crown className="h-3 w-3 mr-1" />}
                              {unlocked ? "Unlocked" : "Premium"}
                            </Badge>
                          )}
                        </div>
                        <ChevronRight className="h-5 w-5 text-muted-foreground shrink-0" />
                      </div>
                      {folder?.description ? (
                        <p className="text-sm text-muted-foreground mb-2 line-clamp-2">{folder.description}</p>
                      ) : null}
                      <p className="text-sm text-muted-foreground">
                        {tests.filter((t) => t.section === section).length} test{tests.filter((t) => t.section === section).length !== 1 ? "s" : ""} available
                        {isPaid && !unlocked ? (
                          <span className="text-amber-600 font-medium"> · ₹{Math.round((folder!.price ?? 0) / 100)}</span>
                        ) : null}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
