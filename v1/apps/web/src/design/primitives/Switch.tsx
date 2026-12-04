/** An on/off switch. State is carried by position and aria-checked, not by color alone. */
export function Switch({
  checked,
  onChange,
  labelledBy,
  describedBy,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  labelledBy: string;
  describedBy?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      onClick={() => onChange(!checked)}
      className="touch group grid shrink-0 place-items-center"
    >
      <span
        className={`rounded-control flex h-8 w-13 items-center border-2 px-0.5 ${
          checked ? 'border-ink bg-ink justify-end' : 'border-ink-2 bg-fill justify-start'
        }`}
      >
        <span className={`size-6 rounded-full ${checked ? 'bg-scrim' : 'bg-ink'}`} />
      </span>
    </button>
  );
}
