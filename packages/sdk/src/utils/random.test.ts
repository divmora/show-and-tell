import { describe, it, expect, vi, afterEach } from 'vitest';
import { randomId } from './random';

describe('randomId', () => {
  afterEach(() => vi.restoreAllMocks());

  it('returns lowercase alphanumeric strings of the requested length', () => {
    for (const len of [1, 7, 32]) {
      expect(randomId(len)).toMatch(new RegExp(`^[0-9a-z]{${len}}$`));
    }
  });

  it('draws from crypto.getRandomValues, not Math.random', () => {
    const cryptoSpy = vi.spyOn(globalThis.crypto, 'getRandomValues');
    const mathSpy = vi.spyOn(Math, 'random');
    randomId(7);
    expect(cryptoSpy).toHaveBeenCalled();
    expect(mathSpy).not.toHaveBeenCalled();
  });

  it('does not repeat across many calls', () => {
    const ids = new Set(Array.from({ length: 2000 }, () => randomId(7)));
    expect(ids.size).toBe(2000);
  });
});
