import { describe, it, expect } from 'vitest';
import { validateReceiptTotals } from '@/lib/ai/receipt-validation';

describe('validateReceiptTotals', () => {
  it('returns null when receiptTotalAmount matches sum of line items', () => {
    const entries = [
      { quantity: 2, unitAmount: 250, totalAmount: 500 },
      { quantity: 1, unitAmount: 850, totalAmount: 850 },
      { quantity: 1, unitAmount: 1200, totalAmount: 1200 },
    ];
    const warning = validateReceiptTotals(entries, 2550);
    expect(warning).toBeNull();
  });

  it('detects mismatch when line items sum to ₦3,050 but receipt states ₦2,550', () => {
    // Exact fixture from Round 8 photo test ambiguity:
    // Indomie unitAmount was 500 so line total was 1000 instead of 500
    const entries = [
      { quantity: 2, unitAmount: 500, totalAmount: 1000 },
      { quantity: 1, unitAmount: 850, totalAmount: 850 },
      { quantity: 1, unitAmount: 1200, totalAmount: 1200 },
    ];
    const warning = validateReceiptTotals(entries, 2550);
    expect(warning).toBe('Total does not match the receipt: ₦3,050 vs ₦2,550. Please check.');
  });

  it('computes missing totalAmount from quantity * unitAmount', () => {
    const entries = [
      { quantity: 3, unitAmount: 200, totalAmount: null },
      { quantity: 2, unitAmount: 500, totalAmount: null },
    ];
    // 3*200 + 2*500 = 600 + 1000 = 1600. Receipt says 1500.
    const warning = validateReceiptTotals(entries, 1500);
    expect(warning).toBe('Total does not match the receipt: ₦1,600 vs ₦1,500. Please check.');
  });

  it('returns null if receiptTotalAmount is null or undefined (e.g. no stated total on paper)', () => {
    const entries = [
      { quantity: 2, unitAmount: 500, totalAmount: 1000 },
    ];
    expect(validateReceiptTotals(entries, null)).toBeNull();
    expect(validateReceiptTotals(entries, undefined)).toBeNull();
  });

  it('returns null if entries array is empty', () => {
    expect(validateReceiptTotals([], 2550)).toBeNull();
  });
});
