import { expect, it } from "vitest";

import { gameContent } from "../../src/content/gameContent.ts";
import { validateContent } from "../../src/content/validateContent.ts";

it("validates production Game Content without issues", () => {
  const issues = validateContent(gameContent, "src/content/gameContent.ts");

  expect(issues, issues.map((issue) => JSON.stringify(issue)).join("\n")).toEqual([]);
});
