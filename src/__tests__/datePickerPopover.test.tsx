import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { DatePickerPopover } from "../components/ui/DatePickerPopover";

describe("DatePickerPopover", () => {
  it("opens, navigates to next month, picks a day, clears, and closes on Escape", () => {
    const onChange = vi.fn();
    render(
      <DatePickerPopover
        value="2026-12-23"
        onChange={onChange}
        ariaLabel="Date limite pour Tomate"
        placeholder="Sans DLC"
      />
    );

    const trigger = screen.getByRole("button", { name: "Date limite pour Tomate" });
    expect(trigger).toHaveTextContent(/23 déc\. 2026/i);

    fireEvent.click(trigger);
    expect(screen.getByRole("dialog", { name: "Date limite pour Tomate" })).toBeInTheDocument();
    expect(screen.getByText(/Décembre 2026/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Mois suivant" }));
    expect(screen.getByText(/Janvier 2027/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /15 janv\. 2027/i }));
    expect(onChange).toHaveBeenLastCalledWith("2027-01-15");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    fireEvent.click(trigger);
    fireEvent.click(screen.getByRole("button", { name: "Effacer" }));
    expect(onChange).toHaveBeenLastCalledWith("");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    fireEvent.click(trigger);
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
