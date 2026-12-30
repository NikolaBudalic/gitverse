// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { App } from "./App";

afterEach(cleanup);

test("the main landmark identifies GitVerse and links to its public repository", () => {
  render(<App />);
  const main = within(screen.getByRole("main"));

  expect(
    main.getByRole("heading", {
      level: 1,
      name: /Explore your code\.\s*Understand your universe\./,
    }),
  ).toBeTruthy();
  expect(main.getByText("GitVerse")).toBeTruthy();
  const link = main.getByRole("link", { name: "View project on GitHub" });
  expect(link.getAttribute("href")).toBe(
    "https://github.com/NikolaBudalic/gitverse",
  );
});
