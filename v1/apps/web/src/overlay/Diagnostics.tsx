import { useEffect, useState } from 'react';
import { bench, rate } from '../store/bench';
import { useRecognition } from '../store/recognition';
import { useTracks } from '../store/tracks';

/** Live numbers for testing: model, backend, inference time, rates, tracks. */
export function Diagnostics() {
  const [, refresh] = useState(0);
  useEffect(() => {
    const timer = window.setInterval(() => refresh((n) => n + 1), 500);
    return () => window.clearInterval(timer);
  }, []);
  const { model, backend, phase, loadMs } = useRecognition.getState();
  const { tracks, frame } = useTracks.getState();
  const rows = [
    `${model || 'no model'} · ${backend || phase}${loadMs ? ` · loaded in ${(loadMs / 1000).toFixed(1)} s` : ''}`,
    `inference ${bench.inference.percentile(50).toFixed(0)} ms p50 · ${bench.inference.percentile(95).toFixed(0)} ms p95`,
    `detection ${rate(bench.detectionGap.percentile(50)).toFixed(1)} Hz · overlay ${rate(bench.overlayGap.percentile(50)).toFixed(0)} fps`,
    `tracks ${tracks.filter((t) => t.confirmed).length} · frame ${frame.w}×${frame.h}`,
  ];
  return (
    <div
      data-testid="diagnostics"
      className="bg-plate rounded-plate text-min pointer-events-none absolute top-[calc(max(env(safe-area-inset-top),0.25rem)+3rem)] left-2 z-20 px-2 py-1 tabular-nums"
    >
      {rows.map((row) => (
        <p key={row}>{row}</p>
      ))}
    </div>
  );
}
