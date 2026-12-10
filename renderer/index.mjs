import { createElement as h, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { buildCandidates, displayText, prepareDraft } from "./draft.mjs";
import { CSS } from "./styles.mjs";

const POLL_MS = 650;
const LABELS = { concise: "简洁版", structured: "结构版" };
const MESSAGES = {
  "empty-draft": "请先在输入框输入要整理的需求。",
  "draft-too-long": "草稿超过整理长度上限（24 KB），可以缩短后重试。",
  "no-model": "没有可用模型，请先在 PI-Desktop 设置中配置模型。",
  "model-failed": "模型请求失败。请检查模型配置或稍后重试。",
  "invalid-result": "模型未返回可用的整理稿，原稿已保留。",
  "busy": "上一次整理请求仍在完成，请稍后再试。",
  "reference-changed": "模型修改了引用标记，为保留附件和文件引用，未提供回填。",
  "no-change": "原稿已经清楚，没有需要回填的改写。",
  "stale": "草稿或会话已变化，旧结果不能回填。请关闭后重新整理。",
  "unavailable": "暂时无法整理，请关闭后重试。",
  "apply-failed": "回填未成功，原稿已保留。可关闭后重新整理。",
};

function button(className, text, props = {}) {
  return h("button", { type: "button", className, ...props }, text);
}

function pane(title, text, header) {
  return h("section", { className: "pp-pane", "aria-label": title },
    h("div", { className: "pp-pane-head" }, header ?? title),
    h("div", { className: "pp-text", tabIndex: 0 }, text),
  );
}

function useReview(pi, layer) {
  const [view, setView] = useState({ phase: "loading" });
  useEffect(() => {
    if (!layer) return;
    let active = true;
    let prepared;
    let jobId;
    let timer;
    let unsubscribe;
    const call = (method, args) => pi.dispatch("plugin.call", { method, args });

    function stop() {
      active = false;
      clearTimeout(timer);
      unsubscribe?.();
      unsubscribe = undefined;
      if (jobId !== undefined) {
        void call("discard", { id: jobId }).catch(() => {});
        jobId = undefined;
      }
    }

    const fail = (code) => {
      if (active) setView({ phase: "notice", code, prepared });
    };

    async function poll() {
      try {
        const result = await call("status", { id: jobId });
        if (!active) return;
        if (result.pending) {
          timer = setTimeout(poll, POLL_MS);
          return;
        }
        jobId = undefined;
        if (result.error) return fail(result.error);
        if (result.question) {
          const question = prepared.tokens.reduce((text, token, index) =>
            text.replaceAll(token, `〔${prepared.snapshot.marks[index].label}〕`), result.question);
          setView({ phase: "question", prepared, question });
          return;
        }
        const { options, invalid } = buildCandidates(result, prepared);
        if (!options.length) return fail(invalid ? "reference-changed" : "no-change");
        setView({ phase: "review", prepared, options, invalid });
      } catch {
        fail("unavailable");
      }
    }

    async function start() {
      try {
        prepared = prepareDraft(await pi.dispatch("composer.readDraft", {}));
        if (!active) return;
        if (prepared.error) return fail(prepared.error);
        setView({ phase: "loading", prepared });
        unsubscribe = pi.composer.subscribeDraft((latest) => {
          if (!active || latest?.generation === prepared.snapshot.generation) return;
          fail("stale");
          stop();
        });
        // A stale session must be rejected even if the subscription fires before it returns.
        if (!active) return stop();
        const result = await call("start", { draft: prepared.text });
        jobId = result.id;
        if (!active) return stop();
        if (result.error) return fail(result.error);
        timer = setTimeout(poll, POLL_MS);
      } catch {
        fail("unavailable");
      }
    }

    void start();
    return stop;
  }, [pi, layer]);
  return view;
}

function Dialog({ pi, layer, onClose }) {
  const view = useReview(pi, layer);
  const [selection, setSelection] = useState(0);
  const [writeError, setWriteError] = useState(null);
  const [applying, setApplying] = useState(false);
  const closingButton = useRef(null);
  const pendingWrite = useRef(false);
  useEffect(() => { closingButton.current?.focus(); }, []);

  const option = view.options?.[selection];
  const marks = view.prepared?.snapshot?.marks ?? [];
  const original = view.prepared?.snapshot?.text;
  const message = MESSAGES[writeError] ?? (view.code ? MESSAGES[view.code] ?? MESSAGES.unavailable : null);

  function apply() {
    if (!option || pendingWrite.current) return;
    pendingWrite.current = true;
    setApplying(true);
    // The host accepts replaceDraft only inside the confirmation's real input event.
    void pi.dispatch("composer.replaceDraft", option.payload).then(onClose, (error) => {
      pendingWrite.current = false;
      setApplying(false);
      setWriteError(error?.code === "PLUGIN_DRAFT_STALE" ? "stale" : "apply-failed");
    });
  }

  function handleKeys(event) {
    if (event.key === "Escape") {
      event.stopPropagation();
      event.preventDefault();
      onClose();
    } else if (event.key === "Tab") {
      const items = [...event.currentTarget.querySelectorAll('button:not([disabled]), [tabindex="0"]')];
      const edge = event.shiftKey ? items[0] : items.at(-1);
      if (document.activeElement !== edge) return;
      event.preventDefault();
      (event.shiftKey ? items.at(-1) : items[0])?.focus();
    }
  }

  const picker = view.options && h("div", { className: "pp-picker", role: "group", "aria-label": "选择整理稿" },
    view.options.map(({ kind }, index) => button("pp-option", LABELS[kind], {
      key: kind,
      "aria-pressed": index === selection,
      onClick: () => setSelection(index),
    })),
  );

  return createPortal(h("div", { className: "pp-overlay" },
    h("div", { className: "pp-dialog", role: "dialog", "aria-modal": "true", "aria-label": "整理需求", onKeyDown: handleKeys },
      h("header", { className: "pp-header" },
        h("div", null,
          h("h2", null, "整理需求"),
          h("p", null, "只整理草稿，由你决定是否发送。"),
        ),
        button("pp-close", "×", { ref: closingButton, "aria-label": "关闭", onClick: onClose }),
      ),
      h("div", { className: "pp-content" },
        view.phase === "loading" && h("p", { role: "status", className: "pp-notice" }, "正在用已配置的模型整理草稿…"),
        view.phase === "question" && h("div", { className: "pp-notice", role: "status" },
          h("strong", null, "补充一个信息，避免改错需求"),
          h("p", null, view.question),
          h("small", null, "返回输入框补充后，可以再次整理。"),
        ),
        message && h("p", { role: "status", className: "pp-notice" }, message),
        h("div", { className: option ? "pp-grid pp-compare" : "pp-grid" },
          original !== undefined && pane("原稿", displayText(original, marks)),
          option && pane("整理稿", displayText(option.payload.text, marks), picker),
        ),
        view.invalid && h("small", { className: "pp-footnote" }, "有一版改写改变了引用标记，已跳过。"),
      ),
      h("footer", { className: "pp-footer" },
        button("pp-button", view.phase === "question" ? "返回补充" : "保留原文", { onClick: onClose }),
        option && button("pp-button pp-primary", applying ? "正在回填…" : "回填草稿", {
          disabled: applying || writeError === "stale",
          onClick: apply,
        }),
      ),
    ),
  ), layer.element);
}

export function onLoad(pi) {
  pi.ui.injectStyle(CSS);
  function ComposerControl() {
    const [layer, setLayer] = useState(null);
    const launcher = useRef(null);
    useEffect(() => () => layer?.close(), [layer]);

    function close() {
      setLayer(null);
      launcher.current?.focus();
    }

    return h("div", { className: "pp-control" },
      button("pp-launch", "整理需求", {
        ref: launcher,
        title: "用已配置的模型对比改写当前草稿，不会发送消息",
        "aria-haspopup": "dialog",
        "aria-expanded": Boolean(layer),
        onClick: () => { if (!layer) setLayer(pi.ui.openLayer()); },
      }),
      layer && h(Dialog, { pi, layer, onClose: close }),
    );
  }
  pi.slots.register({ slot: "composerControl", positions: ["right"], component: ComposerControl });
}
