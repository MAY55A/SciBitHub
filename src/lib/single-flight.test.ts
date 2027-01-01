import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";

const pagePath = path.join(__dirname, "../../app/(auth-pages)/sign-up/confirmation/page.tsx");
const pageSource = readFileSync(pagePath, "utf8");

// Page-level checks: the confirmation page must use the single-flight guard,
// disable the Sign up button while the request runs, and clear the form only after it finishes.
test("confirmation page wraps sign-up in createSingleFlight", () => {
  assert.match(pageSource, /createSingleFlight\(/, "confirmation page must wrap sign-up in createSingleFlight");
});

test("confirmation page disables the Sign up button while signing up", () => {
  assert.match(
    pageSource,
    /<Button[^>]*disabled=\{[^}]*isSubmitting[^}]*\}/,
    "confirmation page must disable the Sign up button while signing up",
  );
});

test("confirmation page clears form data only after sign-up finishes", () => {
  assert.match(
    pageSource,
    /await signUpAction\(data\);\s*clearFormData\(\);/,
    "confirmation page must clear form data only after sign-up finishes",
  );
});

// Helper behaviour. Imported dynamically so a missing module fails only these tests.
test("second call while the first is pending is ignored", async () => {
  const { createSingleFlight } = await import("./single-flight");
  const calls: string[] = [];
  let release!: () => void;
  const gate = new Promise<void>((resolve) => (release = resolve));

  const submit = createSingleFlight(async (data: string) => {
    calls.push(data);
    await gate;
  });

  const first = submit("first");
  const second = await submit("second");
  release();
  const firstResult = await first;

  assert.equal(firstResult, true);
  assert.equal(second, false);
  assert.deepEqual(calls, ["first"]);
});

test("a new call is accepted after the previous one settles", async () => {
  const { createSingleFlight } = await import("./single-flight");
  const calls: string[] = [];
  const submit = createSingleFlight(async (data: string) => {
    calls.push(data);
  });

  assert.equal(await submit("a"), true);
  assert.equal(await submit("b"), true);
  assert.deepEqual(calls, ["a", "b"]);
});
