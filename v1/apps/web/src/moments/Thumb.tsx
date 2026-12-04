import { Box } from 'lucide-react';
import type { Moment } from './types';
import { useObjectUrl } from './useObjectUrl';

/** The Moment's picture, or a plain glyph when none was kept (a person was in the shot). */
export function Thumb({ moment, className = 'size-14' }: { moment: Moment; className?: string }) {
  const url = useObjectUrl(moment.image);
  return url ? (
    <img src={url} alt="" className={`${className} rounded-plate shrink-0 object-cover`} />
  ) : (
    <span
      data-testid="no-picture"
      className={`${className} bg-fill rounded-plate grid shrink-0 place-items-center`}
    >
      <Box aria-hidden className="text-ink-2 size-5" strokeWidth={1.5} />
    </span>
  );
}
