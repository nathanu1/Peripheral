import { describe, expect, it } from 'vitest';
import { ERROR_COPY, ERROR_KINDS, classifyCameraError, isErrorKind } from './errors';

const named = (name: string) => Object.assign(new Error('x'), { name });

describe('error copy', () => {
  it('has one or two plain sentences for every kind, and a retry only where it can help', () => {
    for (const kind of ERROR_KINDS) {
      const { message, action, blocking } = ERROR_COPY[kind];
      const sentences = message.split(/(?<=\.)\s+/);
      expect(sentences.length, kind).toBeLessThanOrEqual(2);
      expect(message.endsWith('.'), kind).toBe(true);
      expect(message.length, kind).toBeLessThanOrEqual(80);
      expect(Boolean(action), kind).toBe(blocking);
    }
  });

  it('covers the four states the brief names', () => {
    expect(ERROR_COPY.tooDark.message).toBe('Too dark. Try more light.');
    for (const kind of ['noCamera', 'tooDark', 'modelFailed', 'offline'])
      expect(isErrorKind(kind)).toBe(true);
    expect(isErrorKind('nope')).toBe(false);
  });
});

describe('classifyCameraError', () => {
  it('maps getUserMedia rejections', () => {
    expect(classifyCameraError(named('NotAllowedError'))).toBe('denied');
    expect(classifyCameraError(named('SecurityError'))).toBe('denied');
    expect(classifyCameraError(named('NotReadableError'))).toBe('busy');
    expect(classifyCameraError(named('NotFoundError'))).toBe('noCamera');
    expect(classifyCameraError(named('OverconstrainedError'))).toBe('noCamera');
    expect(classifyCameraError('weird')).toBe('noCamera');
  });
});
