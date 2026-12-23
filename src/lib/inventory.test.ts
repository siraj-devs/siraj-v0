import { describe, expect, it } from "bun:test";
import {
  applyMovement,
  INVENTORY_IMAGE_MAX_BYTES,
  INVENTORY_NOTE_MAX,
  INVENTORY_QUANTITY_MAX,
  inventoryImageError,
  inventoryImagePath,
  stockStatus,
  validateInventoryItem,
  validateMovementNote,
  validateStartingQuantity,
} from "./inventory";

describe("applyMovement", () => {
  it("adds what was bought and takes out what was used", () => {
    const bought = applyMovement(0, "add", 15);
    expect(bought).toEqual({ ok: true, value: { delta: 15, quantity: 15 } });
    const used = applyMovement(15, "remove", 10);
    expect(used).toEqual({ ok: true, value: { delta: -10, quantity: 5 } });
  });

  it("allows taking out everything, but not more", () => {
    expect(applyMovement(5, "remove", 5)).toEqual({
      ok: true,
      value: { delta: -5, quantity: 0 },
    });
    expect(applyMovement(5, "remove", 6).ok).toBe(false);
    expect(applyMovement(0, "remove", 1).ok).toBe(false);
  });

  it("refuses zero, negative, fractional and non-numeric amounts", () => {
    for (const amount of [0, -3, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(applyMovement(5, "add", amount).ok).toBe(false);
      expect(applyMovement(5, "remove", amount).ok).toBe(false);
    }
  });

  it("refuses going over the maximum", () => {
    expect(applyMovement(INVENTORY_QUANTITY_MAX, "add", 1).ok).toBe(false);
  });
});

describe("validateStartingQuantity", () => {
  it("accepts zero and whole numbers only", () => {
    expect(validateStartingQuantity(0).ok).toBe(true);
    expect(validateStartingQuantity(15).ok).toBe(true);
    expect(validateStartingQuantity(-1).ok).toBe(false);
    expect(validateStartingQuantity(2.5).ok).toBe(false);
    expect(validateStartingQuantity(Number.NaN).ok).toBe(false);
  });
});

describe("validateInventoryItem", () => {
  it("trims text and needs a name but no description", () => {
    expect(
      validateInventoryItem({ name: "  كراسي ", description: " " }),
    ).toEqual({ ok: true, value: { name: "كراسي", description: "" } });
    expect(validateInventoryItem({ name: "  ", description: "x" }).ok).toBe(
      false,
    );
  });
});

describe("validateMovementNote", () => {
  it("needs some text, trims it, and limits its length", () => {
    expect(validateMovementNote(" شراء جديد ")).toEqual({
      ok: true,
      value: "شراء جديد",
    });
    expect(validateMovementNote("").ok).toBe(false);
    expect(validateMovementNote("   ").ok).toBe(false);
    expect(validateMovementNote("x".repeat(INVENTORY_NOTE_MAX)).ok).toBe(true);
    expect(validateMovementNote("x".repeat(INVENTORY_NOTE_MAX + 1)).ok).toBe(
      false,
    );
  });
});

describe("stockStatus", () => {
  it("is out only at zero", () => {
    expect(stockStatus(0)).toBe("out");
    expect(stockStatus(1)).toBe("available");
  });
});

describe("inventory images", () => {
  it("accepts small JPEG, PNG and WebP files", () => {
    expect(inventoryImageError({ type: "image/webp", size: 10 })).toBeNull();
    expect(
      inventoryImageError({ type: "image/svg+xml", size: 10 }),
    ).not.toBeNull();
    expect(
      inventoryImageError({ type: "constructor", size: 10 }),
    ).not.toBeNull();
    expect(
      inventoryImageError({
        type: "image/png",
        size: INVENTORY_IMAGE_MAX_BYTES + 1,
      }),
    ).not.toBeNull();
  });

  it("returns the object path for inventory uploads only", () => {
    const base = "http://127.0.0.1:54321/storage/v1/object/public";
    expect(inventoryImagePath(`${base}/inventory/a.png`)).toBe("a.png");
    expect(inventoryImagePath(`${base}/courses/a.png`)).toBeNull();
    expect(inventoryImagePath(null)).toBeNull();
  });
});
