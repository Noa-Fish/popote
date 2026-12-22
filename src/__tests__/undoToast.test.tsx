import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { UndoToast } from "../components/ui/UndoToast";

describe("UndoToast", () => {
  it("renders message in a polite status region and invokes onUndo when clicked", () => {
    const onUndo = vi.fn();
    render(
      <UndoToast
        message={
          <>
            <strong>Pâtes pesto</strong> retirée des favoris.
          </>
        }
        onUndo={onUndo}
      />
    );

    const status = screen.getByRole("status");
    expect(status).toHaveAttribute("aria-live", "polite");
    expect(status).toHaveTextContent("Pâtes pesto retirée des favoris.");

    fireEvent.click(screen.getByRole("button", { name: "Annuler" }));
    expect(onUndo).toHaveBeenCalledTimes(1);
  });

  it("disables the action button when disabled is true", () => {
    const onUndo = vi.fn();
    render(<UndoToast message="Élément retiré." disabled onUndo={onUndo} />);

    const button = screen.getByRole("button", { name: "Annuler" });
    expect(button).toBeDisabled();
    fireEvent.click(button);
    expect(onUndo).not.toHaveBeenCalled();
  });
});
