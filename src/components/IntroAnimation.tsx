import { useState, useEffect, useCallback, useRef } from 'react';
import { Gamepad2, Zap, Trophy, Swords, Volume2, VolumeX } from 'lucide-react';
import { audio } from '../lib/audio';

interface IntroAnimationProps {
  onComplete: () => void;
}

const TAGLINES = ['Play.', 'Compete.', 'Conquer.'];

export default function IntroAnimation({ onComplete }: IntroAnimationProps) {
  const [phase, setPhase] = useState(0);
  const [taglineIndex, setTaglineIndex] = useState(-1);
  const [exiting, setExiting] = useState(false);
  const [muted, setMuted] = useState(audio.isMuted);
  const prevPhase = useRef(0);
  const prevTagline = useRef(-1);

  const handleSkip = useCallback(() => {
    setExiting(true);
    setTimeout(onComplete, 800);
  }, [onComplete]);

  const handleToggleMute = useCallback(() => {
    const nowMuted = audio.toggleMute();
    setMuted(nowMuted);
  }, []);

  useEffect(() => {
    if (phase > prevPhase.current) {
      if (phase === 1) audio.playIntroMelody();
      if (phase === 2) audio.playWhoosh();
    }
    prevPhase.current = phase;
  }, [phase]);

  useEffect(() => {
    if (taglineIndex > prevTagline.current && taglineIndex >= 0) {
      audio.playChime();
    }
    prevTagline.current = taglineIndex;
  }, [taglineIndex]);

  useEffect(() => {
    const timers: ReturnType<typeof setTimeout>[] = [];
    timers.push(setTimeout(() => setPhase(1), 300));
    timers.push(setTimeout(() => setPhase(2), 1200));
    timers.push(setTimeout(() => setPhase(3), 2400));
    timers.push(setTimeout(() => setTaglineIndex(0), 3200));
    timers.push(setTimeout(() => setTaglineIndex(1), 4000));
    timers.push(setTimeout(() => setTaglineIndex(2), 4800));
    timers.push(setTimeout(() => setPhase(4), 6000));
    timers.push(setTimeout(() => {
      setExiting(true);
      setTimeout(onComplete, 800);
    }, 8000));
    return () => timers.forEach(clearTimeout);
  }, [onComplete]);

  return (
    <div
      className={`intro-overlay ${exiting ? 'intro-exit' : ''}`}
      role="dialog"
      aria-label="Welcome intro animation"
    >
      <div className="intro-bg-grid" />

      <div className="intro-particles">
        {Array.from({ length: 20 }).map((_, i) => (
          <div
            key={i}
            className="intro-particle"
            style={{
              left: `${Math.random() * 100}%`,
              animationDelay: `${Math.random() * 5}s`,
              animationDuration: `${3 + Math.random() * 4}s`,
            }}
          />
        ))}
      </div>

      <div className="intro-content">
        <div className={`intro-icons ${phase >= 1 ? 'visible' : ''}`}>
          <div className="intro-icon-ring">
            <Swords className="intro-floating-icon icon-1" size={28} />
            <Trophy className="intro-floating-icon icon-2" size={28} />
            <Zap className="intro-floating-icon icon-3" size={28} />
          </div>
        </div>

        <div className={`intro-logo-group ${phase >= 2 ? 'visible' : ''}`}>
          <div className="intro-logo-icon">
            <Gamepad2 size={56} strokeWidth={1.5} />
          </div>
          <h1 className="intro-brand">
            <span className="intro-brand-main">NEXUS</span>
            <span className="intro-brand-accent">GAMES</span>
          </h1>
        </div>

        <div className={`intro-subtitle ${phase >= 3 ? 'visible' : ''}`}>
          <p>Ultimate Gaming Experience</p>
        </div>

        <div className="intro-taglines">
          {TAGLINES.map((line, i) => (
            <span
              key={line}
              className={`intro-tagline-word ${taglineIndex >= i ? 'visible' : ''}`}
            >
              {line}
            </span>
          ))}
        </div>

        <div className={`intro-cta ${phase >= 4 ? 'visible' : ''}`}>
          <button onClick={handleSkip} className="intro-enter-btn" aria-label="Enter site">
            Enter the Arena
          </button>
        </div>
      </div>

      <div className="intro-bottom-controls">
        <button
          onClick={handleToggleMute}
          className="intro-mute-btn"
          aria-label={muted ? 'Unmute audio' : 'Mute audio'}
        >
          {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
          <span>{muted ? 'Unmuted' : 'Sound On'}</span>
        </button>
        <button onClick={handleSkip} className="intro-skip-btn" aria-label="Skip intro animation">
          Skip Intro
        </button>
      </div>

      <div className="intro-scanline" />
    </div>
  );
}
