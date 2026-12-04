import { ChevronLeft } from 'lucide-react';
import { useId, type ReactNode } from 'react';
import { Link } from '../design/primitives/Link';
import { Switch } from '../design/primitives/Switch';
import { useSettings, type DetectorChoice, type Verbosity } from '../store/settings';

function Section({ title, children }: { title: string; children: ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="mt-8">
      <h2 id={id} className="text-fact text-ink-2 px-4">
        {title}
      </h2>
      <div className="bg-glass-solid rounded-card divide-fill mt-2 divide-y">{children}</div>
    </section>
  );
}

function ToggleRow({
  label,
  note,
  checked,
  onChange,
}: {
  label: string;
  note?: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  const id = useId();
  return (
    <div className="flex items-center justify-between gap-4 px-4 py-2">
      <div>
        <p id={id} className="text-card">
          {label}
        </p>
        {note && (
          <p id={`${id}-note`} className="text-fact text-ink-2">
            {note}
          </p>
        )}
      </div>
      <Switch
        checked={checked}
        onChange={onChange}
        labelledBy={id}
        describedBy={note ? `${id}-note` : undefined}
      />
    </div>
  );
}

function ChoiceRow<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (next: T) => void;
}) {
  const id = useId();
  return (
    <div className="flex items-center justify-between gap-4 px-4 py-2">
      <label htmlFor={id} className="text-card">
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value as T)}
        className="touch text-card bg-fill rounded-plate px-3"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}

export default function SettingsRoute() {
  const s = useSettings();
  const thresholdId = useId();
  return (
    <main className="mx-auto h-full max-w-xl overflow-y-auto px-4 pt-[max(env(safe-area-inset-top),1rem)] pb-12">
      <header className="flex items-center gap-2">
        <Link href="/" aria-label="Back to the camera" className="touch grid place-items-center">
          <ChevronLeft aria-hidden className="size-6" strokeWidth={1.5} />
        </Link>
        <h1 className="text-label">Settings</h1>
      </header>

      <Section title="Voice">
        <ToggleRow
          label="Voice mode"
          note="Answers are spoken, and kept short."
          checked={s.voiceMode}
          onChange={(voiceMode) => s.set({ voiceMode })}
        />
        <ChoiceRow<Verbosity>
          label="Answers"
          value={s.verbosity}
          options={[
            { value: 'short', label: 'Short' },
            { value: 'detailed', label: 'Detailed' },
          ]}
          onChange={(verbosity) => s.set({ verbosity })}
        />
      </Section>

      <Section title="Feedback">
        <ToggleRow label="Sounds" checked={s.sounds} onChange={(sounds) => s.set({ sounds })} />
        <ToggleRow
          label="Haptics"
          note="Android only. iPhone browsers can’t vibrate."
          checked={s.haptics}
          onChange={(haptics) => s.set({ haptics })}
        />
      </Section>

      <Section title="Recognition">
        <div className="px-4 py-2">
          <div className="flex items-center justify-between gap-4">
            <label htmlFor={thresholdId} className="text-card">
              Focus match strictness
            </label>
            <output htmlFor={thresholdId} className="text-fact text-ink-2 tabular-nums">
              {s.matchThreshold.toFixed(2)}
            </output>
          </div>
          <input
            id={thresholdId}
            type="range"
            min={0.1}
            max={0.5}
            step={0.01}
            value={s.matchThreshold}
            onChange={(event) => s.set({ matchThreshold: Number(event.target.value) })}
            className="accent-ink h-(--size-touch) w-full"
          />
        </div>
        <ChoiceRow<DetectorChoice>
          label="Detector"
          value={s.detector}
          options={[
            { value: 'yolo26n', label: 'YOLO26n (recommended)' },
            { value: 'dfine-n', label: 'D-FINE nano' },
          ]}
          onChange={(detector) => s.set({ detector })}
        />
      </Section>

      <Section title="Display">
        <ToggleRow
          label="Glasses view"
          note="A small display in the middle of the view, driven by a tap and a D-pad instead of touch."
          checked={s.glassesPreview}
          onChange={(glassesPreview) => s.set({ glassesPreview })}
        />
      </Section>

      <Section title="Testing">
        <ToggleRow
          label="Diagnostics"
          note="Shows every detection and live timings. You can also long-press the green dot."
          checked={s.diagnostics}
          onChange={(diagnostics) => s.set({ diagnostics })}
        />
      </Section>

      <Section title="Privacy">
        <div className="text-card space-y-2 px-4 py-3">
          <p>Everything is recognized on this device. Nothing is recorded.</p>
          <p>
            The only thing kept is what you choose to remember: a Moment, with a small picture of
            that one object. Moments stay on this device and you can delete them at any time. If a
            person is in the shot, no picture is kept.
          </p>
          <p>The recognition model is downloaded once, checked, and then kept on this device.</p>
          <p>
            One thing can leave the device: when you tap a label to ask about it, a small crop of
            that object is sent to get an answer. A Cloud badge shows whenever that happens.
          </p>
          <p>Peripheral never identifies people or faces.</p>
          <p>The green dot means the camera is on. Tap it to pause everything.</p>
        </div>
      </Section>
    </main>
  );
}
