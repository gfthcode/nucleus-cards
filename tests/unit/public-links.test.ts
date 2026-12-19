import { describe, expect, it } from "vitest";
import { copyTarget, examplePath } from "@/lib/public-links";

const main = "https://nucleus-cards.vercel.app";
const mirror = "https://nucleus-cards-gfthcode.netlify.app";

describe("public share destinations", () => {
  it("keeps a working production mirror and strips tracking and fragments", () => {
    expect(copyTarget(main + examplePath + "?ref=private#note", mirror)).toBe(mirror + examplePath);
    expect(copyTarget(main + "/cards/2", mirror)).toBe(mirror + "/cards/2");
  });
  it("does not distribute local, preview or lookalike origins", () => {
    for (const origin of ["http://localhost:3000", "https://deploy-preview-7--nucleus-cards-gfthcode.netlify.app", mirror + ".example.org", main]) {
      expect(copyTarget(main + examplePath, origin)).toBe(main + examplePath);
    }
  });
});
