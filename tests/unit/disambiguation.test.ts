import { describe, it, expect } from 'vitest';
import { disambiguateEntries, enforceReceiptTotalRules } from '@/lib/ai/disambiguation';

describe('Deterministic Price Disambiguation (Round 8e)', () => {
  it('case 1: "2 indomie 500" with known sell price ₦250 -> line total 500, unit price 250, no warning', () => {
    const input = [
      {
        itemText: 'indomie',
        quantity: 2,
        statedAmount: 500,
        amountMeaning: 'unknown' as const,
        knownSellPrice: 250,
      },
    ];

    const result = disambiguateEntries(input, null);
    expect(result).toHaveLength(1);
    expect(result[0].quantity).toBe(2);
    expect(result[0].statedAmount).toBe(500);
    expect(result[0].totalAmount).toBe(500);
    expect(result[0].unitAmount).toBe(250);
    expect(result[0].warning).toBeNull();
  });

  it('case 2: "2 indomie 500" with price unknown -> line total 500, unit price 250, flagged "Check price"', () => {
    const input = [
      {
        itemText: 'indomie',
        quantity: 2,
        statedAmount: 500,
        amountMeaning: 'unknown' as const,
        knownSellPrice: null,
      },
    ];

    const result = disambiguateEntries(input, null);
    expect(result).toHaveLength(1);
    expect(result[0].quantity).toBe(2);
    expect(result[0].statedAmount).toBe(500);
    expect(result[0].totalAmount).toBe(500);
    expect(result[0].unitAmount).toBe(250);
    expect(result[0].warning).toBe('Check price');
  });

  it('case 3: "2 indomie 250 each" -> unit price 250, line total 500, no warning', () => {
    const input = [
      {
        itemText: 'indomie',
        quantity: 2,
        statedAmount: 250,
        amountMeaning: 'each' as const,
        knownSellPrice: null,
      },
    ];

    const result = disambiguateEntries(input, null);
    expect(result).toHaveLength(1);
    expect(result[0].quantity).toBe(2);
    expect(result[0].unitAmount).toBe(250);
    expect(result[0].totalAmount).toBe(500);
    expect(result[0].warning).toBeNull();
  });

  it('case 4: "3 eva 200 each" -> unit price 200, line total 600, no warning', () => {
    const input = [
      {
        itemText: 'eva water',
        quantity: 3,
        statedAmount: 200,
        amountMeaning: 'each' as const,
        knownSellPrice: null,
      },
    ];

    const result = disambiguateEntries(input, null);
    expect(result).toHaveLength(1);
    expect(result[0].quantity).toBe(3);
    expect(result[0].unitAmount).toBe(200);
    expect(result[0].totalAmount).toBe(600);
    expect(result[0].warning).toBeNull();
  });

  it('case 5: "3 eva 600" with known sell price ₦200 -> line total 600, unit price 200, no warning', () => {
    const input = [
      {
        itemText: 'eva water',
        quantity: 3,
        statedAmount: 600,
        amountMeaning: 'unknown' as const,
        knownSellPrice: 200,
      },
    ];

    const result = disambiguateEntries(input, null);
    expect(result).toHaveLength(1);
    expect(result[0].quantity).toBe(3);
    expect(result[0].totalAmount).toBe(600);
    expect(result[0].unitAmount).toBe(200);
    expect(result[0].warning).toBeNull();
  });

  it('case 6 (Handwritten Docket): 3 Eva Water 200, 2 Cabin Biscuit 150, 1 Sugar 800 with total 1,700 -> resolves to per-unit: 3x200 + 2x150 + 800 = 1700', () => {
    const input = [
      {
        itemText: 'Bottled Water 75cl',
        quantity: 3,
        statedAmount: 200,
        amountMeaning: 'unknown' as const,
        knownSellPrice: null,
      },
      {
        itemText: 'Cabin Biscuit',
        quantity: 2,
        statedAmount: 150,
        amountMeaning: 'unknown' as const,
        knownSellPrice: null,
      },
      {
        itemText: 'Sugar (St. Louis Cube)',
        quantity: 1,
        statedAmount: 800,
        amountMeaning: 'unknown' as const,
        knownSellPrice: null,
      },
    ];

    const result = disambiguateEntries(input, 1700);
    expect(result).toHaveLength(3);

    // Row 1: Eva Water (3 @ 200 = 600)
    expect(result[0].quantity).toBe(3);
    expect(result[0].unitAmount).toBe(200);
    expect(result[0].totalAmount).toBe(600);
    expect(result[0].warning).toBeNull();

    // Row 2: Cabin Biscuit (2 @ 150 = 300)
    expect(result[1].quantity).toBe(2);
    expect(result[1].unitAmount).toBe(150);
    expect(result[1].totalAmount).toBe(300);
    expect(result[1].warning).toBeNull();

    // Row 3: Sugar (1 @ 800 = 800)
    expect(result[2].quantity).toBe(1);
    expect(result[2].unitAmount).toBe(800);
    expect(result[2].totalAmount).toBe(800);
    expect(result[2].warning).toBeNull();

    const sumTotals = result.reduce((acc, r) => acc + (r.totalAmount || 0), 0);
    expect(sumTotals).toBe(1700);
  });

  it('case 7 (Photo 1): 2x Indomie ₦500, 1x Peak Milk ₦850, 1x Bread ₦1,200 with total 2,550 -> Indomie is line total 500 (unit 250)', () => {
    const input = [
      {
        itemText: 'Indomie Chicken',
        quantity: 2,
        statedAmount: 500,
        amountMeaning: 'unknown' as const,
        knownSellPrice: null,
      },
      {
        itemText: 'Peak Milk',
        quantity: 1,
        statedAmount: 850,
        amountMeaning: 'unknown' as const,
        knownSellPrice: null,
      },
      {
        itemText: 'Bread (Family Loaf)',
        quantity: 1,
        statedAmount: 1200,
        amountMeaning: 'unknown' as const,
        knownSellPrice: null,
      },
    ];

    const result = disambiguateEntries(input, 2550);
    expect(result).toHaveLength(3);
    expect(result[0].totalAmount).toBe(500);
    expect(result[0].unitAmount).toBe(250);
    expect(result[1].totalAmount).toBe(850);
    expect(result[2].totalAmount).toBe(1200);

    const sumTotals = result.reduce((acc, r) => acc + (r.totalAmount || 0), 0);
    expect(sumTotals).toBe(2550);
  });

  it('case 8: unpriced item takes known sell price automatically (flagged est.) or flags "Set price"', () => {
    const input = [
      {
        itemText: 'Indomie',
        quantity: 2,
        statedAmount: null,
        knownSellPrice: 250,
      },
      {
        itemText: 'Unknown Item',
        quantity: 1,
        statedAmount: null,
        knownSellPrice: null,
      },
    ];

    const result = disambiguateEntries(input, null);
    expect(result).toHaveLength(2);

    // Row 1 took known sell price
    expect(result[0].unitAmount).toBe(250);
    expect(result[0].totalAmount).toBe(500);
    expect(result[0].warning).toBe('est.');

    // Row 2 has null amounts and 'Set price'
    expect(result[1].unitAmount).toBeNull();
    expect(result[1].totalAmount).toBeNull();
    expect(result[1].warning).toBe('Set price');
  });
});

describe('Receipt Total Rule Enforcement (Round 8e)', () => {
  it('enforces null receiptTotalAmount for typed text without explicit total keyword', () => {
    const total = enforceReceiptTotalRules('text', '2 indomie 500 credit Mama Ngozi', null, 1000);
    expect(total).toBeNull();
  });

  it('enforces null receiptTotalAmount for voice input without explicit total keyword', () => {
    const total = enforceReceiptTotalRules(
      'voice',
      undefined,
      'Sold two packs of indomie for five hundred and one coke for three hundred',
      800
    );
    expect(total).toBeNull();
  });

  it('allows receiptTotalAmount for typed text that explicitly states a total', () => {
    const total = enforceReceiptTotalRules('text', '2 bread 1000, 1 milk 500, Total: 1500', null, 1500);
    expect(total).toBe(1500);
  });

  it('allows receiptTotalAmount for image input', () => {
    const total = enforceReceiptTotalRules('image', undefined, null, 2550);
    expect(total).toBe(2550);
  });
});
