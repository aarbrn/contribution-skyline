import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import Page from "./page";

test("renders the placeholder heading", () => {
  render(<Page />);
  expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
  expect(screen.getByRole("heading", { level: 1, name: "contribution-skyline" })).toBeDefined();
});
