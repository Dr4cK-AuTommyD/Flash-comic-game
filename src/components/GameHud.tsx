import { Pause, RotateCcw, Volume2, VolumeX, Zap } from 'lucide-react';
import type { ControlScheme, HudSnapshot } from '../game/types';

interface GameHudProps {
  hud: HudSnapshot;
  controlScheme: ControlScheme;
  muted: boolean;
  onToggleMute: () => void;
  onPause: () => void;
  onRestart: () => void;
  onExitHouseToCity?: () => void;
  onTouchSteer: (x: number) => void;
  onTouchJump: () => void;
  onTouchLightning: () => void;
  onTouchPhase: (held: boolean) => void;
  onTouchToggleUniverse: () => void;
}

export function GameHud({
  hud,
  controlScheme,
  muted,
  onToggleMute,
  onPause,
  onRestart,
  onExitHouseToCity,
  onTouchSteer,
  onTouchJump,
  onTouchLightning,
  onTouchPhase,
  onTouchToggleUniverse,
}: GameHudProps) {
  const sfPct = Math.max(0, Math.min(100, (hud.speedForce / hud.maxSpeedForce) * 100));
  const ghostPct = Math.max(0, Math.min(100, (hud.ghostHp / hud.maxHp) * 100));
  const hpPct = Math.max(0, Math.min(100, (hud.hp / hud.maxHp) * 100));
  const isCritical = hud.hp <= 1 || hud.hurtFlash;
  const showTouchControls = controlScheme === 'touch';

  const shiftKeyLabel =
    controlScheme === 'gamepad' ? 'B' : controlScheme === 'touch' ? '' : '[E]';
  const phaseKeyLabel =
    controlScheme === 'gamepad' ? 'LT' : controlScheme === 'touch' ? '' : '[Shift]';
  const boltKeyLabel =
    controlScheme === 'gamepad' ? 'X' : controlScheme === 'touch' ? '' : '[F]';

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-3 sm:p-6">
      {/* Peripheral damage vignette */}
      {isCritical && (
        <div
          className="pointer-events-none fixed inset-0 transition-opacity duration-150"
          style={{
            background: hud.hurtFlash
              ? 'radial-gradient(circle at center, transparent 52%, rgba(239,68,68,0.48) 100%)'
              : 'radial-gradient(circle at center, transparent 62%, rgba(220,38,38,0.28) 100%)',
          }}
        />
      )}

      {/* House Tutorial Objective Tracker */}
      {hud.currentLevel === 'house' && (
        <div className="pointer-events-auto absolute top-3 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-1.5 rounded-lg border border-amber-500/70 bg-[#0b0e18]/95 px-4 py-2.5 text-slate-100 shadow-2xl backdrop-blur-sm max-w-lg w-[92vw]">
          <div className="flex w-full items-center justify-between border-b border-slate-800 pb-1.5">
            <span className="font-mono-num text-[11px] font-bold text-amber-400 uppercase tracking-widest">
              Tait's House · Speed Force Tutorial
            </span>
            <span className="font-mono-num rounded bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-300 uppercase">
              Step {hud.houseTutorialStep + 1} / 5
            </span>
          </div>

          <div className="flex w-full items-center justify-between gap-3 text-xs">
            <div className="font-medium text-slate-200">
              {hud.houseTutorialStep === 0 && '⚡ Move around your living room (WASD / Left Stick)'}
              {hud.houseTutorialStep === 1 && '⚡ Super Leap over the coffee table or sofa (Space / Jump)'}
              {hud.houseTutorialStep === 2 && '⚡ Hold Shift / Phase to vibrate through the study door'}
              {hud.houseTutorialStep === 3 && `⚡ Collect 3 Tachyon energy sparks in your house (${hud.houseOrbsCollected}/3)`}
              {hud.houseTutorialStep >= 4 && '⚡ Mastery Complete! Walk through the front door into Central City'}
            </div>

            {onExitHouseToCity && (
              <button
                type="button"
                onClick={onExitHouseToCity}
                className="shrink-0 cursor-pointer rounded border border-amber-400/80 bg-gradient-to-r from-red-600 to-amber-500 px-2.5 py-1 text-[11px] font-bold tracking-wider text-white uppercase hover:brightness-110 active:scale-95"
              >
                Enter City ➔
              </button>
            )}
          </div>
        </div>
      )}

      {/* Top Row: Vitality & Universe Badge (Left) + Utility Icon Controls (Right) */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-2">
          {/* 5 Custom SVG Flash Crest Vitality Sockets */}
          <div className="flex items-center gap-1.5" aria-label={`Health ${hud.hp} of ${hud.maxHp}`}>
            {Array.from({ length: hud.maxHp }).map((_, idx) => {
              const filled = idx < hud.hp;
              const trailing = !filled && idx < Math.ceil(hud.ghostHp);
              return (
                <svg
                  key={idx}
                  width="22"
                  height="22"
                  viewBox="0 0 32 32"
                  className="drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)] sm:h-6 sm:w-6"
                >
                  <circle
                    cx="16"
                    cy="16"
                    r="13.5"
                    fill={filled ? '#F8FAFC' : trailing ? '#7F1D1D' : '#111827'}
                    stroke={filled ? '#FACC15' : trailing ? '#EF4444' : '#334155'}
                    strokeWidth="2.5"
                  />
                  <path
                    d="M18 5 L10 17 H15.5 L12.5 27 L22 14.5 H16.5 Z"
                    fill={filled ? '#FACC15' : trailing ? '#FCA5A5' : '#1E293B'}
                  />
                </svg>
              );
            })}
          </div>

          {/* Trailing Ghost HP + Speed Force Energy Bars */}
          <div className="flex w-40 flex-col gap-1.5 sm:w-52">
            <div className="relative h-1.5 overflow-hidden rounded-sm bg-slate-950/90 ring-1 ring-slate-700/70">
              <div
                className="absolute inset-y-0 left-0 bg-red-400/75 transition-all duration-300"
                style={{ width: `${ghostPct}%` }}
              />
              <div
                className="absolute inset-y-0 left-0 bg-red-600 transition-all duration-100"
                style={{ width: `${hpPct}%` }}
              />
            </div>

            <div className="relative h-2 overflow-hidden rounded-sm bg-slate-950/90 ring-1 ring-slate-700/70">
              <div
                className="h-full transition-all duration-75"
                style={{
                  width: `${sfPct}%`,
                  background: hud.phasing ? '#38BDF8' : 'linear-gradient(90deg, #F59E0B, #FDE047)',
                }}
              />
            </div>
          </div>

          {/* Active Dual-World Universe Indicator */}
          <div className="flex items-center gap-2 pt-0.5">
            <span
              className="font-mono-num rounded border px-2 py-0.5 text-[10px] font-bold tracking-wider uppercase sm:text-[11px]"
              style={{
                backgroundColor: 'rgba(11, 14, 24, 0.88)',
                borderColor: hud.accentCss,
                color: hud.accentCss,
              }}
            >
              {hud.isParallel ? 'PARALLEL' : 'NORMAL'} · {hud.universeCode}
            </span>
            <span className="hud-stroke hidden text-xs font-semibold text-slate-200 sm:inline">
              {hud.universeName}
            </span>
          </div>
        </div>

        {/* Top-Right Compact Utility Buttons */}
        <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            aria-label={muted ? 'Unmute audio (M)' : 'Mute audio (M)'}
            title="Mute / Unmute [M]"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded border border-slate-700/90 bg-[#0b0e18]/90 text-slate-200 transition-colors hover:border-amber-400 hover:text-white"
          >
            {muted ? <VolumeX className="h-4 w-4 text-red-400" /> : <Volume2 className="h-4 w-4" />}
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onRestart();
            }}
            aria-label="Restart run (R)"
            title="Restart [R]"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded border border-slate-700/90 bg-[#0b0e18]/90 text-slate-200 transition-colors hover:border-amber-400 hover:text-white"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onPause();
            }}
            aria-label="Pause game (P)"
            title="Pause [P]"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded border border-slate-700/90 bg-[#0b0e18]/90 text-slate-200 transition-colors hover:border-amber-400 hover:text-white"
          >
            <Pause className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Bottom Row: Cleanly wrapped so nothing clips even at 390px */}
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div className="hud-stroke flex flex-col gap-0.5">
          <div className="flex items-baseline gap-1.5">
            <span className="font-mono-num text-2xl leading-none font-bold text-amber-400 sm:text-4xl">
              {hud.mph}
            </span>
            <span className="text-[11px] font-bold tracking-widest text-slate-300 uppercase sm:text-xs">
              MPH
            </span>
            {hud.combo > 1 && (
              <span className="font-mono-num ml-1 rounded bg-red-600/90 px-1.5 py-0.5 text-[11px] font-bold text-white">
                x{hud.combo}
              </span>
            )}
          </div>
          <div className="font-mono-num flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] font-semibold text-slate-200 sm:text-xs">
            <span>SCORE {hud.score.toLocaleString()}</span>
            <span>RIFTS {hud.riftsCrossed}/{hud.targetRiftsForVictory}</span>
            <span>{hud.distanceMeters}m</span>
          </div>
        </div>

        {/* Ability Key Prompts OR Active On-Screen Touch Display */}
        <div className="pointer-events-auto flex max-w-full flex-col items-end gap-2">
          {showTouchControls && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                tabIndex={-1}
                onPointerDown={() => onTouchSteer(-1)}
                onPointerUp={() => onTouchSteer(0)}
                onPointerCancel={() => onTouchSteer(0)}
                onPointerLeave={() => onTouchSteer(0)}
                aria-label="Steer left"
                className="flex h-11 w-12 cursor-pointer items-center justify-center rounded border border-slate-600 bg-[#0b0e18]/90 text-base font-bold text-white active:border-amber-400"
              >
                ◀
              </button>
              <button
                type="button"
                tabIndex={-1}
                onPointerDown={() => onTouchSteer(1)}
                onPointerUp={() => onTouchSteer(0)}
                onPointerCancel={() => onTouchSteer(0)}
                onPointerLeave={() => onTouchSteer(0)}
                aria-label="Steer right"
                className="flex h-11 w-12 cursor-pointer items-center justify-center rounded border border-slate-600 bg-[#0b0e18]/90 text-base font-bold text-white active:border-amber-400"
              >
                ▶
              </button>
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onTouchJump();
                }}
                className="flex h-11 cursor-pointer items-center justify-center rounded border border-amber-400/80 bg-[#0b0e18]/90 px-3.5 text-xs font-bold tracking-wider text-amber-300 uppercase active:bg-amber-500/20"
              >
                Jump
              </button>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-1.5">
            <button
              type="button"
              tabIndex={-1}
              className="flex cursor-pointer items-center gap-1 rounded border px-2 py-1.5 text-[11px] font-bold tracking-wide uppercase transition-colors sm:px-2.5 sm:text-xs"
              style={{
                backgroundColor: 'rgba(11, 14, 24, 0.9)',
                borderColor: hud.accentCss,
                color: '#F8FAFC',
              }}
              title="Reach Dimensional Portals to shift worlds!"
            >
              <span className="font-mono-num text-[10px]" style={{ color: hud.accentCss }}>
                PORTAL
              </span>
              <span>Gate</span>
            </button>

            <button
              type="button"
              tabIndex={-1}
              onPointerDown={() => onTouchPhase(true)}
              onPointerUp={() => onTouchPhase(false)}
              onPointerCancel={() => onTouchPhase(false)}
              onPointerLeave={() => onTouchPhase(false)}
              className={`flex cursor-pointer items-center gap-1 rounded border px-2 py-1.5 text-[11px] font-bold tracking-wide uppercase transition-colors sm:px-2.5 sm:text-xs ${
                hud.phasing
                  ? 'border-cyan-400 bg-cyan-950/90 text-cyan-200'
                  : 'border-slate-700 bg-[#0b0e18]/90 text-slate-200 hover:border-cyan-400'
              }`}
            >
              {phaseKeyLabel && (
                <span className="font-mono-num text-[10px] text-cyan-400">{phaseKeyLabel}</span>
              )}
              <span>Phase</span>
            </button>

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onTouchLightning();
              }}
              className={`flex cursor-pointer items-center gap-1 rounded border px-2 py-1.5 text-[11px] font-bold tracking-wide uppercase transition-colors sm:px-2.5 sm:text-xs ${
                hud.lightningCooldown <= 0
                  ? 'border-amber-500/80 bg-[#0b0e18]/90 text-amber-300 hover:border-amber-300'
                  : 'border-slate-800 bg-[#0b0e18]/80 text-slate-500'
              }`}
            >
              <Zap className="h-3.5 w-3.5" />
              {boltKeyLabel ? (
                <span className="font-mono-num text-[10px]">{boltKeyLabel}</span>
              ) : (
                <span>Bolt</span>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
