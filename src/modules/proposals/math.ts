import { Prisma } from "@/generated/prisma/client";
import { AppError } from "@/lib/errors";

export interface LineItemInput {
  itemType: "page" | "feature" | "module" | "service";
  title: string;
  description?: string | null;
  quantity: number;
  unitPrice: number;
}

export interface MilestoneInput {
  label: string;
  percent: number;
}

export function calculateProposalTotals(
  lineItems: LineItemInput[],
  discountInput = 0,
  vatPercentInput = 0,
) {
  let subtotal = new Prisma.Decimal(0);
  const computedItems = lineItems.map((item, idx) => {
    const qty = new Prisma.Decimal(Number(item.quantity).toFixed(2));
    const unit = new Prisma.Decimal(Number(item.unitPrice).toFixed(2));
    const amount = new Prisma.Decimal(qty.mul(unit).toFixed(2));
    subtotal = subtotal.plus(amount);
    return {
      ...item,
      quantity: qty,
      unitPrice: unit,
      amount,
      sortOrder: idx + 1,
    };
  });

  const discount = new Prisma.Decimal(Math.max(0, Number(discountInput)).toFixed(2));
  const afterDiscount = subtotal.minus(discount).lt(0)
    ? new Prisma.Decimal(0)
    : subtotal.minus(discount);
  const vatPercent = new Prisma.Decimal(
    Math.min(100, Math.max(0, Number(vatPercentInput))).toFixed(2),
  );
  const vatAmount = new Prisma.Decimal(afterDiscount.mul(vatPercent).div(100).toFixed(2));
  const totalAmount = new Prisma.Decimal(afterDiscount.plus(vatAmount).toFixed(2));

  return {
    items: computedItems,
    subtotal,
    discount,
    vatPercent,
    vatAmount,
    totalAmount,
  };
}

export function validatePaymentMilestones(
  milestones: MilestoneInput[],
  totalAmount: Prisma.Decimal,
) {
  if (milestones.length === 0) {
    throw new AppError("VALIDATION_ERROR", "At least one payment milestone is required.");
  }

  let sumPercent = new Prisma.Decimal(0);
  const computed = milestones.map((m, idx) => {
    const pct = new Prisma.Decimal(Number(m.percent).toFixed(2));
    sumPercent = sumPercent.plus(pct);
    const amount = new Prisma.Decimal(totalAmount.mul(pct).div(100).toFixed(2));
    return {
      label: m.label.trim(),
      percent: pct,
      amount,
      sortOrder: idx + 1,
    };
  });

  if (!sumPercent.equals(new Prisma.Decimal(100))) {
    throw new AppError(
      "VALIDATION_ERROR",
      `Payment milestones must sum to 100% (currently ${sumPercent.toFixed(2)}%).`,
    );
  }

  return computed;
}
