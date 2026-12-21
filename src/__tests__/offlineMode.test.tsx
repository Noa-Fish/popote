import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { OfflineBanner } from "../components/ui/OfflineBanner";
import type { StockItem } from "../domain/models/stock";
import { offsetIsoDate } from "../domain/services/stockService";
import { StockItemRow } from "../features/stock/components/StockItemRow";

const SAMPLE_ITEM: StockItem = {
  uid: "stk-1",
  householdId: "hh-1",
  ingredientId: "",
  name: "Pommes",
  qty: 4,
  unit: "pièce",
  zone: "frigo",
  expiresAt: offsetIsoDate(4),
  imageUrl: "",
  addedAt: offsetIsoDate(0),
  updatedAt: "2026-12-22T10:00:00.000Z",
};

describe("Offline read-only mode", () => {
  it("renders OfflineBanner only when offline", () => {
    const { rerender } = render(<OfflineBanner isOnline />);
    expect(screen.queryByRole("status")).not.toBeInTheDocument();

    rerender(<OfflineBanner isOnline={false} />);
    expect(screen.getByRole("status")).toHaveTextContent(
      "Mode hors ligne — consultation uniquement"
    );
  });

  it("disables edit and stepper buttons on StockItemRow when readOnly is true", () => {
    render(
      <StockItemRow
        item={SAMPLE_ITEM}
        readOnly
        onUpdate={vi.fn()}
        onEdit={vi.fn()}
      />
    );

    expect(screen.getByRole("button", { name: /modifier pommes/i })).toBeDisabled();
    expect(screen.getByRole("button", { name: /diminuer pommes/i })).toBeDisabled();
    expect(screen.getByRole("button", { name: /augmenter pommes/i })).toBeDisabled();
  });
});
