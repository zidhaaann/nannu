import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';

interface VoiceNotePlayerProps {
  src: string;
  durationHint?: number;
  isOwn: boolean;
}

const BAR_COUNT = 22;

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export const VoiceNotePlayer: React.FC<VoiceNotePlayerProps> = ({
  src,
  durationHint,
  isOwn,
}) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(durationHint ?? 0);

  // Deterministic pseudo-waveform based on src length so bars look natural and stable
  const bars = useMemo(() => {
    const arr: number[] = [];
    let seed = src.length * 37 + 13;
    for (let i = 0; i < BAR_COUNT; i++) {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      const pct = 26 + (seed % 74);
      arr.push(pct);
    }
    return arr;
  }, [src]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const onLoaded = () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        setDuration(audio.duration);
      }
    };
    const onTime = () => setCurrent(audio.currentTime);
    const onEnded = () => {
      setPlaying(false);
      setCurrent(0);
    };

    audio.addEventListener('loadedmetadata', onLoaded);
    audio.addEventListener('timeupdate', onTime);
    audio.addEventListener('ended', onEnded);
    return () => {
      audio.removeEventListener('loadedmetadata', onLoaded);
      audio.removeEventListener('timeupdate', onTime);
      audio.removeEventListener('ended', onEnded);
    };
  }, [src]);

  const togglePlay = async () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (playing) {
      audio.pause();
      setPlaying(false);
    } else {
      try {
        await audio.play();
        setPlaying(true);
      } catch {
        setPlaying(false);
      }
    }
  };

  const progress = duration > 0 ? Math.min(1, current / duration) : 0;

  return (
    <div className="flex items-center gap-2.5 min-w-[200px] sm:min-w-[230px] py-0.5">
      <audio ref={audioRef} src={src} preload="metadata" />
      <button
        type="button"
        onClick={togglePlay}
        className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 transition active:scale-95 ${
          isOwn
            ? 'bg-white/25 hover:bg-white/35 text-white'
            : 'bg-neutral-900 dark:bg-white text-white dark:text-black'
        }`}
        aria-label={playing ? 'Pause voice note' : 'Play voice note'}
      >
        {playing ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current ml-0.5" />}
      </button>

      <div className="flex-1 flex items-center gap-[2px] h-7">
        {bars.map((height, idx) => {
          const filled = idx / BAR_COUNT <= progress;
          return (
            <div
              key={idx}
              className={`flex-1 rounded-full transition-colors ${
                filled
                  ? isOwn
                    ? 'bg-white'
                    : 'bg-neutral-900 dark:bg-white'
                  : isOwn
                    ? 'bg-white/35'
                    : 'bg-neutral-400/50 dark:bg-neutral-600'
              }`}
              style={{ height: `${height}%` }}
            />
          );
        })}
      </div>

      <span
        className={`text-[11px] font-medium tabular-nums shrink-0 ${
          isOwn ? 'text-white/90' : 'text-neutral-500 dark:text-neutral-400'
        }`}
      >
        {formatTime(playing || current > 0 ? current : duration)}
      </span>
    </div>
  );
};
