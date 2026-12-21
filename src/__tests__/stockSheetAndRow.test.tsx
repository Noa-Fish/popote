import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { StockItem } from "../domain/models/stock";
import { offsetIsoDate } from "../domain/services/stockService";
import { StockAddSheet } from "../features/stock/components/StockAddSheet";
import { StockItemRow } from "../features/stock/components/StockItemRow";

const SAMPLE_ITEM: StockItem = {
  uid: "stk-1",
  householdId: "hh-1",
  ingredientId: "ing-1",
  name: "Tomate",
  qty: 2,
  unit: "pièce",
  zone: "placard",
  expiresAt: offsetIsoDate(5),
  imageUrl: "",
  addedAt: offsetIsoDate(0),
  updatedAt: "2026-12-21T10:00:00.000Z",
};

describe("StockItemRow (Option B)", () => {
  it("opens edit sheet when clicking the main area and keeps stepper independent", () => {
    const onUpdate = vi.fn().mockResolvedValue(undefined);
    const onEdit = vi.fn();

    render(<StockItemRow item={SAMPLE_ITEM} onUpdate={onUpdate} onEdit={onEdit} />);

    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /supprimer tomate/i })).not.toBeInTheDocument();
    expect(screen.getByText(/Placard ·/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /modifier tomate/i }));
    expect(onEdit).toHaveBeenCalledWith(SAMPLE_ITEM);
    expect(onUpdate).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: /augmenter tomate/i }));
    expect(onUpdate).toHaveBeenCalledWith("stk-1", { qty: 3 });

    fireEvent.click(screen.getByRole("button", { name: /diminuer tomate/i }));
    expect(onUpdate).toHaveBeenCalledWith("stk-1", { qty: 1 });
  });
});

describe("StockAddSheet (Possibilité 3 + Edit mode)", () => {
  it("supports 1-tap unit, Autres subview, 1-tap +7 j toggle, and Calendrier subview", async () => {
    const onAdd = vi.fn().mockResolvedValue(undefined);
    const onClose = vi.fn();

    render(
      <StockAddSheet
        open
        onClose={onClose}
        ingredientCatalog={new Map()}
        onAdd={onAdd}
      />
    );

    fireEvent.change(screen.getByLabelText(/ingrédient/i), { target: { value: "Crème" } });
    fireEvent.change(screen.getByLabelText(/quantité/i), { target: { value: "2" } });

    // 1-tap quick unit
    fireEvent.click(screen.getByRole("button", { name: "g" }));
    expect(screen.getByRole("button", { name: "g" })).toHaveAttribute("aria-pressed", "true");

    // Autres subview picks a secondary unit and returns to form
    fireEvent.click(screen.getByRole("button", { name: /autres/i }));
    expect(screen.getByRole("heading", { name: "Autres unités" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "boîte" }));
    expect(screen.getByRole("button", { name: /boîte/i })).toBeInTheDocument();

    // 1-tap +7 j preset toggles on then off
    const plus7 = screen.getByRole("button", { name: "+7 j" });
    fireEvent.click(plus7);
    expect(plus7).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(plus7);
    expect(plus7).toHaveAttribute("aria-pressed", "false");

    // Calendar subview selects today and returns
    fireEvent.click(screen.getByRole("button", { name: /calendrier/i }));
    expect(screen.getByRole("heading", { name: "Calendrier DLC" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /aujourd'hui/i }));
    expect(screen.getByRole("heading", { name: "Ajouter au stock" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Ajouter" }));
    await waitFor(() => {
      expect(onAdd).toHaveBeenCalledWith({
        ingredientId: "",
        name: "Crème",
        qty: 2,
        unit: "boîte",
        zone: "frigo",
        expiresAt: offsetIsoDate(0),
        imageUrl: "",
      });
    });
    expect(onClose).toHaveBeenCalled();
  });

  it("saves edits and triggers removal in edit mode", async () => {
    const onUpdate = vi.fn().mockResolvedValue(undefined);
    const onRemove = vi.fn().mockResolvedValue(undefined);
    const onClose = vi.fn();

    render(
      <StockAddSheet
        open
        onClose={onClose}
        ingredientCatalog={new Map()}
        editingItem={SAMPLE_ITEM}
        onAdd={vi.fn()}
        onUpdate={onUpdate}
        onRemove={onRemove}
      />
    );

    expect(screen.getByRole("heading", { name: "Modifier l'article" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Frigo" }));
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer" }));

    await waitFor(() => {
      expect(onUpdate).toHaveBeenCalledWith("stk-1", {
        qty: 2,
        unit: "pièce",
        zone: "frigo",
        expiresAt: SAMPLE_ITEM.expiresAt,
      });
    });

    fireEvent.click(screen.getByRole("button", { name: "Supprimer" }));
    await waitFor(() => {
      expect(onRemove).toHaveBeenCalledWith("stk-1");
    });
  });

  it("shows inline field errors with aria-invalid and focus on invalid submit", async () => {
    const onAdd = vi.fn().mockResolvedValue(undefined);

    render(
      <StockAddSheet
        open
        onClose={vi.fn()}
        ingredientCatalog={new Map()}
        onAdd={onAdd}
      />
    );

    const nameInput = screen.getByLabelText(/ingrédient/i);
    const qtyInput = screen.getByLabelText(/quantité/i);

    fireEvent.click(screen.getByRole("button", { name: "Ajouter" }));
    expect(nameInput).toHaveAttribute("aria-invalid", "true");
    expect(nameInput).toHaveAttribute("aria-describedby", "stock-name-error");
    expect(screen.getByText("Indiquez un nom d'ingrédient.")).toHaveAttribute("id", "stock-name-error");
    expect(nameInput).toHaveFocus();
    expect(onAdd).not.toHaveBeenCalled();

    fireEvent.change(nameInput, { target: { value: "Pomme" } });
    expect(nameInput).toHaveAttribute("aria-invalid", "false");
    expect(screen.queryByText("Indiquez un nom d'ingrédient.")).not.toBeInTheDocument();

    fireEvent.change(qtyInput, { target: { value: "0" } });
    fireEvent.click(screen.getByRole("button", { name: "Ajouter" }));
    expect(qtyInput).toHaveAttribute("aria-invalid", "true");
    expect(qtyInput).toHaveAttribute("aria-describedby", "stock-qty-error");
    expect(screen.getByText("La quantité doit être supérieure à 0.")).toHaveAttribute(
      "id",
      "stock-qty-error"
    );
    expect(qtyInput).toHaveFocus();
    expect(onAdd).not.toHaveBeenCalled();
  });
});
