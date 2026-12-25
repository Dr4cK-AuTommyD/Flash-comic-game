import { useEffect } from 'react';
import { Home, Play, RotateCcw, Trophy, Zap } from 'lucide-react';
import type { HudSnapshot } from '../game/types';

interface StatusModalProps {
  hud: HudSnapshot;
  onResume: () => void;
  onRestart: () => void;
  onReturnTitle: () => void;
  onReturnHouse?: () => void;
}

export function StatusModal({
  hud,
  onResume,
  onRestart,
  onReturnTitle,
  onReturnHouse,
}: StatusModalProps) {
  const isVictory = hud.phase === 'gameover' && hud.outcome === 'victory';
  const isDefeat = hud.phase === 'gameover' && hud.outcome === 'defeat';
  const isPaused = hud.phase === 'paused';

  useEffect(() => {
    if (!isPaused && !isDefeat && !isVictory) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        if (isPaused) onResume();
        else onRestart();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isPaused, isDefeat, isVictory, onResume, onRestart]);

  if (!isPaused && !isDefeat && !isVictory) return null;

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
      <div className="flex w-full max-w-md flex-col gap-5 rounded-lg border border-amber-500/40 bg-[#0b0e18]/95 p-6 text-slate-100 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div>
            <div
              className="font-mono-num text-[11px] font-bold tracking-[0.2em] uppercase"
              style={{ color: isVictory ? '#FACC15' : isDefeat ? '#EF4444' : hud.accentCss }}
            >
              {isPaused
                ? 'Timeline Paused'
                : isVictory
                  ? 'Multiverse Stabilized'
                  : 'Speed Force Cellular Defibrillator'}
            </div>
            <h2 className="font-display text-2xl font-bold tracking-wide text-white uppercase">
              {isPaused ? 'Run Paused' : isVictory ? 'Victory' : '⚡ Tachyon Revival'}
            </h2>
          </div>
          {isVictory ? (
            <Trophy className="h-7 w-7 text-amber-400" />
          ) : (
            <Zap className="h-7 w-7 text-amber-400 animate-pulse" />
          )}
        </div>

        {isDefeat && (
          <p className="text-xs leading-relaxed text-amber-200/90 rounded bg-amber-950/40 border border-amber-500/30 p-2.5">
            Tait took heavy damage, but the Speed Force cellular link is kicking in! Press <span className="font-bold text-white underline">Space</span> or click below to immediately revive with full health and invulnerability.
          </p>
        )}

        {/* Frozen Final / Current Run Stats */}
        <div className="grid grid-cols-2 gap-3 rounded-md border border-slate-800 bg-[#111728] p-4">
          <div>
            <div className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">Score</div>
            <div className="font-mono-num text-xl font-bold text-amber-400">
              {hud.score.toLocaleString()}
            </div>
          </div>
          <div>
            <div className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">Best</div>
            <div className="font-mono-num text-xl font-bold text-slate-100">
              {hud.bestScore.toLocaleString()}
            </div>
          </div>
          <div>
            <div className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">Peak Speed</div>
            <div className="font-mono-num text-base font-bold text-cyan-300">{hud.peakMph} MPH</div>
          </div>
          <div>
            <div className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">Distance</div>
            <div className="font-mono-num text-base font-bold text-slate-200">{hud.distanceMeters} m</div>
          </div>
          <div>
            <div className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">Rifts Crossed</div>
            <div className="font-mono-num text-base font-bold text-slate-200">
              {hud.riftsCrossed} / {hud.targetRiftsForVictory}
            </div>
          </div>
          <div>
            <div className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">Universes</div>
            <div className="font-mono-num text-base font-bold text-slate-200">
              {hud.universesVisitedCount} / 3
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col gap-2.5 sm:flex-row">
          {isPaused ? (
            <button
              type="button"
              onClick={onResume}
              className="font-display flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-md bg-gradient-to-r from-red-600 to-amber-500 px-4 py-2.5 text-sm font-bold tracking-wider text-white uppercase hover:brightness-110 active:scale-95"
            >
              <Play className="h-4 w-4 fill-current" />
              Resume
            </button>
          ) : (
            <button
              type="button"
              data-start="true"
              onClick={onRestart}
              className="font-display flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-md bg-gradient-to-r from-red-600 via-amber-500 to-amber-400 px-4 py-2.5 text-sm font-bold tracking-wider text-white uppercase shadow-lg hover:brightness-110 active:scale-95"
            >
              <Zap className="h-4 w-4" />
              {isDefeat ? '⚡ Revive Flash (Space)' : 'Play Again (Space)'}
            </button>
          )}

          {onReturnHouse && (
            <button
              type="button"
              onClick={onReturnHouse}
              className="flex cursor-pointer items-center justify-center gap-2 rounded-md border border-slate-700 bg-[#141a2b] px-4 py-2.5 text-xs font-bold tracking-wider text-slate-200 uppercase hover:border-amber-400 hover:text-white"
            >
              <Home className="h-3.5 w-3.5" />
              Tait's House
            </button>
          )}

          <button
            type="button"
            onClick={onReturnTitle}
            className="flex cursor-pointer items-center justify-center gap-2 rounded-md border border-slate-700 bg-[#141a2b] px-4 py-2.5 text-xs font-bold tracking-wider text-slate-200 uppercase hover:border-slate-500 hover:text-white"
          >
            Title
          </button>
        </div>
      </div>
    </div>
  );
}
