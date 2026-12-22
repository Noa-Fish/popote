import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { FavoriteHeart } from "../components/ui/FavoriteHeart";

describe("FavoriteHeart", () => {
  it("does not burst on initial mount even when already filled", () => {
    const { container } = render(<FavoriteHeart filled />);
    expect(container.querySelector('[data-burst="true"]')).not.toBeInTheDocument();
  });

  it("triggers sparkle burst only when transitioning from false to true and clears on unlike", () => {
    const { container, rerender } = render(<FavoriteHeart filled={false} />);
    expect(container.querySelector('[data-burst="true"]')).not.toBeInTheDocument();

    rerender(<FavoriteHeart filled />);
    expect(container.querySelector('[data-burst="true"]')).toBeInTheDocument();

    rerender(<FavoriteHeart filled={false} />);
    expect(container.querySelector('[data-burst="true"]')).not.toBeInTheDocument();
  });
});
