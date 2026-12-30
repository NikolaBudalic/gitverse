import { expect, test } from "vitest";
import { repositoryAddress } from "./repository";

test("a full repository URL preserves the owner and project name", () => {
  expect(repositoryAddress("https://github.com/An-Owner/site.v2_test")).toEqual(
    { owner: "An-Owner", repo: "site.v2_test" },
  );
});

test.each([
  "",
  "sample/counter",
  "http://github.com/a/b",
  "https://github.com.evil.test/a/b",
  "https://user@github.com/a/b",
  "https://github.com/a/..",
  "https://github.com/a/x/../b",
  "https://github.com/a/b%2Fc",
  "https://github.com/a/b?token=x",
  "https://github.com/a/b#readme",
  "https://github.com/a/b/tree/main",
])("rejects unsupported input %j", (value) => {
  expect(repositoryAddress(value)).toBeNull();
});
