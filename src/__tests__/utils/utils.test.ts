import { describe, expect, it, vi } from "vitest";
import { areEqualArrays, debounce, formatDate } from "@/src/utils/utils";

describe("core utility helpers", () => {
  describe("areEqualArrays", () => {
    it("returns true for arrays with the same items regardless of order", () => {
      expect(areEqualArrays(["b", "a"], ["a", "b"])).toBe(true);
    });

    it("returns false for arrays of different lengths or elements", () => {
      expect(areEqualArrays(["a"], ["a", "b"])).toBe(false);
      expect(areEqualArrays(["a", "c"], ["a", "b"])).toBe(false);
    });

    it("treats undefined and empty arrays as equal", () => {
      expect(areEqualArrays(undefined, undefined)).toBe(true);
      expect(areEqualArrays(undefined, [])).toBe(true);
      expect(areEqualArrays([], undefined)).toBe(true);
      expect(areEqualArrays(undefined, ["a"])).toBe(false);
    });
  });

  describe("debounce", () => {
    it("delays invocation until the wait window elapses", () => {
      vi.useFakeTimers();
      const fn = vi.fn();
      const debounced = debounce(fn, 200);

      debounced("first");
      debounced("second");
      expect(fn).not.toHaveBeenCalled();

      vi.advanceTimersByTime(200);
      expect(fn).toHaveBeenCalledTimes(1);
      expect(fn).toHaveBeenCalledWith("second");
      vi.useRealTimers();
    });
  });

  describe("formatDate", () => {
    it("formats same-day timestamps as Today and multi-day timestamps relatively", () => {
      const todayIso = new Date().toISOString();
      const threeDaysAgoIso = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString();

      expect(formatDate(todayIso)).toBe("Today");
      expect(formatDate(threeDaysAgoIso)).toBe("3d ago");
    });

    it("labels yesterday as Yesterday across a month boundary", () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date(2026, 2, 1, 12, 0, 0));

      expect(formatDate(new Date(2026, 1, 28, 12, 0, 0).toISOString())).toBe("Yesterday");
      expect(formatDate(new Date(2026, 1, 28, 12, 0, 0).toISOString(), true)).toBe("Yesterday at 12:00 PM");

      vi.useRealTimers();
    });
  });
});