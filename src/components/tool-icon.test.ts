import { expect, test } from "bun:test";

import { TOOLS } from "@/lib/tools";
import { hasIcon } from "./tool-icon";

test("every tool has an icon", () => {
  expect(TOOLS.filter((tool) => !hasIcon(tool.id)).map((tool) => tool.id)).toEqual([]);
});
