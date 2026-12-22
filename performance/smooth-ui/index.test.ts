import { describe, expect, it } from 'vitest';
import { detectPerformanceTier } from './index';

describe('detectPerformanceTier', () => {
  it('marks constrained CPUs as constrained', () => {
    expect(detectPerformanceTier(4, 8, false)).toBe('constrained');
  });

  it('marks low-memory devices as constrained', () => {
    expect(detectPerformanceTier(8, 4, false)).toBe('constrained');
  });

  it('respects the browser data-saver preference', () => {
    expect(detectPerformanceTier(8, 8, true)).toBe('constrained');
  });

  it('keeps capable devices on the standard visual profile', () => {
    expect(detectPerformanceTier(8, 8, false)).toBe('standard');
  });

  it('does not classify unknown hardware as low-end', () => {
    expect(detectPerformanceTier(0, 0, false)).toBe('standard');
  });
});
