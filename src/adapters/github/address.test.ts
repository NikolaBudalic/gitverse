import { expect, test } from "vitest";
import { repositoryAddress } from "./address";

test.each([
  "An-Owner/site.v2_test",
  "github.com/An-Owner/site.v2_test",
  "https://github.com/An-Owner/site.v2_test",
  " An-Owner/site.v2_test.git/ ",
  "github.com/An-Owner/site.v2_test/",
  "HTTPS://GitHub.com/An-Owner/site.v2_test.GIT",
])("normalizes %s without changing the names", (address) => {
  expect(repositoryAddress(address)).toEqual({
    owner: "An-Owner",
    repo: "site.v2_test",
  });
});

test("dots inside a repository name are preserved", () => {
  expect(repositoryAddress("sample/.github.git/")).toEqual({
    owner: "sample",
    repo: ".github",
  });
  expect(repositoryAddress("sample/tool.git.js")?.repo).toBe("tool.git.js");
});

test.each([
  "",
  "sample",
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
