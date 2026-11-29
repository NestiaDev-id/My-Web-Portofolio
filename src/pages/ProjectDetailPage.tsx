import { useState, useEffect, useRef, useCallback } from "react";
import { useParams, useLocation, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Loader2,
  Github,
  Globe,
  Paperclip,
  FolderGit2,
  FileWarning,
} from "lucide-react";
import { motion } from "framer-motion";
import ReactMarkdown from "react-markdown";
import rehypeRaw from "rehype-raw";
import remarkGfm from "remark-gfm";
import SquiggleDecorations from "../components/SquiggleDecorations";
import { projects } from "../data/projects";

let mermaidPromise: Promise<(typeof import("mermaid"))["default"]> | null = null;
function loadMermaid() {
  if (!mermaidPromise) {
    mermaidPromise = import("mermaid").then((mod) => {
      mod.default.initialize({
        startOnLoad: false,
        theme: "neutral",
        securityLevel: "loose",
        fontFamily: "inherit",
      });
      return mod.default;
    });
  }
  return mermaidPromise;
}

const Mermaid = ({ chart }: { chart: string }) => {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    loadMermaid().then(async (mermaid) => {
      if (cancelled || !ref.current) return;
      ref.current.removeAttribute("data-processed");
      ref.current.textContent = chart;
      await mermaid.run({ nodes: [ref.current] });
    });
    return () => {
      cancelled = true;
    };
  }, [chart]);

  return (
    <div
      key={chart}
      className="mermaid my-8 flex justify-center overflow-x-auto border-2 border-black bg-[#ece5d8]/60 p-4 paper-shadow-sm"
      ref={ref}
    >
      {chart}
    </div>
  );
};

export default function ProjectDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const location = useLocation();
  const navigate = useNavigate();

  const sfxRef = useRef<HTMLAudioElement | null>(null);
  const audioUnlocked = useRef(false);

  const [content, setContent] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [readmeError, setReadmeError] = useState<string | null>(null);

  // Cari metadata proyek dari projects.ts agar aman saat direct-URL / refresh
  const project = projects.find((p) => p.slug === slug);
  const repoUrl =
    (location.state?.github && location.state.github !== "#"
      ? location.state.github
      : project?.github && project.github !== "#"
        ? project.github
        : null) as string | null;

  const demoUrl =
    (location.state?.demo && location.state.demo !== "#"
      ? location.state.demo
      : project?.demo && project.demo !== "#"
        ? project.demo
        : null) as string | null;

  useEffect(() => {
    const unlock = () => {
      audioUnlocked.current = true;
    };
    window.addEventListener("pointerdown", unlock, { once: true, capture: true });
    return () => window.removeEventListener("pointerdown", unlock);
  }, []);

  const playSelect = useCallback(() => {
    if (!audioUnlocked.current || !sfxRef.current) return;
    try {
      sfxRef.current.currentTime = 0;
      sfxRef.current.play().catch(() => {});
    } catch {}
  }, []);

  useEffect(() => {
    let active = true;

    const fetchReadme = async () => {
      setLoading(true);
      setReadmeError(null);
      setContent("");

      if (!repoUrl) {
        if (active) {
          setReadmeError(
            "Dokumentasi README eksternal belum tersedia untuk proyek ini.",
          );
          setLoading(false);
        }
        return;
      }

      try {
        const rawBase = repoUrl
          .replace(/\/$/, "")
          .replace("github.com", "raw.githubusercontent.com");

        const branches = ["main", "master"];
        const filenames = ["README.md", "readme.md", "Readme.md", "README"];

        let found = false;
        let response: Response | undefined;

        for (const br of branches) {
          for (const fn of filenames) {
            const url = `${rawBase}/${br}/${fn}`;
            const res = await fetch(url);
            if (res.ok) {
              response = res;
              found = true;
              break;
            }
          }
          if (found) break;
        }

        if (!found || !response) {
          throw new Error(
            "File README.md tidak ditemukan pada branch main maupun master.",
          );
        }

        const text = await response.text();
        if (active) setContent(text);
      } catch (err: unknown) {
        if (active) {
          const message =
            err instanceof Error ? err.message : "Gagal memuat README.";
          setReadmeError(message);
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    fetchReadme();
    return () => {
      active = false;
    };
  }, [repoUrl]);

  const statusBadgeStyle =
    project?.status === "Production"
      ? "bg-p5-red text-white"
      : project?.status === "Completed"
        ? "bg-black text-yellow-300"
        : "bg-yellow-300 text-black";

  return (
    <section className="relative z-[2] min-h-screen bg-[#ece5d8] newspaper-grid text-black overflow-y-auto p5-scroll">
      <SquiggleDecorations />
      <audio ref={sfxRef} src="/p5/sfx/select.mp3" preload="none" />

      {/* Top black bar — konsisten dengan About, Game, dan Projects */}
      <div className="w-full h-4 bg-black relative z-10" />

      <div className="max-w-5xl mx-auto px-4 md:px-6 pt-8 pb-24 relative z-10">
        {/* Top Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
          <button
            type="button"
            className="p5-back-hint !ml-0 !inline-flex items-center gap-2 whitespace-nowrap !border-2 !border-black paper-shadow-sm"
            onClick={() => {
              playSelect();
              navigate("/projects");
            }}
          >
            {/* <ArrowLeft className="w-3.5 h-3.5 shrink-0" /> */}
            <span className="hidden md:inline">ESC · Projects</span>
            <span className="md:hidden">Projects</span>
          </button>

          <div className="flex flex-wrap items-center gap-3">
            {repoUrl && (
              <a
                href={repoUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={playSelect}
                className="inline-flex items-center gap-2 bg-black text-white hover:bg-p5-red font-bungee text-xs uppercase px-4 py-2 border-2 border-black -rotate-1 hover:rotate-0 transition-all paper-shadow-sm"
              >
                <Github className="w-4 h-4" />
                <span>View Source</span>
              </a>
            )}
            {demoUrl && (
              <a
                href={demoUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={playSelect}
                className="inline-flex items-center gap-2 bg-p5-red text-white hover:bg-black font-bungee text-xs uppercase px-4 py-2 border-2 border-black rotate-1 hover:rotate-0 transition-all paper-shadow-sm"
              >
                <Globe className="w-4 h-4" />
                <span>Live Demo</span>
              </a>
            )}
          </div>
        </div>

        {/* ─── Dossier Header Card ─── */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="mb-10"
        >
          {/* Folder Tab */}
          <div className="inline-flex items-center gap-2 bg-black text-yellow-300 font-mono text-[11px] font-bold tracking-widest uppercase px-4 py-1.5 border-4 border-b-0 border-black">
            <FolderGit2 className="w-3.5 h-3.5 text-p5-red" />
            <span>CASE FILE // {(slug || "PROJECT").toUpperCase()}</span>
          </div>

          <div className="relative bg-white border-4 border-black p-6 sm:p-8 dot-grid-bg paper-shadow-lg">
            {/* Selotip & Klip */}
            <div
              className="tape-overlay absolute -top-3.5 right-14 w-24 h-6 rotate-2 pointer-events-none"
              aria-hidden="true"
            />
            <div
              className="absolute -top-5 right-6 text-gray-800 rotate-12 pointer-events-none"
              aria-hidden="true"
            >
              <Paperclip className="w-8 h-8 drop-shadow-[2px_2px_0px_rgba(0,0,0,1)]" />
            </div>

            <div className="flex flex-wrap items-center gap-2 mb-3">
              {project?.category && (
                <span className="bg-black text-white font-mono text-[10px] font-bold uppercase tracking-widest px-2.5 py-1 border border-black">
                  {project.category}
                </span>
              )}
              {project?.status && (
                <span
                  className={`${statusBadgeStyle} font-mono text-[10px] font-black uppercase tracking-widest px-2.5 py-1 border border-black`}
                >
                  {project.status === "Production"
                    ? "● LIVE PRODUCTION"
                    : project.status.toUpperCase()}
                </span>
              )}
            </div>

            <h1 className="font-heavy-block text-2xl sm:text-4xl md:text-5xl text-black uppercase leading-tight tracking-tight">
              {project?.title || slug?.replace(/-/g, " ")}
            </h1>

            {project?.description && (
              <p className="mt-4 pt-4 border-t-2 border-dashed border-black/25 font-typewriter text-xs sm:text-sm text-gray-800 leading-relaxed">
                {project.description}
              </p>
            )}
          </div>
        </motion.div>

        {/* ─── README Document Sheet ─── */}
        {loading ? (
          <div className="bg-white border-4 border-black p-12 paper-shadow-lg flex flex-col items-center justify-center gap-3 text-center">
            <Loader2 className="w-8 h-8 animate-spin text-p5-red" />
            <span className="font-bungee text-sm uppercase tracking-wider text-black">
              Fetching Repository Dossier...
            </span>
            <span className="font-mono text-xs text-gray-600">
              Mengambil dokumentasi README dari GitHub
            </span>
          </div>
        ) : readmeError ? (
          <div className="bg-amber-50 border-4 border-black p-8 paper-shadow-lg flex flex-col sm:flex-row items-start sm:items-center gap-5">
            <div className="bg-p5-red text-white p-3 border-2 border-black -rotate-2 shrink-0">
              <FileWarning className="w-7 h-7" />
            </div>
            <div className="space-y-1.5">
              <h2 className="font-bungee text-base uppercase text-black">
                Dokumentasi README Tidak Tersedia
              </h2>
              <p className="font-typewriter text-xs sm:text-sm text-gray-800">
                {readmeError}
              </p>
              {repoUrl && (
                <a
                  href={repoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 mt-2 font-mono text-xs font-bold uppercase text-p5-red underline hover:text-black"
                >
                  <Github className="w-3.5 h-3.5" />
                  <span>Cek Langsung di GitHub →</span>
                </a>
              )}
            </div>
          </div>
        ) : (
          <motion.article
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
            className="relative bg-white border-4 border-black p-6 sm:p-10 md:p-12 paper-shadow-lg"
          >
            {/* Header Strip Lembar Dokumentasi */}
            <div className="flex items-center justify-between border-b-4 border-black pb-4 mb-8">
              <span className="bg-p5-red text-white font-mono text-[10px] font-black tracking-widest uppercase px-2.5 py-1 border-2 border-black -rotate-1">
                README.MD // TECHNICAL SPEC
              </span>
              <span className="font-mono text-[11px] font-bold text-gray-500">
                NESTIADEV-ARCHIVE
              </span>
            </div>

            <div
              className="
                prose prose-neutral max-w-none font-sans text-gray-900
                prose-headings:font-p5-display prose-headings:uppercase prose-headings:text-black prose-headings:scroll-mt-24
                prose-h1:text-2xl sm:prose-h1:text-3xl prose-h1:border-b-4 prose-h1:border-black prose-h1:pb-3 prose-h1:mb-6
                prose-h2:text-xl sm:prose-h2:text-2xl prose-h2:mt-10 prose-h2:mb-4 prose-h2:border-l-4 prose-h2:border-p5-red prose-h2:pl-3
                prose-h3:text-lg prose-h3:mt-6 prose-h3:mb-2
                prose-p:leading-relaxed prose-p:text-gray-800
                prose-a:text-p5-red prose-a:font-bold prose-a:underline hover:prose-a:bg-p5-red hover:prose-a:text-white
                prose-strong:text-black prose-strong:font-extrabold
                prose-ul:list-disc prose-ol:list-decimal prose-li:my-1
                prose-blockquote:border-l-4 prose-blockquote:border-black prose-blockquote:bg-[#ece5d8]/70 prose-blockquote:py-2 prose-blockquote:px-4 prose-blockquote:not-italic prose-blockquote:font-typewriter
                prose-code:bg-[#ece5d8] prose-code:text-black prose-code:px-1.5 prose-code:py-0.5 prose-code:border prose-code:border-black/30 prose-code:font-mono prose-code:text-xs prose-code:before:content-none prose-code:after:content-none
                prose-pre:bg-[#0b0b0d] prose-pre:text-[#f6f4ef] prose-pre:border-4 prose-pre:border-black prose-pre:rounded-none prose-pre:p-4
                prose-img:border-2 prose-img:border-black prose-img:my-4
                prose-hr:border-t-2 prose-hr:border-dashed prose-hr:border-black/40 prose-hr:my-8
                prose-table:w-full prose-table:border-collapse prose-table:border-2 prose-table:border-black
                prose-th:bg-black prose-th:text-white prose-th:font-mono prose-th:text-xs prose-th:uppercase prose-th:p-2.5 prose-th:border prose-th:border-black
                prose-td:p-2.5 prose-td:border prose-td:border-black prose-td:text-sm
              "
            >
              <ReactMarkdown
                remarkPlugins={[remarkGfm]}
                rehypePlugins={[rehypeRaw]}
                components={{
                  code({ className, children, ...props }) {
                    const match = /language-(\w+)/.exec(className || "");
                    const lang = match ? match[1] : "";

                    if (lang === "mermaid") {
                      return (
                        <Mermaid chart={String(children).replace(/\n$/, "")} />
                      );
                    }

                    return (
                      <code className={className} {...props}>
                        {children}
                      </code>
                    );
                  },
                }}
              >
                {content}
              </ReactMarkdown>
            </div>
          </motion.article>
        )}
      </div>
    </section>
  );
}