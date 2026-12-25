import { useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { StatusModal } from './components/StatusModal';
import { TitleScreen } from './components/TitleScreen';
import { FlashEngine } from './game/FlashEngine';
import { buildHudSnapshot, createInitialState } from './game/rules';
import type { ControlScheme, HudSnapshot, UniverseId } from './game/types';

function readInitialAutostart(): boolean {
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get('autostart') === '1';
}

function readInitialControlScheme(): ControlScheme {
  if (typeof window === 'undefined') return 'keyboard';
  try {
    const saved = window.localStorage.getItem('flash_control_scheme');
    if (saved === 'keyboard' || saved === 'gamepad' || saved === 'touch') {
      return saved;
    }
    if (window.matchMedia?.('(pointer: coarse)').matches) {
      return 'touch';
    }
  } catch {
    // Ignore storage/media query errors
  }
  return 'keyboard';
}

type AppScreen = 'loading' | 'cinematic' | 'title' | 'playing' | 'paused' | 'gameover';

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<FlashEngine | null>(null);
  const [autostart] = useState(readInitialAutostart);
  const [screen, setScreen] = useState<AppScreen>(() => (autostart ? 'playing' : 'loading'));
  const [loadingProgress, setLoadingProgress] = useState(15);
  const [selectedUniverse, setSelectedUniverse] = useState<UniverseId>('earth1');
  const [controlScheme, setControlScheme] = useState<ControlScheme>(readInitialControlScheme);
  const [hud, setHud] = useState<HudSnapshot>(() => buildHudSnapshot(createInitialState('earth1')));
  const [muted, setMuted] = useState(false);
  const [webglError, setWebglError] = useState<string | null>(null);

  // Cinematic Cutscene State: 0 = Monologue/CCPD Lab, 1 = STAR Labs Particle Accelerator Warning, 2 = Lightning Strike & Chemical Bath, 3 = Groggy Wake Up
  const [cinematicStep, setCinematicStep] = useState<0 | 1 | 2 | 3>(0);

  useEffect(() => {
    if (autostart) {
      setScreen('playing');
      return;
    }
    // Smooth loading progress sequence
    const t1 = setTimeout(() => setLoadingProgress(45), 200);
    const t2 = setTimeout(() => setLoadingProgress(80), 420);
    const t3 = setTimeout(() => {
      setLoadingProgress(100);
      const t4 = setTimeout(() => setScreen('cinematic'), 220);
      return () => clearTimeout(t4);
    }, 680);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, [autostart]);

  // Run Cinematic Timers when screen === 'cinematic'
  useEffect(() => {
    if (screen !== 'cinematic') return;
    setCinematicStep(0);
    const s1 = setTimeout(() => setCinematicStep(1), 3200);
    const s2 = setTimeout(() => setCinematicStep(2), 6200);
    const s3 = setTimeout(() => setCinematicStep(3), 9000);
    return () => {
      clearTimeout(s1);
      clearTimeout(s2);
      clearTimeout(s3);
    };
  }, [screen]);

  // Mount 3D FlashEngine once and keep alive across gameplay states
  useEffect(() => {
    const mountEl = canvasMountRef.current;
    if (!mountEl || engineRef.current) return;

    const engine = new FlashEngine(
      mountEl,
      {
        onHudUpdate: (snapshot) => {
          setHud(snapshot);
          if (snapshot.phase === 'gameover') setScreen('gameover');
          else if (snapshot.phase === 'paused') setScreen('paused');
        },
        onWebglError: (msg) => setWebglError(msg),
      },
      autostart,
      selectedUniverse
    );
    engineRef.current = engine;
    setMuted(engine.isMuted());

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [autostart, selectedUniverse]);

  const handleSelectControlScheme = (scheme: ControlScheme) => {
    setControlScheme(scheme);
    try {
      window.localStorage.setItem('flash_control_scheme', scheme);
    } catch {
      // Ignore storage errors
    }
  };

  const handleStartRun = () => {
    setScreen('playing');
    engineRef.current?.startHouseTutorial();
  };

  const handleToggleMute = () => {
    if (!engineRef.current) return;
    setMuted(engineRef.current.toggleMute());
  };

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#0a0d16] select-none">
      {/* Isolated WebGL Canvas Mount — hidden during loading, cinematic, and title screen to keep background pristine */}
      <div
        ref={canvasMountRef}
        className={`absolute inset-0 h-full w-full transition-opacity duration-700 ${
          screen === 'loading' || screen === 'cinematic' || screen === 'title'
            ? 'opacity-0 pointer-events-none'
            : 'opacity-100'
        }`}
      />

      {/* Initial Loading Splash Screen */}
      {screen === 'loading' && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#070a12] p-6 text-slate-100">
          <div className="flex w-full max-w-sm flex-col items-center gap-6 text-center">
            <div className="flex flex-col items-center gap-3">
              <svg
                width="64"
                height="64"
                viewBox="0 0 64 64"
                aria-hidden="true"
                className="animate-pulse drop-shadow-[0_4px_20px_rgba(245,158,11,0.6)]"
              >
                <circle cx="32" cy="32" r="29" fill="#0b0e18" stroke="#EAB308" strokeWidth="4" />
                <path
                  d="M36 9 L19 35 H31 L25 55 L46 28 H34 Z"
                  fill="#FACC15"
                  stroke="#B45309"
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
              </svg>
              <div>
                <div className="font-mono-num text-[11px] font-bold tracking-[0.3em] text-amber-400 uppercase">
                  UE5 Speed Force Engine
                </div>
                <h1 className="font-display text-2xl font-bold tracking-wider text-white uppercase sm:text-3xl">
                  The Flash: Parallel Universes
                </h1>
              </div>
            </div>

            <div className="flex w-full flex-col gap-2">
              <div className="flex items-center justify-between text-xs font-semibold tracking-wider text-slate-400 uppercase">
                <span>Loading Multiverse Assets</span>
                <span className="font-mono-num text-amber-400">{loadingProgress}%</span>
              </div>
              <div className="relative h-2 w-full overflow-hidden rounded-full bg-slate-900 ring-1 ring-slate-700/80">
                <div
                  className="absolute inset-y-0 left-0 bg-gradient-to-r from-red-600 via-amber-500 to-amber-300 transition-all duration-200"
                  style={{ width: `${loadingProgress}%` }}
                />
              </div>
            </div>

            <div className="text-xs text-slate-400">
              Initializing PBR shaders, procedural highway textures, and physics solver...
            </div>
          </div>
        </div>
      )}

      {/* Cinematic Intro Cutscene: 2014 Flash Pilot Inspired Movie Sequence */}
      {screen === 'cinematic' && (
        <div
          className={`fixed inset-0 z-50 flex flex-col items-center justify-center p-6 text-center transition-colors duration-700 ${
            cinematicStep === 2
              ? 'bg-white text-black'
              : cinematicStep === 1
                ? 'bg-[#180808] text-slate-100'
                : cinematicStep === 3
                  ? 'bg-[#151226] text-slate-100'
                  : 'bg-[#060810] text-slate-300'
          }`}
        >
          <div className="max-w-xl rounded-xl border border-slate-700/80 bg-[#0b0e18]/95 p-8 shadow-2xl backdrop-blur-md">
            {cinematicStep === 0 && (
              <div className="flex flex-col gap-4">
                <div className="font-mono-num text-xs font-bold tracking-[0.3em] text-cyan-400 uppercase">
                  Central City · CCPD Forensics Lab · Midnight
                </div>
                <h2 className="font-display text-2xl font-bold tracking-wide text-white uppercase sm:text-3xl">
                  "My name is Tait..."
                </h2>
                <p className="text-sm leading-relaxed text-slate-300">
                  Working late over cold case files as thunder rolls across Central City. Nobody believes in the impossible... until tonight.
                </p>
                <button
                  type="button"
                  onClick={() => setCinematicStep(1)}
                  className="mt-2 inline-flex cursor-pointer items-center justify-center rounded bg-amber-500 px-5 py-2.5 text-xs font-bold tracking-wider text-slate-950 uppercase hover:bg-amber-400"
                >
                  Continue Story →
                </button>
              </div>
            )}

            {cinematicStep === 1 && (
              <div className="flex flex-col gap-4">
                <div className="font-mono-num text-xs font-bold tracking-[0.3em] text-red-500 uppercase animate-pulse">
                  ⚠️ S.T.A.R. Labs Accelerator Alert
                </div>
                <h2 className="font-display text-2xl font-bold tracking-wide text-white uppercase sm:text-3xl">
                  Main Ring Containment Failure
                </h2>
                <p className="text-sm leading-relaxed text-slate-300">
                  Across town, Dr. Harrison Wells' particle accelerator activates, releasing an unprecedented wave of dark matter and tachyon energy into the stormy atmosphere.
                </p>
                <button
                  type="button"
                  onClick={() => setCinematicStep(2)}
                  className="mt-2 inline-flex cursor-pointer items-center justify-center rounded bg-red-600 px-5 py-2.5 text-xs font-bold tracking-wider text-white uppercase hover:bg-red-500"
                >
                  ⚡ Watch the Strike ⚡
                </button>
              </div>
            )}

            {cinematicStep === 2 && (
              <div className="flex flex-col gap-4 py-6">
                <h2 className="font-display text-4xl font-extrabold tracking-widest text-red-600 uppercase animate-bounce">
                  ⚡ THE LIGHTNING STRIKE! ⚡
                </h2>
                <p className="text-base font-semibold text-slate-900">
                  A blinding bolt of crimson and gold lightning shatters through the glass skylight, striking the chemical shelves and engulfing Tait in raw speed force energy!
                </p>
              </div>
            )}

            {cinematicStep === 3 && (
              <div className="flex flex-col gap-4">
                <div className="font-mono-num text-xs font-bold tracking-[0.3em] text-amber-400 uppercase">
                  Groggy Awakening at Home
                </div>
                <h2 className="font-display text-2xl font-bold tracking-wide text-white uppercase sm:text-3xl">
                  "What... what just happened?"
                </h2>
                <p className="text-sm leading-relaxed text-slate-300">
                  Tait gasps, stumbling up from the floor. Every cell in his body hums with vibrating tachyon energy. His connection to the Speed Force has begun right in his living room.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setScreen('playing');
                    engineRef.current?.startHouseTutorial();
                  }}
                  className="mt-2 inline-flex cursor-pointer items-center justify-center rounded bg-gradient-to-r from-red-600 to-amber-500 px-6 py-3 text-sm font-bold tracking-wider text-white uppercase shadow-lg hover:brightness-110"
                >
                  Enter House Tutorial Level →
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {webglError ? (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#0a0d16] p-6 text-center text-slate-100">
          <div className="max-w-md rounded-lg border border-red-500/40 bg-[#121624] p-6">
            <h1 className="font-display mb-2 text-xl font-bold text-red-400 uppercase">
              WebGL Viewport Unavailable
            </h1>
            <p className="text-sm text-slate-300">{webglError}</p>
          </div>
        </div>
      ) : screen === 'title' ? (
        <TitleScreen
          controlScheme={controlScheme}
          bestScore={hud.bestScore}
          onSelectControlScheme={handleSelectControlScheme}
          onStartRun={handleStartRun}
        />
      ) : (
        <>
          <GameHud
            hud={hud}
            controlScheme={controlScheme}
            muted={muted}
            onToggleMute={handleToggleMute}
            onPause={() => engineRef.current?.pauseGame()}
            onRestart={() => {
              setScreen('playing');
              engineRef.current?.respawnPlayer();
            }}
            onExitHouseToCity={() => engineRef.current?.exitHouseToCity()}
            onTouchSteer={(x) => engineRef.current?.setTouchSteer(x)}
            onTouchJump={() => engineRef.current?.triggerTouchJump()}
            onTouchLightning={() => engineRef.current?.triggerTouchLightning()}
            onTouchPhase={(held) => engineRef.current?.setTouchPhase(held)}
            onTouchToggleUniverse={() => engineRef.current?.triggerTouchRift()}
          />
          <StatusModal
            hud={hud}
            onResume={() => {
              setScreen('playing');
              engineRef.current?.resumeGame();
            }}
            onRestart={() => {
              setScreen('playing');
              engineRef.current?.respawnPlayer();
            }}
            onReturnHouse={() => {
              setScreen('playing');
              engineRef.current?.startHouseTutorial();
            }}
            onReturnTitle={() => {
              setScreen('title');
              engineRef.current?.returnToTitle();
            }}
          />
        </>
      )}
    </div>
  );
}
