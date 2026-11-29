export interface LineItemTotalInput {
  quantity?: number | null;
  unitAmount?: number | null;
  totalAmount?: number | null;
}

export function validateReceiptTotals(
  entries: LineItemTotalInput[],
  receiptTotalAmount?: number | null
): string | null {
  if (receiptTotalAmount == null || !Number.isFinite(receiptTotalAmount) || entries.length === 0) {
    return null;
  }

  const sumOfLineTotals = entries.reduce((acc, entry) => {
    if (entry.totalAmount != null && Number.isFinite(entry.totalAmount)) {
      return acc + entry.totalAmount;
    }
    const qty = entry.quantity ?? 1;
    const unit = entry.unitAmount ?? 0;
    return acc + qty * unit;
  }, 0);

  // If difference is greater than 0.01 currency units
  if (Math.abs(sumOfLineTotals - receiptTotalAmount) > 0.01) {
    const formattedSum = Math.round(sumOfLineTotals).toLocaleString('en-NG');
    const formattedReceipt = Math.round(receiptTotalAmount).toLocaleString('en-NG');
    return `Total does not match the receipt: ₦${formattedSum} vs ₦${formattedReceipt}. Please check.`;
  }

  return null;
}
