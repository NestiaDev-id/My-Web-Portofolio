import { useEffect, useState, useRef, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import GameBoyShell from "../components/GameBoyShell";
import SwitchShell from "../components/SwitchShell";

const MOBILE_CONTROLS = [
  { label: "D-PAD", key: "Gerak Karakter" },
  { label: "TOMBOL A", key: "Interaksi / OK" },
  { label: "TOMBOL B", key: "Lari / Batal" },
  { label: "START", key: "Jeda (Pause)" },
  { label: "SELECT", key: "Bip Audio / Mute" },
  { label: "POWER", key: "Saklar Daya ON/OFF" },
];

const DESKTOP_CONTROLS = [
  { label: "D-PAD", key: "↑↓←→ / WASD" },
  { label: "TOMBOL A", key: "Interaksi / Space" },
  { label: "TOMBOL B", key: "Lari / Shift / Esc" },
  { label: "START", key: "Jeda (Pause) / Enter" },
  { label: "SELECT", key: "Bip Audio / Mute" },
  { label: "POWER", key: "Saklar Daya ON/OFF" },
];

const GameConsolePage: React.FC = () => {
  const navigate = useNavigate();
  const sfxRef = useRef<HTMLAudioElement | null>(null);
  const audioUnlocked = useRef(false);

  const [consoleType, setConsoleType] = useState<"gameboy" | "switch">("gameboy");
  const [isMobile, setIsMobile] = useState(false);

  // Unlock audio on first interaction
  useEffect(() => {
    const unlock = () => {
      audioUnlocked.current = true;
    };
    window.addEventListener("pointerdown", unlock, { once: true, capture: true });
    return () => window.removeEventListener("pointerdown", unlock);
  }, []);

  const playSound = useCallback(() => {
    if (!audioUnlocked.current || !sfxRef.current) return;
    try {
      sfxRef.current.currentTime = 0;
      sfxRef.current.play().catch(() => {});
    } catch {}
  }, []);

  // Detect mobile
  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(
        /iPhone|iPad|iPod|Android/i.test(navigator.userAgent) ||
          window.innerWidth < 768,
      );
    };
    checkMobile();
    window.addEventListener("resize", checkMobile);
    return () => window.removeEventListener("resize", checkMobile);
  }, []);

  // Force Game Boy on mobile
  useEffect(() => {
    if (isMobile && consoleType === "switch") {
      setConsoleType("gameboy");
    }
  }, [isMobile, consoleType]);

  const handleConsoleSwitch = (type: "gameboy" | "switch") => {
    playSound();
    if (type !== consoleType) {
      setConsoleType(type);
    }
  };

  const controls = isMobile ? MOBILE_CONTROLS : DESKTOP_CONTROLS;

  return (
    <section className="relative z-[2] min-h-screen bg-[#ece5d8] newspaper-grid text-black overflow-y-auto p5-scroll pb-20 select-none">
      <audio ref={sfxRef} src="/p5/sfx/select.mp3" preload="none" />

      {/* Top bar */}
      <div className="w-full h-4 bg-black" />

      <div className="max-w-6xl mx-auto px-3 sm:px-6 pt-6 sm:pt-8">
        {/* ─── Header + Back ─── */}
        <div className="flex items-center gap-4 mb-4">
          <button
            type="button"
            className="p5-back-hint !ml-0 !inline-flex items-center gap-2 whitespace-nowrap !border-2 !border-black paper-shadow-sm"
            onClick={() => {
              playSound();
              navigate("/");
            }}
          >
            <span className="hidden md:inline">ESC · Back</span>
            <span className="md:hidden">Back</span>
          </button>
        </div>

        {/* ─── Title ─── */}
        <header className="relative mb-6 sm:mb-8 text-center">
          <div className="inline-block relative">
            <div className="absolute inset-0 bg-p5-red opacity-30 -rotate-[3deg] scale-110 -z-10" />
            <h1 className="font-bungee text-2xl md:text-4xl text-black px-6 py-3 bg-white border-4 border-black -rotate-1 paper-shadow-lg uppercase inline-block">
              🎮 GAME CONSOLE
            </h1>
          </div>
          <p className="font-typewriter text-xs text-gray-600 mt-4 max-w-md mx-auto">
            Mainkan Pellet Town Adventure di dalam konsol pilihanmu!
          </p>
        </header>

        {/* ─── Console Selector (Desktop Only) ─── */}
        {!isMobile && (
          <div className="flex justify-center items-center gap-6 mb-10">
            <button
              onClick={() => handleConsoleSwitch("gameboy")}
              className={`relative px-6 py-3 font-bungee text-sm uppercase transition-all duration-200 border-4 border-black paper-shadow-sm cursor-pointer ${
                consoleType === "gameboy"
                  ? "bg-p5-red text-white scale-110 rotate-1 z-10 shadow-[4px_4px_0px_#000]"
                  : "bg-white text-gray-400 hover:bg-gray-100 grayscale"
              }`}
            >
              🕹️ Game Boy
              {consoleType === "gameboy" && (
                <div className="absolute -top-3 -right-3 bg-yellow-300 text-black border-2 border-black px-1.5 py-0.5 text-[10px] font-mono rotate-12">
                  ACTIVE
                </div>
              )}
            </button>
            <button
              onClick={() => handleConsoleSwitch("switch")}
              className={`relative px-6 py-3 font-bungee text-sm uppercase transition-all duration-200 border-4 border-black paper-shadow-sm cursor-pointer ${
                consoleType === "switch"
                  ? "bg-[#00c3e3] text-white scale-110 -rotate-1 z-10 shadow-[4px_4px_0px_#000]"
                  : "bg-white text-gray-400 hover:bg-gray-100 grayscale"
              }`}
            >
              🎮 Switch
              {consoleType === "switch" && (
                <div className="absolute -top-3 -right-3 bg-[#ff4554] text-white border-2 border-black px-1.5 py-0.5 text-[10px] font-mono rotate-12">
                  ACTIVE
                </div>
              )}
            </button>
          </div>
        )}

        {/* ════ MAIN LAYOUT ════ */}
        <div
          className={`grid grid-cols-1 ${
            consoleType === "gameboy" ? "lg:grid-cols-12" : "lg:grid-cols-1"
          } gap-8 items-start`}
        >
          {/* ─── LEFT: Manual & Controls ─── */}
          <div
            className={`${
              consoleType === "gameboy"
                ? "lg:col-span-5"
                : "max-w-3xl mx-auto w-full"
            } space-y-6 order-2 ${
              consoleType === "gameboy" ? "lg:order-1" : ""
            }`}
          >
            {/* How to Play Card */}
            <div
              className={`bg-white border-4 border-black p-5 sm:p-6 relative ${
                consoleType === "gameboy" ? "-rotate-1" : "rotate-0"
              } paper-shadow-lg dot-grid-bg`}
            >
              <div className="absolute -top-3 left-6 bg-p5-red text-white px-2 py-0.5 font-mono text-[9px] font-bold -rotate-[4deg] uppercase border border-black shadow-[2px_2px_0px_#000]">
                MANUAL
              </div>
              <h3 className="font-bungee text-sm text-black mt-2 mb-4 uppercase">
                📖 PANDUAN BERMAIN
              </h3>

              <div className="space-y-3 text-xs font-typewriter text-gray-700">
                <p className="border-b border-dashed border-black/30 pb-2">
                  Nyalakan saklar{" "}
                  <span className="font-heavy-block text-p5-red">POWER</span> di
                  atas atau tekan tombol{" "}
                  <span className="font-heavy-block text-black">START</span>.{" "}
                  {isMobile
                    ? "Gunakan tombol virtual di layar sentuh."
                    : "Gunakan tombol virtual di layar atau keyboard."}
                </p>

                <div className="grid grid-cols-2 gap-2">
                  {controls.map((c, i) => (
                    <div
                      key={i}
                      className="flex justify-between items-center bg-yellow-50 px-2 py-1.5 border-2 border-black paper-shadow-sm"
                    >
                      <span className="text-[10px] font-heavy-block text-gray-500">
                        {c.label}
                      </span>
                      <span className="font-heavy-block text-[10px] text-black">
                        {c.key}
                      </span>
                    </div>
                  ))}
                </div>

                <p className="text-[10px] text-gray-500 text-center mt-2 border-t border-dashed border-black/20 pt-2">
                  🎮 Tombol Game Boy dioptimalkan untuk layar sentuh mobile
                  dengan feedback haptik dan audio 8-bit.
                </p>
              </div>

              <div className="absolute -bottom-2 -right-4 w-16 h-8 bg-[#fed7aa] rotate-[35deg] opacity-70 border-t border-black border-dashed pointer-events-none z-0" />
            </div>

            {/* Game Info Card */}
            <div
              className={`bg-amber-50 border-4 border-black p-5 relative ${
                consoleType === "gameboy" ? "rotate-1" : "rotate-0"
              } paper-shadow notebook-lines`}
            >
              <div className="absolute -top-3 right-8 bg-black text-yellow-300 px-2 py-0.5 font-mono text-[9px] font-bold rotate-[3deg] uppercase border border-black">
                GAME INFO
              </div>
              <h3 className="font-bungee text-sm text-black mt-2 mb-3 uppercase">
                🗺️ PELLET TOWN ADVENTURE
              </h3>
              <div className="font-typewriter text-xs text-gray-800 space-y-2 leading-relaxed">
                <p>
                  Jelajahi dunia Pellet Town, berbicara dengan penduduk (NPC),
                  dan nikmati suasana retro RPG klasik!
                </p>
                <p>
                  Dibuat dengan{" "}
                  <span className="font-heavy-block text-blue-600">
                    Phaser.js
                  </span>{" "}
                  & TypeScript dalam format DMG-01 Game Boy.
                </p>
              </div>
              <div className="flex gap-2 mt-3 flex-wrap">
                {["Phaser.js", "TypeScript", "Mobile Touch", "GameBoy DMG"].map(
                  (t, i) => (
                    <span
                      key={i}
                      className={`px-2 py-0.5 text-[9px] font-heavy-block border border-black paper-shadow-sm ${
                        i % 2 === 0
                          ? "bg-p5-red text-white rotate-1"
                          : "bg-black text-white -rotate-1"
                      }`}
                    >
                      {t}
                    </span>
                  ),
                )}
              </div>
            </div>
          </div>

          {/* ─── RIGHT / TOP: Console Shell ─── */}
          <div
            className={`${
              consoleType === "gameboy"
                ? "lg:col-span-7 flex flex-col items-center"
                : "w-full flex flex-col items-center mb-10"
            } order-1 ${consoleType === "gameboy" ? "lg:order-2" : ""}`}
          >
            {consoleType === "gameboy" ? (
              <GameBoyShell onPlayUiSound={playSound} />
            ) : (
              <div className="w-full max-w-4xl mx-auto transform hover:scale-[1.01] transition-transform duration-500">
                <SwitchShell />
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};

export default GameConsolePage;