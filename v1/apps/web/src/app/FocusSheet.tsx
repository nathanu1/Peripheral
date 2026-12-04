import { Mic, Plus, X } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { move, reduced } from '../design/motion';
import { addGoals, goalClass, MAX_GOALS } from '../policy/match';
import { canListen, listen } from '../voice/listen';

/**
 * The Focus list: up to eight things to look for. Typed or spoken. "Start" closes the
 * sheet and dims everything that is not on the list.
 */
export function FocusSheet({
  initial,
  classes,
  onStart,
  onClose,
}: {
  initial: string[];
  classes: readonly string[];
  onStart: (goals: string[]) => void;
  onClose: () => void;
}) {
  const [goals, setGoals] = useState(initial);
  const [text, setText] = useState('');
  const [listening, setListening] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const stop = useRef<() => void>(() => undefined);
  const titleId = useId();
  const reduce = useReducedMotion();
  const unknown = goals.filter((goal) => !goalClass(goal, classes));
  const full = goals.length >= MAX_GOALS;

  useEffect(() => {
    input.current?.focus({ preventScroll: true });
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      stop.current();
    };
  }, [onClose]);

  const add = (value: string) => {
    setGoals((current) => addGoals(current, value));
    setText('');
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (text.trim()) add(text);
    else if (goals.length) onStart(goals);
  };
  const toggleMic = () => {
    if (listening) return stop.current();
    setListening(true);
    stop.current = listen(add, () => setListening(false));
  };

  return (
    <div className="absolute inset-0 z-40 flex items-end" data-no-glance>
      <motion.div
        aria-hidden
        className="bg-scrim absolute inset-0"
        initial={{ opacity: 0 }}
        animate={{ opacity: 0.4 }}
        exit={{ opacity: 0 }}
        transition={reduced.transition}
        onClick={onClose}
      />
      <motion.section
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        data-testid="focus-sheet"
        initial={reduce ? { opacity: 0 } : { y: '100%' }}
        animate={reduce ? { opacity: 1 } : { y: 0 }}
        exit={reduce ? { opacity: 0 } : { y: '100%' }}
        transition={reduce ? reduced.transition : move.transition}
        className="bg-glass-solid rounded-t-card relative w-full px-4 pt-4 pb-[calc(env(safe-area-inset-bottom)+1rem)] sm:mx-auto sm:max-w-md"
      >
        <div className="flex items-center justify-between">
          <h2 id={titleId} className="text-label">
            What are you looking for?
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="touch -mr-2 grid place-items-center"
          >
            <X aria-hidden className="size-5" strokeWidth={1.5} />
          </button>
        </div>

        <form onSubmit={submit} className="mt-2 flex gap-2">
          <label className="sr-only" htmlFor={`${titleId}-input`}>
            Add an item
          </label>
          <input
            ref={input}
            id={`${titleId}-input`}
            value={text}
            onChange={(event) => setText(event.target.value)}
            disabled={full}
            placeholder={full ? 'The list is full' : 'Bottle, cup, banana'}
            autoComplete="off"
            autoCapitalize="none"
            enterKeyHint="done"
            className="text-card bg-fill rounded-plate placeholder:text-ink-2 h-(--size-touch) min-w-0 flex-1 px-3"
          />
          {canListen() && (
            <button
              type="button"
              onClick={toggleMic}
              aria-label={listening ? 'Stop listening' : 'Say your list'}
              aria-pressed={listening}
              disabled={full}
              className={`touch rounded-plate grid place-items-center ${listening ? 'bg-ink text-scrim' : 'bg-fill'}`}
            >
              <Mic aria-hidden className="size-5" strokeWidth={1.5} />
            </button>
          )}
          <button
            type="submit"
            aria-label="Add"
            disabled={!text.trim() || full}
            className="touch bg-fill rounded-plate grid place-items-center disabled:opacity-40"
          >
            <Plus aria-hidden className="size-5" strokeWidth={1.5} />
          </button>
        </form>

        {goals.length > 0 && (
          <ul aria-label="Your list" className="mt-3 flex flex-wrap gap-2">
            {goals.map((goal) => {
              const known = goalClass(goal, classes) !== null;
              return (
                <li key={goal}>
                  <button
                    type="button"
                    onClick={() => setGoals((current) => current.filter((g) => g !== goal))}
                    aria-label={`Remove ${goal}`}
                    className="text-card bg-fill rounded-control flex h-(--size-touch) items-center gap-2 pr-3 pl-4"
                  >
                    {!known && (
                      <span aria-hidden className="text-unsure">
                        ~
                      </span>
                    )}
                    <span>{goal}</span>
                    <X aria-hidden className="text-ink-2 size-4" strokeWidth={1.5} />
                  </button>
                </li>
              );
            })}
          </ul>
        )}

        <p className="text-fact text-ink-2 mt-3 min-h-10" role="status">
          {unknown.length > 0
            ? `~ Peripheral can’t recognize ${unknown.join(', ')} yet. It knows about 80 everyday objects for now.`
            : `Up to ${MAX_GOALS} items. Everything else on screen will dim.`}
        </p>

        <button
          type="button"
          onClick={() => onStart(goals)}
          disabled={goals.length === 0}
          className="touch text-label bg-ink text-scrim rounded-control mt-2 w-full disabled:opacity-40"
        >
          Start
        </button>
      </motion.section>
    </div>
  );
}
