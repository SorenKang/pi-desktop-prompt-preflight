export const CSS = `
  .pp-control { display: inline-flex; min-width: 0; }
  .pp-launch, .pp-button, .pp-option, .pp-close { font: inherit; color: inherit; cursor: pointer; }
  .pp-launch { border: 0; border-radius: 6px; padding: 4px 7px; background: transparent; white-space: nowrap; font-size: 12px; }
  .pp-launch:hover { background: color-mix(in srgb, currentColor 10%, transparent); }
  .pp-overlay {
    --pp-surface: var(--surface, light-dark(#fff, #1e2025));
    --pp-text: var(--text, light-dark(#20232b, #eaecf3));
    --pp-muted: color-mix(in srgb, var(--pp-text) 70%, var(--pp-surface));
    --pp-line: color-mix(in srgb, var(--pp-text) 16%, var(--pp-surface));
    --pp-soft: color-mix(in srgb, var(--pp-text) 4%, var(--pp-surface));
    position: fixed; inset: 0; display: grid; place-items: center; box-sizing: border-box;
    background: #06091266; padding: 22px; pointer-events: auto; color: var(--pp-text);
  }
  .pp-dialog {
    width: min(820px, 100%); max-height: min(690px, 84vh); min-height: 0;
    display: grid; grid-template-rows: auto minmax(0, 1fr) auto;
    background: var(--pp-surface); border: 1px solid var(--pp-line); border-radius: 14px;
    box-shadow: 0 18px 65px #0005; font-size: 13px; line-height: 1.6;
  }
  .pp-header, .pp-footer { display: flex; gap: 10px; align-items: center; padding: 12px 16px; }
  .pp-header { justify-content: space-between; border-bottom: 1px solid var(--pp-line); }
  .pp-header h2 { margin: 0; font-size: 16px; }
  .pp-header p, .pp-notice p { margin: 2px 0 0; }
  .pp-header p, .pp-footnote, .pp-notice small { color: var(--pp-muted); }
  .pp-close { border: 0; border-radius: 6px; padding: 1px 8px; background: transparent; font-size: 22px; line-height: 1.25; }
  .pp-close:hover { background: var(--pp-soft); }
  .pp-content { padding: 12px 16px; overflow: auto; }
  .pp-grid { display: grid; gap: 10px; }
  .pp-compare { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .pp-pane { min-width: 0; border: 1px solid var(--pp-line); border-radius: 8px; overflow: hidden; background: var(--pp-soft); }
  .pp-pane-head { display: flex; align-items: center; min-height: 34px; padding: 0 10px; border-bottom: 1px solid var(--pp-line); font-weight: 600; }
  .pp-text { white-space: pre-wrap; overflow-wrap: anywhere; padding: 10px; max-height: 46vh; overflow: auto; }
  .pp-picker { display: flex; gap: 4px; }
  .pp-option { padding: 1px 7px; background: transparent; border: 1px solid transparent; border-radius: 5px; }
  .pp-option:hover, .pp-option[aria-pressed="true"] { border-color: var(--pp-line); background: var(--pp-surface); }
  .pp-notice { margin: 0 0 10px; padding: 8px 10px; border-radius: 7px; background: var(--pp-soft); overflow-wrap: anywhere; }
  .pp-footnote { display: block; margin-top: 6px; }
  .pp-footer { justify-content: flex-end; border-top: 1px solid var(--pp-line); }
  .pp-button { padding: 4px 12px; border: 1px solid var(--pp-line); border-radius: 6px; background: var(--pp-surface); }
  .pp-button:hover { background: var(--pp-soft); }
  .pp-primary { background: #3158c4; color: #fff; border-color: transparent; }
  .pp-primary:hover { background: #2549a8; }
  .pp-primary:disabled { opacity: .55; cursor: default; }
  .pp-dialog :focus-visible, .pp-launch:focus-visible { outline: 2px solid #6488ed; outline-offset: -2px; }
  @media (max-width: 570px) {
    .pp-overlay { padding: 10px; }
    .pp-compare { grid-template-columns: minmax(0, 1fr); }
    .pp-text { max-height: 27vh; }
  }
`;
