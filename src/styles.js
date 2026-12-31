export const CARD_CSS = `
  :host {
    display: block;
    --ew-text: var(--primary-text-color, #1f2937);
    --ew-muted: var(--secondary-text-color, #6b7280);
    --ew-card: var(--ha-card-background, var(--card-background-color, #ffffff));
    --ew-fill: color-mix(in srgb, var(--ew-text) 5%, transparent);
    --ew-fill-strong: color-mix(in srgb, var(--ew-text) 9%, transparent);
    --ew-line: color-mix(in srgb, var(--ew-text) 10%, transparent);
    --ew-accent: #0ea5e9;
    --ew-cyan: #06b6d4;
    --ew-blue: #3b82f6;
    --ew-violet: #8b5cf6;
    --ew-green: #10b981;
    --ew-amber: #f59e0b;
    --ew-red: #ef4444;
    --ew-grey: #94a3b8;
  }
  * { box-sizing: border-box; }
  ha-icon { display: inline-flex; pointer-events: none; }
  button { font: inherit; color: inherit; cursor: pointer; -webkit-tap-highlight-color: transparent; }
  button:disabled { cursor: default; }
  .entity-link {
    cursor: pointer;
    transition: background .2s, border-color .2s, box-shadow .2s, transform .08s;
  }
  .entity-link:hover:not(:disabled) { background: var(--ew-fill-strong); }
  .entity-link:active:not(:disabled) { transform: scale(.98); }
  .entity-link:focus-visible,
  .toggle-btn:focus-visible,
  .plug:focus-visible,
  .conn:focus-visible,
  .section-btn:focus-visible {
    outline: 2px solid color-mix(in srgb, var(--ew-accent) 70%, transparent);
    outline-offset: 2px;
  }
  .entity-link:disabled { cursor: default; }
  .metric:disabled, .tile:disabled, .gauge-wrap:disabled { opacity: 1; }
  .tone-green { --tone: var(--ew-green); }
  .tone-cyan { --tone: var(--ew-cyan); }
  .tone-blue { --tone: var(--ew-blue); }
  .tone-violet { --tone: var(--ew-violet); }
  .tone-amber { --tone: var(--ew-amber); }
  .tone-red { --tone: var(--ew-red); }
  .tone-grey { --tone: var(--ew-grey); }

  .card {
    position: relative;
    overflow: hidden;
    padding: 18px;
    color: var(--ew-text);
    background: var(--ew-card);
    border: var(--ha-card-border-width, 1px) solid var(--ha-card-border-color, var(--ew-line));
    border-radius: var(--ha-card-border-radius, 24px);
    box-shadow: var(--ha-card-box-shadow, none);
    container-type: inline-size;
    font-size: 14px;
    line-height: 1.3;
  }

  /* Header ---------------------------------------------------------------- */
  .head { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
  .brand { display: flex; align-items: center; gap: 11px; min-width: 0; }
  .logo {
    position: relative;
    display: grid;
    place-items: center;
    flex: none;
    width: 42px;
    height: 42px;
    border-radius: 14px;
    color: #fff;
    background: linear-gradient(135deg, #06b6d4, #0ea5e9 55%, #4f46e5);
    box-shadow: 0 6px 16px color-mix(in srgb, var(--ew-cyan) 35%, transparent);
    --mdc-icon-size: 24px;
  }
  .logo.live::after {
    content: "";
    position: absolute;
    inset: -4px;
    border-radius: 18px;
    border: 2px solid color-mix(in srgb, var(--ew-cyan) 55%, transparent);
    animation: ew-pulse 2.4s ease-out infinite;
  }
  .titles { min-width: 0; }
  .title {
    font-size: 17px;
    font-weight: 700;
    letter-spacing: -0.2px;
    line-height: 1.2;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .subtitle {
    margin-top: 1px;
    font-size: 12px;
    color: var(--ew-muted);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .status {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    flex: none;
    padding: 6px 10px;
    border-radius: 999px;
    font-size: 12px;
    font-weight: 600;
    line-height: 1;
    white-space: nowrap;
    color: color-mix(in oklab, var(--tone) 74%, var(--ew-text));
    background: color-mix(in srgb, var(--tone) 13%, transparent);
    border: 1px solid color-mix(in srgb, var(--tone) 22%, transparent);
  }
  .status-dot { width: 7px; height: 7px; border-radius: 50%; background: var(--tone); flex: none; }
  .status.online .status-dot,
  .status.recharging .status-dot { animation: ew-blink 1.6s ease-in-out infinite; }

  /* Banners --------------------------------------------------------------- */
  .alert {
    display: flex;
    flex-direction: column;
    gap: 7px;
    margin-top: 12px;
    padding: 10px 12px;
    border-radius: 16px;
    background: color-mix(in srgb, var(--tone) 11%, transparent);
    border: 1px solid color-mix(in srgb, var(--tone) 26%, transparent);
  }
  .alert-head {
    display: flex;
    align-items: center;
    gap: 7px;
    font-size: 13px;
    font-weight: 600;
    color: color-mix(in oklab, var(--tone) 74%, var(--ew-text));
  }
  .alert-head ha-icon { --mdc-icon-size: 18px; }
  .alert-head .grow { flex: 1; min-width: 0; }
  .alert-text { font-size: 12px; color: var(--ew-muted); line-height: 1.4; }
  .alert .chip { background: color-mix(in srgb, var(--ew-card) 55%, transparent); }
  .icon-btn {
    display: grid;
    place-items: center;
    flex: none;
    width: 26px;
    height: 26px;
    padding: 0;
    border: 0;
    border-radius: 8px;
    color: inherit;
    background: transparent;
    --mdc-icon-size: 17px;
  }
  .icon-btn:hover { background: color-mix(in srgb, var(--tone) 14%, transparent); }

  .chips { display: flex; flex-wrap: wrap; gap: 6px; }
  .chip {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 5px 9px;
    border-radius: 999px;
    font-size: 11px;
    font-weight: 600;
    line-height: 1.2;
    border: 0;
    background: color-mix(in srgb, var(--tone) 12%, transparent);
    color: color-mix(in oklab, var(--tone) 74%, var(--ew-text));
  }
  button.chip:hover:not(:disabled) { background: color-mix(in srgb, var(--tone) 21%, transparent); }
  .alert button.chip:hover:not(:disabled) {
    background: color-mix(in srgb, var(--ew-card) 40%, color-mix(in srgb, var(--tone) 22%, transparent));
  }
  button.chip:active:not(:disabled) { transform: scale(.97); }
  button.chip:focus-visible { outline: 2px solid color-mix(in srgb, var(--ew-accent) 70%, transparent); outline-offset: 2px; }
  .chip ha-icon { --mdc-icon-size: 14px; }

  /* Hero ------------------------------------------------------------------ */
  .hero {
    display: grid;
    grid-template-columns: 138px minmax(0, 1fr);
    align-items: center;
    gap: 14px;
    margin-top: 16px;
  }
  .gauge-wrap {
    position: relative;
    display: block;
    width: 136px;
    height: 136px;
    margin: 0 auto;
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: transparent;
  }
  .gauge-wrap.entity-link:hover:not(:disabled) { background: color-mix(in srgb, var(--ew-text) 4%, transparent); }
  .gauge { display: block; width: 100%; height: 100%; transform: rotate(-90deg); }
  .gauge-track { fill: none; stroke: var(--ew-fill-strong); stroke-width: 10; }
  .gauge-arc {
    fill: none;
    stroke: var(--tone, var(--ew-accent));
    stroke-width: 10;
    stroke-linecap: round;
    transition: stroke-dashoffset .7s cubic-bezier(.22, .61, .36, 1), stroke .3s;
    filter: drop-shadow(0 2px 6px color-mix(in srgb, var(--tone, var(--ew-accent)) 45%, transparent));
  }
  .gauge-center {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 2px;
    pointer-events: none;
  }
  .gauge-value { font-size: 35px; font-weight: 700; line-height: 1; letter-spacing: -1px; }
  .gauge-value .pct { margin-left: 2px; font-size: 16px; font-weight: 600; letter-spacing: 0; color: var(--ew-muted); }
  .gauge-value.na { color: var(--ew-muted); }
  .gauge-label {
    font-size: 10.5px;
    font-weight: 600;
    letter-spacing: .07em;
    text-transform: uppercase;
    color: var(--ew-muted);
  }
  .gauge-sub { font-size: 10.5px; font-weight: 600; color: var(--tone, var(--ew-muted)); }

  .metrics { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
  .metric {
    display: block;
    width: 100%;
    min-width: 0;
    padding: 9px 9px 10px;
    border: 0;
    border-radius: 15px;
    text-align: left;
    background: var(--ew-fill);
  }
  .metric-top {
    display: flex;
    align-items: center;
    gap: 4px;
    color: var(--ew-muted);
    font-size: 10px;
    font-weight: 600;
    letter-spacing: .04em;
    text-transform: uppercase;
    white-space: nowrap;
  }
  .metric-top ha-icon { flex: none; --mdc-icon-size: 13px; }
  .metric-top span { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
  .metric-value { display: block; margin-top: 3px; font-size: 21px; font-weight: 700; line-height: 1.15; letter-spacing: -0.3px; white-space: nowrap; }
  .metric-value .unit { margin-left: 3px; font-size: 11.5px; font-weight: 600; letter-spacing: 0; color: var(--ew-muted); }
  .metric-value.na { color: var(--ew-muted); font-weight: 600; }
  .metric-sub { display: block; margin-top: 1px; font-size: 10.5px; color: var(--ew-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

  /* Today vs average bar --------------------------------------------------- */
  .compare {
    margin-top: 12px;
    padding: 11px 12px 10px;
    border-radius: 16px;
    background: var(--ew-fill);
  }
  .compare-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 8px; }
  .compare-title {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 11px;
    font-weight: 700;
    letter-spacing: .06em;
    text-transform: uppercase;
    color: var(--ew-muted);
  }
  .compare-title ha-icon { --mdc-icon-size: 15px; }
  .compare-delta {
    padding: 3px 8px;
    border-radius: 8px;
    font-size: 11.5px;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    line-height: 1.2;
    white-space: nowrap;
    color: color-mix(in oklab, var(--tone) 74%, var(--ew-text));
    background: color-mix(in srgb, var(--tone) 13%, transparent);
  }
  .bar {
    position: relative;
    height: 9px;
    border-radius: 999px;
    background: var(--ew-fill-strong);
  }
  .bar-fill {
    position: absolute;
    inset: 0 auto 0 0;
    border-radius: 999px;
    background: linear-gradient(90deg, #06b6d4, #0ea5e9 60%, #6366f1);
    transition: width .7s cubic-bezier(.22, .61, .36, 1);
  }
  .bar-fill.hot { background: linear-gradient(90deg, #f59e0b, #ef4444); }
  .bar-avg {
    position: absolute;
    top: -4px;
    bottom: -4px;
    width: 2px;
    margin-left: -1px;
    border-radius: 2px;
    background: var(--ew-text);
    opacity: .55;
  }
  .bar-marker {
    position: absolute;
    top: -4px;
    bottom: -4px;
    width: 2px;
    margin-left: -1px;
    border-radius: 2px;
    background: var(--tone);
    box-shadow: 0 0 0 2px var(--ew-card);
  }
  .compare-legend { display: flex; flex-wrap: wrap; gap: 4px 12px; margin-top: 8px; }
  .legend-item { display: inline-flex; align-items: center; gap: 5px; font-size: 10.5px; color: var(--ew-muted); white-space: nowrap; }
  .legend-dot { width: 7px; height: 7px; border-radius: 50%; background: var(--tone, var(--ew-text)); flex: none; }
  .legend-dot.avg { background: var(--ew-text); opacity: .55; }

  /* Evolution chart -------------------------------------------------------- */
  .evo-card {
    padding: 11px 12px 9px;
    border-radius: 16px;
    background: var(--ew-fill);
  }
  .evo-top { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 4px; }
  .evo-title {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-width: 0;
    font-size: 11px;
    font-weight: 700;
    letter-spacing: .06em;
    text-transform: uppercase;
    color: var(--ew-muted);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .evo-title ha-icon { flex: none; --mdc-icon-size: 15px; }
  .evo-total {
    flex: none;
    padding: 3px 9px;
    border: 0;
    border-radius: 8px;
    font-size: 12.5px;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    line-height: 1.2;
    white-space: nowrap;
    color: color-mix(in oklab, var(--tone) 74%, var(--ew-text));
    background: color-mix(in srgb, var(--tone) 13%, transparent);
  }
  .evo-total:disabled { cursor: default; }
  .evo-total.entity-link:hover:not(:disabled) { background: color-mix(in srgb, var(--tone) 21%, transparent); }
  .evo-chart-wrap { position: relative; margin: 0 -2px; }
  .evo-chart { display: block; width: 100%; height: auto; touch-action: pan-y; cursor: crosshair; }
  .evo-grid-line { stroke: var(--ew-line); stroke-width: 1; }
  .evo-axis { fill: var(--ew-muted); font-size: 9.5px; font-weight: 600; font-variant-numeric: tabular-nums; }
  .evo-now-label { font-size: 8.5px; font-weight: 700; letter-spacing: .07em; fill: var(--ew-accent); }
  .evo-ref { fill: none; stroke-width: 1.3; stroke-dasharray: 4 4; }
  .evo-ref.avg { stroke: var(--ew-muted); opacity: .8; }
  .evo-ref.th { stroke: var(--tone); opacity: .9; }
  .evo-grad-top { stop-color: var(--ew-accent); stop-opacity: .32; }
  .evo-grad-bottom { stop-color: var(--ew-accent); stop-opacity: 0; }
  .evo-area { fill: url(#ew-evo-grad); }
  .evo-line { fill: none; stroke: var(--ew-accent); stroke-width: 2.5; stroke-linecap: round; stroke-linejoin: round; }
  .evo-now-line { stroke: var(--ew-accent); stroke-width: 1.2; stroke-dasharray: 3 3; opacity: .55; }
  .evo-now-dot { fill: var(--ew-accent); stroke: var(--ew-card); stroke-width: 2; }
  .evo-cross { stroke: var(--ew-text); stroke-width: 1; opacity: 0; pointer-events: none; transition: opacity .12s; }
  .evo-dot { fill: var(--ew-card); stroke: var(--ew-accent); stroke-width: 2.5; opacity: 0; pointer-events: none; transition: opacity .12s; }
  .evo-cross.on { opacity: .5; }
  .evo-dot.on { opacity: 1; }
  .evo-tip {
    position: absolute;
    z-index: 2;
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 4px 8px;
    border-radius: 9px;
    background: color-mix(in oklab, var(--ew-text) 92%, transparent);
    color: var(--ew-card);
    font-size: 11px;
    font-weight: 600;
    line-height: 1.2;
    white-space: nowrap;
    font-variant-numeric: tabular-nums;
    transform: translate(-50%, -100%);
    opacity: 0;
    pointer-events: none;
    transition: opacity .12s;
    box-shadow: 0 4px 12px rgba(0, 0, 0, .18);
  }
  .evo-tip.on { opacity: 1; }
  .evo-tip-time { opacity: .72; font-weight: 500; }
  .evo-legend { display: flex; flex-wrap: wrap; gap: 4px 12px; margin-top: 6px; }
  .evo-periods { margin-top: 8px; }
  .evo-swatch {
    display: inline-block;
    flex: none;
    width: 14px;
    height: 0;
    border-top: 2.5px solid var(--tone, var(--ew-accent));
    border-radius: 2px;
  }
  .evo-swatch.dashed { border-top-style: dashed; border-top-width: 2px; }
  .evo-swatch.avg { --tone: var(--ew-muted); }
  .evo-legend .legend-item.tone-amber {
    --tone: var(--ew-amber);
    color: color-mix(in oklab, var(--ew-amber) 68%, var(--ew-text));
  }
  .evo-legend .legend-item.tone-red {
    --tone: var(--ew-red);
    color: color-mix(in oklab, var(--ew-red) 68%, var(--ew-text));
  }
  .evo-state {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 9px;
    min-height: 86px;
    padding: 16px 12px;
    text-align: center;
    font-size: 12px;
    line-height: 1.4;
    color: var(--ew-muted);
  }
  .evo-state ha-icon { flex: none; --mdc-icon-size: 20px; }
  .evo-state.loading ha-icon { color: var(--ew-accent); animation: ew-blink 1.4s ease-in-out infinite; }
  .evo-state.error {
    background: color-mix(in srgb, var(--ew-amber) 10%, transparent);
    border: 1px solid color-mix(in srgb, var(--ew-amber) 24%, transparent);
    color: color-mix(in oklab, var(--ew-amber) 70%, var(--ew-text));
  }

  /* Sections -------------------------------------------------------------- */
  .section { margin-top: 16px; }
  .section-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    width: 100%;
    min-height: 30px;
    margin: 0 0 9px;
    padding: 0;
    border: 0;
    background: transparent;
    text-align: left;
  }
  .section-head:focus-visible { outline: none; }
  .section-head:focus-visible .section-btn {
    outline: 2px solid color-mix(in srgb, var(--ew-accent) 70%, transparent);
    outline-offset: 2px;
  }
  .section-title {
    margin: 0;
    font-size: 11px;
    font-weight: 700;
    letter-spacing: .09em;
    text-transform: uppercase;
    color: var(--ew-muted);
  }
  .section-actions { display: inline-flex; align-items: center; gap: 6px; min-width: 0; }
  .count-chip {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 4px;
    box-sizing: border-box;
    height: 22px;
    padding: 0 8px;
    border-radius: 999px;
    font-size: 10.5px;
    font-weight: 600;
    line-height: 1;
    white-space: nowrap;
    color: var(--ew-muted);
    background: var(--ew-fill);
  }
  .count-chip.tone-green,
  .count-chip.tone-cyan,
  .count-chip.tone-blue,
  .count-chip.tone-violet,
  .count-chip.tone-amber,
  .count-chip.tone-red {
    color: color-mix(in oklab, var(--tone) 74%, var(--ew-text));
    background: color-mix(in srgb, var(--tone) 13%, transparent);
  }
  .count-chip ha-icon {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    align-self: center;
    flex: none;
    line-height: 0;
    --mdc-icon-size: 14px;
  }
  .count-chip-label {
    display: inline-flex;
    align-items: center;
    line-height: 1;
    transform: translateY(1px);
  }
  .section-btn {
    display: grid;
    place-items: center;
    flex: none;
    width: 28px;
    height: 28px;
    padding: 0;
    border: 0;
    border-radius: 9px;
    color: var(--ew-muted);
    background: var(--ew-fill);
    --mdc-icon-size: 18px;
    transition: background .2s, color .2s;
  }
  .section-head:hover .section-btn { background: var(--ew-fill-strong); color: var(--ew-text); }
  .section.collapsed .section-head { margin-bottom: 0; }
  .section.collapsed .section-body { display: none; }
  .section-intro { margin: 0 0 10px; font-size: 11.5px; line-height: 1.45; color: var(--ew-muted); }

  /* Tiles ------------------------------------------------------------------ */
  .tiles { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
  .tile {
    display: block;
    width: 100%;
    min-width: 0;
    padding: 10px 11px;
    border: 0;
    border-radius: 15px;
    text-align: left;
    background: var(--ew-fill);
  }
  .tile-top {
    display: flex;
    align-items: center;
    gap: 5px;
    color: var(--ew-muted);
    font-size: 10px;
    font-weight: 600;
    letter-spacing: .04em;
    text-transform: uppercase;
    white-space: nowrap;
  }
  .tile-top ha-icon { flex: none; --mdc-icon-size: 13px; }
  .tile-top span { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
  .tile-value {
    display: block;
    margin-top: 4px;
    font-size: 18px;
    font-weight: 700;
    line-height: 1.15;
    letter-spacing: -0.3px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    color: color-mix(in oklab, var(--tone, var(--ew-text)) 82%, var(--ew-text));
  }
  .tile-value .unit { margin-left: 2px; font-size: 11.5px; font-weight: 600; letter-spacing: 0; color: var(--ew-muted); }
  .tile-value.na { color: var(--ew-muted); font-weight: 600; }
  .tile-sub { display: block; margin-top: 1px; font-size: 10.5px; color: var(--ew-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

  .note {
    display: flex;
    align-items: flex-start;
    gap: 8px;
    margin-top: 10px;
    padding: 9px 11px;
    border-radius: 13px;
    background: color-mix(in srgb, var(--tone, var(--ew-amber)) 11%, transparent);
    border: 1px solid color-mix(in srgb, var(--tone, var(--ew-amber)) 22%, transparent);
    color: color-mix(in oklab, var(--tone, var(--ew-amber)) 70%, var(--ew-text));
    font-size: 12px;
    line-height: 1.4;
  }
  .note ha-icon { flex: none; margin-top: 1px; --mdc-icon-size: 16px; }
  .note.info { --tone: var(--ew-cyan); }
  .note:first-child { margin-top: 0; }
  .note + .tiles, .note + .panel { margin-top: 10px; }

  /* Plug / power ----------------------------------------------------------- */
  .plug {
    display: flex;
    align-items: center;
    gap: 11px;
    width: 100%;
    padding: 11px 12px;
    border: 1px solid transparent;
    border-radius: 16px;
    text-align: left;
    background: var(--ew-fill);
    transition: background .2s, border-color .2s;
  }
  .plug:hover:not(:disabled) { background: var(--ew-fill-strong); }
  .plug.on {
    background: color-mix(in srgb, var(--tone) 12%, transparent);
    border-color: color-mix(in srgb, var(--tone) 30%, transparent);
  }
  .plug:disabled { opacity: .5; }
  .plug-icon {
    display: grid;
    place-items: center;
    flex: none;
    width: 36px;
    height: 36px;
    border-radius: 11px;
    background: var(--ew-fill-strong);
    color: var(--ew-muted);
    transition: background .2s, color .2s;
    --mdc-icon-size: 20px;
  }
  .plug.on .plug-icon {
    background: color-mix(in srgb, var(--tone) 18%, transparent);
    color: color-mix(in oklab, var(--tone) 76%, var(--ew-text));
  }
  .plug-text { display: flex; flex-direction: column; gap: 1px; flex: 1; min-width: 0; }
  .plug-name { font-size: 13.5px; font-weight: 600; line-height: 1.25; }
  .plug-desc { font-size: 11px; line-height: 1.35; color: var(--ew-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .power-metrics { margin-top: 8px; }

  /* Mini switch ------------------------------------------------------------ */
  .mini-switch {
    position: relative;
    flex: none;
    width: 34px;
    height: 20px;
    border-radius: 999px;
    background: var(--ew-fill-strong);
    transition: background .2s;
  }
  .mini-knob {
    position: absolute;
    top: 2px;
    left: 2px;
    width: 16px;
    height: 16px;
    border-radius: 50%;
    background: var(--ew-card);
    box-shadow: 0 1px 3px rgba(0, 0, 0, .3);
    transition: transform .22s cubic-bezier(.3, 1.4, .5, 1), background .2s;
  }
  .on .mini-switch { background: var(--tone); }
  .on .mini-knob { transform: translateX(14px); background: #fff; }

  /* Alerts ----------------------------------------------------------------- */
  .alert-grid { display: grid; grid-template-columns: minmax(0, 1fr); gap: 8px; }
  .alert-card {
    --tone: var(--ew-blue);
    padding: 11px 12px 10px;
    border-radius: 16px;
    background: var(--ew-fill);
    border: 1px solid transparent;
    transition: background .2s, border-color .2s;
  }
  .alert-card.tone-blue { --tone: var(--ew-blue); }
  .alert-card.tone-amber { --tone: var(--ew-amber); }
  .alert-card.tone-red { --tone: var(--ew-red); }
  .alert-card.on {
    background: color-mix(in srgb, var(--tone) 7%, var(--ew-fill));
    border-color: color-mix(in srgb, var(--tone) 20%, transparent);
  }
  .alert-card.triggered {
    --tone: var(--trigger-tone, var(--ew-red));
    background: color-mix(in srgb, var(--trigger-tone, var(--ew-red)) 11%, transparent);
    border-color: color-mix(in srgb, var(--trigger-tone, var(--ew-red)) 32%, transparent);
  }
  .alert-top { display: flex; align-items: center; gap: 9px; }
  .alert-icon {
    display: grid;
    place-items: center;
    flex: none;
    width: 32px;
    height: 32px;
    border-radius: 10px;
    background: var(--ew-fill-strong);
    color: var(--ew-muted);
    transition: background .2s, color .2s;
    --mdc-icon-size: 18px;
  }
  .alert-card.on .alert-icon,
  .alert-card.triggered .alert-icon {
    background: color-mix(in srgb, var(--tone) 18%, transparent);
    color: color-mix(in oklab, var(--tone) 76%, var(--ew-text));
  }
  .alert-titles { display: flex; flex-direction: column; gap: 1px; flex: 1; min-width: 0; }
  .alert-name { font-size: 13px; font-weight: 600; line-height: 1.25; }
  .alert-desc { font-size: 10.5px; line-height: 1.35; color: var(--ew-muted); }
  .toggle-btn {
    display: grid;
    place-items: center;
    flex: none;
    padding: 6px 2px;
    border: 0;
    border-radius: 10px;
    background: transparent;
  }
  .toggle-btn:hover:not(:disabled) .mini-switch { filter: brightness(1.06); }
  .toggle-btn:disabled { opacity: .45; }
  .alert-slider { display: flex; align-items: center; gap: 10px; margin-top: 10px; }
  .alert-slider input[type="range"] { flex: 1; min-width: 0; }
  .threshold-val {
    flex: none;
    min-width: 58px;
    padding: 3px 8px;
    border-radius: 8px;
    text-align: center;
    background: color-mix(in srgb, var(--tone) 12%, transparent);
    color: color-mix(in oklab, var(--tone) 72%, var(--ew-text));
    font-size: 12px;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    line-height: 1.2;
  }
  .threshold-val.na { background: var(--ew-fill-strong); color: var(--ew-muted); }
  .alert-slider.disabled .threshold-val { opacity: .55; }
  .alert-slider.busy .threshold-val { opacity: .6; }
  .alert-foot {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    margin-top: 8px;
  }
  .state-badge {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 3px 7px;
    border-radius: 999px;
    font-size: 10.5px;
    font-weight: 700;
    line-height: 1.2;
    white-space: nowrap;
    color: color-mix(in oklab, var(--tone) 74%, var(--ew-text));
    background: color-mix(in srgb, var(--tone) 13%, transparent);
  }
  .state-badge ha-icon { --mdc-icon-size: 12px; }
  .alert-current { font-size: 11px; color: var(--ew-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-variant-numeric: tabular-nums; }
  .alert-current strong { color: var(--ew-text); font-weight: 700; }

  input[type="range"] {
    -webkit-appearance: none;
    appearance: none;
    display: block;
    width: 100%;
    height: 22px;
    margin: 0;
    padding: 0;
    background: transparent;
    cursor: pointer;
    --pct: 0%;
    --sl-tone: var(--tone, var(--ew-accent));
  }
  input[type="range"]:focus { outline: none; }
  input[type="range"]::-webkit-slider-runnable-track {
    height: 6px;
    border-radius: 999px;
    background: linear-gradient(to right, var(--sl-tone) 0%, var(--sl-tone) var(--pct), var(--ew-fill-strong) var(--pct), var(--ew-fill-strong) 100%);
  }
  input[type="range"]::-webkit-slider-thumb {
    -webkit-appearance: none;
    appearance: none;
    width: 18px;
    height: 18px;
    margin-top: -6px;
    border-radius: 50%;
    border: 2px solid var(--sl-tone);
    background: #fff;
    box-shadow: 0 1px 5px rgba(0, 0, 0, .28);
    transition: transform .15s ease;
  }
  input[type="range"]:hover::-webkit-slider-thumb { transform: scale(1.08); }
  input[type="range"]:active::-webkit-slider-thumb { transform: scale(1.2); }
  input[type="range"]:focus-visible::-webkit-slider-thumb { box-shadow: 0 0 0 4px color-mix(in srgb, var(--sl-tone) 25%, transparent); }
  input[type="range"]::-moz-range-track { height: 6px; border-radius: 999px; background: var(--ew-fill-strong); }
  input[type="range"]::-moz-range-progress { height: 6px; border-radius: 999px; background: var(--sl-tone); }
  input[type="range"]::-moz-range-thumb {
    width: 14px;
    height: 14px;
    border: 2px solid var(--sl-tone);
    border-radius: 50%;
    background: #fff;
    box-shadow: 0 1px 5px rgba(0, 0, 0, .28);
  }
  input[type="range"]:disabled { opacity: .4; cursor: default; }

  /* Connectivity alerts ---------------------------------------------------- */
  .conn-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; margin-top: 8px; }
  .conn {
    display: flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
    padding: 10px 11px;
    text-align: left;
    border: 1px solid transparent;
    border-radius: 15px;
    background: var(--ew-fill);
    transition: background .2s, border-color .2s;
  }
  .conn:hover:not(:disabled) { background: var(--ew-fill-strong); }
  .conn.on {
    background: color-mix(in srgb, var(--tone) 12%, transparent);
    border-color: color-mix(in srgb, var(--tone) 28%, transparent);
  }
  .conn:disabled { opacity: .5; }
  .conn-icon {
    display: grid;
    place-items: center;
    flex: none;
    width: 30px;
    height: 30px;
    border-radius: 10px;
    background: var(--ew-fill-strong);
    color: var(--ew-muted);
    transition: background .2s, color .2s;
    --mdc-icon-size: 17px;
  }
  .conn.on .conn-icon {
    background: color-mix(in srgb, var(--tone) 18%, transparent);
    color: color-mix(in oklab, var(--tone) 76%, var(--ew-text));
  }
  .conn-text { display: flex; flex-direction: column; gap: 1px; flex: 1; min-width: 0; }
  .conn-name { font-size: 12.5px; font-weight: 600; line-height: 1.25; }
  .conn-desc { font-size: 10px; line-height: 1.3; color: var(--ew-muted); }

  /* Empty state ------------------------------------------------------------ */
  .empty { display: flex; flex-direction: column; align-items: center; gap: 12px; padding: 26px 10px; text-align: center; }
  .empty .logo { width: 48px; height: 48px; border-radius: 16px; }
  .empty-text { max-width: 330px; font-size: 13px; line-height: 1.5; color: var(--ew-muted); }

  /* Container queries (card inner width) ----------------------------------- */
  @container (max-width: 479px) {
    /* Phone widths: the gauge sits on top and the metric tiles use the full width. */
    .hero { grid-template-columns: minmax(0, 1fr); gap: 12px; }
  }
  @container (min-width: 560px) {
    .hero { grid-template-columns: minmax(0, 1fr); gap: 12px; }
    .metrics { grid-template-columns: repeat(4, minmax(0, 1fr)); }
    .tiles { grid-template-columns: repeat(4, minmax(0, 1fr)); }
    .power-metrics { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .alert-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  }
  @container (max-width: 350px) {
    /* Very narrow cards: keep metric labels and the compare header on one line. */
    .metric { padding: 9px 8px 10px; }
    .metric-top { font-size: 9px; letter-spacing: .02em; gap: 3px; }
    .compare-head { gap: 6px; }
    .compare-title { font-size: 10px; letter-spacing: .03em; gap: 4px; }
    .compare-delta { padding: 3px 6px; font-size: 10.5px; }
    .section-actions { gap: 4px; }
    .section-actions .count-chip { height: 20px; padding: 0 6px; font-size: 9.5px; gap: 3px; }
    .section-actions .count-chip ha-icon { --mdc-icon-size: 12px; }
  }
  @container (max-width: 310px) {
    .conn-grid { grid-template-columns: minmax(0, 1fr); }
    .alert-desc { display: none; }
  }

  @keyframes ew-pulse {
    0% { transform: scale(.96); opacity: .8; }
    70%, 100% { transform: scale(1.18); opacity: 0; }
  }
  @keyframes ew-blink {
    50% { opacity: .35; }
  }
  @media (prefers-reduced-motion: reduce) {
    *, *::before, *::after { animation: none !important; transition: none !important; }
  }
`;
