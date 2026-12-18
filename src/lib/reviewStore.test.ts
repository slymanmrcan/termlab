import { describe, expect, it } from "vitest";
import {
  filterReviewItems,
  getReviewSuccessCount,
  recordReviewAttempt,
  REVIEW_MASTERY_TARGET,
  sortReviewItemsForDrill,
  type ReviewItem,
} from "./reviewStore";

const makeItem = (overrides: Partial<ReviewItem> = {}): ReviewItem => ({
  id: "q-1",
  topic: "networking",
  level: "junior",
  scenario: "Dinleyen TCP portlarını listele.",
  answer: "ss -tlnp",
  hint: "ss ile dinleyen soketleri göster.",
  addedAt: 1000,
  reason: "wrong",
  ...overrides,
});

describe("reviewStore helpers", () => {
  it("handles legacy ReviewItems without successCount or lastReviewedAt", () => {
    const legacy = makeItem();
    expect(getReviewSuccessCount(legacy)).toBe(0);

    const first = recordReviewAttempt([legacy], legacy.id, true, 5000);
    expect(first.mastered).toBe(false);
    expect(first.nextCount).toBe(1);
    expect(first.items).toHaveLength(1);
    expect(first.items[0].successCount).toBe(1);
    expect(first.items[0].lastReviewedAt).toBe(5000);
  });

  it("graduates an item once it reaches REVIEW_MASTERY_TARGET consecutive successes", () => {
    const item = makeItem({ successCount: REVIEW_MASTERY_TARGET - 1 });
    const result = recordReviewAttempt([item], item.id, true, 9000);

    expect(result.mastered).toBe(true);
    expect(result.nextCount).toBe(REVIEW_MASTERY_TARGET);
    expect(result.items).toEqual([]);
  });

  it("resets successCount to 0 on a wrong attempt", () => {
    const item = makeItem({ successCount: 1 });
    const result = recordReviewAttempt([item], item.id, false, 7000);

    expect(result.mastered).toBe(false);
    expect(result.nextCount).toBe(0);
    expect(result.items[0].successCount).toBe(0);
    expect(result.items[0].lastReviewedAt).toBe(7000);
  });

  it("filters items by topic and reason", () => {
    const items = [
      makeItem({ id: "a", topic: "networking", reason: "wrong" }),
      makeItem({ id: "b", topic: "docker", reason: "revealed" }),
      makeItem({ id: "c", topic: "docker", reason: "wrong" }),
    ];

    expect(filterReviewItems(items, { topic: "docker" }).map((i) => i.id)).toEqual(["b", "c"]);
    expect(filterReviewItems(items, { reason: "wrong" }).map((i) => i.id)).toEqual(["a", "c"]);
    expect(filterReviewItems(items, { topic: "docker", reason: "wrong" }).map((i) => i.id)).toEqual([
      "c",
    ]);
  });

  it("sorts drill cards by lowest successCount then oldest lastReviewedAt", () => {
    const items = [
      makeItem({ id: "once", successCount: 1, lastReviewedAt: 100 }),
      makeItem({ id: "recent-zero", successCount: 0, lastReviewedAt: 500 }),
      makeItem({ id: "never-zero", successCount: 0 }),
    ];

    expect(sortReviewItemsForDrill(items).map((i) => i.id)).toEqual([
      "never-zero",
      "recent-zero",
      "once",
    ]);
  });
});
