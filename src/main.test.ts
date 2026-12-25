// @vitest-environment jsdom
import { expect, test } from "vitest";

test("startup explains why it cannot mount without a root element", async () => {
  await expect(import("./main")).rejects.toThrow("Missing #root element");
});
