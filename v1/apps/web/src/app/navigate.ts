import { toHref } from './paths';

export function navigate(path: string) {
  window.history.pushState(null, '', toHref(path));
  window.dispatchEvent(new PopStateEvent('popstate'));
}
