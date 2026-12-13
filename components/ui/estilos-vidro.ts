// Estilos do modelo "glassy-dashboard" (21st.dev), já usado no EvoLens, com a paleta azul da Aura.
export const estilosVidro = `
.gd-app {
  --gd-ink: #14243f;
  --gd-muted: #3a4a63;
  --gd-line: rgb(21 48 91 / 14%);
  --gd-grid: rgb(21 48 91 / 18%);
  --gd-rim: rgb(250 252 255 / 51%);
  --gd-edge-light: rgb(255 255 255 / 84%);
  --gd-edge-shade: rgb(21 40 70 / 18%);
  --gd-gloss: rgb(255 255 255 / 45%);
  --gd-frame: rgb(232 240 252 / 26%);
  --gd-rail: rgb(230 238 250 / 55%);
  --gd-card: rgb(244 248 255 / 58%);
  --gd-card-light: rgb(255 255 255 / 38%);
  --gd-raised: rgb(250 252 255 / 86%);
  --gd-inner: rgb(255 255 255 / 42%);
  --gd-surface: #eef3fa;
  --gd-track: rgb(21 48 91 / 13%);
  --gd-primary: #15305b;
  --gd-primary-ink: #ffffff;
  --gd-pick: #ffffff;
  --gd-pick-ink: #15305b;
  --gd-coral: #1d4ed8;
  --gd-teal: #0284c7;
  --gd-ochre: #3b82f6;
  --gd-graph-ink: #15305b;
  --gd-focus: #a78bfa;
  --gd-dark-shadow: 12 26 52;
  inline-size: 100%;
  min-inline-size: 0;
  flex: 1 1 100%;
  position: relative;
  isolation: isolate;
  min-block-size: 100svh;
  background: #5f7fa8;
  color: var(--gd-ink);
  color-scheme: light;
  font-family: "Manrope Variable", Manrope, system-ui, sans-serif;
  font-size: 13px;
  font-weight: 550;
  font-variant-numeric: tabular-nums;
}
.gd-app[data-theme="dark"] {
  --gd-ink: #f2f6ff;
  --gd-muted: #c8d4e8;
  --gd-line: rgb(200 215 240 / 18%);
  --gd-grid: rgb(200 215 240 / 18%);
  --gd-rim: rgb(200 225 255 / 31%);
  --gd-edge-light: rgb(220 235 255 / 49%);
  --gd-edge-shade: rgb(2 8 24 / 30%);
  --gd-gloss: rgb(210 230 255 / 13%);
  --gd-frame: rgb(14 24 44 / 55%);
  --gd-rail: rgb(16 28 50 / 62%);
  --gd-card: rgb(20 34 60 / 58%);
  --gd-card-light: rgb(70 95 140 / 28%);
  --gd-raised: rgb(40 60 96 / 86%);
  --gd-inner: rgb(36 54 88 / 52%);
  --gd-surface: #1b2b48;
  --gd-track: rgb(200 215 240 / 16%);
  --gd-primary: #a78bfa;
  --gd-primary-ink: #14243f;
  --gd-pick: #f2f6ff;
  --gd-pick-ink: #15305b;
  --gd-coral: #93c5fd;
  --gd-teal: #a78bfa;
  --gd-ochre: #bfdbfe;
  --gd-graph-ink: #b9cdf0;
  --gd-focus: #c4b5fd;
  --gd-dark-shadow: 2 8 24;
  background: #0f1c33;
  color-scheme: dark;
}

.gd-app *, .gd-app *::before, .gd-app *::after { box-sizing: border-box; }
.gd-app :where(button, input, select) { color: inherit; font: inherit; }
.gd-app :where(button, a, input, select):focus-visible { outline: 2px solid var(--gd-focus); outline-offset: 3px; }
.gd-app a { color: inherit; text-decoration: none; }
.gd-app button { cursor: pointer; }
.gd-app :where(h1, h2, h3, p, figure) { margin: 0; }
.gd-app svg { flex: none; }
.gd-sr { position: absolute; inline-size: 1px; block-size: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }

.gd-background, .gd-app::before {
  position: fixed;
  z-index: -2;
  inset: 0;
  inline-size: 100%;
  block-size: 100%;
  pointer-events: none;
}
.gd-background {
  object-fit: cover;
  object-position: center 60%;
  filter: saturate(.9) brightness(.92);
}
.gd-app::before {
  content: "";
  z-index: -1;
  background: linear-gradient(116deg, rgb(21 48 91 / 30%), transparent 43%, rgb(167 139 250 / 14%) 76%, transparent 100%),
    linear-gradient(0deg, rgb(12 26 52 / 36%), transparent 58%);
}
.gd-app[data-theme="dark"] .gd-background { filter: saturate(.7) brightness(.45); }
.gd-surround {
  inline-size: min(calc(100% - 100px), 1380px);
  margin-inline: auto;
  padding-block: 24px 8px;
}
.gd-top, .gd-dock {
  border: 1px solid var(--gd-rim);
  background: linear-gradient(165deg, var(--gd-gloss), transparent 32% 73%, var(--gd-gloss)), var(--gd-rail);
  box-shadow: inset 1px 1px 1px var(--gd-edge-light), inset -1px -1px 1px var(--gd-edge-shade),
    inset 0 -2px 5px var(--gd-gloss), 0 7px 20px rgb(var(--gd-dark-shadow) / 17%);
  backdrop-filter: blur(15px) saturate(1.35);
  -webkit-backdrop-filter: blur(15px) saturate(1.35);
}
.gd-top {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(240px, 400px) minmax(0, 1fr);
  align-items: center;
  gap: 12px;
  min-block-size: 60px;
  border-radius: 999px;
  padding: 6px 9px 6px 13px;
}
.gd-brand { display: flex; align-items: center; gap: 10px; min-inline-size: 0; padding-inline-start: 3px; }
.gd-logo {
  inline-size: 35px; block-size: 35px; display: grid; place-items: center;
  border-radius: 50%; background: var(--gd-pick); color: var(--gd-pick-ink);
  box-shadow: inset 0 0 0 1px var(--gd-gloss), 0 2px 7px rgb(var(--gd-dark-shadow) / 12%);
}
.gd-logo svg { width: 22px; height: 22px; }
.gd-brand strong { display: block; font-size: 12px; letter-spacing: .17em; line-height: 1.1; font-weight: 850; }
.gd-brand small { display: block; margin-block-start: 3px; font-size: 10px; color: var(--gd-muted); }
.gd-ask {
  position: relative;
  display: flex;
  align-items: center;
  gap: 10px;
  min-block-size: 43px;
  max-inline-size: 100%;
  border: 1px solid var(--gd-line);
  border-radius: 999px;
  background: var(--gd-inner);
  box-shadow: inset 0 1px 0 var(--gd-gloss);
  padding: 4px 13px 4px 9px;
  text-align: start;
}
.gd-ask:hover, .gd-icon-button:hover { background: var(--gd-raised); }
.gd-orb {
  flex: none;
  inline-size: 25px;
  block-size: 25px;
  border-radius: 50%;
  background:
    radial-gradient(ellipse at 32% 24%, #faf7fe 5%, #72ecf1 25%, transparent 58%),
    radial-gradient(ellipse at 67% 54%, #e1b7f9, #815add 55%, #353467 79%);
  box-shadow: inset 0 0 0 .75px rgb(246 245 255 / 75%), inset 0 -2px 5px #604db4, 0 0 0 3px rgb(91 70 115 / 13%), 0 2px 8px rgb(71 46 113 / 35%);
}
.gd-prompt {
  overflow: hidden; white-space: nowrap; text-overflow: ellipsis;
  font-size: 12px; font-weight: 750;
  animation: gd-prompt-in .74s steps(28, end) both;
}
@keyframes gd-prompt-in { from { clip-path: inset(0 100% 0 0); } }
.gd-ask-search { margin-inline-start: auto; width: 15px; height: 15px; color: var(--gd-muted); }
.gd-top-actions { display: flex; justify-content: flex-end; gap: 6px; }
.gd-icon-button {
  position: relative; min-inline-size: 44px; min-block-size: 44px; display: inline-grid; place-items: center;
  border-radius: 999px; border: 1px solid var(--gd-line); padding: 0; background: var(--gd-inner);
}
.gd-icon-button svg { width: 17px; height: 17px; stroke-width: 1.75; }
.gd-notices { background: var(--gd-raised); }
.gd-notices i {
  position: absolute; block-size: 6px; inline-size: 6px; inset: 9px 9px auto auto; border-radius: 50%;
  background: var(--gd-coral); box-shadow: 0 0 0 2px var(--gd-surface);
}

.gd-stage-wrap { position: relative; margin-block: 11px 0; }
.gd-stage {
  color: var(--gd-ink);
  border: 1px solid var(--gd-rim);
  border-radius: 34px;
  background:
    linear-gradient(148deg, var(--gd-gloss), transparent 19% 77%, color-mix(in srgb, var(--gd-gloss) 48%, transparent)),
    var(--gd-frame);
  box-shadow: inset 1px 1px 1px var(--gd-edge-light), inset -1px -1px 1px var(--gd-edge-shade),
    inset 0 0 7px var(--gd-gloss),
    0 1px 3px rgb(var(--gd-dark-shadow) / 17%), 0 22px 72px rgb(var(--gd-dark-shadow) / 22%);
  backdrop-filter: blur(var(--gd-panel-frost, 12px)) saturate(1.24);
  -webkit-backdrop-filter: blur(var(--gd-panel-frost, 12px)) saturate(1.24);
}
.gd-stage-scroll {
  block-size: max(605px, min(865px, calc(100svh - 165px)));
  overflow: auto;
  overscroll-behavior: contain;
  scrollbar-width: thin;
  scrollbar-color: var(--gd-line) transparent;
  border-radius: inherit;
  padding: clamp(19px, 2.15vw, 35px) clamp(25px, 3.2vw, 49px) 41px;
}
.gd-view-head {
  display: flex; align-items: flex-end; justify-content: space-between; gap: 12px 22px;
  margin-block-end: 19px;
}
.gd-view-head h1 {
  font-size: clamp(29px, 3.35vw, 49px);
  font-weight: 760;
  line-height: 1.03;
  letter-spacing: -.062em;
}
.gd-view-head p { color: var(--gd-muted); font-size: 13px; margin-block-start: 8px; }
.gd-view-actions { display: flex; align-items: center; flex-wrap: wrap; justify-content: flex-end; gap: 7px; }
.gd-period {
  display: inline-flex; align-items: center; padding: 3px; border-radius: 999px;
  border: 1px solid var(--gd-rim); background: var(--gd-inner);
  box-shadow: inset 0 1px 0 var(--gd-gloss);
}
.gd-period button {
  min-block-size: 35px; min-inline-size: 56px; border: 0; border-radius: 999px; background: transparent;
  padding: 0 11px; font-size: 11px; font-weight: 750; white-space: nowrap;
}
.gd-period button[aria-pressed="true"] { background: var(--gd-primary); color: var(--gd-primary-ink); }
.gd-period button[aria-pressed="false"]:hover { background: var(--gd-inner); }

.gd-primary, .gd-secondary {
  display: inline-flex; justify-content: center; align-items: center; gap: 7px;
  min-block-size: 40px; padding: 7px 12px;
  font-size: 11.5px; font-weight: 790; line-height: 1.2; border-radius: 999px;
  border: 1px solid transparent;
}
.gd-primary { background: var(--gd-primary); color: var(--gd-primary-ink); }
.gd-secondary { background: var(--gd-raised); border-color: var(--gd-rim); color: var(--gd-ink); }
.gd-primary:hover { filter: brightness(1.17); }
.gd-secondary:hover { background: var(--gd-surface); }
.gd-primary svg, .gd-secondary svg { width: 14px; height: 14px; }
.gd-export { white-space: nowrap; }
.gd-content { min-inline-size: 0; }
.gd-analytics, .gd-command-grid, .gd-command-side, .gd-summary, .gd-metric-grid, .gd-analytics-grid { display: grid; gap: 12px; }
.gd-command-grid { grid-template-columns: minmax(0, 1.05fr) minmax(0, 1fr) minmax(0, 1.05fr); align-items: stretch; }
.gd-command-side { grid-column: 1; align-content: start; }
.gd-command-grid > .gd-activity { grid-column: 2 / -1; }
.gd-summary { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 7px; padding: 6px; }
.gd-analytics-grid { grid-template-columns: minmax(0, 1.75fr) minmax(0, 1fr); }
.gd-metric-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); }

.gd-panel, .gd-metric, .gd-summary {
  min-inline-size: 0;
  border: 1px solid var(--gd-rim);
  border-radius: 20px;
  background: linear-gradient(144deg, var(--gd-card-light), transparent 66%), var(--gd-card);
  box-shadow: inset 0 1px 1px var(--gd-edge-light), inset 0 -1px 1px var(--gd-edge-shade), 0 6px 18px rgb(var(--gd-dark-shadow) / 9%);
}
.gd-summary { border-radius: 20px; background: var(--gd-inner); }
.gd-summary .gd-metric { border-radius: 15px; }
.gd-panel { padding: 15px 16px; }
.gd-panel-head {
  display: flex; flex-wrap: wrap; justify-content: space-between; align-items: flex-start;
  gap: 7px 12px; margin-block-end: 12px;
}
.gd-panel-head h2 { font-size: 14px; font-weight: 810; letter-spacing: -.024em; }
.gd-panel-head p { font-size: 11px; color: var(--gd-muted); margin-block-start: 3px; }
.gd-metric { display: flex; flex-direction: column; justify-content: space-between; min-block-size: 112px; padding: 11px 12px; }
.gd-metric[data-tone="teal"] {
  --gd-coral: #bfdbfe;
  --gd-teal: #bae6fd;
  --gd-muted: #e0f2fe;
  color: #fff;
  border-color: rgb(186 230 253 / 55%);
  background: radial-gradient(ellipse at 5% -20%, #a78bfa, transparent 68%), linear-gradient(145deg, #4f46e5, #2e1065);
  box-shadow: inset 0 1px 2px rgb(219 234 254 / 45%), 0 6px 14px rgb(30 58 138 / 20%);
}
.gd-metric-head { display: flex; justify-content: space-between; align-items: center; gap: 4px; min-inline-size: 0; font-size: 11px; font-weight: 740; }
.gd-metric-icon, .gd-list-icon {
  display: grid; place-items: center; flex: none; color: inherit;
  inline-size: 28px; block-size: 28px; border-radius: 10px;
  background: var(--gd-inner); box-shadow: inset 0 1px 0 var(--gd-gloss);
}
.gd-metric-icon svg, .gd-list-icon svg { width: 14px; height: 14px; }
.gd-metric[data-tone="teal"] .gd-metric-icon { background: rgb(224 242 254 / 16%); }
.gd-metric-value { display: block; font-size: clamp(22px, 2.35vw, 35px); line-height: 1.05; margin-block: 3px 7px; letter-spacing: -.052em; font-weight: 815; }
.gd-summary .gd-metric-value { font-size: clamp(20px, 2vw, 31px); }
.gd-metric-caption, .gd-balance-change { display: flex; flex-wrap: wrap; align-items: center; gap: 4px; color: var(--gd-muted); font-size: 10px; font-weight: 680; }
.gd-delta {
  display: inline-flex; align-items: center; gap: 2px; color: var(--gd-teal); font-weight: 850;
  border-radius: 6px; padding: 2px 4px;
  background: color-mix(in srgb, var(--gd-teal) 12%, transparent);
}
.gd-delta[data-attention="true"] { color: var(--gd-coral); background: color-mix(in srgb, var(--gd-coral) 11%, transparent); }
.gd-delta svg { width: 11px; height: 11px; stroke-width: 2.4; }

.gd-balance .gd-panel-head { align-items: center; margin-block-end: 9px; }
.gd-unit { border-radius: 6px; padding: 4px 6px; background: var(--gd-raised); font-size: 10px; font-weight: 810; }
.gd-balance-number { font-size: clamp(28px, 3.85vw, 57px); font-weight: 820; letter-spacing: -.077em; line-height: 1.02; }
.gd-balance-change { margin-block-start: 7px; }
.gd-balance-actions { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; margin-block: 13px 12px; }
.gd-streams { display: flex; border-radius: 12px; background: var(--gd-inner); padding: 8px 2px; }
.gd-streams div { flex: 1; min-inline-size: 0; padding: 0 7px; }
.gd-streams div + div { border-inline-start: 1px solid var(--gd-line); }
.gd-streams span, .gd-streams strong { display: block; }
.gd-streams span { font-size: 9px; color: var(--gd-muted); }
.gd-streams strong { font-size: 11px; font-weight: 810; margin-block-start: 4px; }
.gd-capacity .gd-panel-head, .gd-approvals .gd-panel-head { margin-block-end: 10px; }
.gd-capacity-track, .gd-mix-track { display: block; height: 7px; border-radius: 999px; overflow: hidden; background: var(--gd-track); }
.gd-capacity-track .gd-fill { display: block; block-size: 100%; border-radius: inherit; background: var(--gd-teal); transform-origin: left center; }
.gd-capacity-label { display: flex; justify-content: space-between; flex-wrap: wrap; gap: 4px; color: var(--gd-muted); font-size: 10px; margin-top: 8px; }
.gd-capacity-label strong { color: var(--gd-ink); }
.gd-approval-content { display: flex; align-items: center; gap: 9px; min-inline-size: 0; }
.gd-approval-content .gd-list-icon { inline-size: 37px; block-size: 37px; color: var(--gd-teal); background: color-mix(in srgb, var(--gd-teal) 12%, var(--gd-inner)); }
.gd-approval-content div { flex: 1; min-inline-size: 0; }
.gd-approval-content strong, .gd-approval-content small { display: block; }
.gd-approval-content strong { font-size: 12px; font-weight: 810; }
.gd-approval-content small { margin-top: 4px; font-size: 10px; color: var(--gd-muted); }
.gd-statement .gd-panel-head { margin-block-end: 8px; }

.gd-table-tools { display: flex; flex-wrap: wrap; align-items: center; gap: 7px; max-inline-size: 100%; }
.gd-search, .gd-filter {
  display: inline-flex; align-items: center; gap: 6px; border: 1px solid var(--gd-line); border-radius: 10px;
  background: var(--gd-inner); min-block-size: 35px; padding: 0 8px;
}
.gd-search svg, .gd-filter svg { width: 13px; height: 13px; color: var(--gd-muted); }
.gd-search input { width: 105px; flex: 1; min-inline-size: 0; border: 0; background: transparent; min-block-size: 33px; }
.gd-search input::placeholder { color: var(--gd-muted); opacity: 1; }
.gd-search input, .gd-filter select { font-size: 11px; }
.gd-filter select { border: 0; background: transparent; padding: 5px 0; min-inline-size: 0; }
.gd-filter select option { color: var(--gd-ink); background: var(--gd-surface); }
.gd-search:focus-within, .gd-filter:focus-within { outline: 2px solid var(--gd-focus); }
.gd-app .gd-search input:focus-visible, .gd-app .gd-filter select:focus-visible { outline: none; }
.gd-table-scroll { max-inline-size: 100%; overflow: auto; scrollbar-width: thin; }
.gd-table-scroll table { inline-size: 100%; border-spacing: 0; text-align: start; }
.gd-table-scroll th, .gd-table-scroll td { padding: 9px 10px; text-align: start; }
.gd-table-scroll th { background: var(--gd-inner); font-size: 10px; color: var(--gd-muted); font-weight: 800; }
.gd-table-scroll th:first-child { border-radius: 8px 0 0 8px; }
.gd-table-scroll th:last-child { border-radius: 0 8px 8px 0; }
.gd-table-scroll td { white-space: nowrap; font-size: 11px; }
.gd-table-scroll td:first-child { font-weight: 750; }
.gd-table-scroll tr + tr td { border-top: 1px solid var(--gd-line); }
.gd-status {
  --gd-status-color: var(--gd-graph-ink);
  display: inline-flex; align-items: center; gap: 5px;
  padding: 4px 6px; border-radius: 999px; font-size: 10px; font-weight: 790;
  background: color-mix(in srgb, var(--gd-status-color) 11%, var(--gd-inner));
  color: var(--gd-status-color); white-space: nowrap;
}
.gd-status[data-state="teal"] { --gd-status-color: var(--gd-teal); }
.gd-status[data-state="coral"] { --gd-status-color: var(--gd-coral); }
.gd-status i { inline-size: 5px; block-size: 5px; border-radius: 50%; background: currentColor; }
.gd-empty { padding: 12px 3px; color: var(--gd-muted); font-size: 12px; }

.gd-app [data-tone="ink"] { --gd-series: var(--gd-graph-ink); }
.gd-app [data-tone="coral"] { --gd-series: var(--gd-coral); }
.gd-app [data-tone="teal"] { --gd-series: var(--gd-teal); }
.gd-app [data-tone="ochre"] { --gd-series: var(--gd-ochre); }
.gd-legend { display: inline-flex; flex-wrap: wrap; align-items: center; gap: 6px 12px; color: var(--gd-muted); }
.gd-legend span, .gd-device-list button span:first-child { display: inline-flex; align-items: center; gap: 5px; font-size: 10px; font-weight: 740; }
.gd-legend i, .gd-device-list button span:first-child i { inline-size: 7px; block-size: 7px; border-radius: 50%; background: var(--gd-series); }
.gd-stack-meta { display: flex; justify-content: space-between; align-items: center; height: 20px; gap: 4px; }
.gd-chart-readout { font-size: 10px; font-weight: 830; white-space: nowrap; }
.gd-stack-plot { display: grid; grid-template-columns: repeat(var(--gd-series-count), minmax(0, 1fr)); gap: 4px; block-size: 194px; margin-top: 5px; }
.gd-command-chart .gd-stack-plot { block-size: 141px; }
.gd-stack-column { display: flex; flex-direction: column; align-items: center; min-inline-size: 0; border: 0; border-radius: 8px; background: transparent; padding: 3px 0 0; }
.gd-stack-column:is(:focus-visible, :hover, [aria-pressed="true"]) { background: var(--gd-inner); }
.gd-stack-track { display: flex; justify-content: center; align-items: end; flex: 1; inline-size: 100%; border-bottom: 1px solid var(--gd-line); }
.gd-stack-bar {
  display: flex; flex-direction: column; transform-origin: center bottom;
  inline-size: min(65%, 40px); min-inline-size: 6px; border-radius: 6px 6px 3px 3px; overflow: hidden;
}
.gd-stack-bar i { display: block; flex-basis: 0; background: var(--gd-series); min-block-size: 2px; }
.gd-stack-bar i:first-child { background: repeating-linear-gradient(138deg, var(--gd-series) 0 4px, color-mix(in srgb, var(--gd-series) 76%, white) 4px 6px); }
.gd-stack-label { font-size: 9px; color: var(--gd-muted); margin-top: 7px; white-space: nowrap; }
.gd-revenue-main { display: grid; grid-template-columns: 38px minmax(0, 1fr); }
.gd-chart-y { display: flex; flex-direction: column; justify-content: space-between; padding-block: 0; font-size: 10px; color: var(--gd-muted); }
.gd-line-plot { position: relative; min-inline-size: 0; block-size: 208px; }
.gd-line-plot svg { display: block; width: 100%; height: 100%; overflow: visible; }
.gd-grid-line { stroke: var(--gd-grid); stroke-dasharray: 3 4; vector-effect: non-scaling-stroke; }
.gd-chart-path { fill: none; stroke: var(--gd-series); stroke-width: 2.5; stroke-linecap: round; vector-effect: non-scaling-stroke; }
.gd-line-cursor { stroke: var(--gd-muted); stroke-dasharray: 2 4; vector-effect: non-scaling-stroke; }
.gd-chart-zones { position: absolute; inset: 0; display: flex; align-items: stretch; }
.gd-chart-zones button { flex: 1; min-inline-size: 0; border: 0; background: transparent; padding: 0; border-radius: 2px; }
.gd-line-tooltip {
  pointer-events: none; position: absolute; top: 6px; left: clamp(70px, var(--gd-tooltip-x), calc(100% - 70px)); translate: -50% 0;
  display: grid; gap: 2px; min-inline-size: 132px; padding: 7px 8px; background: var(--gd-surface);
  border: 1px solid var(--gd-line); border-radius: 9px; font-size: 10px; box-shadow: 0 4px 10px rgb(var(--gd-dark-shadow) / 15%);
}
.gd-line-tooltip span { display: flex; justify-content: space-between; gap: 10px; }
.gd-chart-axis { display: flex; justify-content: space-between; margin: 9px 0 0 38px; font-size: 9px; color: var(--gd-muted); }
.gd-device { display: grid; gap: 8px; justify-items: stretch; }
.gd-device-ring { position: relative; inline-size: min(100%, 150px); aspect-ratio: 1; justify-self: center; }
.gd-device-ring svg { display: block; inline-size: 100%; block-size: 100%; }
.gd-device-segment { stroke: var(--gd-series); transition: opacity .2s ease; }
.gd-device-segment[data-muted="true"] { opacity: .29; }
.gd-device-total { position: absolute; inset: 0; display: flex; flex-direction: column; justify-content: center; align-items: center; pointer-events: none; }
.gd-device-total strong { font-size: 23px; line-height: 1.05; letter-spacing: -.05em; font-weight: 850; }
.gd-device-total > span { font-size: 10px; margin-top: 5px; color: var(--gd-muted); }
.gd-device-list { display: grid; gap: 2px; }
.gd-device-list button {
  display: grid; grid-template-columns: 66px minmax(0, 1fr) 34px; gap: 7px; align-items: center;
  min-block-size: 32px; text-align: start; background: transparent; border: 0; border-radius: 8px; padding: 3px 6px;
}
.gd-device-list button:is(:hover, [aria-pressed="true"]) { background: var(--gd-inner); }
.gd-device-list button strong { text-align: end; font-weight: 850; font-size: 11px; }
.gd-mix-track { height: 4px; }
.gd-mix-track .gd-fill { display: block; block-size: 100%; border-radius: inherit; background: var(--gd-series); transform-origin: left center; }

.gd-lanes { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 9px; }
.gd-lanes[data-filtered="true"] { grid-template-columns: minmax(0, 1fr); }
.gd-lane { min-inline-size: 0; border: 1px solid var(--gd-line); background: var(--gd-inner); padding: 7px; border-radius: 14px; }
.gd-lane header { display: flex; align-items: center; gap: 5px; padding: 3px 4px 8px; }
.gd-lane header i { display: inline-grid; place-items: center; border-radius: 7px; width: 23px; height: 23px; color: var(--gd-series); background: color-mix(in srgb, var(--gd-series) 13%, transparent); }
.gd-lane header svg { width: 13px; height: 13px; }
.gd-lane header h3 { min-inline-size: 0; font-size: 11px; font-weight: 840; }
.gd-lane header span { margin-inline-start: auto; color: var(--gd-muted); font-size: 10px; }
.gd-work-item {
  display: grid; gap: 5px; width: 100%; text-align: start; border-radius: 11px; padding: 9px;
  border: 1px solid var(--gd-rim); background: var(--gd-card);
  box-shadow: inset 0 1px 0 var(--gd-gloss);
}
.gd-work-item + .gd-work-item { margin-top: 6px; }
.gd-work-item:hover { background: var(--gd-raised); }
.gd-work-titlerow, .gd-work-meta { display: flex; align-items: flex-start; justify-content: space-between; gap: 6px; }
.gd-work-titlerow strong { font-size: 11.5px; font-weight: 820; }
.gd-work-titlerow svg { width: 14px; height: 14px; }
.gd-work-detail { font-size: 10.5px; line-height: 1.42; color: var(--gd-muted); }
.gd-work-meta { font-size: 9.5px; font-weight: 750; margin-top: 2px; color: var(--gd-muted); }

.gd-dock {
  position: absolute; z-index: 3;
  display: flex; align-items: center; gap: 3px; padding: 4px; border-radius: 999px;
}
.gd-dock-side { flex-direction: column; left: -24px; top: clamp(66px, 16vh, 153px); }
.gd-dock-bottom { left: 50%; bottom: -24px; translate: -50% 0; }
.gd-dock a {
  z-index: 1; position: relative; display: flex; gap: 6px; justify-content: center; align-items: center;
  min-inline-size: 44px; min-block-size: 44px; padding: 0 13px; border-radius: 999px;
  font-size: 11px; font-weight: 800; white-space: nowrap;
}
.gd-dock-side a { padding: 0; }
.gd-dock a svg { width: 16px; height: 16px; stroke-width: 1.9; }
.gd-dock a[aria-current="page"] { color: var(--gd-pick-ink); }
.gd-dock a:not([aria-current="page"]):hover { background: var(--gd-inner); }
.gd-dock-indicator {
  position: absolute; inset: 0 auto auto 0; pointer-events: none; visibility: hidden;
  border-radius: 999px; background: var(--gd-pick); box-shadow: inset 0 1px 0 white, 0 2px 7px rgb(var(--gd-dark-shadow) / 16%);
}
.gd-dock-indicator[data-ready="true"] { visibility: visible; transition: transform .36s cubic-bezier(.24, .89, .26, 1), width .36s cubic-bezier(.24, .89, .26, 1), height .36s cubic-bezier(.24, .89, .26, 1); }
.gd-dock-side .gd-dock-text, .gd-dock-short { display: none; }
.gd-dock-tip {
  display: none; position: absolute; left: calc(100% + 7px); z-index: 1; pointer-events: none;
  color: var(--gd-ink); background: var(--gd-surface); padding: 6px 9px; border: 1px solid var(--gd-rim);
  border-radius: 7px; box-shadow: 0 3px 8px rgb(var(--gd-dark-shadow) / 17%);
}
.gd-dock-side a:is(:hover, :focus-visible) .gd-dock-tip { display: inline; }
.gd-footer { padding: 33px 3px 1px; display: flex; justify-content: space-between; align-items: center; gap: 10px; }
.gd-footer > * {
  border-radius: 999px; padding: 5px 8px; color: var(--gd-ink); font-size: 10px; font-weight: 740;
  background: var(--gd-raised); min-block-size: 24px; display: flex; align-items: center; gap: 4px;
}
.gd-footer a:hover { text-decoration: underline; }
.gd-footer a svg { width: 10px; height: 10px; }

.gd-dialog {
  max-inline-size: min(calc(100% - 26px), 485px); inline-size: 100%;
  border-radius: 23px; border: 1px solid var(--gd-rim); color: var(--gd-ink); padding: 0;
  background: var(--gd-surface); box-shadow: 0 20px 80px rgb(var(--gd-dark-shadow) / 38%);
}
.gd-dialog::backdrop { background: rgb(30 21 17 / 43%); backdrop-filter: blur(5px); }
.gd-dialog-inner { padding: 18px; }
.gd-dialog-inner > header { display: flex; gap: 10px; align-items: center; justify-content: space-between; margin-bottom: 13px; }
.gd-dialog-inner h2 { font-size: 24px; font-weight: 830; letter-spacing: -.045em; }
.gd-command-input { inline-size: 100%; padding-inline: 10px; margin-bottom: 8px; min-block-size: 44px; }
.gd-command-input input { min-block-size: 42px; font-size: 14px; }
.gd-quick-list { display: grid; gap: 5px; }
.gd-quick-list button {
  display: flex; align-items: center; gap: 9px; width: 100%; padding: 9px;
  text-align: start; border: 1px solid var(--gd-line); border-radius: 10px; background: var(--gd-inner);
}
.gd-quick-list button:hover { background: var(--gd-raised); }
.gd-quick-list button svg { width: 16px; height: 16px; color: var(--gd-muted); }
.gd-quick-list button div { flex: 1; }
.gd-quick-list strong, .gd-quick-list small { display: block; }
.gd-quick-list small { color: var(--gd-muted); margin-top: 2px; font-size: 11px; }
.gd-work-dialog-description { margin: 12px 0; }
.gd-work-facts { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; }
.gd-work-facts div { border: 1px solid var(--gd-line); border-radius: 9px; padding: 8px; }
.gd-work-facts dt { font-size: 11px; color: var(--gd-muted); }
.gd-work-facts dd { margin: 4px 0 0; font-weight: 790; }

@media (max-width: 1060px) {
  .gd-surround { inline-size: calc(100% - 74px); }
  .gd-stage-scroll { padding-inline: 29px; }
  .gd-command-grid { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); }
  .gd-command-grid > .gd-command-chart { grid-column: 1; }
  .gd-command-side { grid-column: 2; }
  .gd-command-grid > .gd-activity { grid-column: 1 / -1; }
}
@media (max-width: 760px) {
  .gd-surround { padding-top: 11px; padding-bottom: calc(73px + env(safe-area-inset-bottom)); inline-size: calc(100% - 24px); }
  .gd-top { grid-template-columns: minmax(0, 1fr) auto; padding: 7px 9px; gap: 6px 12px; border-radius: 21px; }
  .gd-brand { padding-inline-start: 3px; }
  .gd-ask { grid-area: 2 / 1 / 3 / -1; min-block-size: 41px; }
  .gd-top-actions { grid-area: 1 / 2; }
  .gd-top-actions .gd-icon-button { width: 41px; min-inline-size: 41px; min-block-size: 41px; }
  .gd-stage { border-radius: 23px; }
  .gd-stage-scroll { block-size: auto; padding: 15px 13px 17px; overflow: visible; }
  .gd-view-head { align-items: flex-start; flex-direction: column; gap: 10px; margin-bottom: 14px; }
  .gd-view-head p { font-size: 12px; margin-top: 6px; }
  .gd-view-actions { justify-content: flex-start; }
  .gd-command-grid, .gd-analytics-grid { grid-template-columns: minmax(0, 1fr); }
  .gd-command-side, .gd-command-grid > .gd-activity { grid-column: 1; }
  .gd-metric-grid, .gd-lanes { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .gd-dock-side { display: none; }
  .gd-dock-bottom { position: fixed; inset: auto 11px calc(9px + env(safe-area-inset-bottom)); translate: none; justify-content: space-between; }
  .gd-dock-bottom a { flex: 1; flex-direction: column; gap: 2px; padding: 3px 5px; min-block-size: 47px; line-height: 1.2; font-size: 9.5px; }
  .gd-dock-bottom a svg { width: 15px; height: 15px; }
  .gd-dock-bottom .gd-dock-text { display: none; }
  .gd-dock-bottom .gd-dock-short { display: inline; }
  .gd-footer { padding-top: 9px; }
  .gd-period button { min-block-size: 41px; }
  .gd-primary, .gd-secondary { min-block-size: 44px; }
}
@media (max-width: 420px) {
  .gd-panel { padding: 12px; }
  .gd-metric { padding: 9px; }
  .gd-summary { gap: 5px; padding: 5px; }
  .gd-chart-axis span:nth-child(even) { visibility: hidden; }
  .gd-chart-y { font-size: 9px; }
  .gd-stack-label { font-size: 8px; }
  .gd-lanes { grid-template-columns: 1fr; }
  .gd-table-scroll table { min-inline-size: 278px; }
  .gd-table-scroll th, .gd-table-scroll td { padding-inline: 6px; }
  .gd-table-scroll td { font-size: 10px; }
}
@media (prefers-reduced-motion: reduce) {
  .gd-app *, .gd-app *::before, .gd-app *::after { animation-duration: .01ms !important; transition-duration: .01ms !important; }
}
@media (prefers-reduced-transparency: reduce), (prefers-contrast: more), (forced-colors: active) {
  .gd-top, .gd-stage, .gd-dock, .gd-panel, .gd-metric, .gd-summary { background: var(--gd-surface); backdrop-filter: none; -webkit-backdrop-filter: none; }
  .gd-metric[data-tone="teal"] { background: var(--gd-surface); color: var(--gd-ink); --gd-muted: var(--gd-ink); --gd-teal: var(--gd-ink); }
}
@media (forced-colors: active) {
  .gd-app { --gd-ink: CanvasText; --gd-muted: CanvasText; --gd-focus: Highlight; --gd-coral: LinkText; --gd-teal: Highlight; --gd-graph-ink: CanvasText; --gd-surface: Canvas; }
  .gd-app :is(.gd-metric, .gd-panel, .gd-lane, .gd-dock, button, .gd-stage) { border: 1px solid CanvasText; }
  .gd-dock a[aria-current="page"] { border: 2px solid Highlight; }
}

/* ===== acréscimos do relatório ===== */
.gd-app { font-size: 14px; }
.gd-logo { background: #251a5e; color: #a78bfa; }
.gd-refresh { display: inline-flex; align-items: center; gap: 7px; min-block-size: 44px; padding: 0 14px; border-radius: 999px; border: 1px solid transparent; background: #a78bfa; color: #14243f; font-weight: 820; font-size: 12px; white-space: nowrap; }
.gd-refresh:hover { filter: brightness(1.07); }
.gd-refresh svg { width: 16px; height: 16px; }
.gd-refresh[data-busy="true"] svg { animation: gd-spin 1.1s linear infinite; }
@keyframes gd-spin { to { rotate: 360deg; } }
.gd-updated { font-size: 10px; color: var(--gd-muted); text-align: end; line-height: 1.25; }
.gd-toast { position: fixed; z-index: 20; left: 50%; bottom: 86px; translate: -50% 0; max-inline-size: min(92vw, 540px); padding: 12px 16px; border-radius: 14px; background: var(--gd-surface); border: 1px solid var(--gd-rim); box-shadow: 0 10px 40px rgb(var(--gd-dark-shadow) / 30%); font-size: 12.5px; line-height: 1.45; }
.gd-goal { display: flex; align-items: center; gap: 10px; margin-block-start: 12px; font-size: 11px; color: var(--gd-muted); }
.gd-goal .gd-capacity-track { flex: 1; position: relative; overflow: visible; height: 10px; }
.gd-goal-mark { position: absolute; inset-block: -5px; inline-size: 2px; background: var(--gd-ink); border-radius: 2px; }
.gd-big-pct { font-size: clamp(44px, 6vw, 84px); font-weight: 830; letter-spacing: -.07em; line-height: .95; }
.gd-big-pct[data-bad="true"] { color: var(--gd-coral); }
.gd-big-pct[data-bad="false"] { color: var(--gd-teal); }
.gd-two { display: grid; gap: 12px; grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr); }
.gd-three { display: grid; gap: 12px; grid-template-columns: repeat(3, minmax(0, 1fr)); }
.gd-note { font-size: 12px; line-height: 1.55; color: var(--gd-muted); }
.gd-note strong { color: var(--gd-ink); }
.gd-table-scroll tbody tr { cursor: pointer; }
.gd-table-scroll tbody tr:hover td { background-color: var(--gd-inner); }
.gd-table-scroll td.gd-num, .gd-table-scroll th.gd-num { text-align: end; }
.gd-pct-cell { display: inline-flex; align-items: center; gap: 8px; min-inline-size: 120px; }
.gd-pct-cell .gd-mix-track { flex: 1; height: 5px; }
.gd-rules { display: grid; gap: 8px; margin: 0; padding: 0; list-style: none; }
.gd-rules li { display: grid; grid-template-columns: 150px minmax(0, 1fr); gap: 12px; align-items: start; padding: 10px 12px; border-radius: 12px; background: var(--gd-inner); border: 1px solid var(--gd-line); font-size: 12px; line-height: 1.5; }
.gd-chip { display: inline-flex; flex-wrap: wrap; gap: 4px; }
.gd-chip span { padding: 3px 7px; border-radius: 999px; background: var(--gd-inner); border: 1px solid var(--gd-line); font-size: 10.5px; font-weight: 720; }
.gd-finding { display: grid; grid-template-columns: 34px minmax(0, 1fr); gap: 10px; padding: 12px; border-radius: 14px; background: var(--gd-inner); border: 1px solid var(--gd-line); }
.gd-finding + .gd-finding { margin-block-start: 8px; }
.gd-finding .gd-list-icon { inline-size: 34px; block-size: 34px; }
.gd-finding strong { display: block; font-size: 13px; margin-block-end: 3px; }
.gd-finding p { font-size: 12px; line-height: 1.5; color: var(--gd-muted); }
.gd-finding[data-tone="coral"] .gd-list-icon { color: var(--gd-coral); }
.gd-finding[data-tone="teal"] .gd-list-icon { color: var(--gd-teal); }
.gd-finding[data-tone="ochre"] .gd-list-icon { color: var(--gd-ochre); }
.gd-hbar { display: grid; grid-template-columns: minmax(110px, 200px) minmax(0, 1fr) 64px; gap: 10px; align-items: center; padding: 5px 2px; font-size: 11.5px; }
.gd-hbar > span:first-child { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.gd-hbar .gd-mix-track { height: 8px; }
.gd-hbar strong { text-align: end; }
.gd-dialog { max-inline-size: min(calc(100% - 26px), 640px); }
.gd-lane .gd-work-item { cursor: pointer; }
@media (max-width: 1060px) { .gd-two, .gd-three { grid-template-columns: minmax(0, 1fr); } }
@media (max-width: 760px) { .gd-rules li { grid-template-columns: 1fr; gap: 4px; } .gd-hbar { grid-template-columns: 100px minmax(0,1fr) 50px; } .gd-updated { display: none; } }

.gd-pedidos { display: grid; gap: 10px; }
.gd-pedido { all: unset; box-sizing: border-box; cursor: pointer; display: grid; grid-template-columns: 40px minmax(0, 1fr) auto; gap: 14px; align-items: center; padding: 14px 16px; border-radius: 16px; background: var(--gd-inner); border: 1px solid var(--gd-line); transition: background .15s, transform .15s; }
.gd-pedido:hover, .gd-pedido:focus-visible { background: var(--gd-raised); transform: translateY(-1px); }
.gd-pedido:focus-visible { outline: 2px solid var(--gd-focus); outline-offset: 2px; }
.gd-pedido .gd-list-icon { inline-size: 40px; block-size: 40px; }
.gd-pedido[data-tone="coral"] .gd-list-icon { color: var(--gd-coral); }
.gd-pedido[data-tone="teal"] .gd-list-icon { color: var(--gd-teal); }
.gd-pedido[data-tone="ochre"] .gd-list-icon { color: var(--gd-ochre); }
.gd-pedido-txt { display: grid; gap: 4px; min-inline-size: 0; }
.gd-pedido-txt small { font-size: 10px; font-weight: 800; letter-spacing: .08em; text-transform: uppercase; color: var(--gd-muted); }
.gd-pedido-txt em { font-style: normal; font-size: 14px; font-weight: 780; line-height: 1.35; }
.gd-pedido-txt > span { font-size: 12.5px; line-height: 1.5; color: var(--gd-muted); }
.gd-pedido-txt strong { color: var(--gd-ink); }
.gd-pedido-ir { display: inline-flex; align-items: center; gap: 6px; padding: 9px 13px; border-radius: 999px; background: var(--gd-primary); color: var(--gd-primary-ink); font-size: 11.5px; font-weight: 800; white-space: nowrap; }
.gd-pedido-ir svg { width: 14px; height: 14px; }
.gd-foco { animation: gd-foco 2.4s ease-out 1; }
@keyframes gd-foco { 0%, 35% { box-shadow: 0 0 0 3px #a78bfa, 0 0 30px rgb(167 139 250 / 55%); } 100% { box-shadow: 0 0 0 0 transparent; } }
.gd-voltar { display: inline-flex; align-items: center; gap: 6px; margin-block-end: 8px; padding: 6px 11px; border-radius: 999px; border: 1px solid var(--gd-rim); background: var(--gd-raised); font-size: 11px; font-weight: 780; color: var(--gd-ink); }
.gd-voltar svg { width: 13px; height: 13px; }
@media (max-width: 760px) { .gd-pedido { grid-template-columns: 34px minmax(0, 1fr); } .gd-pedido-ir { grid-column: 1 / -1; justify-self: start; } }

.gd-th-sort { all: unset; cursor: pointer; display: inline-flex; align-items: center; gap: 3px; font: inherit; color: inherit; white-space: nowrap; }
.gd-th-sort svg { inline-size: 12px; block-size: 12px; }
.gd-th-sort:focus-visible { outline: 2px solid var(--gd-focus); outline-offset: 2px; border-radius: 4px; }
.gd-total td { border-top: 2px solid var(--gd-line); }

.bip-inc { color: #e9781c; font-size: 10px; margin-left: 2px; }
.gd-print .bip-aviso { background: #fff7ee !important; border-color: #f0a45a !important; break-inside: avoid; }

.gd-evolens { block-size: 34px; inline-size: auto; display: block; }
.gd-evolens-sub { font-size: 10px; line-height: 1.25; color: var(--gd-muted); border-inline-start: 1px solid var(--gd-line); padding-inline-start: 10px; }
@media (max-width: 640px) { .gd-evolens { block-size: 26px; } .gd-evolens-sub { display: none; } }

/* ===== EvoLens: leitura, navegação e celular (21/11) ===== */
/* Painéis mais sólidos: a foto de fundo atrapalhava a leitura */
.gd-app {
  --gd-card: rgb(248 251 255 / 84%); --gd-card-light: rgb(255 255 255 / 55%); --gd-frame: rgb(234 241 250 / 66%);
  --gd-inner: rgb(255 255 255 / 66%); --gd-rail: rgb(236 242 251 / 82%); --gd-muted: #34445d; --gd-zebra: rgb(21 48 91 / 3.5%);
}
.gd-app[data-theme="dark"] {
  --gd-card: rgb(19 33 60 / 88%); --gd-card-light: rgb(60 85 130 / 22%); --gd-frame: rgb(11 21 41 / 80%);
  --gd-inner: rgb(34 52 86 / 72%); --gd-rail: rgb(14 25 46 / 88%); --gd-muted: #cfd9ea; --gd-zebra: rgb(200 215 240 / 4%);
}
.gd-app::before { background: linear-gradient(0deg, rgb(12 26 52 / 45%), rgb(12 26 52 / 18%)); }
.gd-surround { inline-size: min(calc(100% - 32px), 1560px); padding-block: 16px 8px; }

/* Menu: uma barra lateral com nomes e grupos (computador) */
.gd-stage-wrap { display: grid; grid-template-columns: 226px minmax(0, 1fr); gap: 14px; align-items: start; margin-block-start: 12px; }
.gd-stage-wrap > .gd-stage { grid-column: 2; grid-row: 1; }
.gd-dock-side {
  grid-column: 1; grid-row: 1; position: sticky; top: 12px; left: auto; z-index: 3;
  flex-direction: column; align-items: stretch; gap: 2px; padding: 8px; border-radius: 22px;
  max-block-size: calc(100svh - 110px); overflow-y: auto; scrollbar-width: thin;
}
.gd-dock-side a { justify-content: flex-start; gap: 10px; padding: 0 12px; min-block-size: 40px; font-size: 12.5px; font-weight: 720; }
.gd-dock-side a[aria-current="page"] { font-weight: 830; }
.gd-dock-side .gd-dock-text { display: inline; overflow: hidden; text-overflow: ellipsis; }
.gd-dock-side .gd-dock-tip { display: none !important; }
.gd-dock-group { padding: 12px 12px 4px; font-size: 10.5px; font-weight: 850; letter-spacing: .09em; text-transform: uppercase; color: var(--gd-muted); }
.gd-dock-group:first-of-type { padding-top: 4px; }
.gd-dock-bottom { display: none; }
.gd-stage-scroll { block-size: calc(100svh - 104px); min-block-size: 520px; padding: clamp(18px, 2vw, 30px) clamp(18px, 2.4vw, 38px) 36px; }
.gd-footer { padding-top: 10px; }

/* Títulos e textos maiores */
.gd-view-head { margin-block-end: 16px; }
.gd-view-head h1 { font-size: clamp(26px, 2.6vw, 40px); letter-spacing: -.045em; }
.gd-view-head p { font-size: 13.5px; }
.gd-panel { padding: 16px 18px; }
.gd-panel-head h2 { font-size: 16px; }
.gd-panel-head p { font-size: 12.5px; line-height: 1.45; }
.gd-metric-grid { grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); }
.gd-metric { min-block-size: 104px; padding: 12px 14px; }
.gd-metric-head { font-size: 12.5px; }
.gd-metric-value { font-size: clamp(24px, 2.1vw, 34px); letter-spacing: -.04em; }
.gd-metric-caption { font-size: 11.5px; line-height: 1.35; }
.gd-note, .gd-rules li, .gd-finding p { font-size: 13px; }
.gd-hbar { font-size: 12.5px; padding: 6px 2px; }
.gd-hbar .gd-mix-track { height: 10px; }
.gd-stack-label, .gd-legend span, .gd-chart-axis, .gd-chart-y { font-size: 10.5px; }
.gd-period button { font-size: 12px; min-block-size: 36px; padding: 0 13px; }
.gd-primary, .gd-secondary, .gd-pedido-ir { font-size: 12.5px; }
.gd-search input, .gd-filter select { font-size: 12.5px; }
.gd-search, .gd-filter { min-block-size: 38px; border-radius: 12px; }
.gd-search input { width: 160px; }

/* Tabelas: cabeçalho e primeira coluna fixos, linhas zebradas */
.gd-table-scroll { max-block-size: min(72vh, 680px); border-radius: 12px; border: 1px solid var(--gd-line); }
.gd-table-scroll th { position: sticky; top: 0; z-index: 2; background: var(--gd-surface); font-size: 11px; letter-spacing: .02em; padding-block: 10px; border-radius: 0 !important; border-bottom: 1px solid var(--gd-line); }
.gd-table-scroll td { font-size: 12.5px; padding-block: 10px; }
.gd-table-scroll tbody tr:nth-child(even) td { background-color: var(--gd-zebra); }
.gd-table-scroll tbody tr:hover td { background-color: color-mix(in srgb, var(--gd-focus) 10%, transparent); }
.gd-table-scroll th:first-child, .gd-table-scroll td:first-child { position: sticky; left: 0; z-index: 1; background: var(--gd-surface); box-shadow: 1px 0 0 var(--gd-line); }
.gd-table-scroll th:first-child { z-index: 3; }
.gd-table-scroll tbody tr:nth-child(even) td:first-child { background: color-mix(in srgb, var(--gd-surface) 96%, var(--gd-ink)); }
.gd-table-scroll td.gd-num { font-variant-numeric: tabular-nums; }
.gd-total td { background: var(--gd-surface) !important; position: sticky; bottom: 0; z-index: 1; }
.gd-total td:first-child { z-index: 2; }

/* Tablet: menu só com ícones */
@media (max-width: 1100px) {
  .gd-stage-wrap { grid-template-columns: 60px minmax(0, 1fr); gap: 10px; }
  .gd-dock-side { padding: 6px; align-items: center; overflow: visible; }
  .gd-dock-side a { padding: 0; justify-content: center; inline-size: 44px; min-block-size: 44px; }
  .gd-dock-side .gd-dock-text, .gd-dock-group { display: none; }
  .gd-dock-side .gd-dock-tip { display: none !important; }
  .gd-dock-side a:is(:hover, :focus-visible) .gd-dock-tip { display: inline !important; }
  .gd-surround { inline-size: calc(100% - 24px); }
  .gd-updated { display: none; }
  .gd-evolens-sub { display: none; }
}
/* Celular: barra de baixo que rola de lado */
@media (max-width: 760px) {
  .gd-stage-wrap { display: block; }
  .gd-dock-side { display: none; }
  .gd-dock-bottom {
    display: flex; position: fixed; inset: auto 8px calc(8px + env(safe-area-inset-bottom)); translate: none; z-index: 25;
    justify-content: flex-start; overflow-x: auto; scroll-snap-type: x proximity; scrollbar-width: none; border-radius: 22px;
  }
  .gd-dock-bottom::-webkit-scrollbar { display: none; }
  .gd-dock-bottom a { flex: 0 0 auto; min-inline-size: 70px; scroll-snap-align: center; font-size: 10.5px; }
  .gd-stage-scroll { block-size: auto; min-block-size: 0; padding: 16px 12px 18px; }
  .gd-surround { inline-size: calc(100% - 16px); padding-bottom: calc(80px + env(safe-area-inset-bottom)); }
  .gd-top { grid-template-columns: minmax(0, 1fr) auto; }
  .gd-view-head h1 { font-size: 27px; }
  .gd-view-actions { inline-size: 100%; justify-content: stretch; }
  .gd-view-actions > * { flex: 1 1 auto; }
  .gd-period { display: flex; inline-size: 100%; }
  .gd-period button { flex: 1; min-inline-size: 0; padding: 0 6px; }
  .gd-panel { padding: 14px 13px; }
  .gd-panel-head { flex-direction: column; align-items: stretch; }
  .gd-table-tools { inline-size: 100%; }
  .gd-table-tools > * { flex: 1 1 auto; }
  .gd-search input { width: 100%; }
  .gd-metric-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .gd-metric-value { font-size: 24px; }
  .gd-table-scroll { max-block-size: 65vh; }
  .gd-table-scroll td { font-size: 12px; }
  .gd-toast { bottom: 150px; }
  .gd-footer { display: none; }
}
@media (max-width: 480px) {
  .gd-refresh { gap: 0; padding: 0; inline-size: 44px; justify-content: center; }
  .gd-refresh-txt { display: none; }
  .gd-hbar { grid-template-columns: minmax(80px, 38%) minmax(0, 1fr) auto; }
}

/* Aviso do que é incerto: fechado por padrão, abre ao clicar */
.bip-aviso { border-radius: 16px; border: 1px solid rgb(233 120 28 / 60%); background: color-mix(in srgb, var(--gd-surface) 86%, #a78bfa); color: var(--gd-ink); }
.bip-aviso summary { list-style: none; cursor: pointer; display: flex; align-items: center; gap: 10px; padding: 12px 16px; font-size: 13px; line-height: 1.4; }
.bip-aviso summary::-webkit-details-marker { display: none; }
.bip-aviso summary svg { inline-size: 20px; block-size: 20px; color: #e9781c; flex: none; }
.bip-aviso summary span { flex: 1; color: var(--gd-muted); }
.bip-aviso summary strong { color: var(--gd-ink); font-size: 14px; }
.bip-aviso summary em { font-style: normal; font-weight: 800; font-size: 12px; color: #c2620f; white-space: nowrap; padding: 5px 10px; border-radius: 999px; background: rgb(167 139 250 / 16%); }
.gd-app[data-theme="dark"] .bip-aviso summary em { color: #ffbf80; }
.bip-aviso[open] summary em::after { content: " ▲"; }
.bip-aviso:not([open]) summary em::after { content: " ▼"; }
.bip-aviso summary:focus-visible { outline: 2px solid var(--gd-focus); outline-offset: 2px; border-radius: 16px; }
.bip-aviso > p { margin: 0 16px 8px; font-size: 13px; color: var(--gd-muted); }
.bip-aviso > ul { margin: 0 16px 14px; padding-left: 18px; display: grid; gap: 7px; font-size: 13px; line-height: 1.5; }
.gd-print .bip-aviso { background: #fff7ee !important; border-color: #f0a45a !important; break-inside: avoid; }
.gd-print .bip-aviso summary em { display: none; }
.gd-primary, .gd-secondary { white-space: nowrap; }
.gd-brand .gd-evolens-sub { display: block; }
@media (max-width: 1100px) { .gd-brand .gd-evolens-sub { display: none; } }
@media (max-width: 760px) { .bip-aviso summary { flex-wrap: wrap; } .bip-aviso summary em { margin-left: 30px; } }

.gd-table-scroll td.gd-cel-barra { background-image: linear-gradient(90deg, transparent calc(100% - var(--gd-pct, 0%)), color-mix(in srgb, var(--gd-series) 70%, transparent) 0); background-repeat: no-repeat; background-size: calc(100% - 16px) 3px; background-position: right 8px bottom 5px; }

@media (max-width: 760px) { .gd-hbar > span:first-child { white-space: normal; line-height: 1.25; } }
.gd-print .gd-table-scroll { max-block-size: none !important; border: 0; }
.gd-print .gd-table-scroll :is(th, td) { position: static !important; }
.gd-print .gd-dock { display: none !important; }

.gd-top > .bip-barra { justify-self: stretch; inline-size: 100%; max-inline-size: 560px; margin-inline: auto; }
.gd-top { grid-template-columns: minmax(0, 1fr) minmax(280px, 560px) minmax(0, 1fr); }
@media (max-width: 760px) { .gd-top { grid-template-columns: minmax(0, 1fr) auto; } .gd-top > .bip-barra { grid-area: 2 / 1 / 3 / -1; max-inline-size: none; } }

/* ===== Janelas (dialog) — 23/11: centralizadas, com entrada suave, cabeçalho fixo e itens maiores ===== */
.gd-dialog {
  position: fixed; inset: 0; margin: auto; block-size: fit-content; max-block-size: min(88svh, 780px); overflow: auto;
  max-inline-size: min(calc(100% - 28px), 560px); border-radius: 26px; border: 1px solid var(--gd-rim);
  background: linear-gradient(180deg, color-mix(in srgb, var(--gd-surface) 96%, #a78bfa 4%), var(--gd-surface));
  box-shadow: 0 30px 90px rgb(8 16 32 / 45%), inset 0 1px 0 rgb(255 255 255 / 10%);
  overscroll-behavior: contain; scrollbar-width: thin;
}
.gd-dialog[open] { animation: gd-janela-entra .26s cubic-bezier(.2, .8, .2, 1); }
@keyframes gd-janela-entra { from { opacity: 0; transform: translateY(14px) scale(.97); } }
.gd-dialog::backdrop { background: rgb(10 20 40 / 52%); backdrop-filter: blur(6px) saturate(.9); }
.gd-dialog[open]::backdrop { animation: gd-fundo-entra .26s ease-out; }
@keyframes gd-fundo-entra { from { opacity: 0; } }
.gd-dialog-inner { padding: 0 22px 22px; }
.gd-dialog-inner > header {
  position: sticky; top: 0; z-index: 2; margin: 0 -22px 16px; padding: 18px 22px 14px;
  background: inherit; background: var(--gd-surface); border-bottom: 1px solid var(--gd-line);
}
.gd-dialog-inner > header::before { content: ""; position: absolute; inset: 0 0 auto; height: 4px; background: linear-gradient(90deg, #f7a54a, #e9781c 55%, #7b61ff); border-radius: 26px 26px 0 0; }
.gd-dialog-inner h2 { font-size: 22px; font-weight: 820; letter-spacing: -.035em; margin: 0; }
.gd-dialog-inner > header .gd-icon-button { inline-size: 38px; min-block-size: 38px; border-radius: 12px; }
.gd-dialog-inner > header .gd-icon-button:hover { background: rgb(167 139 250 / 16%); color: #a78bfa; }
.gd-quick-list { gap: 8px; }
.gd-quick-list button {
  gap: 12px; padding: 12px 14px; border-radius: 16px; border: 1px solid var(--gd-line); background: var(--gd-inner);
  font: inherit; color: inherit; cursor: pointer; transition: transform .15s, border-color .15s, background .15s, box-shadow .15s;
}
.gd-quick-list button:hover, .gd-quick-list button:focus-visible { transform: translateY(-1px); border-color: rgb(167 139 250 / 60%); background: var(--gd-raised); box-shadow: 0 8px 22px rgb(8 16 32 / 16%); }
.gd-quick-list button > svg:first-child { inline-size: 36px; block-size: 36px; padding: 8px; border-radius: 11px; background: rgb(167 139 250 / 14%); color: #e9781c; flex: none; }
[data-theme="dark"] .gd-quick-list button > svg:first-child { color: #f7a54a; }
.gd-quick-list button > svg:last-child:not(:first-child) { color: var(--gd-muted); transition: transform .15s; }
.gd-quick-list button:hover > svg:last-child:not(:first-child) { transform: translateX(3px); color: #a78bfa; }
.gd-quick-list strong { font-size: 14.5px; }
.gd-quick-list small { font-size: 12px; line-height: 1.35; }
@media (max-width: 760px) {
  .gd-dialog { inset: auto 0 0; margin: auto 0 0; max-inline-size: 100%; inline-size: 100%; border-radius: 24px 24px 0 0; max-block-size: 90svh; }
  .gd-dialog[open] { animation-name: gd-janela-sobe; }
  @keyframes gd-janela-sobe { from { transform: translateY(40px); opacity: .4; } }
}
@media (prefers-reduced-motion: reduce) { .gd-dialog[open], .gd-dialog[open]::backdrop { animation: none; } }

/* ===== Botões de ação do topo ===== */
.gd-top-actions { gap: 8px; }
.gd-refresh {
  min-block-size: 42px; padding: 0 16px; border-radius: 14px; font-size: 13.5px; font-weight: 800; cursor: pointer;
  background: var(--gd-inner); color: var(--gd-ink); border: 1.5px solid rgb(167 139 250 / 55%);
  box-shadow: inset 0 1px 0 rgb(255 255 255 / 10%); transition: background .15s, border-color .15s, transform .15s;
}
.gd-refresh svg { color: #a78bfa; inline-size: 17px; block-size: 17px; }
.gd-refresh:hover { filter: none; background: rgb(167 139 250 / 14%); border-color: #a78bfa; transform: translateY(-1px); }
.gd-refresh[data-busy="true"] { border-style: dashed; }
.gd-updated { white-space: nowrap; font-size: 11px; line-height: 1.3; text-align: right; }

/* ===== Topo responsivo (23/11): marca | Bip (encolhe) | ações (nunca encolhem) ===== */
.gd-top { grid-template-columns: auto minmax(0, 1fr) auto; column-gap: 14px; }
.gd-top > .bip-barra { min-inline-size: 0; max-inline-size: 560px; }
.gd-top-actions { flex-wrap: nowrap; flex-shrink: 0; min-inline-size: max-content; }
.gd-top-actions > * { flex-shrink: 0; }
.gd-mensal-btn span, .gd-refresh-txt { white-space: nowrap; }
@media (max-width: 1360px) { .gd-updated { display: none; } }
@media (max-width: 1180px) { .gd-brand .gd-evolens-sub { display: none; } }
@media (max-width: 1040px) {
  .gd-refresh { gap: 0; padding: 0; inline-size: 42px; justify-content: center; } .gd-refresh-txt { display: none; }
}
@media (max-width: 900px) {
  .gd-mensal-btn span { display: none; } .gd-mensal-btn { padding: 0 6px; }
}
@media (max-width: 760px) {
  .gd-top { grid-template-columns: minmax(0, 1fr) auto; row-gap: 10px; }
  .gd-top > .bip-barra { grid-area: 2 / 1 / 3 / -1; max-inline-size: none; }
  .gd-top-actions { gap: 6px; }
}
/* botões do cabeçalho de cada tela: quebram linha em vez de cortar o texto */
.gd-view-head { flex-wrap: wrap; row-gap: 10px; }
.gd-view-actions { flex-wrap: wrap; justify-content: flex-end; gap: 8px; }
.gd-view-actions > button, .gd-view-actions > a { white-space: nowrap; flex-shrink: 0; }
.gd-period { flex-wrap: nowrap; }
.gd-period button { white-space: nowrap; }
@media (max-width: 760px) {
  .gd-view-actions { justify-content: flex-start; }
  .gd-period { overflow-x: auto; max-inline-size: 100%; scrollbar-width: none; }
}
.gd-view-head > div:first-child { flex: 1 1 320px; min-inline-size: 0; }
@media (max-width: 760px) { .gd-view-head > div:first-child { flex: none; } }

/* ---- Aura: versão embutida numa seção do site (não ocupa a tela inteira) ---- */
.gd-app.gd-embutido {
  min-block-size: 0;
  font-family: inherit;
  border-radius: 24px;
  overflow: hidden;
  background: linear-gradient(135deg, #312e81 0%, #4f46e5 55%, #c026d3 100%);
  padding: 18px;
}
.gd-app.gd-embutido[data-theme="dark"] { background: linear-gradient(135deg, #020617 0%, #0b1b45 55%, #1e3a8a 100%); }
.gd-app.gd-embutido::before { position: absolute; }
`;
