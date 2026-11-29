import { useState, useCallback, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  Paperclip,
  FolderGit2,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import SquiggleDecorations from "../components/SquiggleDecorations";
import { projects } from "../data/projects";

// Map categories to colors for the language dot
const categoryColors: Record<string, string> = {
  "All": "#e60012",
  "Web Dev": "#00F0FF",
  "Machine Learning": "#f1e05a",
  "Apps & Games": "#3572A5",
};

// Deterministic hash for card tilt
function hash(str: string): number {
  let h = 9;
  for (let i = 0; i < str.length; i++) {
    h = Math.imul(h ^ str.charCodeAt(i), 387420489);
  }
  return (h ^ (h >>> 9)) >>> 0;
}

// Split title: first word renders red
function splitTitle(title: string) {
  const first = title.split(" ")[0];
  const rest = title.slice(first.length);
  return { first, rest };
}

const CATEGORIES = ["All", "Web Dev", "Machine Learning", "Apps & Games"];

// 6 item per halaman = pas 2x3 di mobile dan 3x2 di desktop
const ITEMS_PER_PAGE = 6;

function ProjectCard({
  project,
  index,
  onSelect,
}: {
  project: (typeof projects)[number];
  index: number;
  onSelect: () => void;
}) {
  const [imageState, setImageState] = useState<"loading" | "ready" | "error">(
    "loading",
  );
  const tilt = ((hash(project.slug) % 5) - 2) * 0.8;
  const { first, rest } = splitTitle(project.title);
  const langColor = categoryColors[project.category] || "#e60012";

  return (
    <a
      className={`p5-card ${project.status === "Production" ? "feat" : ""} !p-3 sm:!px-[22px] sm:!pt-[20px] sm:!pb-[18px] [&_.thumb]:!-mx-3 [&_.thumb]:!-mt-3 [&_.thumb]:!mb-2.5 [&_.thumb]:!h-24 sm:[&_.thumb]:!-mx-[22px] sm:[&_.thumb]:!-mt-[20px] sm:[&_.thumb]:!mb-[14px] sm:[&_.thumb]:!h-[150px] [&_.lang]:!-top-2.5 [&_.lang]:!right-2 [&_.lang]:!px-2 [&_.lang]:!py-0.5 [&_.lang]:!text-[9px] sm:[&_.lang]:!-top-[12px] sm:[&_.lang]:!right-[14px] sm:[&_.lang]:!px-3 sm:[&_.lang]:!py-1 sm:[&_.lang]:!text-[13px] [&_h3]:!mb-1.5 [&_h3]:!text-sm [&_h3]:!leading-tight sm:[&_h3]:!mb-[10px] sm:[&_h3]:!text-[21px] sm:[&_h3]:!leading-[1.05] [&_p]:!min-h-0 [&_p]:!text-xs [&_p]:!leading-snug [&_p]:line-clamp-3 sm:[&_p]:!min-h-[44px] sm:[&_p]:!text-[15.5px] sm:[&_p]:!leading-[1.4] sm:[&_p]:line-clamp-none [&_.meta]:!mt-2.5 [&_.meta]:flex-wrap [&_.meta]:gap-1.5 [&_.meta]:!text-[10px] sm:[&_.meta]:!mt-[14px] sm:[&_.meta]:!text-[13px] [&_.go]:!px-2 [&_.go]:!py-0.5 sm:[&_.go]:!px-3 sm:[&_.go]:!py-1`}
      style={
        {
          "--tilt": `${tilt}deg`,
          "--d": `${index * 70}ms`,
          "--lc": langColor,
        } as React.CSSProperties
      }
      href={project.demo && project.demo !== "#" ? project.demo : project.github}
      target="_blank"
      rel="noopener noreferrer"
      onClick={(event) => {
        event.preventDefault();
        onSelect();
      }}
    >
      <div className="thumb relative overflow-hidden">
        {imageState === "loading" && (
          <div
            className="absolute inset-0 animate-pulse bg-black/10"
            aria-label={`Loading ${project.title} image`}
          >
            <div className="h-full w-2/3 -skew-x-12 bg-white/40" />
          </div>
        )}
        {imageState !== "error" && (
          <img
            src={project.image}
            alt={project.title}
            loading="lazy"
            decoding="async"
            onLoad={() => setImageState("ready")}
            onError={() => setImageState("error")}
            className={`transition-opacity duration-300 ${
              imageState === "ready" ? "opacity-100" : "opacity-0"
            }`}
          />
        )}
        {imageState === "error" && (
          <div className="flex h-full items-center justify-center bg-black/5 px-2 text-center text-[10px] sm:text-xs font-bold uppercase text-black/50">
            Preview unavailable
          </div>
        )}
      </div>

      <span className="lang">{project.category}</span>
      <h3>
        {project.status === "Production" && <span className="p5-live-dot" />}
        <em>{first}</em>
        {rest}
      </h3>
      <p>{project.description}</p>
      <div className="meta">
        <span>
          {project.status === "Production"
            ? "LIVE NOW"
            : project.status === "Completed"
              ? "COMPLETED"
              : project.status === "Ongoing"
                ? "ONGOING"
                : "IN DEV"}
        </span>
        <span className="go">
          {project.demo && project.demo !== "#" ? "Demo →" : "GitHub →"}
        </span>
      </div>
    </a>
  );
}

export default function ProjectPage() {
  const [filter, setFilter] = useState("All");
  const [currentPage, setCurrentPage] = useState(1);
  const navigate = useNavigate();
  const sfxRef = useRef<HTMLAudioElement | null>(null);
  const gridTopRef = useRef<HTMLDivElement | null>(null);
  const audioUnlocked = useRef(false);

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

  const filteredProjects =
    filter === "All" ? projects : projects.filter((p) => p.category === filter);

  // Perhitungan Pagination
  const totalPages = Math.max(
    1,
    Math.ceil(filteredProjects.length / ITEMS_PER_PAGE),
  );
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * ITEMS_PER_PAGE;
  const paginatedProjects = filteredProjects.slice(
    startIndex,
    startIndex + ITEMS_PER_PAGE,
  );

  const handleFilterChange = (cat: string) => {
    setFilter(cat);
    setCurrentPage(1);
    playSelect();
  };

  const handlePageChange = (page: number) => {
    if (page < 1 || page > totalPages || page === safePage) return;
    setCurrentPage(page);
    playSelect();
    gridTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const liveCount = projects.filter((p) => p.status === "Production").length;
  const ongoingCount = projects.filter((p) => p.status === "Ongoing").length;
  const completedCount = projects.filter((p) => p.status === "Completed").length;

  return (
    <section className="relative z-[2] min-h-screen bg-[#ece5d8] newspaper-grid text-black overflow-y-auto p5-scroll">
      <SquiggleDecorations />
      <audio ref={sfxRef} src="/p5/sfx/select.mp3" preload="none" />

      {/* Top black bar */}
      <div className="w-full h-4 bg-black relative z-10" />

      <div className="max-w-6xl mx-auto px-3 sm:px-4 md:px-6 pt-8 pb-20 relative z-10">
        {/* Back Button */}
        <div className="flex items-center gap-4 mb-8">
          <button
            className="p5-back-hint !ml-0 !border-2 !border-black paper-shadow-sm"
            onClick={() => {
              playSelect();
              navigate("/");
            }}
          >
            <span className="hidden md:inline">ESC · Back</span>
            <span className="md:hidden">← Back</span>
          </button>
        </div>

        {/* ─── Engineering Build Dossier Header ─── */}
        <header className="relative max-w-4xl mx-auto mb-12">
          {/* Folder Tab di kiri atas */}
          <div className="inline-flex items-center gap-2 bg-black text-yellow-300 font-mono text-[11px] font-bold tracking-widest uppercase px-4 py-1.5 border-4 border-b-0 border-black">
            <FolderGit2 className="w-3.5 h-3.5 text-p5-red" />
            <span>ARCHIVE // CASE FILES</span>
          </div>

          {/* Blok merah aksen Persona 5 di belakang map */}
          <div className="relative">
            <div
              className="absolute inset-0 bg-p5-red border-4 border-black translate-x-2 translate-y-2 sm:translate-x-3 sm:translate-y-3 -z-10"
              aria-hidden="true"
            />

            {/* Kertas Blueprint Utama */}
            <div className="relative bg-white border-4 border-black p-6 sm:p-8 dot-grid-bg">
              {/* Selotip kuning di pojok kanan atas */}
              <div
                className="tape-overlay absolute -top-3.5 right-14 w-24 h-6 rotate-3 pointer-events-none"
                aria-hidden="true"
              />
              {/* Klip kertas logam */}
              <div
                className="absolute -top-5 right-6 text-gray-800 rotate-12 pointer-events-none"
                aria-hidden="true"
              >
                <Paperclip className="w-8 h-8 drop-shadow-[2px_2px_0px_rgba(0,0,0,1)]" />
              </div>

              <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                <div>
                  <div className="inline-block bg-black text-white font-mono text-[10px] font-bold tracking-[0.2em] uppercase px-2.5 py-0.5 mb-3 -rotate-1">
                    SYSTEMS • WEB • AI/ML RESEARCH
                  </div>

                  {/* Judul Split-Block khas Projects */}
                  <h1 className="flex items-center whitespace-nowrap font-heavy-block text-3xl sm:text-5xl md:text-6xl uppercase tracking-tight leading-none select-none">
                    <span className="text-black">PROJ</span>
                    <span className="ml-1 inline-block bg-p5-red text-white border-2 border-black px-2.5 py-1 -skew-x-6 paper-shadow-sm">
                      ECTS
                    </span>
                  </h1>
                </div>

                {/* Stempel Arsip di Sisi Kanan */}
                <div className="self-start md:self-center border-2 border-dashed border-p5-red bg-red-50/80 px-3.5 py-2 -rotate-2">
                  <div className="font-mono text-[10px] font-black tracking-widest text-p5-red uppercase">
                    BUILD MANIFEST
                  </div>
                  <div className="font-pixel text-lg leading-none text-black mt-0.5">
                    {projects.length} INDEXED REPOS
                  </div>
                </div>
              </div>

              {/* Garis Blueprint & Status Counter */}
              <div className="mt-6 pt-4 border-t-2 border-dashed border-black/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="font-typewriter text-xs sm:text-sm text-gray-800">
                  Arsip proyek rekayasa perangkat lunak, aplikasi web, dan riset AI/ML.
                </p>

                <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] font-bold uppercase">
                  {liveCount > 0 && (
                    <span className="bg-black text-white px-2 py-0.5 border border-black">
                      ● {liveCount} LIVE
                    </span>
                  )}
                  <span className="bg-yellow-300 text-black px-2 py-0.5 border border-black">
                    ◐ {ongoingCount} ONGOING
                  </span>
                  <span className="bg-[#ece5d8] text-black px-2 py-0.5 border border-black">
                    ✓ {completedCount} DONE
                  </span>
                </div>
              </div>
            </div>
          </div>
        </header>

        {/* Filter Chips */}
        <div className="flex flex-wrap justify-center gap-3 sm:gap-4 mb-10">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              className={`p5-contact-chip !border-2 !border-black transition-all !text-sm sm:!text-lg !px-4 sm:!px-[26px] !py-2.5 sm:!py-[14px] ${
                filter === cat ? "!bg-p5-red !text-p5-white scale-105" : ""
              }`}
              onClick={() => handleFilterChange(cat)}
            >
              <span>{cat}</span>
            </button>
          ))}
        </div>

        {/* Anchor Scroll Target untuk Pagination */}
        <div ref={gridTopRef} className="scroll-mt-6" />

        {/* Grid Label */}
        <div
          className="p5-grid-label !text-black ![text-shadow:none] [&_.bar]:!bg-p5-red flex flex-wrap items-center justify-between gap-2"
          style={{ textShadow: "none" }}
        >
          <div>
            <span className="bar"></span>
            {filter === "All" ? "All Projects" : filter}
            <span className="ml-2 sm:ml-3 text-xs sm:text-sm font-mono font-bold text-gray-700">
              ({filteredProjects.length}{" "}
              {filteredProjects.length === 1 ? "project" : "projects"})
            </span>
          </div>

          {totalPages > 1 && (
            <span className="bg-black text-yellow-300 font-mono text-[10px] sm:text-xs font-bold px-2.5 py-1 border-2 border-black -rotate-1">
              HALAMAN {safePage} / {totalPages}
            </span>
          )}
        </div>

        {/* Project Cards Grid — 2 Kolom di Mobile, 3 Kolom di Desktop */}
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-7 lg:gap-10">
          {paginatedProjects.map((project, index) => (
            <ProjectCard
              key={`${project.slug}-${safePage}`}
              project={project}
              index={index}
              onSelect={() => {
                playSelect();
                navigate(`/projects/${project.slug}`, {
                  state: { github: project.github, demo: project.demo },
                });
              }}
            />
          ))}
        </div>

        {/* ─── Pagination Controls ─── */}
        {totalPages > 1 && (
          <nav
            aria-label="Project pagination"
            className="mt-14 flex flex-col items-center gap-4"
          >
            <div className="inline-flex flex-wrap items-center justify-center gap-2 sm:gap-3 bg-white border-4 border-black p-2.5 sm:p-3 paper-shadow-lg">
              {/* Tombol Prev */}
              <button
                type="button"
                disabled={safePage === 1}
                onClick={() => handlePageChange(safePage - 1)}
                className="inline-flex items-center gap-1 bg-black text-white hover:bg-p5-red disabled:bg-gray-300 disabled:text-gray-500 disabled:cursor-not-allowed font-bungee text-xs uppercase px-3 py-2 border-2 border-black transition-colors cursor-pointer"
                aria-label="Halaman sebelumnya"
              >
                <ChevronLeft className="w-4 h-4" />
                <span className="hidden sm:inline">Prev</span>
              </button>

              {/* Tombol Nomor Halaman */}
              <div className="flex items-center gap-1.5 sm:gap-2">
                {Array.from({ length: totalPages }, (_, idx) => {
                  const pageNum = idx + 1;
                  const isActive = pageNum === safePage;
                  return (
                    <button
                      key={pageNum}
                      type="button"
                      onClick={() => handlePageChange(pageNum)}
                      aria-current={isActive ? "page" : undefined}
                      className={`w-9 h-9 sm:w-10 sm:h-10 font-bungee text-xs sm:text-sm border-2 border-black transition-all cursor-pointer ${
                        isActive
                          ? "bg-p5-red text-white -rotate-3 scale-110 paper-shadow-sm"
                          : "bg-[#ece5d8] text-black hover:bg-black hover:text-white"
                      }`}
                    >
                      {pageNum}
                    </button>
                  );
                })}
              </div>

              {/* Tombol Next */}
              <button
                type="button"
                disabled={safePage === totalPages}
                onClick={() => handlePageChange(safePage + 1)}
                className="inline-flex items-center gap-1 bg-black text-white hover:bg-p5-red disabled:bg-gray-300 disabled:text-gray-500 disabled:cursor-not-allowed font-bungee text-xs uppercase px-3 py-2 border-2 border-black transition-colors cursor-pointer"
                aria-label="Halaman berikutnya"
              >
                <span className="hidden sm:inline">Next</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {/* Info Ringkas Rentang Item */}
            <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-gray-700 bg-white/80 px-3 py-1 border border-black/30">
              Showing {startIndex + 1}–
              {Math.min(startIndex + ITEMS_PER_PAGE, filteredProjects.length)} of{" "}
              {filteredProjects.length} archives
            </div>
          </nav>
        )}
      </div>
    </section>
  );
}