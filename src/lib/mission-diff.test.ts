import { describe, expect, it } from "vitest";
import { planItemSync } from "./mission-diff";

describe("planItemSync", () => {
  it("preserves existing UUIDs when editing or reordering items", () => {
    const plan = planItemSync(
      ["id-1", "id-2"],
      [
        { id: "id-2", label: "Moved first" },
        { id: "id-1", label: "Moved second" },
      ],
    );

    expect(plan.toUpdate).toEqual([
      { id: "id-2", position: 0, item: { id: "id-2", label: "Moved first" } },
      { id: "id-1", position: 1, item: { id: "id-1", label: "Moved second" } },
    ]);
    expect(plan.toInsert).toEqual([]);
    expect(plan.toDeleteIds).toEqual([]);
  });

  it("updates kept items, inserts new items, and deletes only removed items", () => {
    const plan = planItemSync(
      ["id-1", "id-2", "id-3"],
      [
        { label: "Brand new at 0" },
        { id: "id-2", label: "Edited #2" },
        { label: "Brand new at 2" },
      ],
    );

    expect(plan.toUpdate).toEqual([
      { id: "id-2", position: 1, item: { id: "id-2", label: "Edited #2" } },
    ]);
    expect(plan.toInsert).toEqual([
      { position: 0, item: { label: "Brand new at 0" } },
      { position: 2, item: { label: "Brand new at 2" } },
    ]);
    expect(plan.toDeleteIds).toEqual(["id-1", "id-3"]);
  });

  it("ignores unknown/foreign IDs and treats duplicate incoming IDs as new inserts", () => {
    const plan = planItemSync(
      ["id-1"],
      [
        { id: "id-1", label: "First valid" },
        { id: "id-1", label: "Duplicate copy" },
        { id: "foreign-id", label: "Injected ID" },
      ],
    );

    expect(plan.toUpdate).toEqual([
      { id: "id-1", position: 0, item: { id: "id-1", label: "First valid" } },
    ]);
    expect(plan.toInsert).toEqual([
      { position: 1, item: { id: "id-1", label: "Duplicate copy" } },
      { position: 2, item: { id: "foreign-id", label: "Injected ID" } },
    ]);
    expect(plan.toDeleteIds).toEqual([]);
  });

  it("deletes all existing rows when incoming list is empty", () => {
    const plan = planItemSync(["id-1", "id-2"], []);
    expect(plan.toUpdate).toEqual([]);
    expect(plan.toInsert).toEqual([]);
    expect(plan.toDeleteIds).toEqual(["id-1", "id-2"]);
  });
});
