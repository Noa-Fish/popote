import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { StockItem } from "../domain/models/stock";
import { offsetIsoDate } from "../domain/services/stockService";
import { StockAddSheet } from "../features/stock/components/StockAddSheet";
import { StockItemRow } from "../features/stock/components/StockItemRow";

const SAMPLE_PIECE_ITEM: StockItem = {
  uid: "stk-1",
  householdId: "hh-1",
  ingredientId: "ing-1",
  name: "Tomate",
  qty: 2,
  initialQty: 2,
  unit: "pièce",
  zone: "placard",
  expiresAt: offsetIsoDate(5),
  imageUrl: "",
  addedAt: offsetIsoDate(0),
  updatedAt: "2026-12-21T10:00:00.000Z",
};

const SAMPLE_MEASURABLE_ITEM: StockItem = {
  uid: "stk-2",
  householdId: "hh-1",
  ingredientId: "ing-2",
  name: "Sauce tomate",
  qty: 300,
  initialQty: 400,
  unit: "g",
  zone: "frigo",
  expiresAt: offsetIsoDate(5),
  imageUrl: "",
  addedAt: offsetIsoDate(0),
  updatedAt: "2026-12-21T10:00:00.000Z",
};

describe("StockItemRow (tap-to-edit + 4px fill bar)", () => {
  it("opens edit sheet on click without inline stepper buttons or progressbar on countable units", () => {
    const onEdit = vi.fn();

    render(<StockItemRow item={SAMPLE_PIECE_ITEM} showZone onEdit={onEdit} />);

    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /supprimer tomate/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /augmenter tomate/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /diminuer tomate/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
    expect(screen.getByText(/2 pièces · Placard ·/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /modifier tomate/i }));
    expect(onEdit).toHaveBeenCalledWith(SAMPLE_PIECE_ITEM);
  });

  it("renders a 4px progressbar only for opened measurable stock items", () => {
    const { rerender } = render(
      <StockItemRow item={SAMPLE_MEASURABLE_ITEM} onEdit={vi.fn()} />
    );

    const bar = screen.getByRole("progressbar", { name: "Niveau restant" });
    expect(bar).toHaveAttribute("aria-valuenow", "75");

    rerender(
      <StockItemRow
        item={{ ...SAMPLE_MEASURABLE_ITEM, qty: 400, initialQty: 400 }}
        onEdit={vi.fn()}
      />
    );
    expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
  });
});

describe("StockAddSheet (Streamlined Edit + 4 fill levels)", () => {
  it("supports merged unit select, 1-tap +7 j toggle, and Calendrier subview on add", async () => {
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

    expect(screen.queryByRole("group", { name: "Niveau restant" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /autres/i })).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/ingrédient/i), { target: { value: "Crème" } });
    fireEvent.change(screen.getByLabelText("Quantité"), { target: { value: "2" } });
    fireEvent.click(screen.getByRole("button", { name: "Unité" }));
    fireEvent.click(screen.getByRole("option", { name: "tranche" }));

    const plus7 = screen.getByRole("button", { name: "+7 j" });
    fireEvent.click(plus7);
    expect(plus7).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(plus7);
    expect(plus7).toHaveAttribute("aria-pressed", "false");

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
        unit: "tranche",
        zone: "frigo",
        expiresAt: offsetIsoDate(0),
        imageUrl: "",
      });
    });
    expect(onClose).toHaveBeenCalled();
  });

  it("shows product title/subtitle, 4 fill levels, trash icon, and no Annuler in edit mode", async () => {
    const onUpdate = vi.fn().mockResolvedValue(undefined);
    const onRemove = vi.fn().mockResolvedValue(undefined);

    render(
      <StockAddSheet
        open
        onClose={vi.fn()}
        ingredientCatalog={new Map()}
        editingItem={SAMPLE_MEASURABLE_ITEM}
        onAdd={vi.fn()}
        onUpdate={onUpdate}
        onRemove={onRemove}
      />
    );

    expect(screen.getByRole("heading", { name: "Sauce tomate" })).toBeInTheDocument();
    expect(screen.getByText(/Frigo ·/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Annuler" })).not.toBeInTheDocument();
    expect(screen.getByText("300 g / 400 g")).toBeInTheDocument();

    const entame = screen.getByRole("button", { name: "Entamé (75 %)" });
    const moitie = screen.getByRole("button", { name: "Moitié (50 %)" });
    expect(entame).toHaveAttribute("aria-pressed", "true");

    fireEvent.click(moitie);
    expect(moitie).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByLabelText("Quantité")).toHaveValue(200);
    expect(screen.getByText("200 g / 400 g")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Enregistrer" }));
    await waitFor(() => {
      expect(onUpdate).toHaveBeenCalledWith("stk-2", {
        qty: 200,
        unit: "g",
        zone: "frigo",
        expiresAt: SAMPLE_MEASURABLE_ITEM.expiresAt,
      });
    });

    fireEvent.click(screen.getByRole("button", { name: "Supprimer l'article" }));
    await waitFor(() => {
      expect(onRemove).toHaveBeenCalledWith("stk-2");
    });
  });

  it("disables duplicate/zero fill levels for 2 g and hides section for countable items", () => {
    const { rerender } = render(
      <StockAddSheet
        open
        onClose={vi.fn()}
        ingredientCatalog={new Map()}
        editingItem={{ ...SAMPLE_MEASURABLE_ITEM, qty: 2, initialQty: 2, unit: "g" }}
        onAdd={vi.fn()}
      />
    );

    expect(screen.getByRole("button", { name: "Presque vide (25 %)" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Moitié (50 %)" })).not.toBeDisabled();
    expect(screen.getByRole("button", { name: "Entamé (75 %)" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Plein (100 %)" })).not.toBeDisabled();

    rerender(
      <StockAddSheet
        open
        onClose={vi.fn()}
        ingredientCatalog={new Map()}
        editingItem={SAMPLE_PIECE_ITEM}
        onAdd={vi.fn()}
      />
    );

    expect(screen.queryByRole("group", { name: "Niveau restant" })).not.toBeInTheDocument();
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
    const qtyInput = screen.getByLabelText("Quantité");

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
