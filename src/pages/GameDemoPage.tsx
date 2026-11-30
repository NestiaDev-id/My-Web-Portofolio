import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import Phaser from "phaser";
import { ArrowLeft, Maximize2, Minimize2, Volume2, VolumeX } from "lucide-react";
import MainScene from "../game/scenes/MainScene";
import BattleScene from "../game/scenes/BattleScene";
import { GAME_WIDTH, GAME_HEIGHT } from "../game/constants";
import { virtualPad, type PadButton } from "../game/virtualPad";
import { toggleRetroMute } from "../game/retroAudio";

export default function GameDemoPage() {
  const navigate = useNavigate();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const gameRef = useRef<Phaser.Game | null>(null);

  const [isMuted, setIsMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isTouch, setIsTouch] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(pointer: coarse)");
    const updateTouch = () => setIsTouch(mq.matches);
    updateTouch();
    mq.addEventListener("change", updateTouch);
    return () => mq.removeEventListener("change", updateTouch);
  }, []);

  useEffect(() => {
    if (!containerRef.current || gameRef.current) return;

    const game = new Phaser.Game({
      type: Phaser.AUTO,
      width: GAME_WIDTH,
      height: GAME_HEIGHT,
      parent: containerRef.current,
      backgroundColor: "#000000",
      physics: {
        default: "arcade",
        arcade: { gravity: { x: 0, y: 0 }, debug: false },
      },
      scene: [MainScene, BattleScene],
      pixelArt: true,
      scale: {
        mode: Phaser.Scale.FIT,
        autoCenter: Phaser.Scale.CENTER_BOTH,
      },
    });

    gameRef.current = game;

    const handleBlur = () => virtualPad.releaseAll();
    const handleFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));

    window.addEventListener("blur", handleBlur);
    document.addEventListener("fullscreenchange", handleFsChange);

    return () => {
      window.removeEventListener("blur", handleBlur);
      document.removeEventListener("fullscreenchange", handleFsChange);
      virtualPad.releaseAll();
      game.destroy(true);
      gameRef.current = null;
    };
  }, []);

  const handleToggleMute = () => {
    setIsMuted(toggleRetroMute());
  };

  const handleToggleFullscreen = async () => {
    if (!document.fullscreenElement) {
      await document.documentElement.requestFullscreen().catch(() => {});
    } else {
      await document.exitFullscreen().catch(() => {});
    }
  };

  const bindPad = (button: PadButton) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      virtualPad.setButton(button, true);
    },
    onPointerUp: () => virtualPad.setButton(button, false),
    onPointerLeave: () => virtualPad.setButton(button, false),
    onPointerCancel: () => virtualPad.setButton(button, false),
  });

  return (
    <main className="fixed inset-0 z-50 h-dvh w-screen overflow-hidden bg-black select-none">
      <div ref={containerRef} className="h-full w-full" />

      {/* Minimal floating controls */}
      <div className="pointer-events-none fixed inset-x-0 top-0 z-10 flex items-center justify-between p-3 sm:p-4">
        <button
          type="button"
          onClick={() => navigate("/game")}
          className="pointer-events-auto inline-flex items-center gap-1.5 rounded-md border border-white/20 bg-black/60 px-3 py-1.5 text-xs font-semibold text-white/90 backdrop-blur-sm transition hover:bg-black/85 hover:text-white cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Console</span>
        </button>

        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onClick={handleToggleMute}
            aria-label={isMuted ? "Unmute audio" : "Mute audio"}
            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-white/20 bg-black/60 text-white/90 backdrop-blur-sm transition hover:bg-black/85 hover:text-white cursor-pointer"
          >
            {isMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={handleToggleFullscreen}
            aria-label={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-white/20 bg-black/60 text-white/90 backdrop-blur-sm transition hover:bg-black/85 hover:text-white cursor-pointer"
          >
            {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Touch controls for mobile/tablet */}
      {isTouch && (
        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-10 flex items-end justify-between p-4">
          <div className="pointer-events-auto grid grid-cols-3 gap-1.5">
            <div />
            <button
              type="button"
              {...bindPad("up")}
              className="flex h-11 w-11 items-center justify-center rounded-lg border border-white/25 bg-black/55 text-sm font-bold text-white active:bg-white/30"
            >
              ▲
            </button>
            <div />
            <button
              type="button"
              {...bindPad("left")}
              className="flex h-11 w-11 items-center justify-center rounded-lg border border-white/25 bg-black/55 text-sm font-bold text-white active:bg-white/30"
            >
              ◀
            </button>
            <button
              type="button"
              {...bindPad("down")}
              className="flex h-11 w-11 items-center justify-center rounded-lg border border-white/25 bg-black/55 text-sm font-bold text-white active:bg-white/30"
            >
              ▼
            </button>
            <button
              type="button"
              {...bindPad("right")}
              className="flex h-11 w-11 items-center justify-center rounded-lg border border-white/25 bg-black/55 text-sm font-bold text-white active:bg-white/30"
            >
              ▶
            </button>
          </div>

          <div className="pointer-events-auto flex items-center gap-3">
            <button
              type="button"
              {...bindPad("start")}
              className="rounded-full border border-white/25 bg-black/55 px-3 py-1.5 text-[10px] font-bold tracking-wider text-white active:bg-white/30"
            >
              START
            </button>
            <button
              type="button"
              {...bindPad("b")}
              className="flex h-12 w-12 items-center justify-center rounded-full border border-white/25 bg-rose-600/75 text-sm font-bold text-white active:bg-rose-500"
            >
              B
            </button>
            <button
              type="button"
              {...bindPad("a")}
              className="flex h-12 w-12 items-center justify-center rounded-full border border-white/25 bg-emerald-600/75 text-sm font-bold text-white active:bg-emerald-500"
            >
              A
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
