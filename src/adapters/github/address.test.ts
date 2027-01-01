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
  "/sample/counter",
  "sample//counter",
  "sample/counter//",
  "sample/counter/.git",
  "sample/counter.git.git",
  "sample/.git",
  "sample/..git",
  "sample/...git/",
  "sample/.",
  "../counter",
  "sample/coun ter",
  "sample/coun\tter",
  "sample/counter\0",
  "sample/counter\\file",
  "git@github.com:a/b.git",
  "http://github.com/a/b",
  "javascript:sample/counter",
  "ssh://github.com/a/b",
  "//github.com/a/b",
  "https:/github.com/a/b",
  "https://github.com:443/a/b",
  "https://github.com./a/b",
  "https://www.github.com/a/b",
  "github.com.example.test/a/b",
  "g\u0456thub.com/a/b", // Cyrillic i
  "github.com/a/%2e%2e",
  "github.com/a/b%5Cextra",
  "github.com/a/b/./",
  "https://github.com/a/../b/c",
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
