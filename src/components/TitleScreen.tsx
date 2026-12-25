import { useState } from 'react';
import { BookOpen, Cpu, Gamepad2, Keyboard, Play, ScrollText, Smartphone, X } from 'lucide-react';
import type { ControlScheme } from '../game/types';

interface TitleScreenProps {
  controlScheme: ControlScheme;
  bestScore: number;
  onSelectControlScheme: (scheme: ControlScheme) => void;
  onStartRun: () => void;
}

const CONTROL_OPTIONS: {
  id: ControlScheme;
  label: string;
  Icon: typeof Keyboard;
}[] = [
  { id: 'keyboard', label: 'Keyboard', Icon: Keyboard },
  { id: 'gamepad', label: 'Gamepad', Icon: Gamepad2 },
  { id: 'touch', label: 'Touch', Icon: Smartphone },
];

export function TitleScreen({
  controlScheme,
  bestScore,
  onSelectControlScheme,
  onStartRun,
}: TitleScreenProps) {
  const [activeModal, setActiveModal] = useState<'none' | 'reference' | 'ue5' | 'story'>('none');

  const hintText =
    controlScheme === 'gamepad'
      ? 'Left Stick Steer  ·  A Jump  ·  LT Phase  ·  X / RT Lightning  ·  Cross Dimensional Portals to Shift Worlds'
      : controlScheme === 'touch'
        ? 'On-Screen Touch Display Active  ·  Tap Steer Arrows, Jump, Phase & Bolt'
        : 'WASD Steer  ·  Space Double-Jump  ·  Shift Phase  ·  F / Click Lightning  ·  Cross Dimensional Portals to Shift Worlds';

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-5 sm:p-8 md:p-10">
      {/* Subtle left-third radial scrim so typography stays crisp without blurring the WebGL canvas */}
      <div
        className="pointer-events-none fixed inset-y-0 left-0 w-full max-w-2xl"
        style={{
          background:
            'linear-gradient(90deg, rgba(7,10,18,0.88) 0%, rgba(7,10,18,0.6) 62%, rgba(7,10,18,0) 100%)',
        }}
      />

      {/* Left-third negative-space Title Lockup — keeps 3D Flash unobstructed on right/center */}
      <div className="pointer-events-auto relative z-10 my-auto flex max-w-md flex-col gap-4">
        <div className="flex items-center gap-3.5">
          <svg
            width="44"
            height="44"
            viewBox="0 0 64 64"
            aria-hidden="true"
            className="shrink-0 drop-shadow-[0_4px_14px_rgba(245,158,11,0.45)]"
          >
            <circle cx="32" cy="32" r="29" fill="#F8FAFC" stroke="#EAB308" strokeWidth="4" />
            <path
              d="M36 9 L19 35 H31 L25 55 L46 28 H34 Z"
              fill="#FACC15"
              stroke="#B45309"
              strokeWidth="2"
              strokeLinejoin="round"
            />
          </svg>
          <div>
            <div className="font-mono-num text-[11px] font-bold tracking-[0.26em] text-amber-400 uppercase">
              UE5 Cinematic Story Mode
            </div>
            <h1 className="font-display hud-stroke text-3xl leading-[0.95] font-bold tracking-tight text-slate-50 uppercase sm:text-5xl">
              The Flash
              <span className="block text-xl font-semibold tracking-wider text-amber-400 sm:text-2xl">
                Parallel Universes
              </span>
            </h1>
          </div>
        </div>

        <p className="hud-stroke max-w-sm text-sm leading-relaxed text-slate-200">
          Begin your journey in Central City. After the fateful midnight lightning strike, you must master your speed force connection and traverse dimensional rifts.
        </p>

        {bestScore > 0 && (
          <div className="font-mono-num text-xs font-semibold tracking-wider text-amber-400 uppercase">
            Multiverse Best Score: {bestScore.toLocaleString()}
          </div>
        )}

        {/* Input / Control Scheme Selector */}
        <div className="flex flex-col gap-1.5">
          <div className="text-xs font-semibold tracking-wider text-slate-300 uppercase">
            Input Controls
          </div>
          <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Control scheme">
            {CONTROL_OPTIONS.map(({ id, label, Icon }) => {
              const active = controlScheme === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => onSelectControlScheme(id)}
                  className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-md border px-2.5 py-2 text-xs font-semibold transition-colors ${
                    active
                      ? 'border-cyan-400 bg-[#102033]/95 text-white'
                      : 'border-slate-700/80 bg-[#0b0e18]/85 text-slate-300 hover:border-slate-500 hover:text-white'
                  }`}
                >
                  <Icon className={`h-3.5 w-3.5 ${active ? 'text-cyan-300' : 'text-slate-400'}`} />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Primary CTA + Secondary Story & Reference Modals */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="button"
            data-start="true"
            onClick={onStartRun}
            className="font-display inline-flex cursor-pointer items-center gap-2 rounded-md border border-amber-300/70 bg-gradient-to-r from-red-600 to-amber-500 px-6 py-3 text-sm font-bold tracking-wider text-white uppercase shadow-[0_6px_24px_rgba(220,38,38,0.4)] transition-transform hover:scale-[1.02] active:scale-[0.98]"
          >
            <Play className="h-4 w-4 fill-current" />
            Begin Story
          </button>

          <button
            type="button"
            onClick={() => setActiveModal('story')}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-slate-600/80 bg-[#0b0e18]/90 px-3 py-3 text-xs font-semibold tracking-wide text-slate-200 uppercase transition-colors hover:border-amber-400/70 hover:text-white"
          >
            <ScrollText className="h-4 w-4 text-amber-400" />
            Story Brief
          </button>

          <button
            type="button"
            onClick={() => setActiveModal('reference')}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-slate-600/80 bg-[#0b0e18]/90 px-3 py-3 text-xs font-semibold tracking-wide text-slate-200 uppercase transition-colors hover:border-amber-400/70 hover:text-white"
          >
            <BookOpen className="h-4 w-4 text-amber-400" />
            Art Ref
          </button>

          <button
            type="button"
            onClick={() => setActiveModal('ue5')}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-slate-600/80 bg-[#0b0e18]/90 px-3 py-3 text-xs font-semibold tracking-wide text-slate-200 uppercase transition-colors hover:border-cyan-400/70 hover:text-white"
          >
            <Cpu className="h-4 w-4 text-cyan-400" />
            UE5 Specs
          </button>
        </div>
      </div>

      {/* Bottom single-line control hint */}
      <div className="hud-stroke relative z-10 text-center text-xs font-medium tracking-wide text-slate-300 md:text-left">
        {hintText}
      </div>

      {/* Story Mode Modal */}
      {activeModal === 'story' && (
        <div className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-black/80 p-4">
          <div className="relative flex max-h-[90vh] w-full max-w-2xl flex-col gap-4 overflow-y-auto rounded-lg border border-amber-500/40 bg-[#0b0e18] p-6 text-slate-100 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <div className="font-mono-num text-[11px] font-bold tracking-[0.2em] text-amber-400 uppercase">
                  Multiverse Campaign Briefing
                </div>
                <h2 className="font-display text-xl font-bold tracking-wide text-white uppercase">
                  Story Mode: Central City Origin
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setActiveModal('none')}
                className="cursor-pointer rounded border border-slate-700 p-1.5 text-slate-300 hover:border-slate-500 hover:text-white"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex flex-col gap-3 text-xs leading-relaxed text-slate-300">
              <div className="rounded border border-slate-800 bg-[#111728] p-3.5">
                <div className="mb-1 font-semibold text-amber-400 uppercase">Act I: Home & The Midnight Lightning</div>
                <p>
                  You begin your story at home in Central City. A sudden thunderstorm and a fateful midnight lightning strike imbues Tait with tachyon speed force energy.
                </p>
              </div>
              <div className="rounded border border-slate-800 bg-[#111728] p-3.5">
                <div className="mb-1 font-semibold text-cyan-400 uppercase">Act II: Crossing Dimensional Rifts</div>
                <p>
                  Sprint across Earth-1, Earth-2 (Velocity Spire), and Earth-3 (Antimatter Rift). Cross physical portal gates to shift realities and dynamically reshape platforms in mid-air.
                </p>
              </div>
              <div className="rounded border border-slate-800 bg-[#111728] p-3.5">
                <div className="mb-1 font-semibold text-red-400 uppercase">Act III: Stabilize the Multiverse</div>
                <p>
                  Defeat the Rift Guardian boss and cross 5 rift gates to restore timeline stability and complete your origin story!
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Art Reference Modal */}
      {activeModal === 'reference' && (
        <div className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-black/75 p-4">
          <div className="relative flex max-h-[90vh] w-full max-w-4xl flex-col gap-4 overflow-y-auto rounded-lg border border-slate-700 bg-[#0b0e18] p-6 text-slate-100 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h2 className="font-display text-lg font-bold tracking-wide text-amber-400 uppercase">
                  8-Angle Character Turnaround Reference
                </h2>
                <p className="text-xs text-slate-400">
                  Sculpted 3D suit proportions, white/gold 3-segment chest crest, V-belt, forearm cuffs, and winged gold boots.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveModal('none')}
                className="cursor-pointer rounded border border-slate-700 p-1.5 text-slate-300 hover:border-slate-500 hover:text-white"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <img
              src="/assets/aistudio/Gemini_Generated_Image_f17fc702.jpeg"
              alt="The Flash 8-angle turnaround modeling reference sheet"
              className="w-full rounded border border-slate-800 object-contain"
            />
          </div>
        </div>
      )}

      {/* UE5 Dual-World Architecture Modal */}
      {activeModal === 'ue5' && (
        <div className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-black/75 p-4">
          <div className="relative flex max-h-[90vh] w-full max-w-3xl flex-col gap-4 overflow-y-auto rounded-lg border border-slate-700 bg-[#0b0e18] p-6 text-slate-100 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h2 className="font-display text-lg font-bold tracking-wide text-cyan-400 uppercase">
                  Unreal Engine 5 Controller & Dual-World System
                </h2>
                <p className="text-xs text-slate-400">
                  Foundational C++ / Level Blueprint architecture mirrored by the live 3D simulation.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveModal('none')}
                className="cursor-pointer rounded border border-slate-700 p-1.5 text-slate-300 hover:border-slate-500 hover:text-white"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid gap-3 text-xs leading-relaxed text-slate-300 sm:grid-cols-2">
              <div className="rounded border border-slate-800 bg-[#111728] p-3.5">
                <div className="mb-1.5 font-semibold text-amber-400 uppercase">
                  1. Player Controller & Platforming Physics
                </div>
                <p>
                  <code className="text-slate-100">AFlashPlayerController</code> binds Enhanced Input (<code className="text-slate-100">IA_Move</code>, <code className="text-slate-100">IA_Jump</code>, <code className="text-slate-100">IA_Phase</code>, <code className="text-slate-100">IA_ToggleUniverse</code>). <code className="text-slate-100">UCharacterMovementComponent</code> uses high <code className="text-slate-100">MaxWalkSpeed</code>, <code className="text-slate-100">AirControl=0.85</code>, coyote timer (<code className="text-slate-100">0.11s</code>), jump buffer (<code className="text-slate-100">0.12s</code>), and variable jump cut.
                </p>
              </div>

              <div className="rounded border border-slate-800 bg-[#111728] p-3.5">
                <div className="mb-1.5 font-semibold text-amber-400 uppercase">
                  2. Speedster Camera Setup
                </div>
                <p>
                  <code className="text-slate-100">USpringArmComponent</code> (<code className="text-slate-100">bEnableCameraLag=true</code>, <code className="text-slate-100">CameraLagSpeed=11</code>) feeds a <code className="text-slate-100">UCameraComponent</code> whose <code className="text-slate-100">FieldOfView</code> interpolates from <code className="text-slate-100">58°</code> to <code className="text-slate-100">76°</code> via speed curve + <code className="text-slate-100">UCameraShakeBase</code> trauma bursts.
                </p>
              </div>

              <div className="rounded border border-slate-800 bg-[#111728] p-3.5">
                <div className="mb-1.5 font-semibold text-cyan-400 uppercase">
                  3. Dual-World Rendering (MPC + Lighting)
                </div>
                <p>
                  <code className="text-slate-100">UUniverseSubsystem</code> updates <code className="text-slate-100">MPC_UniverseState</code> scalar blend (<code className="text-slate-100">0=Normal</code>, <code className="text-slate-100">1=Parallel</code>) and swaps <code className="text-slate-100">DirectionalLight</code>, <code className="text-slate-100">ExponentialHeightFog</code>, and material instances in a single frame.
                </p>
              </div>

              <div className="rounded border border-slate-800 bg-[#111728] p-3.5">
                <div className="mb-1.5 font-semibold text-cyan-400 uppercase">
                  4. Dynamic Collision & Level Blueprint
                </div>
                <p>
                  <code className="text-slate-100">BP_DualWorldActor</code> assigns custom channels (<code className="text-slate-100">ECC_NormalWorld</code>, <code className="text-slate-100">ECC_ParallelWorld</code>). On <code className="text-slate-100">OnUniverseShifted</code>, solid actors enable <code className="text-slate-100">BlockAllDynamic</code> + opaque materials while inactive actors switch to <code className="text-slate-100">NoCollision</code> + ghost hologram material.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
