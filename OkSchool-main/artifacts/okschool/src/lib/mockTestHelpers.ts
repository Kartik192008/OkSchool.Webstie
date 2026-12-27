/**
 * Shared helpers for mock-test questions.
 *
 * A question is "numeric" (JEE integer-type) when it has NO option text at all
 * - the student types the answer instead of picking A/B/C/D. This is detected
 * from the data itself, so it works for both uploaded JSON and saved tests.
 */

const OPTION_KEYS = ["optionA", "optionB", "optionC", "optionD"] as const;

export type AnyQuestion = {
  [key: string]: unknown;
};

/** True when at least one option (A-D) has text. */
export function hasOptions(q: AnyQuestion | null | undefined): boolean {
  if (!q) return false;
  return OPTION_KEYS.some((key) => {
    const v = q[key];
    return v != null && String(v).trim() !== "";
  });
}

/** True for integer/numeric-answer questions (no MCQ options). */
export function isNumericQuestion(q: AnyQuestion | null | undefined): boolean {
  return !hasOptions(q);
}

/**
 * Whether a typed/selected answer matches the question's correct answer.
 * MCQ: case-insensitive letter match. Numeric: trimmed string equality so
 * "1283", "1283 " or 1283 (number) all count as correct.
 */
export function answerMatches(
  q: AnyQuestion | null | undefined,
  selected: string | number | null | undefined,
  correct: string | number | null | undefined
): boolean {
  if (selected == null) return false;
  if (isNumericQuestion(q)) {
    return String(selected).trim() === String(correct ?? "").trim();
  }
  return String(selected).trim().toUpperCase() === String(correct ?? "").trim().toUpperCase();
}
