import { describe, expect, it } from 'vitest';
import { fallbackParse, looksLikeLeave } from '@/lib/services/ai';

describe('AI leave intent detection', () => {
  it('detects leave requests and ignores general questions', () => {
    expect(looksLikeLeave('I need a sick leave tomorrow')).toBe(true);
    expect(looksLikeLeave('Can I request annual leave for next Monday?')).toBe(true);
    expect(looksLikeLeave('Which leave requests are pending?')).toBe(false);
    expect(looksLikeLeave('What is the leave policy?')).toBe(false);
    expect(looksLikeLeave('What is my salary?')).toBe(false);
  });

  it('parses type and dates with the rule-based fallback', () => {
    const draft = fallbackParse('I am sick, need leave for 3 days from 2026-11-02');
    expect(draft.type).toBe('sick');
    expect(draft.from).toBe('2026-11-02');
    expect(draft.to).toBe('2026-11-04');
  });
});
