// @vitest-environment node
import { ESLint } from "eslint";
import { expect, test } from "vitest";

const fixture = `export function Fixture({ html }: { html: string }) {
  return <div dangerouslySetInnerHTML={{ __html: html }} />;
}`;

test("react/no-danger is a lint error", { timeout: 30_000 }, async () => {
  const [result] = await new ESLint().lintText(fixture, { filePath: "app/no-danger-fixture.tsx" });
  const hits = result.messages.filter((m) => m.ruleId === "react/no-danger");
  expect(hits).toHaveLength(1);
  expect(hits[0].severity).toBe(2);
});
