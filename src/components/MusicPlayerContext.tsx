/* eslint-disable react-refresh/only-export-components */
import {
  createContext,
  lazy,
  Suspense,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
/* eslint-disable react-refresh/only-export-components */
import { getMuteState, syncAudioElement } from "../utils/audio";

const FloatingMusicWidget = lazy(() => import("./MusicWidget"));

export type QueueTrack = {
  id: string;
  title: string;
  artist: string;
  album: string;
  audioUrl?: string;
  synthPreset?:
    | "pastel-breeze"
    | "ambient-dream"
    | "retro-synth"
    | "lofi-sunset"
    | "chill-hop";
  duration: number;
};

const queueTracks: QueueTrack[] = [
  {
    id: "local-relax",
    title: "Lofi chill",
    artist: "Kero One",
    album: "Relax Session",
    audioUrl: "/assets/Audio/Relax.m4a",
    duration: 180,
  },
  {
    id: "local-focus",
    title: "Focus Session",
    artist: "Sonora",
    album: "Focus Session",
    audioUrl: "/assets/Audio/Focus.m4a",
    duration: 180,
  },
  {
    id: "sonora-me-you",
    title: "Me & You",
    artist: "Alex Skrindo",
    album: "NCS Release",
    synthPreset: "pastel-breeze",
    duration: 198,
  },
  {
    id: "sonora-tearing",
    title: "Tearing Me Up",
    artist: "Bob Moses",
    album: "Days Gone By",
    synthPreset: "ambient-dream",
    duration: 388,
  },
  {
    id: "sonora-lovers",
    title: "Lovers Rock",
    artist: "Sonora Demo",
    album: "Modern Vinyl",
    synthPreset: "retro-synth",
    duration: 216,
  },
  {
    id: "sonora-midnight",
    title: "Midnight Vinyl Groove",
    artist: "The Noir Quartet",
    album: "Pure Analog 33 RPM",
    synthPreset: "lofi-sunset",
    duration: 245,
  },
  {
    id: "sonora-tape",
    title: "Analog Tape Nostalgia",
    artist: "Vintage Frequency",
    album: "Side B Unreleased",
    synthPreset: "chill-hop",
    duration: 182,
  },
];

const synthChords: Record<
  NonNullable<QueueTrack["synthPreset"]>,
  number[][]
> = {
  "pastel-breeze": [
    [261.63, 329.63, 392, 493.88],
    [220, 261.63, 329.63, 392],
    [174.61, 220, 261.63, 329.63],
    [196, 246.94, 293.66, 349.23],
  ],
  "ambient-dream": [
    [146.83, 220, 293.66, 349.23],
    [130.81, 196, 261.63, 329.63],
    [110, 164.81, 220, 261.63],
    [123.47, 185, 246.94, 329.63],
  ],
  "retro-synth": [
    [130.81, 164.81, 196, 246.94],
    [110, 138.59, 164.81, 220],
    [146.83, 174.61, 220, 261.63],
    [164.81, 196, 246.94, 293.66],
  ],
  "lofi-sunset": [
    [174.61, 220, 261.63, 329.63],
    [164.81, 196, 246.94, 293.66],
    [146.83, 174.61, 220, 261.63],
    [130.81, 164.81, 196, 246.94],
  ],
  "chill-hop": [
    [220, 261.63, 329.63, 392],
    [174.61, 220, 261.63, 329.63],
    [196, 246.94, 293.66, 349.23],
    [164.81, 207.65, 246.94, 329.63],
  ],
};

type MusicPlayerContextValue = {
  isPlaying: boolean;
  progress: number;
  currentTime: number;
  duration: number;
  currentTrack: QueueTrack;
  tracks: QueueTrack[];
  playTrack: (index: number) => Promise<void>;
  nextTrack: () => Promise<void>;
  prevTrack: () => Promise<void>;
  seek: (seconds: number) => void;
  togglePlay: () => Promise<void>;
  setInlineVisible: (visible: boolean) => void;
};

const MusicPlayerContext = createContext<MusicPlayerContextValue | null>(null);

export function MusicPlayerProvider({ children }: { children: ReactNode }) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [trackIndex, setTrackIndex] = useState(0);
  const [progress, setProgress] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [inlineVisible, setInlineVisible] = useState(false);
  const synthRef = useRef<{
    context: AudioContext;
    gain: GainNode;
    timer: number | null;
    clock: number | null;
  } | null>(null);

  const stopSynth = () => {
    if (synthRef.current?.timer) window.clearInterval(synthRef.current.timer);
    if (synthRef.current?.clock) window.clearInterval(synthRef.current.clock);
    synthRef.current?.context.close();
    synthRef.current = null;
  };

  const startSynth = (track: QueueTrack) => {
    stopSynth();
    if (!track.synthPreset) return;
    const context = new AudioContext();
    const gain = context.createGain();
    gain.gain.value = getMuteState() ? 0 : 0.12;
    gain.connect(context.destination);
    let step = 0;
    const playStep = () => {
      const chord = synthChords[track.synthPreset!][step++ % 4];
      chord.forEach((frequency, index) => {
        const oscillator = context.createOscillator();
        const noteGain = context.createGain();
        oscillator.type = index === 0 ? "triangle" : "sine";
        oscillator.frequency.value = frequency;
        noteGain.gain.setValueAtTime(0.001, context.currentTime);
        noteGain.gain.exponentialRampToValueAtTime(
          0.06 / chord.length,
          context.currentTime + 0.3,
        );
        noteGain.gain.exponentialRampToValueAtTime(
          0.0001,
          context.currentTime + 2.8,
        );
        oscillator.connect(noteGain).connect(gain);
        oscillator.start();
        oscillator.stop(context.currentTime + 3);
      });
    };
    void context.resume();
    playStep();
    const clock = window.setInterval(() => {
      setCurrentTime((time) => {
        const nextTime = time + 0.5;
        if (nextTime >= track.duration) {
          stopSynth();
          setIsPlaying(false);
          return track.duration;
        }
        setProgress((nextTime / track.duration) * 100);
        return nextTime;
      });
    }, 500);
    synthRef.current = {
      context,
      gain,
      timer: window.setInterval(playStep, 2400),
      clock,
    };
  };

  useEffect(() => {
    const syncSynthMute = () => {
      if (synthRef.current)
        synthRef.current.gain.gain.value = getMuteState() ? 0 : 0.12;
    };
    window.addEventListener("global-audio-mute-change", syncSynthMute);
    return () =>
      window.removeEventListener("global-audio-mute-change", syncSynthMute);
  }, []);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    syncAudioElement(audio);

    const updateProgress = () => {
      setCurrentTime(audio.currentTime);
      setDuration(Number.isFinite(audio.duration) ? audio.duration : 0);
      setProgress(
        audio.duration ? (audio.currentTime / audio.duration) * 100 : 0,
      );
    };
    const handleEnded = () => {
      setIsPlaying(false);
      setCurrentTime(0);
      setProgress(0);
    };

    audio.addEventListener("timeupdate", updateProgress);
    audio.addEventListener("ended", handleEnded);
    return () => {
      audio.removeEventListener("timeupdate", updateProgress);
      audio.removeEventListener("ended", handleEnded);
    };
  }, []);

  useEffect(() => () => stopSynth(), []);

  const togglePlay = async () => {
    const audio = audioRef.current;
    if (!audio) return;

    const track = queueTracks[trackIndex];
    if (isPlaying) {
      audio.pause();
      stopSynth();
      setIsPlaying(false);
    } else if (track.synthPreset) {
      startSynth(track);
      setIsPlaying(true);
    } else {
      try {
        await audio.play();
        setIsPlaying(true);
      } catch {
        startSynth({ ...track, synthPreset: "pastel-breeze" });
        setIsPlaying(true);
      }
    }
  };

  const playTrack = async (index: number) => {
    const track = queueTracks[index];
    if (!track.audioUrl && !track.synthPreset) return;
    setTrackIndex(index);
    setCurrentTime(0);
    setProgress(0);
    stopSynth();
    if (audioRef.current) audioRef.current.pause();
    if (track.synthPreset) {
      startSynth(track);
    } else if (audioRef.current) {
      audioRef.current.src = track.audioUrl ?? "";
      try {
        await audioRef.current.play();
      } catch {
        startSynth({ ...track, synthPreset: "pastel-breeze" });
      }
    }
    setIsPlaying(true);
  };

  const nextTrack = () => playTrack((trackIndex + 1) % queueTracks.length);
  const prevTrack = () =>
    playTrack((trackIndex - 1 + queueTracks.length) % queueTracks.length);
  const seek = (seconds: number) => {
    const audio = audioRef.current;
    if (audio && Number.isFinite(audio.duration)) {
      audio.currentTime = seconds;
      setCurrentTime(seconds);
    }
  };

  return (
    <MusicPlayerContext.Provider
      value={{
        isPlaying,
        progress,
        currentTime,
        duration: queueTracks[trackIndex].synthPreset
          ? queueTracks[trackIndex].duration
          : duration,
        currentTrack: queueTracks[trackIndex],
        tracks: queueTracks,
        playTrack,
        nextTrack,
        prevTrack,
        seek,
        togglePlay,
        setInlineVisible,
      }}
    >
      <audio ref={audioRef} src={queueTracks[0].audioUrl} preload="none" />
      {children}
      {isPlaying && !inlineVisible && (
        <Suspense fallback={null}>
          <FloatingMusicWidget variant="floating" />
        </Suspense>
      )}
    </MusicPlayerContext.Provider>
  );
}

export function useMusicPlayer() {
  const player = useContext(MusicPlayerContext);
  if (!player) {
    throw new Error("MusicWidget must be rendered inside MusicPlayerProvider.");
  }
  return player;
}
