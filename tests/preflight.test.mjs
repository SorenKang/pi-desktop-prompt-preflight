import assert from "node:assert/strict";
import { setImmediate } from "node:timers/promises";
import test from "node:test";
import main from "../main.js";
import { buildCandidates, displayText, prepareDraft } from "../renderer/draft.mjs";

const mark = "\uFFFC";
const snapshot = {
  generation: 14,
  text: `先看 ${mark} 和 ${mark}，只给建议，不要改文件。`,
  marks: [{ id: "file-one", kind: "host", label: "example.txt" }, { id: "other", kind: "plugin", label: "规则" }],
};

function host(t, complete, models = [{ key: "mock/one" }, { key: "mock/default", isDefault: true }]) {
  globalThis.pi = { models: { list: async () => models }, agent: { complete } };
  t.after(() => {
    main.onUnload();
    delete globalThis.pi;
  });
  return main.onRendererCall;
}

test("only anonymous tokens go to the model, and both references are restored by ID", () => {
  const draft = prepareDraft(snapshot);
  assert.equal(draft.text, "先看 [[PI_REF_1]] 和 [[PI_REF_2]]，只给建议，不要改文件。");
  const { options } = buildCandidates({ concise: "仅基于 [[PI_REF_1]]、[[PI_REF_2]] 提建议，不修改文件。" }, draft);
  assert.deepEqual(options[0].payload, {
    expectedGeneration: 14,
    text: `仅基于 ${mark}、${mark} 提建议，不修改文件。`,
    marks: [{ id: "file-one" }, { id: "other" }],
  });
  assert.match(displayText(options[0].payload.text, snapshot.marks), /〔example\.txt〕、〔规则〕/);
});

test("missing, reordered, duplicated, and forged reference markers cannot be applied", () => {
  const draft = prepareDraft(snapshot);
  for (const concise of [
    "缺标记 [[PI_REF_1]]",
    "逆序 [[PI_REF_2]]、[[PI_REF_1]]",
    "重复 [[PI_REF_1]]、[[PI_REF_2]]、[[PI_REF_2]]",
    "新增 [[PI_REF_1]]、[[PI_REF_3]]",
    `假的 ${mark} [[PI_REF_1]]、[[PI_REF_2]]`,
  ]) {
    assert.deepEqual(buildCandidates({ concise }, draft), { options: [], invalid: true });
  }
});

test("empty and oversized drafts are rejected, literal marker text does not collide", () => {
  assert.equal(prepareDraft({ text: ` ${mark}`, marks: [snapshot.marks[0]] }).error, "empty-draft");
  assert.equal(prepareDraft({ text: "字".repeat(8_001), marks: [] }).error, "draft-too-long");
  const draft = prepareDraft({ generation: 2, text: `包含 [[PI_REF_1]] 和 ${mark}`, marks: [snapshot.marks[0]] });
  const { options } = buildCandidates({ concise: `保留 [[PI_REF_1]] 和 ${draft.tokens[0]}` }, draft);
  assert.equal(options[0].payload.text, `保留 [[PI_REF_1]] 和 ${mark}`);
});

test("unchanged and duplicate candidates do not create extra choices", () => {
  const draft = prepareDraft({ generation: 1, text: "只整理草稿。", marks: [] });
  assert.deepEqual(buildCandidates({ concise: draft.text }, draft), { options: [], invalid: false });
  const { options } = buildCandidates({ concise: "只编辑草稿。", structured: "只编辑草稿。" }, draft);
  assert.equal(options.length, 1);
  assert.equal(options[0].kind, "concise");
});

test("slow completion stays outside the start RPC and uses one request with no session context", async (t) => {
  const draft = prepareDraft(snapshot);
  let finish;
  const requests = [];
  const call = host(t, (input) => {
    requests.push(input);
    return new Promise((resolve) => { finish = resolve; });
  });
  const job = call("start", { draft: draft.text });
  assert.deepEqual(call("status", job), { pending: true });
  assert.deepEqual(call("start", { draft: "再试一次" }), { error: "busy" });
  await setImmediate();
  assert.equal(requests.length, 1);
  assert.equal(requests[0].modelKey, "mock/default");
  assert.deepEqual(requests[0].messages, [{ role: "user", content: draft.text }]);
  assert.equal(requests[0].includeSessionContext, undefined);
  finish({ text: '```json\n{"question":null,"concise":"整理稿","structured":null}\n```' });
  await setImmediate();
  assert.deepEqual(call("status", job), { concise: "整理稿", structured: null });
  assert.deepEqual(call("status", job), { error: "expired" });
});

test("clarification takes precedence over any generated rewrite", async (t) => {
  const call = host(t, async () => ({ text: '{"question":"是否保留 CSV？","concise":"新增 Excel"}' }));
  const job = call("start", { draft: "导出支持 Excel。" });
  await setImmediate();
  assert.deepEqual(call("status", job), { question: "是否保留 CSV？" });
});

test("discarded completion cannot produce a review, and a later request can run", async (t) => {
  let finish;
  const call = host(t, () => new Promise((resolve) => { finish = resolve; }));
  const job = call("start", { draft: "草稿" });
  assert.deepEqual(call("discard", job), { ok: true });
  assert.deepEqual(call("status", job), { error: "expired" });
  await setImmediate();
  finish({ text: '{"concise":"另一个草稿"}' });
  await setImmediate();
  assert.ok(call("start", { draft: "新草稿" }).id > job.id);
});

test("invalid model output fails closed", async (t) => {
  const call = host(t, async () => ({ text: "我会立刻开始工作。" }));
  const job = call("start", { draft: "先考虑方案" });
  await setImmediate();
  assert.deepEqual(call("status", job), { error: "invalid-result" });
});

test("lack of a ready model keeps the draft untouched", async (t) => {
  const call = host(t, () => assert.fail("unexpected completion"), []);
  const job = call("start", { draft: "梳理一下需求" });
  await setImmediate();
  assert.deepEqual(call("status", job), { error: "no-model" });
});
