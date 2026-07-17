import { describe, expect, it } from "vitest";
import { sha256Hex } from "./hash";

describe("sha256Hex", () => {
  it("creates stable hashes", async () => {
    await expect(sha256Hex("prism")).resolves.toBe(await sha256Hex("prism"));
    expect(await sha256Hex("prism")).not.toBe(await sha256Hex("other"));
  });
});
