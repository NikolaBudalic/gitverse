// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { Button, Input } from "./controls";

afterEach(cleanup);
test("controls forward labels and only explicit submit buttons submit", () => {
  const submit = vi.fn((event: React.FormEvent) => event.preventDefault());
  render(
    <form onSubmit={submit}>
      <label htmlFor="url">Repository</label>
      <Input id="url" type="url" required aria-describedby="help" />
      <span id="help">Use a public URL</span>
      <Button variant="outline">Clear</Button>
      <Button type="submit">Explore</Button>
    </form>,
  );
  const input = screen.getByRole("textbox", { name: "Repository" });
  expect(input.getAttribute("aria-describedby")).toBe("help");
  fireEvent.change(input, {
    target: { value: "https://github.com/NikolaBudalic/gitverse" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Clear" }));
  expect(submit).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Explore" }));
  expect(submit).toHaveBeenCalledTimes(1);
});
