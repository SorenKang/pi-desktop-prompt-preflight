const MARK = "\uFFFC";
const DRAFT_LIMIT = 24_000;

export function prepareDraft(snapshot) {
  const encoder = new TextEncoder();
  if (encoder.encode(snapshot.text).length > DRAFT_LIMIT) return { error: "draft-too-long" };
  const parts = snapshot.text.split(MARK);
  const marks = snapshot.marks;
  if (parts.length !== marks.length + 1 || !parts.join("").trim()) {
    return { error: "empty-draft" };
  }

  // Use a prefix not already in the draft so literal user text cannot impersonate a reference.
  let underscores = 1;
  for (const [prefix] of snapshot.text.matchAll(/\[\[PI_REF_+/g)) {
    underscores = Math.max(underscores, prefix.length - "[[PI_REF".length + 1);
  }
  const prefix = "[[PI_REF" + "_".repeat(underscores);
  const tokens = marks.map((_, index) => `${prefix}${index + 1}]]`);
  const text = parts.reduce((draft, part, index) => draft + (tokens[index - 1] ?? "") + part, "").trim();
  if (encoder.encode(text).length > DRAFT_LIMIT) return { error: "draft-too-long" };
  return { snapshot, text, prefix, tokens };
}

function candidatePayload(candidate, draft) {
  if (typeof candidate !== "string" || !candidate.trim() || candidate.includes(MARK)) return null;
  const parts = candidate.trim().split(draft.prefix);
  if (parts.length !== draft.tokens.length + 1) return null;
  let text = parts[0];
  for (const [index, token] of draft.tokens.entries()) {
    const remainder = parts[index + 1];
    const suffix = token.slice(draft.prefix.length);
    if (!remainder.startsWith(suffix)) return null;
    text += MARK + remainder.slice(suffix.length);
  }
  if (!text.replaceAll(MARK, "").trim()) return null;
  return {
    expectedGeneration: draft.snapshot.generation,
    text,
    marks: draft.snapshot.marks.map(({ id }) => ({ id })),
  };
}

export function buildCandidates(result, draft) {
  const original = draft.snapshot.text.trim();
  const seen = new Set([original]);
  const options = [];
  let invalid = false;
  for (const kind of ["concise", "structured"]) {
    if (!result[kind]) continue;
    const payload = candidatePayload(result[kind], draft);
    if (!payload) {
      invalid = true;
    } else if (!seen.has(payload.text)) {
      seen.add(payload.text);
      options.push({ kind, payload });
    }
  }
  return { options, invalid };
}

export function displayText(text, marks) {
  let index = 0;
  return text.replaceAll(MARK, () => `〔${marks[index++]?.label ?? "引用"}〕`);
}
