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

  it("portals inline menu inside an enclosing dialog", () => {
    const onChange = vi.fn();
    render(
      <dialog open>
        <SelectDropdown
          variant="inline"
          value="frigo"
          options={OPTIONS}
          onChange={onChange}
          ariaLabel="Unité"
        />
      </dialog>
    );

    fireEvent.click(screen.getByRole("button", { name: "Unité" }));
    const listbox = screen.getByRole("listbox", { name: "Unité" });
    expect(screen.getByRole("dialog").contains(listbox)).toBe(true);

    fireEvent.click(screen.getByRole("option", { name: "Congélateur" }));
    expect(onChange).toHaveBeenCalledWith("congelateur");
  });

  it("offsets fixed menu coordinates when the enclosing dialog has a transform", () => {
    render(
      <dialog open style={{ transform: "translateY(0)" }}>
        <SelectDropdown
          variant="inline"
          value="frigo"
          options={OPTIONS}
          onChange={vi.fn()}
          ariaLabel="Unité"
        />
      </dialog>
    );

    const dialog = screen.getByRole("dialog");
    const trigger = screen.getByRole("button", { name: "Unité" });

    dialog.getBoundingClientRect = () =>
      ({
        top: 200,
        left: 20,
        right: 370,
        bottom: 700,
        width: 350,
        height: 500,
        x: 20,
        y: 200,
        toJSON: () => {},
      }) as DOMRect;

    trigger.getBoundingClientRect = () =>
      ({
        top: 400,
        left: 220,
        right: 290,
        bottom: 444,
        width: 70,
        height: 44,
        x: 220,
        y: 400,
        toJSON: () => {},
      }) as DOMRect;

    fireEvent.click(trigger);
    const listbox = screen.getByRole("listbox", { name: "Unité" });
    // Viewport top = 444 + 8 = 452 -> offset by dialog.top (200) = 252px
    expect(listbox.style.top).toBe("252px");
    // Viewport left = 290 - 136 = 154 -> offset by dialog.left (20) = 134px
    expect(listbox.style.left).toBe("134px");
  });
});
