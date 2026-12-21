import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { SelectDropdown } from "../components/ui/SelectDropdown";

const OPTIONS = [
  { value: "frigo", label: "Frigo" },
  { value: "placard", label: "Placard" },
  { value: "congelateur", label: "Congélateur" },
] as const;

describe("SelectDropdown", () => {
  it("opens left-aligned menu, selects an option, and closes on Escape", () => {
    const onChange = vi.fn();
    render(
      <SelectDropdown
        value="frigo"
        options={OPTIONS}
        onChange={onChange}
        ariaLabel="Zone de rangement"
        align="left"
      />
    );

    const trigger = screen.getByRole("button", { name: "Zone de rangement" });
    expect(trigger).toHaveTextContent("Frigo");

    fireEvent.click(trigger);
    expect(screen.getByRole("listbox", { name: "Zone de rangement" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("option", { name: "Placard" }));
    expect(onChange).toHaveBeenCalledWith("placard");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();

    fireEvent.click(trigger);
    expect(screen.getByRole("listbox")).toBeInTheDocument();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });
});
