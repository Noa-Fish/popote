import { describe, expect, it, vi } from "vitest";
import { createPwaUpdater, type SwRegistrationLike } from "../app/pwaUpdate";

function makeRegistration(overrides: Partial<SwRegistrationLike> = {}): SwRegistrationLike {
  return {
    installing: null,
    waiting: null,
    update: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  };
}

describe("createPwaUpdater", () => {
  it("throttles visibilitychange update checks within 60 seconds", async () => {
    let currentTime = 1_000;
    const reg = makeRegistration();
    const updater = createPwaUpdater({
      hasController: true,
      isOnline: () => true,
      getVisibilityState: () => "visible",
      now: () => currentTime,
      reload: vi.fn(),
    });
    updater.setRegistration(reg);

    updater.handleVisibilityChange();
    await Promise.resolve();
    expect(reg.update).toHaveBeenCalledTimes(1);

    currentTime += 30_000;
    updater.handleVisibilityChange();
    await Promise.resolve();
    expect(reg.update).toHaveBeenCalledTimes(1);

    currentTime += 31_000;
    updater.handleVisibilityChange();
    await Promise.resolve();
    expect(reg.update).toHaveBeenCalledTimes(2);
  });

  it("ignores visibilitychange when page is hidden and checks on online event", async () => {
    const reg = makeRegistration();
    const updater = createPwaUpdater({
      hasController: true,
      isOnline: () => true,
      getVisibilityState: () => "hidden",
      reload: vi.fn(),
    });
    updater.setRegistration(reg);

    updater.handleVisibilityChange();
    await Promise.resolve();
    expect(reg.update).not.toHaveBeenCalled();

    updater.handleOnline();
    await Promise.resolve();
    expect(reg.update).toHaveBeenCalledTimes(1);
  });

  it("reloads only when a previous SW controlled the page and prevents reload loops", () => {
    const reload = vi.fn();
    const updater = createPwaUpdater({
      hasController: false,
      isOnline: () => true,
      getVisibilityState: () => "visible",
      reload,
    });

    // Very first SW activation should never force a reload.
    updater.handleControllerChange();
    expect(reload).not.toHaveBeenCalled();

    // Subsequent SW swap reloads once.
    updater.handleControllerChange();
    expect(reload).toHaveBeenCalledTimes(1);

    // Extra controllerchange events must not trigger a reload loop.
    updater.handleControllerChange();
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("returns accurate statuses for manual checkForUpdate(true)", async () => {
    let online = false;
    const updater = createPwaUpdater({
      hasController: true,
      isOnline: () => online,
      getVisibilityState: () => "visible",
      reload: vi.fn(),
    });

    expect(await updater.checkForUpdate(true)).toBe("offline");

    online = true;
    expect(await updater.checkForUpdate(true)).toBe("unsupported");

    const reg = makeRegistration();
    updater.setRegistration(reg);
    expect(await updater.checkForUpdate(true)).toBe("up-to-date");

    updater.setRegistration(makeRegistration({ waiting: {} }));
    expect(await updater.checkForUpdate(true)).toBe("updating");
  });
});
