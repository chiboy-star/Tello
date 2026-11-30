import { describe, it, expect } from 'vitest';
import { TOUR_STEPS } from '@/lib/tour/tour-context';

describe('Interactive Guided Tour Anchors and Step Config', () => {
  it('defines exactly 7 interactive guide steps', () => {
    expect(TOUR_STEPS).toHaveLength(7);
    const steps = TOUR_STEPS.map((s) => s.step);
    expect(steps).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it('contains all required data-tour anchor targets across steps', () => {
    const requiredAnchors = [
      'home-revenue',
      'nav-sell',
      'sell-first-item',
      'sell-save-button',
      'undo-toast',
      'stock-days-left',
      'debts-add-customer',
    ];

    const definedAnchors = TOUR_STEPS.map((s) => s.targetId);
    for (const anchor of requiredAnchors) {
      expect(definedAnchors).toContain(anchor);
    }
  });

  it('strictly adheres to 12 words or fewer for all step instructions', () => {
    for (const step of TOUR_STEPS) {
      const wordCount = step.instruction.trim().split(/\s+/).length;
      expect(
        wordCount,
        `Step ${step.step} instruction "${step.instruction}" has ${wordCount} words (must be <= 12)`
      ).toBeLessThanOrEqual(12);
    }
  });

  it('routes correctly map to core application pages', () => {
    const validRoutes = ['/home', '/sell', '/stock', '/debts', '/reports'];
    for (const step of TOUR_STEPS) {
      expect(validRoutes).toContain(step.route);
    }
  });
});
