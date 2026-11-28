import { useEffect, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { Volume2, VolumeX } from "lucide-react";
import { getMuteState, toggleMute } from "../utils/audio";

const P5HUD: React.FC = () => {
  const [clock, setClock] = useState("");
  const [isMuted, setIsMuted] = useState(getMuteState);
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== "undefined" ? window.matchMedia("(pointer: fine)").matches : true
  );
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const mq = window.matchMedia("(pointer: fine)");
    const onChange = () => setIsDesktop(mq.matches);
    onChange();
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  // Global Escape Listener (desktop only)
  useEffect(() => {
    if (!isDesktop) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && location.pathname !== "/") {
        navigate("/");
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [isDesktop, navigate, location.pathname]);

  useEffect(() => {
    const update = () => {
      setClock(
        new Date().toLocaleTimeString("id-ID", {
          hour: "2-digit",
          minute: "2-digit",
          timeZone: "Asia/Jakarta",
        }) + " · JKT"
      );
    };
    update();
    const id = setInterval(update, 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    const handleMuteChange = () => setIsMuted(getMuteState());
    window.addEventListener("global-audio-mute-change", handleMuteChange);
    return () => window.removeEventListener("global-audio-mute-change", handleMuteChange);
  }, []);

  return (
    <>
      {/* TOP HUD */}
      <div className="p5-hud-top">
        <div className="p5-hud-tag">Portfolio // NestiaDev</div>
        <div className="p5-hud-tag alt">Indonesia · Fullstack Developer</div>
      </div>

      <div className="p5-hud-bottom">
        {isDesktop && (
          <>
            <button 
              className="group hidden md:flex items-center gap-1 hover:text-p5-red transition-colors cursor-pointer"
              onClick={() => {
                window.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown" }));
              }}
            >
              <span className="key group-hover:bg-p5-red group-hover:text-p5-white transition-colors">↑↓</span>
              Select
            </button>
            
            <button 
              className="group hidden md:flex items-center gap-1 hover:text-p5-red transition-colors cursor-pointer"
              onClick={() => {
                window.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));
              }}
            >
              <span className="key group-hover:bg-p5-red group-hover:text-p5-white transition-colors">Enter</span>
              Confirm
            </button>
            
            <button 
              className="group hidden md:flex items-center gap-1 hover:text-p5-red transition-colors cursor-pointer"
              onClick={() => {
                window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
              }}
            >
              <span className="key group-hover:bg-p5-red group-hover:text-p5-white transition-colors">Esc</span>
              Back
            </button>
          </>
        )}
        
        <span style={{ marginLeft: "auto", opacity: 0.8 }}>{clock}</span>
        <button
          type="button"
          onClick={() => toggleMute()}
          className="ml-3 flex items-center gap-1 transition-colors hover:text-p5-red"
          aria-label={isMuted ? "Unmute all audio" : "Mute all audio"}
          title={isMuted ? "Unmute all audio" : "Mute all audio"}
        >
          {isMuted ? <VolumeX size={15} /> : <Volume2 size={15} />}
          <span className="sr-only">{isMuted ? "Unmute" : "Mute"}</span>
        </button>
      </div>
    </>
  );
};

export default P5HUD;
