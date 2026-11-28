import { Route, Routes, useLocation } from "react-router-dom";
import { lazy, Suspense, useEffect } from "react";
import { MusicPlayerProvider } from "./components/MusicPlayerContext";

const P5HUD = lazy(() => import("./components/P5HUD"));
const P5Background = lazy(() => import("./components/P5Background"));
const P5Cursor = lazy(() => import("./components/P5Cursor"));
const isFinePointer =
  typeof window !== "undefined" &&
  window.matchMedia("(pointer: fine)").matches &&
  !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const HomePage = lazy(() => import("./pages/Home"));
const AboutPage = lazy(() => import("./pages/AboutPage"));
const ChatMe = lazy(() => import("./pages/ChatMe"));
const ProjectPage = lazy(() => import("./pages/ProjectPage"));
const ProjectDetailPage = lazy(() => import("./pages/ProjectDetailPage"));
const Game = lazy(() => import("./pages/Game2"));
const NotFound = lazy(() => import("./pages/NotFound"));
const TestingPage = lazy(() => import("./pages/Testing"));

function RouteLoading() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-[50vh] items-center justify-center bg-p5-ink text-[#e4002b]"
    >
      <div className="text-center">
        <div className="mb-3 text-4xl font-black italic tracking-widest">
          NOW
        </div>
        <div className="text-sm font-bold uppercase tracking-[0.35em] text-white">
          Loading...
        </div>
      </div>
    </div>
  );
}

function App() {
  const location = useLocation();

  useEffect(() => {
    const FONT_LINK_ID = "route-google-fonts";
    if (document.getElementById(FONT_LINK_ID)) return;

    const loadRouteFonts = () => {
      if (document.getElementById(FONT_LINK_ID)) return;
      const link = document.createElement("link");
      link.id = FONT_LINK_ID;
      link.rel = "stylesheet";
      link.href =
        "https://fonts.googleapis.com/css2?family=Special+Elite&family=Permanent+Marker&family=VT323&family=Bungee&family=Rubik+Mono+One&display=swap";
      document.head.appendChild(link);
    };

    if (location.pathname !== "/") {
      loadRouteFonts();
      return;
    }

    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (w.requestIdleCallback) {
      const id = w.requestIdleCallback(loadRouteFonts, { timeout: 3000 });
      return () => w.cancelIdleCallback?.(id);
    }
    const timer = window.setTimeout(loadRouteFonts, 2500);
    return () => window.clearTimeout(timer);
  }, [location.pathname]);

  if (location.pathname === "/testing") {
    return (
      <Suspense fallback={<RouteLoading />}>
        <TestingPage />
      </Suspense>
    );
  }

  return (
    <MusicPlayerProvider>
    <div className="relative min-h-screen overflow-hidden font-p5-condensed text-p5-white">
      <Suspense fallback={null}>
        <P5Background />
      </Suspense>
      <div id="p5-slash" aria-hidden="true" />
      {isFinePointer && (
        <Suspense fallback={null}>
          <P5Cursor />
        </Suspense>
      )}
      <div id="p5-shell" className="relative z-2 flex min-h-screen flex-col">
        <Suspense fallback={null}>
          <P5HUD />
        </Suspense>
        <div className="relative flex-1 overflow-hidden">
          <Suspense fallback={<RouteLoading />}>
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/about" element={<AboutPage />} />
              <Route path="/chat-me" element={<ChatMe />} />
              <Route path="/projects" element={<ProjectPage />} />
              <Route path="/projects/:slug" element={<ProjectDetailPage />} />
              <Route path="/game" element={<Game />} />
              <Route
                path="/blog"
                element={
                  <div className="flex h-screen items-center justify-center">
                    <h1 className="text-3xl font-bold">Under Maintenance</h1>
                  </div>
                }
              />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </div>
      </div>
    </div>
    </MusicPlayerProvider>
  );
}

export default App;
