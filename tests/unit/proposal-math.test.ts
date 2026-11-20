import { describe, expect, it } from "vitest";
import {
  calculateProposalTotals,
  validatePaymentMilestones,
} from "@/modules/proposals/math";
import { AppError } from "@/lib/errors";

describe("Proposal pricing & payment milestone math (Decimal)", () => {
  it("calculates line items, discount, VAT and grand total accurately", () => {
    const res = calculateProposalTotals(
      [
        { itemType: "page", title: "Home & About", quantity: 2, unitPrice: 25000 },
        { itemType: "module", title: "CMS Portal", quantity: 1, unitPrice: 150000 },
      ],
      20000, // discount
      15, // 15% VAT
    );

    expect(res.subtotal.toFixed(2)).toBe("200000.00");
    expect(res.discount.toFixed(2)).toBe("20000.00");
    // Taxable = 180,000 -> 15% VAT = 27,000 -> Total = 207,000
    expect(res.vatAmount.toFixed(2)).toBe("27000.00");
    expect(res.totalAmount.toFixed(2)).toBe("207000.00");
  });

  it("enforces payment milestones summing to exactly 100%", () => {
    const { totalAmount } = calculateProposalTotals(
      [{ itemType: "service", title: "Web Build", quantity: 1, unitPrice: 100000 }],
      0,
      0,
    );

    expect(() =>
      validatePaymentMilestones(
        [
          { label: "Work Order", percent: 40 },
          { label: "Delivery", percent: 50 },
        ],
        totalAmount,
      ),
    ).toThrow(AppError);

    const valid = validatePaymentMilestones(
      [
        { label: "Work Order", percent: 30 },
        { label: "UI/UX", percent: 30 },
        { label: "Dev", percent: 30 },
        { label: "Launch", percent: 10 },
      ],
      totalAmount,
    );
    expect(valid[0]!.amount.toFixed(2)).toBe("30000.00");
    expect(valid[3]!.amount.toFixed(2)).toBe("10000.00");
  });
});
