import { Switch, Route, Router as WouterRouter, Redirect, useLocation } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Marquee } from "./components/layout/Marquee";
import { Navbar } from "./components/layout/Navbar";
import { Footer } from "./components/layout/Footer";
import { ProtectedRoute } from "./components/ProtectedRoute";
import { supabase, trackUserProfile } from "./lib/supabase";
import { useEffect, useState } from "react";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { useVisitTracking } from "./hooks/useVisitTracking";
import { setBaseUrl, setAuthTokenGetter } from "@workspace/api-client-react";

// We'll define these pages next
import { Home } from "./pages/Home";
import { Login } from "./pages/Login";
import { AdminDashboard } from "./pages/AdminDashboard";
import { StudyMaterialDetail } from "./pages/StudyMaterialDetail";
import { MockTestList } from "./pages/MockTestList";
import { MockTestExam } from "./pages/MockTestExam";
import { MockTestResultView } from "./pages/MockTestResultView";
import { PurchaseHistory } from "./pages/PurchaseHistory";
import { AmazonStore } from "./pages/AmazonStore";
import { SearchResults } from "./pages/SearchResults";
import { PrivacyPolicy } from "./pages/PrivacyPolicy";
import { TermsOfService } from "./pages/TermsOfService";
import { About } from "./pages/About";
import { RefundCancellation } from "./pages/RefundCancellation";
import { GenerateMock } from "./pages/GenerateMock";
import { MyMocks } from "./pages/MyMocks";
import { ReferencesList } from "./pages/ReferencesList";
import { ReferenceArticle } from "./pages/ReferenceArticle";

  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: 2,
        staleTime: 30_000,
        refetchOnWindowFocus: false,
      },
    },
  });

function PublicLayout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const isHome = location === "/" || location === "/index.html";
  return (
    <div className="min-h-[100dvh] flex flex-col flex-1">
      <Marquee />
      <Navbar />
      <main className="flex-1">{children}</main>
      {isHome && <Footer />}
    </div>
  );
}

function Router() {
  return (
    <Switch>
      <Route path="/admin">
        <ProtectedRoute><AdminDashboard /></ProtectedRoute>
      </Route>
      
      <Route path="/login">
        <PublicLayout><Login /></PublicLayout>
      </Route>
      <Route path="/study-material/:id/:slug">
        <PublicLayout><StudyMaterialDetail /></PublicLayout>
      </Route>
      <Route path="/study-material/:id">
        <PublicLayout><StudyMaterialDetail /></PublicLayout>
      </Route>
      <Route path="/mock-test/:id/:slug">
        <PublicLayout><MockTestExam /></PublicLayout>
      </Route>
      <Route path="/mock-test/:id">
        <PublicLayout><MockTestExam /></PublicLayout>
      </Route>
      <Route path="/mock-test/results/:id">
        <ProtectedRoute><PublicLayout><MockTestResultView /></PublicLayout></ProtectedRoute>
      </Route>
      <Route path="/mock-tests">
        <ProtectedRoute><PublicLayout><MockTestList /></PublicLayout></ProtectedRoute>
      </Route>
      <Route path="/purchase-history">
        <ProtectedRoute><PublicLayout><PurchaseHistory /></PublicLayout></ProtectedRoute>
      </Route>
      <Route path="/amazon-store">
        <ProtectedRoute><PublicLayout><AmazonStore /></PublicLayout></ProtectedRoute>
      </Route>
      <Route path="/generate-mock">
        <ProtectedRoute><PublicLayout><GenerateMock /></PublicLayout></ProtectedRoute>
      </Route>
      <Route path="/my-mocks">
        <ProtectedRoute><PublicLayout><MyMocks /></PublicLayout></ProtectedRoute>
      </Route>
      <Route path="/search">
        <ProtectedRoute><PublicLayout><SearchResults /></PublicLayout></ProtectedRoute>
      </Route>
      <Route path="/references">
        <PublicLayout><ReferencesList /></PublicLayout>
      </Route>
      <Route path="/references/:slug">
        <PublicLayout><ReferenceArticle /></PublicLayout>
      </Route>
      <Route path="/privacy-policy">
        <PublicLayout><PrivacyPolicy /></PublicLayout>
      </Route>
      <Route path="/terms-of-service">
        <PublicLayout><TermsOfService /></PublicLayout>
      </Route>
      <Route path="/about">
        <PublicLayout><About /></PublicLayout>
      </Route>
      <Route path="/refund-cancellation">
        <PublicLayout><RefundCancellation /></PublicLayout>
      </Route>
      {/* Some links, bookmarks and shares use "/index.html". Redirecting keeps
          the app working and avoids a duplicate URL of the home page. */}
      <Route path="/index.html">
        <Redirect to="/" />
      </Route>
      <Route path="/">
        <PublicLayout><Home /></PublicLayout>
      </Route>
      <Route>
        <Redirect to="/" />
      </Route>
    </Switch>
  );
}

function App() {
  const apiUrl = import.meta.env.VITE_API_URL;

  useEffect(() => {
    if (apiUrl) {
      setBaseUrl(apiUrl);
    }
    setAuthTokenGetter(async () => {
      const { data } = await supabase.auth.getSession();
      return data?.session?.access_token ?? null;
    });
  }, [apiUrl]);

  useVisitTracking();

  const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");
  const adminPath = `${basePath}/admin`;
  const homePath = basePath || "/";

  const [sessionReady, setSessionReady] = useState(false);
  const [currentSession, setCurrentSession] = useState<any>(null);

  useEffect(() => {
    let mounted = true;

    const handleAuth = async () => {
      const { data } = await supabase.auth.getSession();
      const session = data?.session;
      if (!mounted) return;
      setCurrentSession(session ?? null);
      setSessionReady(true);

      const currentPath = window.location.pathname;
      const isAdmin = session?.user?.email === 'kartik1911k@gmail.com';

      // The Bucket Channel is opened only from the "Bucket Channel" menu item.
      // Never redirect here: auto-sending the admin to /admin on load or on
      // login hijacked every page (home, mock tests, documents) for the
      // admin account. Only non-admins are pushed away from /admin.
      if (session && !isAdmin && currentPath === adminPath) {
        window.location.href = homePath;
      }
    };

    handleAuth();

    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (!mounted) return;
      setCurrentSession(session ?? null);

      const currentPath = window.location.pathname;
      const isAdmin = session?.user?.email === 'kartik1911k@gmail.com';

      if (event === 'SIGNED_IN' && session?.user) {
        trackUserProfile({
          id: session.user.id,
          email: session.user.email || '',
          name: session.user.user_metadata?.full_name || session.user.email || 'User',
          avatar_url: session.user.user_metadata?.avatar_url,
        });

        if (!isAdmin && currentPath === adminPath) {
          window.location.href = homePath;
        }
      } else if (event === 'SIGNED_OUT') {
        if (currentPath === adminPath) {
          window.location.href = homePath;
        }
      }
    });

    return () => {
      mounted = false;
      data?.subscription?.unsubscribe?.();
    };
  }, [adminPath, homePath]);

  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
            <Router />
          </WouterRouter>
          <Toaster />
        </TooltipProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}

export default App;
