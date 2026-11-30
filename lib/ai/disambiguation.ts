/**
 * Tallo AI: Deterministic Price & Quantity Disambiguation Engine
 *
 * Implements deterministic rules for interpreting stated amounts:
 * 1. Checks explicit cues ('each' vs 'line_total').
 * 2. Compares against matched item known sell price (quantity * price vs price).
 * 3. Evaluates receipt-wide permutations against stated receipt grand total.
 * 4. Fallback: preserves stated amount as line total and flags 'Check price'.
 * 5. Handles null/0 amounts with automatic estimation or 'Set price' flag.
 */

export interface DisambiguationInputRow {
  itemText?: string | null;
  quantity?: number | null;
  statedAmount?: number | null;
  amountMeaning?: 'each' | 'line_total' | 'unknown' | null;
  unitAmount?: number | null;
  totalAmount?: number | null;
  matchedItemId?: string | null;
  knownSellPrice?: number | null; // in major currency units (e.g. 250 for ₦250)
  type?: 'sale' | 'restock' | 'debt_payment';
  paymentType?: 'cash' | 'transfer' | 'credit';
  customerName?: string | null;
  note?: string | null;
  warning?: string | null;
  confidence?: number;
  quantityConfidence?: 'explicit' | 'inferred' | 'unknown';
}

export interface DisambiguatedOutputRow {
  type: 'sale' | 'restock' | 'debt_payment';
  itemText: string | null;
  quantity: number;
  statedAmount: number | null;
  amountMeaning: 'each' | 'line_total' | 'unknown';
  unitAmount: number | null;
  totalAmount: number | null;
  paymentType: 'cash' | 'transfer' | 'credit';
  customerName: string | null;
  note: string | null;
  warning: string | null;
  confidence: number;
  matchedItemId?: string | null;
  knownSellPrice?: number | null;
  suggestedPrice?: number | null;
  quantityUnverified?: boolean;
}

/**
 * Server-side enforcement: receiptTotalAmount MUST be null unless:
 * 1. The input is an image, OR
 * 2. The text/transcript explicitly contains a keyword representing a grand total.
 */
export function enforceReceiptTotalRules(
  kind: 'text' | 'voice' | 'image',
  text: string | null | undefined,
  transcript: string | null | undefined,
  extractedTotal: number | null | undefined
): number | null {
  if (extractedTotal == null || !Number.isFinite(extractedTotal) || extractedTotal <= 0) {
    return null;
  }
  if (kind === 'image') {
    return extractedTotal;
  }

  // For text or voice, verify that text explicitly contains a total keyword
  const combined = `${text || ''} ${transcript || ''}`.toLowerCase();
  const hasTotalKeyword = /\b(grand total|subtotal|total|sum|bill of|altogether)\b/i.test(combined);
  if (!hasTotalKeyword) {
    return null;
  }

  return extractedTotal;
}

/**
 * Disambiguates a list of parsed entries using deterministic rules.
 */
export function disambiguateEntries(
  entries: DisambiguationInputRow[],
  receiptTotalAmount?: number | null
): DisambiguatedOutputRow[] {
  if (!entries || entries.length === 0) return [];

  // Normalize initial row values
  const normalized = entries.map((entry) => {
    const qty = typeof entry.quantity === 'number' && entry.quantity > 0 ? entry.quantity : 1;
    let stated: number | null = null;

    if (typeof entry.statedAmount === 'number' && Number.isFinite(entry.statedAmount)) {
      stated = entry.statedAmount;
    } else if (entry.amountMeaning === 'each' && typeof entry.unitAmount === 'number' && Number.isFinite(entry.unitAmount)) {
      stated = entry.unitAmount;
    } else if (typeof entry.totalAmount === 'number' && Number.isFinite(entry.totalAmount)) {
      stated = entry.totalAmount;
    } else if (typeof entry.unitAmount === 'number' && Number.isFinite(entry.unitAmount)) {
      stated = entry.unitAmount;
    }

    const meaning = entry.amountMeaning || 'unknown';

    return {
      raw: entry,
      qty,
      stated,
      meaning,
      knownPrice: typeof entry.knownSellPrice === 'number' && entry.knownSellPrice > 0 ? entry.knownSellPrice : null,
      resolvedUnit: null as number | null,
      resolvedTotal: null as number | null,
      resolvedWarning: entry.warning || (null as string | null),
      suggestedPrice: null as number | null,
      quantityUnverified: entry.quantityConfidence === 'inferred' || entry.quantityConfidence === 'unknown',
      isResolved: false,
    };
  });

  // Step 1: Resolve rows with no stated amount, debt payments, or explicit amount meanings
  for (const item of normalized) {
    // 1A: Debt payments are always lump sum
    if (item.raw.type === 'debt_payment') {
      const amt = item.stated;
      item.resolvedTotal = amt;
      item.resolvedUnit = amt;
      item.isResolved = true;
      continue;
    }

    // 1B: No price stated
    if (item.stated == null || item.stated <= 0) {
      if (item.knownPrice != null) {
        // Take known sell price automatically (shown as est.)
        item.resolvedUnit = item.knownPrice;
        item.resolvedTotal = Math.round(item.qty * item.knownPrice * 100) / 100;
        item.resolvedWarning = item.resolvedWarning || 'est.';
        item.isResolved = true;
      } else {
        item.resolvedUnit = null;
        item.resolvedTotal = null;
        item.resolvedWarning = 'Set price';
        item.isResolved = true;
      }
      continue;
    }

    // 1C: Explicit meaning 'each'
    if (item.meaning === 'each') {
      item.resolvedUnit = item.stated;
      item.resolvedTotal = Math.round(item.qty * item.stated * 100) / 100;
      item.isResolved = true;
      continue;
    }

    // 1D: Explicit meaning 'line_total'
    if (item.meaning === 'line_total') {
      item.resolvedTotal = item.stated;
      item.resolvedUnit = Math.round((item.stated / item.qty) * 100) / 100;
      item.isResolved = true;
      continue;
    }

    // 1E: Quantity 1 -> unit and total are identical
    if (item.qty === 1) {
      item.resolvedUnit = item.stated;
      item.resolvedTotal = item.stated;
      item.isResolved = true;
      continue;
    }
  }

  // Step 2: For unresolved rows (qty > 1 and meaning == 'unknown'), check known sell price
  for (const item of normalized) {
    if (item.isResolved) continue;

    if (item.knownPrice != null && item.stated != null) {
      const P = item.knownPrice;
      const Q = item.qty;
      const stated = item.stated;

      const totalExpected = Q * P;
      const toleranceTotal = Math.max(1, 0.05 * totalExpected);
      const toleranceUnit = Math.max(1, 0.05 * P);

      // Check if stated amount is about quantity * price (line total)
      if (Math.abs(stated - totalExpected) <= toleranceTotal) {
        item.resolvedTotal = stated;
        item.resolvedUnit = Math.round((stated / Q) * 100) / 100;
        item.isResolved = true;
        continue;
      }

      // Check if stated amount is about price (per unit)
      if (Math.abs(stated - P) <= toleranceUnit) {
        item.resolvedUnit = stated;
        item.resolvedTotal = Math.round(Q * stated * 100) / 100;
        item.isResolved = true;
        continue;
      }

      // Neither matches known price
      item.resolvedTotal = stated;
      item.resolvedUnit = Math.round((stated / Q) * 100) / 100;
      item.resolvedWarning = 'Check price';
      item.isResolved = true;
    }
  }

  // Step 3: Check overall receipt total across remaining unresolved ambiguous rows
  const unresolved = normalized.filter((item) => !item.isResolved && item.stated != null);
  const hasStatedReceiptTotal = typeof receiptTotalAmount === 'number' && receiptTotalAmount > 0;

  if (hasStatedReceiptTotal && unresolved.length > 0) {
    const fixedTotal = normalized
      .filter((item) => item.isResolved)
      .reduce((acc, item) => acc + (item.resolvedTotal || 0), 0);

    const targetForUnresolved = receiptTotalAmount - fixedTotal;

    // Evaluate combinations (at most 2^k where k is number of unresolved items)
    const k = unresolved.length;
    const maxCombinations = Math.pow(2, k);
    let matchedCombo: Array<'each' | 'line_total'> | null = null;

    if (k <= 10) {
      for (let mask = 0; mask < maxCombinations; mask++) {
        let comboSum = 0;
        const currentCombo: Array<'each' | 'line_total'> = [];

        for (let i = 0; i < k; i++) {
          const isPerUnit = (mask & (1 << i)) !== 0;
          const uItem = unresolved[i];
          const stated = uItem.stated!;
          if (isPerUnit) {
            comboSum += uItem.qty * stated;
            currentCombo.push('each');
          } else {
            comboSum += stated;
            currentCombo.push('line_total');
          }
        }

        if (Math.abs(comboSum - targetForUnresolved) <= 0.01) {
          matchedCombo = currentCombo;
          break;
        }
      }
    }

    if (matchedCombo) {
      for (let i = 0; i < k; i++) {
        const uItem = unresolved[i];
        const choice = matchedCombo[i];
        const stated = uItem.stated!;

        if (choice === 'each') {
          uItem.resolvedUnit = stated;
          uItem.resolvedTotal = Math.round(uItem.qty * stated * 100) / 100;
        } else {
          uItem.resolvedTotal = stated;
          uItem.resolvedUnit = Math.round((stated / uItem.qty) * 100) / 100;
        }
        uItem.isResolved = true;
      }
    }
  }

  // Step 4: Fallback for any still unresolved rows
  // Default to line total and flag 'Check price'
  for (const item of normalized) {
    if (!item.isResolved) {
      const stated = item.stated;
      if (stated != null) {
        item.resolvedTotal = stated;
        item.resolvedUnit = Math.round((stated / item.qty) * 100) / 100;
        item.resolvedWarning = item.resolvedWarning || 'Check price';
      } else {
        item.resolvedTotal = null;
        item.resolvedUnit = null;
        item.resolvedWarning = item.resolvedWarning || 'Set price';
      }
      item.isResolved = true;
    }
  }

  // Step 5: Plausibility checks and quantity verification
  for (const item of normalized) {
    if (item.raw.type === 'debt_payment') continue;

    // Quantity verification check
    if (item.quantityUnverified) {
      if (!item.resolvedWarning) {
        item.resolvedWarning = 'Check quantity';
      }
    }

    // Price plausibility check:
    // If unit amount is under ₦20, or differs from item's known price by a factor of 5 or more (ratio <= 0.2 or >= 5)
    if (item.resolvedUnit != null && item.resolvedUnit > 0) {
      const isUnder20 = item.resolvedUnit < 20;
      let isExtremeRatio = false;

      if (item.knownPrice != null && item.knownPrice > 0) {
        const ratio = item.resolvedUnit / item.knownPrice;
        if (ratio <= 0.2 || ratio >= 5) {
          isExtremeRatio = true;
        }
      }

      if (isUnder20 || isExtremeRatio) {
        item.resolvedWarning = 'Check price';
        if (item.knownPrice != null) {
          item.suggestedPrice = item.knownPrice;
        }
      }
    }
  }

  // Construct final disambiguated rows
  return normalized.map((item) => ({
    type: item.raw.type || 'sale',
    itemText: item.raw.itemText || null,
    quantity: item.qty,
    statedAmount: item.stated,
    amountMeaning: item.meaning,
    unitAmount: item.resolvedUnit,
    totalAmount: item.resolvedTotal,
    paymentType: item.raw.paymentType || 'cash',
    customerName: item.raw.customerName || null,
    note: item.raw.note || null,
    warning: item.resolvedWarning,
    confidence: typeof item.raw.confidence === 'number' ? item.raw.confidence : 0.9,
    matchedItemId: item.raw.matchedItemId,
    knownSellPrice: item.knownPrice,
    suggestedPrice: item.suggestedPrice,
    quantityUnverified: item.quantityUnverified,
  }));
}
