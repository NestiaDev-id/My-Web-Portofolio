import {
  createElement,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";

interface SakugaProgressElement extends HTMLElement {
  set: (value: number, instant?: boolean) => void;
  reset: () => void;
  done?: boolean;
}

interface SakugaFXGlobal {
  P?: {
    fill: string;
    shade: string;
    line: string;
    accent: string;
    ink: string;
    sfx: [string, string];
  };
}

declare global {
  interface Window {
    SakugaFX?: SakugaFXGlobal;
  }
}

interface LoadingPageProps {
  /** Progres nyata dari sistem (0.0 sampai 1.0) */
  progress: number;
  /** Dipanggil HANYA setelah bar menyentuh 100% & animasi selesai */
  onComplete: () => void;
}

const SCRIPT_ID = "sakuga-progress-script";
const SCRIPT_SRC = "/sakuga-vfx/progress.js";

function applyPersona5RedPalette() {
  const fx = window.SakugaFX;
  if (!fx?.P) return;

  // Palet kanvas VFX: awan putih tulang, bayangan & ledakan merah P5, outline hitam pekat
  fx.P.fill = "#f6f4ef";
  fx.P.shade = "#e60012";
  fx.P.line = "#0b0b0d";
  fx.P.accent = "#e60012";
  fx.P.ink = "#0b0b0d";
  fx.P.sfx = ["#e60012", "#f6f4ef"];
}

function ensureSakugaScript(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  if (customElements.get("sakuga-progress")) {
    applyPersona5RedPalette();
    return Promise.resolve();
  }

  return new Promise((resolve, reject) => {
    const existing = document.getElementById(
      SCRIPT_ID,
    ) as HTMLScriptElement | null;

    if (existing) {
      if (existing.dataset.loaded === "true") {
        applyPersona5RedPalette();
        resolve();
        return;
      }
      existing.addEventListener(
        "load",
        () => {
          applyPersona5RedPalette();
          resolve();
        },
        { once: true },
      );
      existing.addEventListener("error", () => reject(), { once: true });
      return;
    }

    const script = document.createElement("script");
    script.id = SCRIPT_ID;
    script.src = SCRIPT_SRC;
    script.async = true;
    script.onload = () => {
      script.dataset.loaded = "true";
      applyPersona5RedPalette();
      resolve();
    };
    script.onerror = () => reject();
    document.head.appendChild(script);
  });
}

export default function LoadingPage({
  progress,
  onComplete,
}: LoadingPageProps) {
  const barRef = useRef<SakugaProgressElement | null>(null);
  const onCompleteRef = useRef(onComplete);
  const progressRef = useRef(progress);
  const completedRef = useRef(false);
  const [fadingOut, setFadingOut] = useState(false);

  onCompleteRef.current = onComplete;
  progressRef.current = progress;

  const triggerExit = () => {
    if (completedRef.current) return;
    completedRef.current = true;
    setFadingOut(true);
    window.setTimeout(() => {
      onCompleteRef.current();
    }, 350);
  };

  // 1. Inisialisasi custom element & tunggu event resmi `sakuga:done` (100%)
  useEffect(() => {
    let cancelled = false;
    let holdTimer: number | undefined;
    let failsafeTimer: number | undefined;

    const el = barRef.current;

    const handleDone = () => {
      if (cancelled) return;
      // Tahan 450ms di 100% agar ledakan "ドン!" & tulisan "READY!" terbaca jelas
      holdTimer = window.setTimeout(triggerExit, 450);
    };

    el?.addEventListener("sakuga:done", handleDone);

    ensureSakugaScript()
      .then(() => customElements.whenDefined("sakuga-progress"))
      .then(() => {
        if (cancelled || !barRef.current) return;
        applyPersona5RedPalette();
        barRef.current.set(Math.max(0.2, progressRef.current));
      })
      .catch(() => {
        if (!cancelled) triggerExit();
      });

    // Pengaman maksimal 5 detik agar halaman tidak pernah terkunci selamanya
    failsafeTimer = window.setTimeout(triggerExit, 5000);

    return () => {
      cancelled = true;
      el?.removeEventListener("sakuga:done", handleDone);
      if (holdTimer) window.clearTimeout(holdTimer);
      if (failsafeTimer) window.clearTimeout(failsafeTimer);
    };
  }, []);

  // 2. Sinkronkan setiap kenaikan progres sistem ke dalam <sakuga-progress>
  useEffect(() => {
    let cancelled = false;

    ensureSakugaScript()
      .then(() => customElements.whenDefined("sakuga-progress"))
      .then(() => {
        if (cancelled || !barRef.current) return;
        applyPersona5RedPalette();
        barRef.current.set(progress);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [progress]);

  const statusLabel =
    progress < 0.5
      ? "LOADING CORE FONTS..."
      : progress < 0.85
        ? "INITIALIZING P5 INTERFACE..."
        : progress < 1
          ? "LOADING STAGE ASSETS..."
          : "SYNCHRONIZING 100%...";

  return (
    <div
      role="status"
      aria-live="polite"
      style={
        {
          "--sk-card": "#0b0b0d",
          "--sk-ink": "#0b0b0d",
          "--sk-acc": "#ffffff",
          "--sk-fill": "#ffffff",
          "--sk-soft": "#0b0b0d",
          "--sk-progress-width": "min(350px, 84vw)",
        } as CSSProperties
      }
      className={`fixed inset-0 z-[9999] flex flex-col items-center justify-center overflow-hidden bg-[#e60012] text-[#f6f4ef] select-none transition-opacity duration-350 ${
        fadingOut ? "pointer-events-none opacity-0" : "opacity-100"
      }`}
    >
      {/* Styling Shadow DOM parts milik <sakuga-progress> */}
      <style>{`
        sakuga-progress::part(bar) {
          background: #0b0b0d;
          border-color: #0b0b0d;
          box-shadow: 6px 6px 0 #0b0b0d;
        }
        sakuga-progress::part(label) {
          background: #f6f4ef;
          color: #0b0b0d;
          border-color: #0b0b0d;
          box-shadow: 5px 5px 0 #0b0b0d;
        }
      `}</style>

      {/* Pola garis diagonal & halftone merah khas Persona 5 */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "repeating-linear-gradient(115deg, #e60012 0 46px, #a3000c 46px 52px, #e60012 52px 120px, #c4000f 120px 126px)",
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-30"
        style={{
          backgroundImage:
            "radial-gradient(circle, rgba(0,0,0,0.45) 1.6px, transparent 1.7px)",
          backgroundSize: "14px 14px",
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse at 50% 45%, transparent 25%, rgba(11,11,13,0.78) 100%)",
        }}
      />

      {/* Kontainer utama */}
      <div className="relative z-10 flex flex-col items-center px-6 text-center">
        <div className="mb-10 inline-block -skew-x-12 border-[3px] border-[#f6f4ef] bg-[#0b0b0d] px-4 py-1 text-xs font-black tracking-[0.3em] uppercase text-[#f6f4ef] shadow-[5px_5px_0_#0b0b0d]">
          TAKE YOUR TIME
        </div>

        {createElement("sakuga-progress", {
          ref: barRef,
          label: "Loading portfolio",
          "done-label": "READY!",
        })}

        <div className="mt-6 -skew-x-12 border-2 border-[#0b0b0d] bg-[#0b0b0d] px-3.5 py-1 text-[11px] font-black tracking-[0.28em] uppercase text-[#f6f4ef] shadow-[4px_4px_0_#a3000c]">
          {statusLabel}
        </div>
      </div>
    </div>
  );
}