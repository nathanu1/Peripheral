import gsap from 'gsap';
import { AnimatePresence } from 'motion/react';
import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import { focusDim } from '../design/motion';
import { prefersReducedMotion } from '../design/useMotionPreset';
import { selectFocus, MAX_LABELS } from '../policy/focus';
import { isPerson, labelText, type LabelText } from '../policy/labels';
import { bench } from '../store/bench';
import { useRecognition } from '../store/recognition';
import { focusOn, interactionOf, policy, setResolver, usePolicy } from '../store/policy';
import { useSettings } from '../store/settings';
import { useTracks } from '../store/tracks';
import { cue } from '../voice/feedback';
import { ArmedRing } from './ArmedRing';
import { createDimRenderer, type DimRenderer } from './dim-shader';
import { boxToRect, hitTest, inflate, type Rect } from './geometry';
import { Label, Leader, Outline } from './Label';
import { MissNote } from './MissNote';
import { scene } from './scene';

/** Detector classes, for matching goals. Kept here so the overlay never imports perception. */
export interface OverlayProps {
  classes: readonly string[];
  /** Clearance between a label and its object, in px. 24 on a phone; larger on glasses. */
  gap?: number;
  /** Glasses view: the picture is not a touch surface, so presses on it do nothing. */
  inert?: boolean;
}

const FOLLOW_MS = 90; // how quickly a drawn box eases to its tracked position
const MOVE_OMEGA = 14; // critically damped spring matching the 0.4 s `move` preset
const CANCEL_PX = 12;
const SWIPE_PX = 48;
const SHOWN = ['revealing', 'focused', 'lowConfidence'];

export function Overlay({ classes, gap = 24, inert = false }: OverlayProps) {
  const root = useRef<HTMLDivElement>(null);
  const dimCanvas = useRef<HTMLCanvasElement>(null);
  const debugCanvas = useRef<HTMLCanvasElement>(null);
  const press = useRef<{ x: number; y: number; id: number } | null>(null);
  const [view, setView] = useState({ w: 0, h: 0 });

  const interaction = usePolicy(interactionOf);
  const point = usePolicy((s) => s.context.point);
  const glanceId = usePolicy((s) => s.context.trackId);
  const glanceLabel = usePolicy((s) => s.context.label);
  const lowConfidence = usePolicy((s) => s.context.lowConfidence);
  const missReason = usePolicy((s) => s.context.missReason);
  const goals = usePolicy((s) => s.context.goals);
  const focus = usePolicy(focusOn);
  const tracks = useTracks((s) => s.tracks);
  const diagnostics = useSettings((s) => s.diagnostics);

  // ---- What to show -------------------------------------------------------------------
  const previous = useRef<number[]>([]);
  const selection = useMemo(() => {
    const next = focus ? selectFocus(tracks, goals, classes, previous.current) : null;
    previous.current = next?.labelled ?? [];
    return next;
  }, [focus, tracks, goals, classes]);
  const keepIds = useRef<number[]>([]);
  keepIds.current = selection?.keep ?? [];

  const glanceShown = glanceId !== null && SHOWN.includes(interaction);
  // Label text is fixed when the label first appears, so it never changes while being read.
  const texts = useRef(new Map<number, LabelText>());
  const labels = useMemo(() => {
    const list: { id: number; relevant: boolean }[] = [];
    if (glanceShown) list.push({ id: glanceId, relevant: false });
    for (const id of selection?.labelled ?? []) {
      if (list.length >= MAX_LABELS) break;
      if (id !== glanceId || !glanceShown) list.push({ id, relevant: true });
    }
    const live = new Set(list.map((l) => l.id));
    for (const id of texts.current.keys()) if (!live.has(id)) texts.current.delete(id);
    for (const { id, relevant } of list) {
      if (texts.current.has(id)) continue;
      const track = tracks.find((t) => t.id === id);
      if (!relevant && glanceLabel) {
        texts.current.set(id, labelText(glanceLabel, lowConfidence ? 0 : 1));
      } else if (track) {
        texts.current.set(id, labelText(track.label, track.score));
      }
    }
    return list.filter((l) => texts.current.has(l.id));
    // Track changes must not rebuild label text; only the set of labels matters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [glanceShown, glanceId, glanceLabel, lowConfidence, selection?.labelled.join(',')]);

  const outlines = useMemo(() => {
    const list: { id: number; tone: 'relevant' | 'brief' }[] = [];
    for (const id of [...(selection?.labelled ?? []), ...(selection?.outlined ?? [])]) {
      list.push({ id, tone: 'relevant' });
    }
    if (glanceShown && !list.some((o) => o.id === glanceId))
      list.push({ id: glanceId, tone: 'brief' });
    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [glanceShown, glanceId, selection?.labelled.join(','), selection?.outlined.join(',')]);

  // ---- Wiring --------------------------------------------------------------------------
  useEffect(() => {
    const node = root.current!;
    const observer = new ResizeObserver(() =>
      setView({ w: node.clientWidth, h: node.clientHeight }),
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    setResolver((at) => {
      const { phase } = useRecognition.getState();
      if (phase === 'failed') return { kind: 'failed' };
      if (phase !== 'ready') return { kind: 'notReady' };
      const candidates = useTracks
        .getState()
        .tracks.filter((t) => t.confirmed && !isPerson(t.label) && scene.rects.has(t.id))
        .map((t) => ({ id: t.id, label: t.label, rect: scene.rects.get(t.id)! }));
      const hit = hitTest(at, candidates);
      if (!hit) return { kind: 'miss' };
      const track = useTracks.getState().tracks.find((t) => t.id === hit.id)!;
      return { kind: 'hit', trackId: track.id, label: track.label, score: track.score };
    });
    return () => setResolver(() => ({ kind: 'miss' }));
  }, []);

  // Sound and haptic cues follow the policy, not the pointer.
  const wasShown = useRef(false);
  useEffect(() => {
    if (glanceShown && !wasShown.current) cue('reveal');
    if (!glanceShown && wasShown.current) cue('dismiss');
    wasShown.current = glanceShown;
  }, [glanceShown]);

  // The Focus dim: a GSAP timeline on the shader's uniforms. Motion never touches these.
  useEffect(() => {
    const dim = scene.dim;
    gsap.killTweensOf(dim);
    if (!focus) {
      gsap.to(dim, {
        amount: 0,
        duration: prefersReducedMotion() ? 0.15 : 0.3,
        ease: 'power1.out',
      });
    } else if (prefersReducedMotion()) {
      dim.sweep = 1.3;
      gsap.to(dim, { amount: focusDim.to, duration: 0.15, ease: 'none' });
    } else {
      dim.sweep = 0;
      gsap
        .timeline()
        .to(dim, { amount: focusDim.to, duration: focusDim.duration, ease: focusDim.ease }, 0)
        .to(dim, { sweep: 1.3, duration: focusDim.duration, ease: focusDim.ease }, 0);
    }
    return () => {
      gsap.killTweensOf(dim);
    };
  }, [focus]);

  // ---- The frame loop: the only place positions are written ------------------------------
  useEffect(() => {
    const node = root.current!;
    let renderer: DimRenderer | null = dimCanvas.current
      ? createDimRenderer(dimCanvas.current)
      : null;
    let frame = 0;
    let last = performance.now();

    const loop = (now: number) => {
      frame = requestAnimationFrame(loop);
      const dt = Math.min(now - last, 100);
      last = now;
      bench.overlayGap.push(dt);
      const size = { w: node.clientWidth, h: node.clientHeight };
      const state = useTracks.getState();
      const follow = prefersReducedMotion() ? 1 : 1 - Math.exp(-dt / FOLLOW_MS);

      // 1. Where is every object on screen right now?
      const live = new Set<number>();
      if (state.frame.w && size.w) {
        for (const track of state.tracks) {
          if (!track.confirmed) continue;
          live.add(track.id);
          const target = boxToRect(track.box, state.frame, size);
          const current = scene.rects.get(track.id);
          scene.rects.set(
            track.id,
            current
              ? {
                  x: current.x + (target.x - current.x) * follow,
                  y: current.y + (target.y - current.y) * follow,
                  w: current.w + (target.w - current.w) * follow,
                  h: current.h + (target.h - current.h) * follow,
                }
              : target,
          );
        }
      }
      for (const id of scene.rects.keys()) if (!live.has(id)) scene.rects.delete(id);

      // 2. A label whose object is gone must go too.
      const snapshot = policy.getSnapshot();
      const shownId = snapshot.context.trackId;
      if (
        shownId !== null &&
        SHOWN.includes(interactionOf(snapshot)) &&
        !state.tracks.some((t) => t.id === shownId)
      ) {
        policy.send({ type: 'TRACK_LOST' });
      }

      // 3. Labels: beside their object, clear of every other object and label.
      const bounds: Rect = { x: 8, y: 56, w: size.w - 16, h: size.h - 56 - 104 };
      const placed: Rect[] = [];
      for (const [id, handle] of scene.labels) {
        const object = scene.rects.get(id);
        if (!object) continue; // keep the last position while the label fades out
        const obstacles = [...placed];
        for (const [other, rect] of scene.rects) if (other !== id) obstacles.push(rect);
        const labelSize = { w: handle.el.offsetWidth, h: handle.el.offsetHeight };
        const { placement, moved } = handle.placer.update(
          { object, size: labelSize, obstacles, bounds, gap },
          now,
        );
        if (moved && handle.last && !prefersReducedMotion()) {
          handle.residual = {
            x: handle.last.x - placement.rect.x,
            y: handle.last.y - placement.rect.y,
            since: now,
          };
        }
        let { x, y } = placement.rect;
        if (handle.residual) {
          const t = (now - handle.residual.since) / 1000;
          const decay = (1 + MOVE_OMEGA * t) * Math.exp(-MOVE_OMEGA * t);
          if (decay < 0.002) handle.residual = null;
          else {
            x += handle.residual.x * decay;
            y += handle.residual.y * decay;
          }
        }
        handle.last = { x: placement.rect.x, y: placement.rect.y };
        handle.el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
        placed.push({ x, y, w: labelSize.w, h: labelSize.h });

        const leader = scene.leaders.get(id);
        if (leader) {
          const dx = x - placement.rect.x;
          const dy = y - placement.rect.y;
          const line = leader.firstElementChild as SVGLineElement;
          const dot = leader.lastElementChild as SVGCircleElement;
          line.setAttribute('x1', placement.anchor.x.toFixed(1));
          line.setAttribute('y1', placement.anchor.y.toFixed(1));
          line.setAttribute('x2', (placement.attach.x + dx).toFixed(1));
          line.setAttribute('y2', (placement.attach.y + dy).toFixed(1));
          dot.setAttribute('cx', placement.anchor.x.toFixed(1));
          dot.setAttribute('cy', placement.anchor.y.toFixed(1));
        }
      }

      // 4. Outlines hug their objects.
      for (const [id, el] of scene.outlines) {
        const object = scene.rects.get(id);
        if (!object) continue;
        const r = inflate(object, 6);
        el.style.transform = `translate3d(${r.x.toFixed(1)}px, ${r.y.toFixed(1)}px, 0)`;
        el.style.width = `${r.w.toFixed(1)}px`;
        el.style.height = `${r.h.toFixed(1)}px`;
      }

      // 5. The dim spares every match and every person.
      if (renderer) {
        const keep: Rect[] = [];
        for (const id of keepIds.current) {
          const rect = scene.rects.get(id);
          if (rect) keep.push(inflate(rect, 10));
        }
        renderer.draw(size, keep, scene.dim.amount, scene.dim.sweep);
      }

      // 6. Diagnostics: every detection, drawn plainly.
      const debug = debugCanvas.current;
      if (debug) {
        const ratio = Math.min(window.devicePixelRatio || 1, 2);
        if (debug.width !== size.w * ratio || debug.height !== size.h * ratio) {
          debug.width = size.w * ratio;
          debug.height = size.h * ratio;
        }
        const context = debug.getContext('2d')!;
        context.setTransform(ratio, 0, 0, ratio, 0, 0);
        context.clearRect(0, 0, size.w, size.h);
        context.font = '600 11px system-ui, sans-serif';
        context.lineWidth = 1;
        for (const track of state.tracks) {
          const rect = scene.rects.get(track.id);
          if (!rect) continue;
          context.strokeStyle = 'rgb(235 235 245 / 0.62)';
          context.strokeRect(rect.x, rect.y, rect.w, rect.h);
          const tag = `${track.id} ${track.label} ${track.score.toFixed(2)}`;
          context.fillStyle = 'rgb(18 18 20 / 0.85)';
          context.fillRect(rect.x, rect.y - 14, context.measureText(tag).width + 8, 14);
          context.fillStyle = '#fff';
          context.fillText(tag, rect.x + 4, rect.y - 3);
        }
      }
    };
    frame = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(frame);
      renderer?.dispose();
      renderer = null;
      scene.rects.clear();
    };
  }, [gap, diagnostics]);

  // ---- Gestures: press-and-hold or tap. Hover and gaze are never wired to anything. -------
  const local = (event: PointerEvent) => {
    const box = root.current!.getBoundingClientRect();
    return { x: event.clientX - box.left, y: event.clientY - box.top };
  };
  const onPointerDown = (event: PointerEvent) => {
    if (inert || !event.isPrimary || event.button !== 0) return;
    if ((event.target as Element).closest('[data-no-glance]')) return;
    const at = local(event);
    press.current = { ...at, id: event.pointerId };
    root.current!.setPointerCapture(event.pointerId);
    policy.send({ type: 'PRESS', point: at });
  };
  const onPointerMove = (event: PointerEvent) => {
    const start = press.current;
    if (!start || start.id !== event.pointerId) return;
    const at = local(event);
    const dx = at.x - start.x;
    const dy = at.y - start.y;
    if (dy > SWIPE_PX && dy > Math.abs(dx) * 1.5) {
      press.current = null;
      policy.send({ type: 'CANCEL' });
      policy.send({ type: 'SWIPE_DOWN' });
    } else if (Math.hypot(dx, dy) > CANCEL_PX && interactionOf(policy.getSnapshot()) === 'armed') {
      // A drag is not a press. Keep watching in case it becomes a swipe down.
      policy.send({ type: 'CANCEL' });
    }
  };
  const onPointerUp = (event: PointerEvent) => {
    if (press.current?.id !== event.pointerId) return;
    press.current = null;
    policy.send({ type: 'RELEASE' });
  };
  const onPointerCancel = () => {
    press.current = null;
    policy.send({ type: 'CANCEL' });
  };

  const announcement = glanceShown ? texts.current.get(glanceId)?.text : undefined;

  return (
    <div
      ref={root}
      data-testid="overlay"
      className="absolute inset-0 z-10 touch-none overflow-hidden"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      onContextMenu={(event) => event.preventDefault()}
    >
      <canvas
        ref={dimCanvas}
        data-testid="dim"
        aria-hidden
        className="pointer-events-none absolute inset-0 size-full"
      />
      {diagnostics && (
        <canvas
          ref={debugCanvas}
          aria-hidden
          className="pointer-events-none absolute inset-0 size-full"
        />
      )}
      <AnimatePresence>
        {outlines.map(({ id, tone }) => (
          <Outline key={`${tone}-${id}`} id={id} tone={tone} />
        ))}
      </AnimatePresence>
      <svg aria-hidden className="pointer-events-none absolute inset-0 size-full">
        <AnimatePresence>
          {labels.map(({ id }) => (
            <Leader key={id} id={id} />
          ))}
        </AnimatePresence>
      </svg>
      <AnimatePresence>
        {labels.map(({ id, relevant }) => {
          const text = texts.current.get(id)!;
          return (
            <Label
              key={id}
              id={id}
              text={text.text}
              unsure={text.unsure}
              relevant={relevant}
              onInteract={relevant ? undefined : () => policy.send({ type: 'INTERACT' })}
            />
          );
        })}
      </AnimatePresence>
      <AnimatePresence>
        {interaction === 'armed' && point && <ArmedRing key="ring" x={point.x} y={point.y} />}
        {interaction === 'missed' && point && missReason && (
          <MissNote key="miss" reason={missReason} x={point.x} y={point.y} view={view} />
        )}
      </AnimatePresence>
      <p className="sr-only" role="status" aria-live="polite">
        {announcement}
      </p>
    </div>
  );
}
