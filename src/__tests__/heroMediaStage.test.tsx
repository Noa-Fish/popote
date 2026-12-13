import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import type { Recipe } from "../domain/models/recipe";
import { HeroMediaStage, MAX_STEP_REPLAYS } from "../features/recipes/components/HeroMediaStage";

const sampleRecipe: Recipe = {
  id: "rec-1",
  slug: "lasagnes-test",
  title: "Lasagnes test",
  description: "",
  author: null,
  backgroundColor: "#9e1f1c",
  backgroundPatternUrl: "",
  difficulty: 1,
  likes: 100,
  votesCount: 10,
  calories: 500,
  nutritionalFacts: [],
  utensils: [],
  scores: [],
  rating: 4.5,
  preparationTime: 10,
  cookingTime: 20,
  totalTime: 30,
  covers: 2,
  priceLevel: 1,
  priceLabel: "",
  eatingHabits: {},
  image: "https://example.com/poster.webp",
  video: "https://example.com/video.mp4",
  constituents: [
    {
      id: "ing-1",
      name: "Courgette",
      quantityPerCover: 1,
      isOptional: false,
      imageUrl: "",
      unit: null,
    },
  ],
  directions: [
    {
      label: "Coupez les courgettes.",
      videoTimecodeStart: 10,
      involvedIngredients: [],
    },
    {
      label: "Enfournez 20 minutes.",
      videoTimecodeStart: 20,
      involvedIngredients: [],
    },
  ],
};

function StageHarness({ onStepSpy }: { onStepSpy?: (idx: number) => void }) {
  const [stepIdx, setStepIdx] = useState(-1);
  return (
    <HeroMediaStage
      recipe={sampleRecipe}
      covers={2}
      playingVideo={true}
      activeStepIndex={stepIdx}
      onStartVideo={() => {}}
      onCloseVideo={() => {}}
      onActiveStepChange={(next) => {
        setStepIdx(next);
        onStepSpy?.(next);
      }}
      onBack={() => {}}
    />
  );
}

describe("HeroMediaStage step lock & 5x replay", () => {
  it("stays on the current step, replays 5 times, then pauses until arrow click", () => {
    const stepSpy = vi.fn();
    const { container } = render(<StageHarness onStepSpy={stepSpy} />);
    const video = container.querySelector("video")!;
    expect(video).toBeTruthy();

    const playMock = vi.fn().mockResolvedValue(undefined);
    const pauseMock = vi.fn();
    video.play = playMock;
    video.pause = pauseMock;
    Object.defineProperty(video, "duration", { value: 30, configurable: true });

    fireEvent.loadedMetadata(video);
    expect(
      screen.getAllByText("Assurez-vous de bien avoir tous vos ingrédients.").length
    ).toBeGreaterThan(0);

    // Simulate reaching the end of Intro (10s) 5 times -> should replay 5 times from 0s
    for (let i = 1; i <= MAX_STEP_REPLAYS; i++) {
      video.currentTime = 10;
      fireEvent.timeUpdate(video);
      expect(video.currentTime).toBe(0);
      expect(playMock).toHaveBeenCalledTimes(i);
      expect(pauseMock).not.toHaveBeenCalled();
      expect(stepSpy).not.toHaveBeenCalled();
      fireEvent.seeked(video);
    }

    // After the 5th replay finishes, reaching 10s pauses instead of replaying or advancing
    video.currentTime = 10;
    fireEvent.timeUpdate(video);
    expect(pauseMock).toHaveBeenCalledTimes(1);
    expect(playMock).toHaveBeenCalledTimes(MAX_STEP_REPLAYS);
    expect(stepSpy).not.toHaveBeenCalled();

    // Clicking the Next arrow advances to Étape 1 (10s -> 20s) and resets the 5x replay cycle
    const nextBtn = screen.getByLabelText("Étape suivante");
    fireEvent.click(nextBtn);
    expect(stepSpy).toHaveBeenLastCalledWith(0);
    expect(video.currentTime).toBe(10);
    expect(playMock).toHaveBeenCalledTimes(MAX_STEP_REPLAYS + 1);
    fireEvent.seeked(video);

    // Verify Étape 1 also loops back to 10s when reaching 20s
    video.currentTime = 20;
    fireEvent.timeUpdate(video);
    expect(video.currentTime).toBe(10);
    expect(playMock).toHaveBeenCalledTimes(MAX_STEP_REPLAYS + 2);
  });
});
