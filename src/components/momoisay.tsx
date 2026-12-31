import React, { useMemo, useState, useEffect } from 'react';

type MomoiFrameSet = {
  frames: string[];
  intervals: number[];
};
type MomoiFramesMap = Record<'v1' | 'v2' | 'v3', MomoiFrameSet>;

const MOMOI_ART = [
  " ⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⢀⣤⣾⡿⠿⢿⣦⡀⠀⠀⠀⠀⠀⠀ ",
  "⠀⠀⢀⣶⣿⣶⣶⣶⣦⣤⣄⡀⠀⠀⠀⠀⠀⠀⠀⠀⠀⣰⣿⠟⠁⣀⣤⡄ ⢹⣷⡀⠀⠀⠀⠀⠀ ",
  "⠀⠀⢸⣿⡧⠤⠤⣌⣉⣩⣿⡿⠶⠶⠒⠛⠛⠻⠿⠶⣾⣿⣣⠔⠉⠀⠀⠙⡆ ⢻⣷⠀⠀⠀⠀⠀ ",
  "⠀⠀⢸⣿⠀⠀⢠⣾⠟⠋⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⣾⣿⡃⠀⠀⠀⠀⠀⢻ ⠘⣿⡀⠀⠀⠀⠀ ",
  "⠀⠀⠘⣿⡀⣴⠟⠁⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠉⠛⠻⢶⣤⣀⠀⢘ ⠀⣿⡇⠀⠀⠀⠀ ",
  "⠀⠀⠀⢿⣿⠋⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠈⠉⠛⢿ ⣴⣿⠀⠀⠀⠀⠀ ",
  "⠀⠀⠀⣸⡟⠀⠀⠀⣴⡆⠀⠀⠀⠀⠀⠀⠀⣷⡀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠻⣷⡀⠀⠀⠀⠀ ",
  "⠀⠀⢰⣿⠁⠀⠀⣰⠿⣇⠀⠀⠀⠀⠀⠀⠀⢻⣷⡀⠀⢠⡄⠀⠀⠀⠀⠀⡀⠀⠹⣷⠀⠀⠀⠀ ",
  "⠀⠀⣾⡏⠀⢀⣴⣿⣤⢿⡄⠀⠀⠀⠀⠀⠀⠸⣿⣷⡀⠘⣧⠀⠀⠀⠀⠀⣷⣄⠀⢻⣇⠀⠀⠀ ",
  "⠀⠀⢻⣇⠀⢸⡇⠀⠀⠀⢻⣄⠀⠀⠀⠀⠀⣤⡯⠈⢻⣄⢻⡄⠀⠀⠀⠀⣿⡿⣷⡌⣿⡄⠀⠀ ",
  "⠀⢀⣸⣿⠀⢸⡇⣶⣶⡄⠀⠙⠛⠛⠛⠛⠛⠃⣠⣶⣄⠙⠿⣧⠀⠀⠀⢠⣿⢹⣻⡇⠸⣿⡄⠀ ",
  "⢰⣿⢟⣿⡴⠞⠀⠘⢿⡿⠀⠀⠀⠀⠀⠀⠀⠀⠈⠻⣿⡇⠀⣿⡀⢀⣴⠿⣿⣦⣿⠃⠀⢹⣷⠀ ",
  "⠀⢿⣿⠁⠀⠀⠀⠀⠀⠀⠀⢠⣀⣀⡀⠀⡀⠀⠀⠀⠀⠀⠀⣿⠛⠛⠁⠀⣿⡟⠁⠀⠀⢀⣿   ",
  "⠀ ⠛⢷⣤⣀⠀⠀⠀⠀⠀⠀⠉⠉⠉⠛⠉⠀⠀⠀⠀⠀⢠⡿⢰⡟⠻⠞⠛⣧⣠⣦⣀⣾⠏⠀ ",
  "⠀  ⠀⠈⠛⠛⠶⢶⣤⣤⣤⣤⣤⣤⣤⣤⣶⠶⠶⠛⠛⠛⠷⢾⣧⣠⡿⢿⡟⠋⠛⠋⠁⠀⠀ "
].join('\n');

export interface MomoisayProps {
  text?: string;
  className?: string;
  animated?: boolean;
}

const generateBubble = (text: string) => {
  if (!text) return "";
  const lines = text.split('\n');
  const maxLength = Math.max(...lines.map(l => l.length));
  
  const top = ` ${'_'.repeat(maxLength + 2)}`;
  const bottom = ` ${'-'.repeat(maxLength + 2)}`;
  
  let body = "";
  if (lines.length === 1) {
    body = `< ${lines[0]} >\n`;
  } else {
    lines.forEach((line, i) => {
      const padded = line.padEnd(maxLength, ' ');
      if (i === 0) body += `/ ${padded} \\\n`;
      else if (i === lines.length - 1) body += `\\ ${padded} /\n`;
      else body += `| ${padded} |\n`;
    });
  }
  
  // The tail points down and right towards Momoi
  return `${top}\n${body}${bottom}\n   \\\n    \\\n`;
};

type MomoiVersion = 'v1' | 'v2' | 'v3';

const ANIM_CONFIGS = {
  v1: {
    rep_frame: -1, rep_min: 0, rep_max: 0,
    rounds_min: 3, rounds_max: 5,
    getNext: (): MomoiVersion => 'v3'
  },
  v2: {
    rep_frame: 1, rep_min: 5, rep_max: 13,
    rounds_min: 1, rounds_max: 3,
    getNext: (): MomoiVersion => Math.random() > 0.5 ? 'v1' : 'v3'
  },
  v3: {
    rep_frame: -1, rep_min: 0, rep_max: 0,
    rounds_min: 3, rounds_max: 5,
    getNext: (): MomoiVersion => 'v2'
  }
};

const randBetween = (min: number, max: number) => Math.floor(Math.random() * (max - min + 1)) + min;

const Momoisay: React.FC<MomoisayProps> = ({ text = "", className = "", animated = true }) => {
  const bubble = useMemo(() => generateBubble(text), [text]);

  const [momoiFrames, setMomoiFrames] = useState<MomoiFramesMap | null>(null);

  useEffect(() => {
    if (!animated) return;
    let cancelled = false;
    import('./momoiFrames.json').then((mod) => {
      if (!cancelled) {
        setMomoiFrames(mod.default as MomoiFramesMap);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [animated]);

  const [animState, setAnimState] = useState({
    version: 'v1' as 'v1' | 'v2' | 'v3',
    frameIndex: 0,
    roundsLeft: randBetween(ANIM_CONFIGS.v1.rounds_min, ANIM_CONFIGS.v1.rounds_max),
    replap: ANIM_CONFIGS.v1.rep_frame >= 0 ? randBetween(ANIM_CONFIGS.v1.rep_min, ANIM_CONFIGS.v1.rep_max) : 0
  });

  useEffect(() => {
    if (!animated || !momoiFrames || !momoiFrames[animState.version]) return;
    
    const framesData = momoiFrames[animState.version];
    const config = ANIM_CONFIGS[animState.version];
    const intervalMs = framesData.intervals[animState.frameIndex];
    
    const timer = setTimeout(() => {
      setAnimState(prev => {
        let nextFrameIndex = prev.frameIndex;
        let nextReplap = prev.replap;
        let nextRoundsLeft = prev.roundsLeft;
        let nextVersion = prev.version;
        let nextConfig = config;

        // Process frame advancement based on loop policy
        if (config.rep_frame >= 0 && nextFrameIndex === config.rep_frame) {
          if (nextReplap === 0) {
            nextReplap = randBetween(config.rep_min, config.rep_max);
            nextFrameIndex++;
          } else {
            nextFrameIndex = 0;
            nextReplap--;
          }
        } else {
          nextFrameIndex++;
        }

        // Check if outer round finished
        if (nextFrameIndex >= framesData.frames.length) {
          nextFrameIndex = 0;
          nextRoundsLeft--;

          // Check if we need to switch versions
          if (nextRoundsLeft <= 0) {
            nextVersion = config.getNext();
            nextConfig = ANIM_CONFIGS[nextVersion];
            nextRoundsLeft = randBetween(nextConfig.rounds_min, nextConfig.rounds_max);
            nextReplap = nextConfig.rep_frame >= 0 ? randBetween(nextConfig.rep_min, nextConfig.rep_max) : 0;
          }
        }

        return {
          version: nextVersion,
          frameIndex: nextFrameIndex,
          roundsLeft: nextRoundsLeft,
          replap: nextReplap
        };
      });
    }, intervalMs);
    
    return () => clearTimeout(timer);
  }, [animState, animated, momoiFrames]);

  let currentArt = MOMOI_ART;
  if (animated && momoiFrames && momoiFrames[animState.version]) {
    currentArt = momoiFrames[animState.version].frames[animState.frameIndex];
  }

  return (
    <div className={`flex flex-col items-start ${className}`}>
      {bubble && (
        <pre className="font-mono text-sm leading-none whitespace-pre text-slate-100 drop-shadow-md">
          {bubble}
        </pre>
      )}
      <pre
        className={`font-mono text-[10px] sm:text-xs leading-[1.1] whitespace-pre text-white drop-shadow-[0_0_5px_rgba(255,255,255,0.45)] ${
          animated ? "min-w-[63ch] min-h-[33em] flex items-end" : ""
        }`}
      >
        {currentArt}
      </pre>
    </div>
  );
};

export default Momoisay;
