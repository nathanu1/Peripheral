import type { AnchorHTMLAttributes, MouseEvent } from 'react';
import { navigate } from '../../app/navigate';
import { toHref } from '../../app/paths';

/** An in-app link: a real anchor that navigates without reloading the page. */
export function Link({
  href,
  onClick,
  ...rest
}: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  const handle = (event: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(event);
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey
    )
      return;
    event.preventDefault();
    navigate(href);
  };
  return <a href={toHref(href)} onClick={handle} {...rest} />;
}
