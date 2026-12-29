export interface StudioUiConfig {
  token: string;
  initialTab: string;
}

export function renderStudioHtml(config: StudioUiConfig): string {
  const safeToken = JSON.stringify(config.token);
  const safeTab = JSON.stringify(config.initialTab);

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Kawasaki AS Toolkit — Studio &amp; MCP Setup</title>
<style>
  :root {
    --bg: #0b1220;
    --bg-elev: #0f172a;
    --card: #111c31;
    --card-hover: #162440;
    --border: #1e293b;
    --border-bright: #334155;
    --text: #f1f5f9;
    --muted: #94a3b8;
    --accent: #00d1b2;
    --accent-dim: rgba(0, 209, 178, 0.14);
    --blue: #38bdf8;
    --green: #10b981;
    --green-dim: rgba(16, 185, 129, 0.15);
    --amber: #f59e0b;
    --amber-dim: rgba(245, 158, 11, 0.14);
    --red: #ef4444;
    --red-dim: rgba(239, 68, 68, 0.14);
    --radius: 12px;
    --font: "Segoe UI", -apple-system, BlinkMacSystemFont, Roboto, Helvetica, Arial, sans-serif;
    --mono: "Cascadia Code", "JetBrains Mono", Consolas, ui-monospace, monospace;
  }
  * { box-sizing: border-box; }
  html, body { margin: 0; height: 100%; background: var(--bg); color: var(--text); font-family: var(--font); font-size: 14px; }
  body { display: flex; flex-direction: column; overflow: hidden; }

  /* Header */
  .topbar {
    height: 58px; flex: 0 0 58px; display: flex; align-items: center; justify-content: space-between;
    padding: 0 20px; background: #0d1526; border-bottom: 1px solid var(--border); gap: 12px;
  }
  .brand { display: flex; align-items: center; gap: 10px; font-weight: 700; font-size: 15px; white-space: nowrap; }
  .brand-mark {
    width: 30px; height: 30px; border-radius: 8px; display: grid; place-items: center;
    background: linear-gradient(135deg, #00d1b2, #0ea5e9); color: #051018; font-weight: 800; font-size: 13px;
  }
  .pill {
    display: inline-flex; align-items: center; gap: 6px; padding: 3px 9px; border-radius: 999px;
    font-size: 11.5px; font-weight: 600; border: 1px solid var(--border-bright); color: var(--muted);
  }
  .pill-green { background: var(--green-dim); border-color: rgba(16,185,129,.35); color: #6ee7b7; }
  .pill-teal { background: var(--accent-dim); border-color: rgba(0,209,178,.35); color: #5eead4; }
  .pill-amber { background: var(--amber-dim); border-color: rgba(245,158,11,.35); color: #fcd34d; }
  .pill-red { background: var(--red-dim); border-color: rgba(239,68,68,.35); color: #fca5a5; }
  .pill-blue { background: rgba(56,189,248,.14); border-color: rgba(56,189,248,.35); color: #7dd3fc; }

  .top-actions { display: flex; align-items: center; gap: 8px; flex-wrap: nowrap; }
  .loaded-pill {
    max-width: 320px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
    padding: 5px 11px; border-radius: 8px; background: var(--card); border: 1px solid var(--border);
    font-size: 12px; color: var(--muted);
  }
  .loaded-pill strong { color: var(--text); }

  .lang-switch { display: inline-flex; border: 1px solid var(--border-bright); border-radius: 8px; overflow: hidden; }
  .lang-btn {
    border: 0; background: transparent; color: var(--muted); padding: 5px 10px;
    font-size: 12px; font-weight: 700; cursor: pointer;
  }
  .lang-btn.active { background: var(--accent); color: #041311; }

  /* Layout */
  .shell { flex: 1; display: flex; min-height: 0; overflow: hidden; }
  .sidebar {
    width: 224px; flex: 0 0 224px; background: #0c1424; border-right: 1px solid var(--border);
    padding: 14px 10px; display: flex; flex-direction: column; gap: 4px; overflow-y: auto;
  }
  .nav-group-label {
    font-size: 10.5px; text-transform: uppercase; letter-spacing: .08em; color: #64748b;
    padding: 10px 10px 4px; font-weight: 700;
  }
  .nav-btn {
    display: flex; align-items: center; gap: 10px; width: 100%; border: 1px solid transparent;
    background: transparent; color: var(--muted); padding: 9px 11px; border-radius: 9px;
    cursor: pointer; text-align: left; font-size: 13.5px; font-weight: 500; transition: all .15s;
  }
  .nav-btn:hover { background: var(--card); color: var(--text); }
  .nav-btn.active {
    background: var(--accent-dim); border-color: rgba(0,209,178,.35); color: #5eead4; font-weight: 600;
  }
  .nav-icon { width: 18px; text-align: center; font-size: 14px; flex-shrink: 0; }

  .sidebar-footer { margin-top: auto; padding: 10px; font-size: 11px; color: #64748b; border-top: 1px solid var(--border); }

  .main { flex: 1; overflow-y: auto; padding: 24px 28px; min-width: 0; }
  .panel { display: none; max-width: 1180px; margin: 0 auto; }
  .panel.active { display: block; }
  .page-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; margin-bottom: 18px; flex-wrap: wrap; }
  .page-head h1 { margin: 0 0 4px; font-size: 22px; letter-spacing: -0.02em; }
  .page-head p { margin: 0; color: var(--muted); font-size: 13.5px; }

  /* Buttons & Inputs */
  .btn {
    display: inline-flex; align-items: center; justify-content: center; gap: 7px;
    padding: 8px 14px; border-radius: 9px; border: 1px solid var(--border-bright);
    background: var(--card); color: var(--text); font-size: 13px; font-weight: 600; cursor: pointer; transition: all .15s;
  }
  .btn:hover { background: var(--card-hover); border-color: #475569; }
  .btn:disabled { opacity: .45; cursor: not-allowed; }
  .btn-primary { background: var(--accent); border-color: var(--accent); color: #041311; }
  .btn-primary:hover { background: #14e3c5; border-color: #14e3c5; }
  .btn-sm { padding: 5px 10px; font-size: 12px; border-radius: 7px; }
  .btn-ghost { background: transparent; border-color: transparent; color: var(--muted); }
  .btn-ghost:hover { background: var(--card); color: var(--text); }

  input[type="text"], input[type="number"], select, textarea {
    background: var(--bg-elev); color: var(--text); border: 1px solid var(--border-bright);
    border-radius: 8px; padding: 8px 11px; font-family: inherit; font-size: 13px; outline: none;
  }
  input[type="text"]:focus, input[type="number"]:focus, select:focus, textarea:focus {
    border-color: var(--accent); box-shadow: 0 0 0 2px rgba(0,209,178,.15);
  }

  /* Cards & Grids */
  .card {
    background: var(--card); border: 1px solid var(--border); border-radius: var(--radius); padding: 18px;
  }
  .card h3 { margin: 0 0 8px; font-size: 15px; }
  .grid-2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; }
  .grid-3 { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 14px; }
  .grid-4 { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; }
  @media (max-width: 960px) {
    .grid-2, .grid-3, .grid-4 { grid-template-columns: 1fr; }
    .sidebar { width: 180px; flex-basis: 180px; }
  }

  .kpi {
    background: var(--card); border: 1px solid var(--border); border-radius: var(--radius); padding: 14px 16px;
  }
  .kpi .label { font-size: 11.5px; color: var(--muted); font-weight: 600; text-transform: uppercase; letter-spacing: .04em; }
  .kpi .val { font-size: 26px; font-weight: 700; margin-top: 4px; }

  /* Dropzone */
  .dropzone {
    border: 2px dashed var(--border-bright); border-radius: var(--radius); padding: 26px 20px;
    text-align: center; background: rgba(15, 23, 42, 0.55); transition: all .15s; cursor: pointer;
  }
  .dropzone:hover, .dropzone.drag { border-color: var(--accent); background: var(--accent-dim); }
  .dropzone h3 { margin: 0 0 6px; font-size: 15px; }
  .dropzone p { margin: 0 0 12px; color: var(--muted); font-size: 12.5px; }

  /* Stepper */
  .stepper { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 18px; }
  .step-item {
    display: flex; align-items: center; gap: 10px; padding: 11px 13px; border-radius: 10px;
    background: var(--bg-elev); border: 1px solid var(--border); cursor: pointer; transition: all .15s;
  }
  .step-item.active { border-color: var(--accent); background: var(--accent-dim); }
  .step-item.done { border-color: rgba(16,185,129,.4); }
  .step-num {
    width: 26px; height: 26px; border-radius: 999px; display: grid; place-items: center;
    background: #1e293b; color: var(--muted); font-weight: 700; font-size: 12px; flex-shrink: 0;
  }
  .step-item.active .step-num { background: var(--accent); color: #041311; }
  .step-item.done .step-num { background: var(--green); color: #041311; }
  .step-title { font-size: 12.5px; font-weight: 700; }
  .step-sub { font-size: 11px; color: var(--muted); }

  /* Selectable Cards */
  .sel-card {
    border: 1.5px solid var(--border); background: var(--bg-elev); border-radius: 11px;
    padding: 13px 15px; cursor: pointer; transition: all .15s; display: flex; flex-direction: column; gap: 5px;
  }
  .sel-card:hover { border-color: #475569; }
  .sel-card.selected { border-color: var(--accent); background: rgba(0,209,178,.09); }
  .sel-card.locked { opacity: .6; cursor: not-allowed; }
  .sel-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
  .chk {
    width: 18px; height: 18px; border-radius: 5px; border: 1.5px solid var(--border-bright);
    display: grid; place-items: center; font-size: 12px; color: #041311; font-weight: 800; flex-shrink: 0;
  }
  .sel-card.selected .chk { background: var(--accent); border-color: var(--accent); }

  /* Tables */
  table { width: 100%; border-collapse: collapse; font-size: 12.8px; }
  th {
    text-align: left; font-size: 11px; text-transform: uppercase; letter-spacing: .05em;
    color: var(--muted); padding: 9px 10px; border-bottom: 1px solid var(--border-bright); font-weight: 700;
  }
  td { padding: 8px 10px; border-bottom: 1px solid rgba(30,41,59,.7); vertical-align: top; }
  tr.clickable:hover td { background: var(--card-hover); cursor: pointer; }
  .mono { font-family: var(--mono); font-size: 12.2px; }

  /* Code Viewer */
  .code-box {
    background: #070d18; border: 1px solid var(--border); border-radius: 10px;
    font-family: var(--mono); font-size: 12.2px; line-height: 1.55; overflow: auto; max-height: 520px;
  }
  .code-line { display: flex; padding: 0 12px; white-space: pre; }
  .code-line.hl { background: rgba(245, 158, 11, 0.2); border-left: 3px solid var(--amber); padding-left: 9px; }
  .code-line.add { background: rgba(16, 185, 129, 0.16); color: #86efac; }
  .code-line.rem { background: rgba(239, 68, 68, 0.16); color: #fca5a5; }
  .ln { width: 52px; flex: 0 0 52px; color: #475569; text-align: right; padding-right: 12px; user-select: none; }
  .kw { color: #38bdf8; font-weight: 600; }
  .cm { color: #64748b; font-style: italic; }
  .st { color: #86efac; }

  pre.snippet {
    background: #070d18; border: 1px solid var(--border); border-radius: 9px;
    padding: 12px 14px; font-family: var(--mono); font-size: 12px; overflow-x: auto; margin: 6px 0 0; color: #cbd5e1;
  }

  /* Sub-tabs & Chips */
  .chips { display: flex; flex-wrap: wrap; gap: 7px; align-items: center; }
  .chip {
    padding: 5px 11px; border-radius: 999px; border: 1px solid var(--border-bright);
    background: var(--bg-elev); color: var(--muted); font-size: 12px; font-weight: 600; cursor: pointer;
  }
  .chip.active { background: var(--accent-dim); border-color: var(--accent); color: #5eead4; }

  .wizard-footer {
    display: flex; justify-content: space-between; align-items: center; margin-top: 18px;
    padding-top: 14px; border-top: 1px solid var(--border);
  }
  .toast {
    position: fixed; bottom: 20px; right: 20px; padding: 10px 16px; border-radius: 10px;
    background: #0f2924; border: 1px solid var(--accent); color: #5eead4; font-size: 13px;
    font-weight: 600; box-shadow: 0 12px 28px rgba(0,0,0,.45); opacity: 0; pointer-events: none; transition: opacity .2s;
    z-index: 999;
  }
  .toast.show { opacity: 1; }
  .toast.err { background: #2c1215; border-color: var(--red); color: #fca5a5; }
  .meta-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(175px, 1fr)); gap: 10px; margin-bottom: 16px; }
  .meta-item { background: var(--bg-elev); border: 1px solid var(--border); border-radius: 9px; padding: 10px 12px; }
  .meta-item .k { font-size: 10.5px; text-transform: uppercase; letter-spacing: .05em; color: #64748b; font-weight: 700; }
  .meta-item .v { font-size: 13.5px; font-weight: 600; margin-top: 3px; word-break: break-word; }
  .muted { color: var(--muted); }
  .mt-12 { margin-top: 12px; }
  .mt-16 { margin-top: 16px; }
  .mb-12 { margin-bottom: 12px; }
  .row { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; }
  .grow { flex: 1; min-width: 180px; }
  .hidden { display: none !important; }
  /* Modal */
  .modal-bg {
    position: fixed; inset: 0; background: rgba(3,7,18,.75); display: none; align-items: center;
    justify-content: center; padding: 24px; z-index: 900;
  }
  .modal-bg.open { display: flex; }
  .modal {
    width: 100%; max-width: 980px; max-height: 88vh; display: flex; flex-direction: column;
    background: var(--card); border: 1px solid var(--border-bright); border-radius: 14px; overflow: hidden;
  }
  .modal-head {
    display: flex; align-items: center; justify-content: space-between; padding: 12px 16px;
    border-bottom: 1px solid var(--border); background: #0d1526;
  }
  .modal-body { padding: 14px; overflow: auto; }
</style>
</head>
<body>

<header class="topbar">
  <div class="brand">
    <div class="brand-mark">AS</div>
    <span>Kawasaki AS Toolkit</span>
    <span class="pill pill-teal">v0.1.0</span>
    <span class="pill pill-green" data-i18n="offlineBadge">100% Offline</span>
  </div>
  <div class="top-actions">
    <div class="loaded-pill" id="loadedPill"><span data-i18n="noBackup">No backup loaded</span></div>
    <button class="btn btn-sm" id="btnTopLoad" data-i18n="loadAsBtn">Load .as</button>
    <button class="btn btn-sm" id="btnTopDemo" data-i18n="tryDemoBtn">Try Demo</button>
    <div class="lang-switch">
      <button class="lang-btn" id="langEn" type="button">EN</button>
      <button class="lang-btn" id="langEs" type="button">ES</button>
    </div>
  </div>
</header>

<input type="file" id="fileInputMain" accept=".as,.txt" class="hidden" />
<input type="file" id="fileInputOld" accept=".as,.txt" class="hidden" />
<input type="file" id="fileInputNew" accept=".as,.txt" class="hidden" />
<input type="file" id="fileInputPlc" accept=".csv,.tsv,.txt" class="hidden" />

<div class="shell">
  <nav class="sidebar">
    <div class="nav-group-label" data-i18n="grpSetup">Configuration</div>
    <button class="nav-btn" data-tab="setup"><span class="nav-icon">&#9881;</span><span data-i18n="navSetup">Setup MCP</span></button>

    <div class="nav-group-label" data-i18n="grpTools">Backup Tools</div>
    <button class="nav-btn" data-tab="inspect"><span class="nav-icon">&#128269;</span><span data-i18n="navInspect">Inspect &amp; Code</span></button>
    <button class="nav-btn" data-tab="diff"><span class="nav-icon">&#8644;</span><span data-i18n="navDiff">Diff Points</span></button>
    <button class="nav-btn" data-tab="audit"><span class="nav-icon">&#9888;</span><span data-i18n="navAudit">Static Auditor</span></button>
    <button class="nav-btn" data-tab="trace"><span class="nav-icon">&#9889;</span><span data-i18n="navTrace">Signal Tracer</span></button>
    <button class="nav-btn" data-tab="plc"><span class="nav-icon">&#128279;</span><span data-i18n="navPlc">PLC &harr; Robot I/O</span></button>
    <button class="nav-btn" data-tab="git"><span class="nav-icon">&#128193;</span><span data-i18n="navGit">Git Split &amp; Merge</span></button>

    <div class="sidebar-footer">
      <div><strong>Zero Commands Needed</strong></div>
      <div class="muted" style="margin-top:3px;" data-i18n="sidebarNote">Localhost only · No robot writes</div>
    </div>
  </nav>

  <main class="main">
    <!-- 1. SETUP MCP WIZARD -->
    <section class="panel" id="panel-setup">
      <div class="page-head">
        <div>
          <h1 data-i18n="setupTitle">MCP Setup Wizard</h1>
          <p data-i18n="setupSub">Connect Kawasaki AS Toolkit to your favorite AI apps in 4 visual steps — no commands required.</p>
        </div>
      </div>

      <div class="stepper" id="stepper">
        <div class="step-item" data-step="1"><div class="step-num">1</div><div><div class="step-title" data-i18n="st1Title">Your PC</div><div class="step-sub" data-i18n="st1Sub">System check</div></div></div>
        <div class="step-item" data-step="2"><div class="step-num">2</div><div><div class="step-title" data-i18n="st2Title">Safety Mode</div><div class="step-sub" data-i18n="st2Sub">Offline guarantee</div></div></div>
        <div class="step-item" data-step="3"><div class="step-num">3</div><div><div class="step-title" data-i18n="st3Title">AI Apps</div><div class="step-sub" data-i18n="st3Sub">Select clients</div></div></div>
        <div class="step-item" data-step="4"><div class="step-num">4</div><div><div class="step-title" data-i18n="st4Title">Apply &amp; Start</div><div class="step-sub" data-i18n="st4Sub">Register &amp; copy</div></div></div>
      </div>

      <div id="wizardStep1" class="card">
        <h3 data-i18n="sysCheckHeading">Environment Check</h3>
        <div class="grid-2 mt-12" id="sysCheckGrid"></div>
      </div>

      <div id="wizardStep2" class="card hidden">
        <h3 data-i18n="safetyHeading">Choose Operating Mode</h3>
        <p class="muted" style="margin:0 0 14px;" data-i18n="safetySub">Kawasaki AS Toolkit is built safe-by-default for industrial commissioning.</p>
        <div class="grid-2">
          <div class="sel-card selected">
            <div class="sel-row"><strong>Block 1 — 100% Offline (Active)</strong><span class="pill pill-green" data-i18n="recommended">Recommended</span></div>
            <div class="muted" data-i18n="modeOfflineDesc">Reads local .as backups and PLC CSV exports only. Zero network sockets, zero robot connections, zero risk of motion or writes.</div>
          </div>
          <div class="sel-card locked">
            <div class="sel-row"><strong>Block 2 — Online Read-Only E/F</strong><span class="pill pill-amber" data-i18n="comingSoon">Coming soon</span></div>
            <div class="muted" data-i18n="modeOnlineDesc">Optional TCP/IP AS terminal diagnostics with strict read-only allowlist (STATUS, WHERE, PCSTATUS, IO, ERR) and hard write blocking.</div>
          </div>
        </div>
      </div>

      <div id="wizardStep3" class="card hidden">
        <div class="row" style="justify-content:space-between; margin-bottom:12px;">
          <div>
            <h3 style="margin:0;" data-i18n="appsHeading">Select Compatible AI Apps</h3>
            <div class="muted" style="font-size:12.5px;" data-i18n="appsSub">Detected apps are pre-selected. Existing configs are merged safely and backed up as .bak.</div>
          </div>
          <div class="row">
            <button class="btn btn-sm" id="btnSelectDetected" data-i18n="selectDetected">Select detected</button>
            <button class="btn btn-sm" id="btnSelectNone" data-i18n="clearSel">Clear</button>
          </div>
        </div>
        <div class="grid-2" id="clientsGrid"></div>
      </div>

      <div id="wizardStep4" class="card hidden">
        <div class="row" style="justify-content:space-between; margin-bottom:12px;">
          <div>
            <h3 style="margin:0;" data-i18n="applyHeading">Apply Configuration &amp; First Prompts</h3>
            <div class="muted" style="font-size:12.5px;" id="applySummary"></div>
          </div>
          <button class="btn btn-primary" id="btnApplyMcp" data-i18n="applyBtn">Apply &amp; Register MCP</button>
        </div>
        <div id="registerResults" class="mb-12"></div>

        <h3 class="mt-16" data-i18n="promptsHeading">Quick Start Prompts (click to copy)</h3>
        <div class="grid-3 mt-12" id="promptsGrid"></div>

        <details class="mt-16">
          <summary style="cursor:pointer; font-weight:600; color:#5eead4;" data-i18n="manualSnippetsTitle">Manual JSON / TOML / YAML configuration</summary>
          <div class="grid-2 mt-12" id="manualSnippetsGrid"></div>
        </details>
      </div>

      <div class="wizard-footer">
        <button class="btn" id="btnWizBack" data-i18n="back">Back</button>
        <button class="btn btn-primary" id="btnWizNext" data-i18n="next">Next</button>
      </div>
    </section>

    <!-- 2. INSPECT & CODE -->
    <section class="panel" id="panel-inspect">
      <div class="page-head">
        <div>
          <h1 data-i18n="inspectTitle">Inspect &amp; Code Viewer</h1>
          <p data-i18n="inspectSub">Drop any monolithic .as backup to view controller specs, I/O limits, and browse individual .PROGRAM sections.</p>
        </div>
        <div class="row">
          <button class="btn" id="btnInspLoad" data-i18n="chooseAsFile">Choose .as file</button>
          <button class="btn" id="btnInspDemo" data-i18n="loadEDemo">Load E-Series Demo</button>
        </div>
      </div>

      <div class="dropzone" id="dropMain">
        <h3 data-i18n="dropAsTitle">Drag &amp; drop a Kawasaki .as backup here</h3>
        <p data-i18n="dropAsSub">Supports E-series &amp; F-series backups (even 20,000+ lines). Stays 100% local on your PC.</p>
        <button class="btn btn-primary btn-sm" id="btnDropMain" data-i18n="browseBtn">Browse file</button>
      </div>

      <div id="inspectContent" class="hidden mt-16">
        <div class="meta-grid" id="metaGrid"></div>
        <div class="card">
          <div class="row mb-12" style="justify-content:space-between;">
            <h3 style="margin:0;" data-i18n="programsHeading">Programs</h3>
            <input type="text" id="progSearch" placeholder="Filter programs..." style="width:240px;" />
          </div>
          <div style="overflow-x:auto;">
            <table>
              <thead>
                <tr>
                  <th data-i18n="thType">Type</th>
                  <th data-i18n="thName">Program</th>
                  <th data-i18n="thLines">Lines</th>
                  <th data-i18n="thCalls">Calls</th>
                  <th data-i18n="thMotions">Motions</th>
                  <th data-i18n="thSigRefs">Sig Refs</th>
                  <th></th>
                </tr>
              </thead>
              <tbody id="progTableBody"></tbody>
            </table>
          </div>
        </div>
      </div>
    </section>

    <!-- 3. DIFF -->
    <section class="panel" id="panel-diff">
      <div class="page-head">
        <div>
          <h1 data-i18n="diffTitle">Commissioning Diff</h1>
          <p data-i18n="diffSub">Compare two .as backups to see Euclidean point shifts (Δmm), orientation changes (Δdeg), signals, variables, and code hunks.</p>
        </div>
        <button class="btn btn-primary" id="btnDiffDemo" data-i18n="loadDiffDemo">Load Day 1 vs Day 2 Demo</button>
      </div>

      <div class="grid-2 mb-12">
        <div class="dropzone" id="dropOld" style="padding:18px;">
          <h3 data-i18n="diffOldLabel">Baseline Backup (Before)</h3>
          <p id="oldFileLabel" data-i18n="dropSmall">Drop .as or click to browse</p>
          <button class="btn btn-sm" id="btnPickOld" data-i18n="browseBtn">Browse file</button>
        </div>
        <div class="dropzone" id="dropNew" style="padding:18px;">
          <h3 data-i18n="diffNewLabel">Updated Backup (After)</h3>
          <p id="newFileLabel" data-i18n="dropSmall">Drop .as or click to browse</p>
          <button class="btn btn-sm" id="btnPickNew" data-i18n="browseBtn">Browse file</button>
        </div>
      </div>

      <div class="card mb-12">
        <div class="row">
          <label class="row" style="gap:6px;"><span class="muted" data-i18n="minMmLbl">Min Δmm:</span><input type="number" id="diffMinMm" value="0" step="0.1" min="0" style="width:90px;" /></label>
          <label class="row" style="gap:6px;"><span class="muted" data-i18n="minDegLbl">Min Δdeg:</span><input type="number" id="diffMinDeg" value="0" step="0.1" min="0" style="width:90px;" /></label>
          <button class="btn btn-primary btn-sm" id="btnRunDiff" data-i18n="compareBtn">Compare Backups</button>
        </div>
      </div>

      <div id="diffResults" class="hidden">
        <div class="chips mb-12" id="diffSubTabs">
          <button class="chip active" data-dtab="trans">.TRANS</button>
          <button class="chip" data-dtab="joints">.JOINTS</button>
          <button class="chip" data-dtab="sigvars" data-i18n="dtabSigVars">Signals &amp; Vars</button>
          <button class="chip" data-dtab="programs" data-i18n="dtabPrograms">Programs</button>
        </div>
        <div class="card" id="diffTabBody"></div>
      </div>
    </section>

    <!-- 4. STATIC AUDITOR -->
    <section class="panel" id="panel-audit">
      <div class="page-head">
        <div>
          <h1 data-i18n="auditTitle">Static AS Auditor (AS001–AS011)</h1>
          <p data-i18n="auditSub">Find broken CALL/GOTO, PC loops without TWAIT, input writes, overlapping BITS, and frame mistakes before running on hardware.</p>
        </div>
        <div class="row">
          <button class="btn" id="btnAuditDemo" data-i18n="loadBuggyDemo">Load Buggy F-Series Demo</button>
          <button class="btn btn-primary" id="btnRunAudit" data-i18n="runAuditBtn">Run Audit</button>
        </div>
      </div>

      <div class="grid-3 mb-12" id="auditKpis">
        <div class="kpi"><div class="label" data-i18n="kpiErrors">Errors</div><div class="val" style="color:#f87171;" id="kpiErr">0</div></div>
        <div class="kpi"><div class="label" data-i18n="kpiWarnings">Warnings</div><div class="val" style="color:#fbbf24;" id="kpiWarn">0</div></div>
        <div class="kpi"><div class="label" data-i18n="kpiInfo">Info</div><div class="val" style="color:#38bdf8;" id="kpiInfo">0</div></div>
      </div>

      <div class="card">
        <div class="row mb-12" style="justify-content:space-between;">
          <div class="chips" id="auditFilters">
            <button class="chip active" data-sev="all" data-i18n="filterAll">All</button>
            <button class="chip" data-sev="error" data-i18n="kpiErrors">Errors</button>
            <button class="chip" data-sev="warning" data-i18n="kpiWarnings">Warnings</button>
            <button class="chip" data-sev="info" data-i18n="kpiInfo">Info</button>
          </div>
          <input type="text" id="auditSearch" placeholder="Filter AS001, program, message..." style="width:260px;" />
        </div>
        <div id="auditList" class="muted" data-i18n="auditEmpty">Load a backup or click "Load Buggy F-Series Demo" to audit.</div>
      </div>
    </section>

    <!-- 5. SIGNAL TRACER -->
    <section class="panel" id="panel-trace">
      <div class="page-head">
        <div>
          <h1 data-i18n="traceTitle">Signal Tracer</h1>
          <p data-i18n="traceSub">Trace by signal number, OX/WX/INT token, symbolic .REALS name, dedicated DEFSIG, or comment keyword.</p>
        </div>
      </div>

      <div class="card mb-12">
        <div class="row">
          <input type="text" class="grow" id="traceQuery" placeholder="e.g. 1020, WX1001, Gripper, o_valve..." />
          <button class="btn btn-primary" id="btnRunTrace" data-i18n="traceBtn">Trace</button>
        </div>
        <div class="chips mt-12">
          <span class="muted" style="font-size:12px;" data-i18n="examplesLbl">Examples:</span>
          <button class="chip" data-q="1020">1020 (BITS)</button>
          <button class="chip" data-q="WX1001">WX1001</button>
          <button class="chip" data-q="2001">2001 (IFP)</button>
          <button class="chip" data-q="Gripper">Gripper</button>
        </div>
      </div>

      <div id="traceResults"></div>
    </section>

    <!-- 6. PLC <-> ROBOT I/O -->
    <section class="panel" id="panel-plc">
      <div class="page-head">
        <div>
          <h1 data-i18n="plcTitle">PLC &harr; Kawasaki I/O Cross-Check</h1>
          <p data-i18n="plcSub">Compare a PLC CSV/TSV export (TIA Portal, Rockwell, Sysmac, generic) against the loaded .as backup.</p>
        </div>
        <div class="row">
          <button class="btn" id="btnPlcDemo" data-i18n="loadPlcDemo">Load TIA Demo CSV</button>
          <button class="btn btn-primary" id="btnRunPlc" data-i18n="checkPlcBtn">Run Cross-Check</button>
        </div>
      </div>

      <div class="dropzone mb-12" id="dropPlc" style="padding:18px;">
        <h3 id="plcFileLabel" data-i18n="dropPlcTitle">Drop PLC I/O CSV / TSV file here</h3>
        <p data-i18n="dropPlcSub">Auto-detects semicolon (;), comma (,), or tab delimiters.</p>
        <button class="btn btn-sm" id="btnPickPlc" data-i18n="browseBtn">Browse file</button>
      </div>

      <div id="plcResults" class="hidden"></div>
    </section>

    <!-- 7. GIT SPLIT & MERGE -->
    <section class="panel" id="panel-git">
      <div class="page-head">
        <div>
          <h1 data-i18n="gitTitle">Git Split &amp; Merge</h1>
          <p data-i18n="gitSub">Split a monolithic .as backup into clean Git folders (byte-for-byte SHA-256 verified) and merge back for K-ROSET or the robot.</p>
        </div>
      </div>

      <div class="grid-2">
        <div class="card">
          <h3 data-i18n="splitCardTitle">Split .as &rarr; Git Folder</h3>
          <div class="mt-12">
            <label class="muted" style="font-size:12px;" data-i18n="backupFileLbl">Source .as backup file</label>
            <div class="row mt-12" style="margin-top:4px;">
              <input type="text" class="grow" id="splitBackupPath" placeholder="C:\\path\\to\\backup.as" />
              <button class="btn btn-sm" id="btnBrowseSplitSrc" data-i18n="browseBtn">Browse...</button>
            </div>
          </div>
          <div class="mt-12">
            <label class="muted" style="font-size:12px;" data-i18n="outFolderLbl">Output Git folder</label>
            <div class="row" style="margin-top:4px;">
              <input type="text" class="grow" id="splitOutDir" placeholder="C:\\path\\to\\cell_repo" />
              <button class="btn btn-sm" id="btnBrowseSplitOut" data-i18n="browseBtn">Browse...</button>
            </div>
          </div>
          <label class="row mt-12" style="gap:7px; cursor:pointer;">
            <input type="checkbox" id="splitVerify" checked />
            <span data-i18n="verifyShaLbl">Verify lossless SHA-256 round-trip</span>
          </label>
          <button class="btn btn-primary mt-12" id="btnDoSplit" data-i18n="splitBtn">Split Backup</button>
          <div id="splitResult" class="mt-12"></div>
        </div>

        <div class="card">
          <h3 data-i18n="mergeCardTitle">Merge Git Folder &rarr; .as</h3>
          <div class="mt-12">
            <label class="muted" style="font-size:12px;" data-i18n="srcFolderLbl">Split folder (with manifest.json)</label>
            <div class="row" style="margin-top:4px;">
              <input type="text" class="grow" id="mergeDirPath" placeholder="C:\\path\\to\\cell_repo" />
              <button class="btn btn-sm" id="btnBrowseMergeSrc" data-i18n="browseBtn">Browse...</button>
            </div>
          </div>
          <div class="mt-12">
            <label class="muted" style="font-size:12px;" data-i18n="outAsLbl">Output .as file</label>
            <div class="row" style="margin-top:4px;">
              <input type="text" class="grow" id="mergeOutFile" placeholder="C:\\path\\to\\restored.as" />
              <button class="btn btn-sm" id="btnBrowseMergeOut" data-i18n="browseBtn">Browse...</button>
            </div>
          </div>
          <button class="btn btn-primary mt-12" id="btnDoMerge" data-i18n="mergeBtn">Merge to .as</button>
          <div id="mergeResult" class="mt-12"></div>
        </div>
      </div>
    </section>
  </main>
</div>

<!-- Code Viewer Modal -->
<div class="modal-bg" id="codeModal">
  <div class="modal">
    <div class="modal-head">
      <div><strong id="codeModalTitle">Program</strong> <span class="muted mono" id="codeModalMeta"></span></div>
      <button class="btn btn-sm" id="btnCloseModal" data-i18n="closeBtn">Close</button>
    </div>
    <div class="modal-body">
      <div class="code-box" id="codeViewerBox"></div>
    </div>
  </div>
</div>

<div class="toast" id="toast"></div>

<script>
(function() {
  const SESSION_TOKEN = ${safeToken};
  const INITIAL_TAB = ${safeTab};

  const I18N = {
    en: {
      offlineBadge: "100% Offline", noBackup: "No backup loaded", loadAsBtn: "Load .as", tryDemoBtn: "Try Demo",
      grpSetup: "Configuration", navSetup: "Setup MCP", grpTools: "Backup Tools",
      navInspect: "Inspect & Code", navDiff: "Diff Points", navAudit: "Static Auditor",
      navTrace: "Signal Tracer", navPlc: "PLC ↔ Robot I/O", navGit: "Git Split & Merge",
      sidebarNote: "Localhost only · No robot writes",
      setupTitle: "MCP Setup Wizard",
      setupSub: "Connect Kawasaki AS Toolkit to your favorite AI apps in 4 visual steps — no commands required.",
      st1Title: "Your PC", st1Sub: "System check", st2Title: "Safety Mode", st2Sub: "Offline guarantee",
      st3Title: "AI Apps", st3Sub: "Select clients", st4Title: "Apply & Start", st4Sub: "Register & copy",
      sysCheckHeading: "Environment Check", safetyHeading: "Choose Operating Mode",
      safetySub: "Kawasaki AS Toolkit is built safe-by-default for industrial commissioning.",
      recommended: "Recommended", comingSoon: "Coming soon",
      modeOfflineDesc: "Reads local .as backups and PLC CSV exports only. Zero network sockets, zero robot connections, zero risk of motion or writes.",
      modeOnlineDesc: "Optional TCP/IP AS terminal diagnostics with strict read-only allowlist (STATUS, WHERE, PCSTATUS, IO, ERR) and hard write blocking.",
      appsHeading: "Select Compatible AI Apps",
      appsSub: "Detected apps are pre-selected. Existing configs are merged safely and backed up as .bak.",
      selectDetected: "Select detected", clearSel: "Clear",
      applyHeading: "Apply Configuration & First Prompts", applyBtn: "Apply & Register MCP",
      promptsHeading: "Quick Start Prompts (click to copy)",
      manualSnippetsTitle: "Manual JSON / TOML / YAML configuration",
      back: "Back", next: "Next",
      inspectTitle: "Inspect & Code Viewer",
      inspectSub: "Drop any monolithic .as backup to view controller specs, I/O limits, and browse individual .PROGRAM sections.",
      chooseAsFile: "Choose .as file", loadEDemo: "Load E-Series Demo",
      dropAsTitle: "Drag & drop a Kawasaki .as backup here",
      dropAsSub: "Supports E-series & F-series backups (even 20,000+ lines). Stays 100% local on your PC.",
      browseBtn: "Browse...", programsHeading: "Programs",
      thType: "Type", thName: "Program", thLines: "Lines", thCalls: "Calls", thMotions: "Motions", thSigRefs: "Sig Refs",
      diffTitle: "Commissioning Diff",
      diffSub: "Compare two .as backups to see Euclidean point shifts (Δmm), orientation changes (Δdeg), signals, variables, and code hunks.",
      loadDiffDemo: "Load Day 1 vs Day 2 Demo", diffOldLabel: "Baseline Backup (Before)", diffNewLabel: "Updated Backup (After)",
      dropSmall: "Drop .as or click to browse", minMmLbl: "Min Δmm:", minDegLbl: "Min Δdeg:", compareBtn: "Compare Backups",
      dtabSigVars: "Signals & Vars", dtabPrograms: "Programs",
      auditTitle: "Static AS Auditor (AS001–AS011)",
      auditSub: "Find broken CALL/GOTO, PC loops without TWAIT, input writes, overlapping BITS, and frame mistakes before running on hardware.",
      loadBuggyDemo: "Load Buggy F-Series Demo", runAuditBtn: "Run Audit",
      kpiErrors: "Errors", kpiWarnings: "Warnings", kpiInfo: "Info", filterAll: "All",
      auditEmpty: "Load a backup or click 'Load Buggy F-Series Demo' to audit.",
      traceTitle: "Signal Tracer",
      traceSub: "Trace by signal number, OX/WX/INT token, symbolic .REALS name, dedicated DEFSIG, or comment keyword.",
      traceBtn: "Trace", examplesLbl: "Examples:",
      plcTitle: "PLC ↔ Kawasaki I/O Cross-Check",
      plcSub: "Compare a PLC CSV/TSV export (TIA Portal, Rockwell, Sysmac, generic) against the loaded .as backup.",
      loadPlcDemo: "Load TIA Demo CSV", checkPlcBtn: "Run Cross-Check",
      dropPlcTitle: "Drop PLC I/O CSV / TSV file here", dropPlcSub: "Auto-detects semicolon (;), comma (,), or tab delimiters.",
      gitTitle: "Git Split & Merge",
      gitSub: "Split a monolithic .as backup into clean Git folders (byte-for-byte SHA-256 verified) and merge back for K-ROSET or the robot.",
      splitCardTitle: "Split .as → Git Folder", backupFileLbl: "Source .as backup file", outFolderLbl: "Output Git folder",
      verifyShaLbl: "Verify lossless SHA-256 round-trip", splitBtn: "Split Backup",
      mergeCardTitle: "Merge Git Folder → .as", srcFolderLbl: "Split folder (with manifest.json)", outAsLbl: "Output .as file",
      mergeBtn: "Merge to .as", closeBtn: "Close",
      copied: "Copied to clipboard!", viewCode: "View"
    },
    es: {
      offlineBadge: "100% Offline", noBackup: "Sin backup cargado", loadAsBtn: "Cargar .as", tryDemoBtn: "Probar Demo",
      grpSetup: "Configuración", navSetup: "Configurar MCP", grpTools: "Herramientas",
      navInspect: "Inspeccionar", navDiff: "Comparar Puntos", navAudit: "Auditor Estático",
      navTrace: "Trazar Señales", navPlc: "PLC ↔ Robot E/S", navGit: "Git Split / Merge",
      sidebarNote: "Solo local · Sin escritura en robot",
      setupTitle: "Asistente de Configuración MCP",
      setupSub: "Conecta Kawasaki AS Toolkit a tus apps de IA en 4 pasos visuales — sin comandos.",
      st1Title: "Tu PC", st1Sub: "Comprobación", st2Title: "Seguridad", st2Sub: "Modo offline",
      st3Title: "Apps de IA", st3Sub: "Elegir clientes", st4Title: "Aplicar y listo", st4Sub: "Registrar",
      sysCheckHeading: "Comprobación del Entorno", safetyHeading: "Modo de Operación",
      safetySub: "Kawasaki AS Toolkit es seguro por defecto para puesta en marcha industrial.",
      recommended: "Recomendado", comingSoon: "Próximamente",
      modeOfflineDesc: "Solo lee backups .as y tablas CSV locales. Sin sockets de red, sin conexión al robot, cero riesgo de movimiento o escritura.",
      modeOnlineDesc: "Diagnóstico TCP/IP opcional para serie E/F con lista blanca estricta de solo lectura (STATUS, WHERE, PCSTATUS, IO, ERR).",
      appsHeading: "Selecciona tus Apps de IA Compatibles",
      appsSub: "Las apps detectadas ya están marcadas. Tu config se fusiona sin borrar nada y se guarda copia .bak.",
      selectDetected: "Marcar detectadas", clearSel: "Limpiar",
      applyHeading: "Aplicar Configuración y Primeros Prompts", applyBtn: "Aplicar y Registrar MCP",
      promptsHeading: "Prompts Rápidos (clic para copiar)",
      manualSnippetsTitle: "Configuración manual JSON / TOML / YAML",
      back: "Atrás", next: "Siguiente",
      inspectTitle: "Inspector y Visor de Código",
      inspectSub: "Arrastra cualquier backup .as para ver especificaciones del controlador, límites de E/S y navegar por cada .PROGRAM.",
      chooseAsFile: "Elegir archivo .as", loadEDemo: "Cargar Demo Serie E",
      dropAsTitle: "Arrastra y suelta un backup Kawasaki .as aquí",
      dropAsSub: "Soporta serie E y serie F (incluso +20.000 líneas). 100% local en tu PC.",
      browseBtn: "Examinar...", programsHeading: "Programas",
      thType: "Tipo", thName: "Programa", thLines: "Líneas", thCalls: "Calls", thMotions: "Movs", thSigRefs: "Señales",
      diffTitle: "Diff de Puesta en Marcha",
      diffSub: "Compara dos backups .as para ver desplazamientos (Δmm), giros (Δdeg), señales, variables y cambios de código.",
      loadDiffDemo: "Cargar Demo Día 1 vs Día 2", diffOldLabel: "Backup Base (Antes)", diffNewLabel: "Backup Nuevo (Después)",
      dropSmall: "Arrastra .as o haz clic", minMmLbl: "Mín Δmm:", minDegLbl: "Mín Δdeg:", compareBtn: "Comparar Backups",
      dtabSigVars: "Señales y Vars", dtabPrograms: "Programas",
      auditTitle: "Auditor Estático AS (AS001–AS011)",
      auditSub: "Detecta CALL/GOTO rotos, bucles PC sin TWAIT, escritura en entradas, BITS solapados y fallos de frame antes de ir a robot.",
      loadBuggyDemo: "Cargar Demo Serie F con fallos", runAuditBtn: "Ejecutar Auditoría",
      kpiErrors: "Errores", kpiWarnings: "Avisos", kpiInfo: "Info", filterAll: "Todo",
      auditEmpty: "Carga un backup o pulsa 'Cargar Demo Serie F con fallos'.",
      traceTitle: "Trazador de Señales",
      traceSub: "Traza por número, token OX/WX/INT, variable simbólica .REALS, señal dedicada DEFSIG o texto.",
      traceBtn: "Trazar", examplesLbl: "Ejemplos:",
      plcTitle: "Cruce PLC ↔ Kawasaki E/S",
      plcSub: "Compara una tabla CSV/TSV del PLC (TIA Portal, Rockwell, Sysmac, genérico) contra el backup .as cargado.",
      loadPlcDemo: "Cargar CSV Demo TIA", checkPlcBtn: "Ejecutar Cruce",
      dropPlcTitle: "Arrastra tu archivo CSV / TSV del PLC aquí", dropPlcSub: "Detecta automáticamente punto y coma (;), coma (,) o tabulador.",
      gitTitle: "Git Split y Merge",
      gitSub: "Divide un .as monolítico en carpetas limpias para Git (verificado SHA-256) y reensámblalo listo para K-ROSET o el robot.",
      splitCardTitle: "Dividir .as → Carpeta Git", backupFileLbl: "Backup .as origen", outFolderLbl: "Carpeta Git destino",
      verifyShaLbl: "Verificar ida y vuelta SHA-256", splitBtn: "Dividir Backup",
      mergeCardTitle: "Unir Carpeta Git → .as", srcFolderLbl: "Carpeta dividida (con manifest.json)", outAsLbl: "Archivo .as salida",
      mergeBtn: "Unir a .as", closeBtn: "Cerrar",
      copied: "¡Copiado al portapapeles!", viewCode: "Ver"
    }
  };

  let lang = (navigator.language || "en").toLowerCase().startsWith("es") ? "es" : "en";
  let wizardStep = 1;
  let sysInfo = null;
  let selectedClients = new Set();
  let currentBackup = { name: "", content: "", summary: null };
  let diffOld = { name: "", content: "" };
  let diffNew = { name: "", content: "" };
  let lastDiff = null;
  let diffSubTab = "trans";
  let lastAudit = null;
  let auditSev = "all";
  let plcCsv = { name: "", content: "" };

  function t(key) { return (I18N[lang] && I18N[lang][key]) || I18N.en[key] || key; }
  function esc(s) {
    return String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function toast(msg, isErr) {
    const el = document.getElementById("toast");
    el.textContent = msg;
    el.className = "toast show" + (isErr ? " err" : "");
    clearTimeout(toast._t);
    toast._t = setTimeout(() => { el.className = "toast"; }, 2800);
  }
  async function api(url, method, body) {
    const opts = { method: method || "GET", headers: { "X-Kawasaki-Token": SESSION_TOKEN } };
    if (body !== undefined) {
      opts.headers["Content-Type"] = "application/json";
      opts.body = JSON.stringify(body);
    }
    const res = await fetch(url, opts);
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || ("HTTP " + res.status));
    return data;
  }

  function applyLang() {
    document.documentElement.lang = lang;
    document.getElementById("langEn").classList.toggle("active", lang === "en");
    document.getElementById("langEs").classList.toggle("active", lang === "es");
    document.querySelectorAll("[data-i18n]").forEach((el) => {
      const k = el.getAttribute("data-i18n");
      if (k) el.textContent = t(k);
    });
    updateLoadedPill();
    renderPrompts();
    renderApplySummary();
  }

  function switchTab(tab) {
    document.querySelectorAll(".nav-btn").forEach((b) => b.classList.toggle("active", b.dataset.tab === tab));
    document.querySelectorAll(".panel").forEach((p) => p.classList.toggle("active", p.id === "panel-" + tab));
  }

  function setWizardStep(step) {
    wizardStep = Math.max(1, Math.min(4, step));
    document.querySelectorAll(".step-item").forEach((el) => {
      const n = Number(el.dataset.step);
      el.classList.toggle("active", n === wizardStep);
      el.classList.toggle("done", n < wizardStep);
    });
    [1,2,3,4].forEach((n) => {
      document.getElementById("wizardStep" + n).classList.toggle("hidden", n !== wizardStep);
    });
    document.getElementById("btnWizBack").disabled = wizardStep === 1;
    document.getElementById("btnWizNext").classList.toggle("hidden", wizardStep === 4);
    renderApplySummary();
  }

  function renderApplySummary() {
    const el = document.getElementById("applySummary");
    if (!el) return;
    el.textContent = lang === "es"
      ? selectedClients.size + " app(s) seleccionadas para registrar kawasaki-as-mcp."
      : selectedClients.size + " app(s) selected to register kawasaki-as-mcp.";
  }

  function renderSystemCheck() {
    if (!sysInfo) return;
    const grid = document.getElementById("sysCheckGrid");
    const cards = [
      { label: "Node.js Runtime", val: sysInfo.nodeVersion + " (" + sysInfo.platform + ")", ok: true },
      { label: "MCP Server Engine", val: sysInfo.mcpBuilt ? "Built & Ready" : "Not built yet", ok: sysInfo.mcpBuilt },
      { label: "CLI Engine", val: sysInfo.cliBuilt ? "Built & Ready" : "Not built yet", ok: sysInfo.cliBuilt },
      { label: "Demo Fixtures", val: sysInfo.fixturesAvailable ? "Available (E/F + PLC)" : "Missing", ok: sysInfo.fixturesAvailable }
    ];
    grid.innerHTML = cards.map((c) =>
      '<div class="sel-card selected" style="cursor:default;">' +
      '<div class="sel-row"><strong>' + esc(c.label) + '</strong>' +
      '<span class="pill ' + (c.ok ? "pill-green" : "pill-amber") + '">' + (c.ok ? "OK" : "!") + '</span></div>' +
      '<div class="mono muted">' + esc(c.val) + '</div></div>'
    ).join("") +
    '<div class="sel-card" style="grid-column:1 / -1; cursor:default;">' +
    '<div class="muted" style="font-size:11.5px; font-weight:700;">MCP ENTRYPOINT</div>' +
    '<div class="mono" style="margin-top:4px; word-break:break-all;">' + esc(sysInfo.mcpEntryPath) + '</div></div>';
  }

  function renderClients() {
    if (!sysInfo) return;
    const grid = document.getElementById("clientsGrid");
    grid.innerHTML = sysInfo.clients.map((c) => {
      const sel = selectedClients.has(c.id);
      const badge = c.alreadyRegistered
        ? '<span class="pill pill-teal">Configured</span>'
        : c.detected
          ? '<span class="pill pill-green">Detected</span>'
          : '<span class="pill">Manual / Create</span>';
      return '<div class="sel-card ' + (sel ? "selected" : "") + '" data-cid="' + esc(c.id) + '">' +
        '<div class="sel-row"><div class="row" style="gap:8px;"><div class="chk">' + (sel ? "✓" : "") + '</div><strong>' + esc(c.name) + '</strong></div>' + badge + '</div>' +
        '<div class="mono muted" style="font-size:11.2px;">' + esc(c.displayPath) + '</div></div>';
    }).join("");
    grid.querySelectorAll("[data-cid]").forEach((card) => {
      card.addEventListener("click", () => {
        const id = card.dataset.cid;
        if (selectedClients.has(id)) selectedClients.delete(id);
        else selectedClients.add(id);
        renderClients();
        renderApplySummary();
      });
    });
  }

  function renderPrompts() {
    const grid = document.getElementById("promptsGrid");
    if (!grid) return;
    const list = lang === "es" ? [
      { t: "Resumen de backup", p: "Inspecciona e_series_day1.as y lista los programas PC, movimientos y límites de E/S." },
      { t: "Auditoría de fallos", p: "Audita f_series_buggy.as y prioriza todos los errores críticos antes de cargar en robot." },
      { t: "Diff de puntos", p: "Compara day1.as y day2.as y dime qué puntos se movieron más de 1.0 mm o 1.0 deg." }
    ] : [
      { t: "Backup summary", p: "Inspect e_series_day1.as and list PC background programs, motion counts, and I/O limits." },
      { t: "Audit before robot", p: "Audit f_series_buggy.as and prioritize every error that could stop the robot or spike CPU." },
      { t: "Point shift check", p: "Compare day1.as and day2.as — which points moved more than 1.0 mm or 1.0 deg?" }
    ];
    grid.innerHTML = list.map((x, idx) =>
      '<div class="sel-card" data-pidx="' + idx + '"><strong>' + esc(x.t) + '</strong><div class="muted" style="font-size:12.2px;">' + esc(x.p) + '</div></div>'
    ).join("");
    grid.querySelectorAll("[data-pidx]").forEach((el) => {
      el.addEventListener("click", async () => {
        await navigator.clipboard.writeText(list[Number(el.dataset.pidx)].p);
        toast(t("copied"));
      });
    });
  }

  function renderManualSnippets() {
    if (!sysInfo) return;
    const s = sysInfo.manualSnippets;
    const items = [
      { label: "Standard JSON (Claude / Cursor / Antigravity / Windsurf / Cline)", text: s.json },
      { label: "VS Code (mcp.json)", text: s.vscode },
      { label: "Codex (config.toml)", text: s.toml },
      { label: "DeepSeek Harness (cordis.patch.yml)", text: s.yaml }
    ];
    const grid = document.getElementById("manualSnippetsGrid");
    grid.innerHTML = items.map((it, i) =>
      '<div class="card" style="padding:12px;">' +
      '<div class="row" style="justify-content:space-between;"><strong style="font-size:12.5px;">' + esc(it.label) + '</strong>' +
      '<button class="btn btn-sm" data-copy-idx="' + i + '">Copy</button></div>' +
      '<pre class="snippet">' + esc(it.text) + '</pre></div>'
    ).join("");
    grid.querySelectorAll("[data-copy-idx]").forEach((b) => {
      b.addEventListener("click", async () => {
        await navigator.clipboard.writeText(items[Number(b.dataset.copyIdx)].text);
        toast(t("copied"));
      });
    });
  }

  async function loadSystem() {
    sysInfo = await api("/api/system");
    selectedClients = new Set(sysInfo.clients.filter((c) => c.detected).map((c) => c.id));
    renderSystemCheck();
    renderClients();
    renderManualSnippets();
    renderApplySummary();
  }

  function updateLoadedPill() {
    const el = document.getElementById("loadedPill");
    if (!currentBackup.summary) {
      el.innerHTML = '<span>' + esc(t("noBackup")) + '</span>';
      return;
    }
    const m = currentBackup.summary.metadata;
    el.innerHTML = '<strong>' + esc(currentBackup.name) + '</strong> · ' +
      esc(m.robotModel || m.controllerSeries + "-Series") + ' · ' +
      currentBackup.summary.totalLines + ' lines';
  }

  async function setMainBackup(name, content) {
    const data = await api("/api/inspect", "POST", { content, fileName: name });
    currentBackup = { name, content, summary: data.summary };
    updateLoadedPill();
    renderInspect();
    // Auto-run audit quietly so KPIs are ready
    runAudit();
  }

  function renderInspect() {
    const s = currentBackup.summary;
    if (!s) return;
    document.getElementById("inspectContent").classList.remove("hidden");
    const m = s.metadata;
    const fields = [
      ["Robot Model", m.robotModel || "Unknown"],
      ["Series", m.controllerSeries],
      ["Axes / Robots", (m.axesCount || "?") + " axes / " + (m.robotCount || 1) + " robot(s)"],
      ["Software", m.softwareVersion || "—"],
      ["Servo", m.servoVersion || "—"],
      ["CPU Board", m.cpuBoardType || "—"],
      ["Fieldbus", m.fieldbus || "—"],
      ["Safety", m.safetyController || "—"],
      ["Project", m.projectName || "—"],
      ["Signal Limits", "OUT " + m.signalLimits.maxOutputs + " · IN " + m.signalLimits.maxInputs + " · INT " + m.signalLimits.maxInternals],
      ["Line Ending", s.lineEnding + " (" + s.totalLines + " lines)"],
      ["Programs", s.counts.programs + " (" + s.counts.pcPrograms + " PC, " + s.counts.localPrograms + " local)"]
    ];
    document.getElementById("metaGrid").innerHTML = fields
      .filter(([, v]) => v !== "—")
      .map(([k, v]) => '<div class="meta-item"><div class="k">' + esc(k) + '</div><div class="v">' + esc(v) + '</div></div>')
      .join("");
    renderProgramTable();
  }

  function renderProgramTable() {
    if (!currentBackup.summary) return;
    const q = (document.getElementById("progSearch").value || "").toLowerCase();
    const tbody = document.getElementById("progTableBody");
    const progs = currentBackup.summary.programs.filter((p) => p.name.toLowerCase().includes(q));
    tbody.innerHTML = progs.map((p) => {
      const badge = p.isPcProgram ? '<span class="pill pill-green">PC</span>' : p.isLocalProgram ? '<span class="pill pill-blue">LOCAL</span>' : '<span class="pill">AS</span>';
      const prot = p.isProtected ? ' <span class="pill pill-amber">!</span>' : '';
      return '<tr class="clickable" data-pname="' + esc(p.name) + '">' +
        '<td>' + badge + prot + '</td>' +
        '<td class="mono"><strong>' + esc(p.name) + '</strong></td>' +
        '<td>' + p.lineCount + '</td><td>' + p.callCount + '</td><td>' + p.motionCount + '</td><td>' + p.signalRefCount + '</td>' +
        '<td style="text-align:right;"><button class="btn btn-sm">' + esc(t("viewCode")) + '</button></td></tr>';
    }).join("");
    tbody.querySelectorAll("[data-pname]").forEach((tr) => {
      tr.addEventListener("click", () => openProgram(tr.dataset.pname, 0));
    });
  }

  function highlightAsLine(text) {
    const safe = esc(text);
    const semi = safe.indexOf(";");
    const code = semi >= 0 ? safe.slice(0, semi) : safe;
    const comment = semi >= 0 ? '<span class="cm">' + safe.slice(semi) + '</span>' : "";
    const withStr = code.replace(/&quot;[^&]*&quot;/g, '<span class="st">$&</span>');
    const withKw = withStr.replace(/\b(PROGRAM|END|IF|THEN|ELSE|WHILE|DO|UNTIL|FOR|TO|GOTO|CALL|PCEXECUTE|RETURN|SIGNAL|SWAIT|SIG|BITS|TWAIT|JMOVE|LMOVE|C1MOVE|C2MOVE|APPRO|APPROS|DEPARTS|BASE|TOOL|NULL|LOCAL|POINT|HERE|TYPE)\b/gi, '<span class="kw">$1</span>');
    return withKw + comment;
  }

  async function openProgram(programName, highlightLine) {
    if (!currentBackup.content) return;
    try {
      const data = await api("/api/program", "POST", { content: currentBackup.content, programName });
      document.getElementById("codeModalTitle").textContent = (data.isProtected ? "!" : "") + data.name + "(" + data.params.join(", ") + ")";
      document.getElementById("codeModalMeta").textContent = "L" + data.startLineNumber + "–" + data.endLineNumber;
      const box = document.getElementById("codeViewerBox");
      box.innerHTML = data.lines.map((l) =>
        '<div class="code-line' + (l.lineNumber === highlightLine ? " hl" : "") + '" id="cl-' + l.lineNumber + '">' +
        '<span class="ln">' + l.lineNumber + '</span><span>' + highlightAsLine(l.text) + '</span></div>'
      ).join("");
      document.getElementById("codeModal").classList.add("open");
      if (highlightLine) {
        const target = document.getElementById("cl-" + highlightLine);
        if (target) target.scrollIntoView({ block: "center" });
      }
    } catch (err) {
      toast(err.message, true);
    }
  }

  async function runDiff() {
    if (!diffOld.content || !diffNew.content) {
      toast("Load both baseline and updated .as files first.", true);
      return;
    }
    try {
      const minMm = Number.parseFloat(document.getElementById("diffMinMm").value) || 0;
      const minDeg = Number.parseFloat(document.getElementById("diffMinDeg").value) || 0;
      lastDiff = await api("/api/diff", "POST", { oldContent: diffOld.content, newContent: diffNew.content, minMm, minDeg });
      document.getElementById("diffResults").classList.remove("hidden");
      renderDiffTab();
    } catch (err) {
      toast(err.message, true);
    }
  }

  function renderDiffTab() {
    if (!lastDiff) return;
    const body = document.getElementById("diffTabBody");
    if (diffSubTab === "trans") {
      const rows = lastDiff.trans.modified.map((d) =>
        '<tr><td class="mono"><strong>' + esc(d.name) + '</strong></td>' +
        '<td><span class="pill pill-amber">Δ ' + d.deltaMm.toFixed(3) + ' mm</span></td>' +
        '<td class="mono">dX ' + d.dx.toFixed(2) + ' · dY ' + d.dy.toFixed(2) + ' · dZ ' + d.dz.toFixed(2) + '</td>' +
        '<td><span class="pill pill-blue">' + d.maxAngleDeg.toFixed(3) + '°</span></td>' +
        '<td class="mono">dO ' + d.dO.toFixed(2) + ' · dA ' + d.dA.toFixed(2) + ' · dT ' + d.dT.toFixed(2) + '</td></tr>'
      ).join("");
      const addList = lastDiff.trans.added.map((p) => '<span class="pill pill-green">+ ' + esc(p.name) + '</span>').join(" ");
      const remList = lastDiff.trans.removed.map((p) => '<span class="pill pill-red">- ' + esc(p.name) + '</span>').join(" ");
      body.innerHTML =
        (addList || remList ? '<div class="chips mb-12">' + addList + remList + '</div>' : '') +
        (rows ? '<table><thead><tr><th>Point</th><th>Δmm</th><th>Translation</th><th>max∠</th><th>Orientation</th></tr></thead><tbody>' + rows + '</tbody></table>'
          : '<div class="muted">No modified .TRANS points above threshold.</div>');
    } else if (diffSubTab === "joints") {
      const rows = lastDiff.joints.modified.map((j) =>
        '<tr><td class="mono"><strong>' + esc(j.name) + '</strong></td><td><span class="pill pill-blue">' + j.maxJointDeg.toFixed(3) + '°</span></td>' +
        '<td class="mono">' + j.deltas.map((v, i) => "J" + (i + 1) + ":" + (v >= 0 ? "+" : "") + v.toFixed(2)).join("  ") + '</td></tr>'
      ).join("");
      body.innerHTML = rows ? '<table><thead><tr><th>Pose</th><th>maxΔ</th><th>Axes</th></tr></thead><tbody>' + rows + '</tbody></table>' : '<div class="muted">No modified .JOINTS poses.</div>';
    } else if (diffSubTab === "sigvars") {
      const items = [];
      lastDiff.signals.commentsAdded.forEach((c) => items.push('<div><span class="pill pill-green">+ SIG</span> <span class="mono">' + esc(c.rawKey) + '</span> "' + esc(c.comment) + '"</div>'));
      lastDiff.signals.commentsModified.forEach((c) => items.push('<div><span class="pill pill-amber">~ SIG</span> <span class="mono">' + c.signal + '</span> "' + esc(c.oldComment) + '" → "' + esc(c.newComment) + '"</div>'));
      lastDiff.variables.realsModified.forEach((r) => items.push('<div><span class="pill pill-amber">~ REAL</span> <span class="mono">' + esc(r.name) + '</span>: ' + esc(r.oldValue) + ' → ' + esc(r.newValue) + '</div>'));
      body.innerHTML = items.length ? '<div style="display:flex; flex-direction:column; gap:8px;">' + items.join("") + '</div>' : '<div class="muted">No signal or variable changes.</div>';
    } else {
      body.innerHTML = lastDiff.programs.modified.length
        ? lastDiff.programs.modified.map((p) =>
            '<div class="mb-12"><div class="row" style="margin-bottom:6px;"><strong class="mono">' + esc(p.name) + '</strong>' +
            '<span class="pill pill-green">+' + p.addedCount + '</span><span class="pill pill-red">-' + p.removedCount + '</span></div>' +
            '<div class="code-box">' + p.hunks.map((h) =>
              '<div class="code-line ' + (h.type === "add" ? "add" : "rem") + '"><span class="ln">' + (h.type === "add" ? "+" + h.newLine : "-" + h.oldLine) + '</span><span>' + esc(h.text) + '</span></div>'
            ).join("") + '</div></div>'
          ).join("")
        : '<div class="muted">No modified .PROGRAM sections.</div>';
    }
  }

  async function runAudit() {
    if (!currentBackup.content) { toast("Load a .as backup first.", true); return; }
    try {
      lastAudit = await api("/api/audit", "POST", { content: currentBackup.content });
      document.getElementById("kpiErr").textContent = lastAudit.counts.error;
      document.getElementById("kpiWarn").textContent = lastAudit.counts.warning;
      document.getElementById("kpiInfo").textContent = lastAudit.counts.info;
      renderAuditList();
    } catch (err) { toast(err.message, true); }
  }

  function renderAuditList() {
    if (!lastAudit) return;
    const q = (document.getElementById("auditSearch").value || "").toLowerCase();
    const items = lastAudit.diagnostics.filter((d) =>
      (auditSev === "all" || d.severity === auditSev) &&
      (!q || (d.ruleId + " " + (d.program || "") + " " + d.message).toLowerCase().includes(q))
    );
    const el = document.getElementById("auditList");
    if (!items.length) {
      el.innerHTML = '<div class="pill pill-green">✓ No matching issues found</div>';
      return;
    }
    el.innerHTML = '<table><thead><tr><th>Severity</th><th>Rule</th><th>Location</th><th>Message</th></tr></thead><tbody>' +
      items.map((d) => {
        const cls = d.severity === "error" ? "pill-red" : d.severity === "warning" ? "pill-amber" : "pill-blue";
        const loc = (d.program || d.section || "backup") + (d.lineNumber ? ":" + d.lineNumber : "");
        return '<tr class="' + (d.program ? "clickable" : "") + '" data-aprog="' + esc(d.program || "") + '" data-aline="' + (d.lineNumber || 0) + '">' +
          '<td><span class="pill ' + cls + '">' + d.severity.toUpperCase() + '</span></td>' +
          '<td class="mono">' + esc(d.ruleId) + '</td><td class="mono">' + esc(loc) + '</td><td>' + esc(d.message) + '</td></tr>';
      }).join("") + '</tbody></table>';
    el.querySelectorAll("[data-aprog]").forEach((tr) => {
      if (!tr.dataset.aprog) return;
      tr.addEventListener("click", () => openProgram(tr.dataset.aprog, Number(tr.dataset.aline)));
    });
  }

  async function runTrace() {
    if (!currentBackup.content) { toast("Load a .as backup first.", true); return; }
    const query = document.getElementById("traceQuery").value.trim();
    if (!query) return;
    try {
      const res = await api("/api/trace", "POST", { content: currentBackup.content, query });
      const el = document.getElementById("traceResults");
      if (!res.matches.length) {
        el.innerHTML = '<div class="card muted">No matching signals found for "' + esc(query) + '".</div>';
        return;
      }
      el.innerHTML = res.matches.map((m) => {
        const refs = [...m.references.map((r) => ({ tag: r.access.toUpperCase(), r })), ...m.bitsReferences.map((r) => ({ tag: r.access.toUpperCase() + " " + r.signal + ".." + (r.signal + (r.bitWidth || 1) - 1), r }))];
        return '<div class="card mb-12">' +
          '<div class="row" style="justify-content:space-between; margin-bottom:10px;">' +
          '<div class="row"><span class="pill pill-teal mono">' + esc(m.formattedKey) + '</span><strong>' + m.signal + '</strong>' +
          '<span class="pill">' + esc(m.category) + '</span>' +
          (m.comment ? '<span>"' + esc(m.comment) + '"</span>' : '') +
          (m.dedicatedSignal ? '<span class="pill pill-amber">DEFSIG: ' + esc(m.dedicatedSignal.name) + '</span>' : '') +
          (m.symbolicNames.length ? '<span class="pill pill-blue">' + esc(m.symbolicNames.join(", ")) + '</span>' : '') +
          '</div></div>' +
          (refs.length ? '<table><tbody>' + refs.map((x) =>
            '<tr class="clickable" data-tprog="' + esc(x.r.program || "") + '" data-tline="' + x.r.lineNumber + '">' +
            '<td style="width:160px;"><span class="pill pill-blue">' + esc(x.tag) + '</span></td>' +
            '<td class="mono" style="width:180px;">' + esc((x.r.program || "?") + ":" + x.r.lineNumber) + '</td>' +
            '<td class="mono muted">' + esc(x.r.rawLine.trim()) + '</td></tr>'
          ).join("") + '</tbody></table>' : '<div class="muted">No code references found.</div>') +
          (m.ifpReferences.length ? '<div class="mt-12 muted mono" style="font-size:12px;">IFP: ' + m.ifpReferences.length + ' reference(s)</div>' : '') +
          '</div>';
      }).join("");
      el.querySelectorAll("[data-tprog]").forEach((tr) => {
        if (!tr.dataset.tprog) return;
        tr.addEventListener("click", () => openProgram(tr.dataset.tprog, Number(tr.dataset.tline)));
      });
    } catch (err) { toast(err.message, true); }
  }

  async function runPlc() {
    if (!currentBackup.content || !plcCsv.content) { toast("Load both a .as backup and a PLC CSV first.", true); return; }
    try {
      const r = await api("/api/check-plc", "POST", { backupContent: currentBackup.content, csvContent: plcCsv.content });
      const el = document.getElementById("plcResults");
      el.classList.remove("hidden");
      const section = (title, cls, rowsHtml) => rowsHtml ? '<div class="card mb-12"><h3 style="margin-bottom:8px;"><span class="pill ' + cls + '">' + esc(title) + '</span></h3>' + rowsHtml + '</div>' : '';
      el.innerHTML =
        '<div class="grid-4 mb-12">' +
        '<div class="kpi"><div class="label">Matches</div><div class="val" style="color:#34d399;">' + r.matches.length + '</div></div>' +
        '<div class="kpi"><div class="label">Direction Err</div><div class="val" style="color:#f87171;">' + r.directionMismatches.length + '</div></div>' +
        '<div class="kpi"><div class="label">BITS Mismatch</div><div class="val" style="color:#f87171;">' + r.bitsMismatches.length + '</div></div>' +
        '<div class="kpi"><div class="label">Missing (PLC/Rbt)</div><div class="val" style="color:#fbbf24;">' + r.missingInPlc.length + ' / ' + r.missingInRobot.length + '</div></div>' +
        '</div>' +
        section("Direction Mismatches", "pill-red", r.directionMismatches.length ? '<table><tbody>' + r.directionMismatches.map((m) => '<tr><td class="mono">' + esc(m.row.name) + '</td><td>' + esc(m.reason) + '</td></tr>').join("") + '</tbody></table>' : "") +
        section("BITS Width Mismatches", "pill-red", r.bitsMismatches.length ? '<table><tbody>' + r.bitsMismatches.map((m) => '<tr><td class="mono">' + esc(m.row.name) + '</td><td>' + esc(m.reason) + '</td></tr>').join("") + '</tbody></table>' : "") +
        section("Matches", "pill-green", r.matches.length ? '<table><tbody>' + r.matches.map((m) => '<tr><td class="mono">' + esc(m.row.rawSignal) + '</td><td>' + esc(m.row.name) + '</td><td class="muted">' + esc(m.robotComment || "") + '</td></tr>').join("") + '</tbody></table>' : "") +
        section("Missing in Robot", "pill-amber", r.missingInRobot.length ? '<table><tbody>' + r.missingInRobot.map((m) => '<tr><td class="mono">' + esc(m.rawSignal) + '</td><td>' + esc(m.name) + '</td></tr>').join("") + '</tbody></table>' : "") +
        section("Missing in PLC", "pill-blue", r.missingInPlc.length ? '<table><tbody>' + r.missingInPlc.map((m) => '<tr><td class="mono">' + esc(m.formattedKey) + '</td><td>' + esc(m.comment || "") + '</td></tr>').join("") + '</tbody></table>' : "");
    } catch (err) { toast(err.message, true); }
  }

  function wireDropzone(el, onFile) {
    el.addEventListener("dragover", (e) => { e.preventDefault(); el.classList.add("drag"); });
    el.addEventListener("dragleave", () => el.classList.remove("drag"));
    el.addEventListener("drop", async (e) => {
      e.preventDefault(); el.classList.remove("drag");
      const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (!f) return;
      onFile(f.name, await f.text());
    });
  }

  function bindFileInput(id, onFile) {
    document.getElementById(id).addEventListener("change", async (e) => {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      onFile(f.name, await f.text());
      e.target.value = "";
    });
  }

  async function browse(mode, targetInputId, filter) {
    try {
      const res = await api("/api/browse", "POST", { mode, filter });
      if (res.unsupported) { toast("Native dialog is Windows-only — type path directly.", true); return; }
      if (res.path) document.getElementById(targetInputId).value = res.path;
    } catch (err) { toast(err.message, true); }
  }

  // Event bindings
  document.getElementById("langEn").addEventListener("click", () => { lang = "en"; applyLang(); });
  document.getElementById("langEs").addEventListener("click", () => { lang = "es"; applyLang(); });
  document.querySelectorAll(".nav-btn").forEach((b) => b.addEventListener("click", () => switchTab(b.dataset.tab)));
  document.querySelectorAll(".step-item").forEach((s) => s.addEventListener("click", () => setWizardStep(Number(s.dataset.step))));
  document.getElementById("btnWizBack").addEventListener("click", () => setWizardStep(wizardStep - 1));
  document.getElementById("btnWizNext").addEventListener("click", () => setWizardStep(wizardStep + 1));
  document.getElementById("btnSelectDetected").addEventListener("click", () => {
    selectedClients = new Set(sysInfo.clients.filter((c) => c.detected).map((c) => c.id));
    renderClients(); renderApplySummary();
  });
  document.getElementById("btnSelectNone").addEventListener("click", () => { selectedClients.clear(); renderClients(); renderApplySummary(); });
  document.getElementById("btnApplyMcp").addEventListener("click", async () => {
    try {
      const res = await api("/api/setup/register", "POST", { clientIds: Array.from(selectedClients) });
      sysInfo.clients = res.clients;
      renderClients();
      document.getElementById("registerResults").innerHTML = res.results.map((r) =>
        '<div class="sel-card ' + (r.status === "registered" ? "selected" : "") + '" style="margin-bottom:8px; cursor:default;">' +
        '<div class="sel-row"><strong>' + esc(r.name) + '</strong><span class="pill ' + (r.status === "registered" ? "pill-green" : "pill-red") + '">' + r.status.toUpperCase() + '</span></div>' +
        '<div class="muted" style="font-size:12px;">' + esc(r.message) + '</div>' +
        '<div class="mono muted" style="font-size:11px;">' + esc(r.configPath) + '</div></div>'
      ).join("");
      toast("MCP configuration applied!");
    } catch (err) { toast(err.message, true); }
  });

  // File loads
  document.getElementById("btnTopLoad").addEventListener("click", () => document.getElementById("fileInputMain").click());
  document.getElementById("btnInspLoad").addEventListener("click", () => document.getElementById("fileInputMain").click());
  document.getElementById("btnDropMain").addEventListener("click", () => document.getElementById("fileInputMain").click());
  document.getElementById("btnPickOld").addEventListener("click", () => document.getElementById("fileInputOld").click());
  document.getElementById("btnPickNew").addEventListener("click", () => document.getElementById("fileInputNew").click());
  document.getElementById("btnPickPlc").addEventListener("click", () => document.getElementById("fileInputPlc").click());

  bindFileInput("fileInputMain", (n, c) => setMainBackup(n, c));
  bindFileInput("fileInputOld", (n, c) => { diffOld = { name: n, content: c }; document.getElementById("oldFileLabel").textContent = n; });
  bindFileInput("fileInputNew", (n, c) => { diffNew = { name: n, content: c }; document.getElementById("newFileLabel").textContent = n; });
  bindFileInput("fileInputPlc", (n, c) => { plcCsv = { name: n, content: c }; document.getElementById("plcFileLabel").textContent = n; });

  wireDropzone(document.getElementById("dropMain"), (n, c) => setMainBackup(n, c));
  wireDropzone(document.getElementById("dropOld"), (n, c) => { diffOld = { name: n, content: c }; document.getElementById("oldFileLabel").textContent = n; });
  wireDropzone(document.getElementById("dropNew"), (n, c) => { diffNew = { name: n, content: c }; document.getElementById("newFileLabel").textContent = n; });
  wireDropzone(document.getElementById("dropPlc"), (n, c) => { plcCsv = { name: n, content: c }; document.getElementById("plcFileLabel").textContent = n; });

  // Demos
  const loadDemoMain = async (kind) => {
    const d = await api("/api/demo/" + kind);
    await setMainBackup(d.fileName, d.content);
    toast("Loaded demo: " + d.fileName);
  };
  document.getElementById("btnTopDemo").addEventListener("click", async () => { await loadDemoMain("day1"); switchTab("inspect"); });
  document.getElementById("btnInspDemo").addEventListener("click", () => loadDemoMain("day1"));
  document.getElementById("btnAuditDemo").addEventListener("click", async () => { await loadDemoMain("buggy"); });
  document.getElementById("btnDiffDemo").addEventListener("click", async () => {
    const [d1, d2] = await Promise.all([api("/api/demo/day1"), api("/api/demo/day2")]);
    diffOld = { name: d1.fileName, content: d1.content };
    diffNew = { name: d2.fileName, content: d2.content };
    document.getElementById("oldFileLabel").textContent = d1.fileName;
    document.getElementById("newFileLabel").textContent = d2.fileName;
    await runDiff();
  });
  document.getElementById("btnPlcDemo").addEventListener("click", async () => {
    if (!currentBackup.content) await loadDemoMain("day1");
    const d = await api("/api/demo/plc");
    plcCsv = { name: d.fileName, content: d.content };
    document.getElementById("plcFileLabel").textContent = d.fileName;
    await runPlc();
  });

  // Search / filters / actions
  document.getElementById("progSearch").addEventListener("input", renderProgramTable);
  document.getElementById("btnRunDiff").addEventListener("click", runDiff);
  document.querySelectorAll("#diffSubTabs .chip").forEach((c) => c.addEventListener("click", () => {
    diffSubTab = c.dataset.dtab;
    document.querySelectorAll("#diffSubTabs .chip").forEach((x) => x.classList.toggle("active", x === c));
    renderDiffTab();
  }));
  document.getElementById("btnRunAudit").addEventListener("click", runAudit);
  document.getElementById("auditSearch").addEventListener("input", renderAuditList);
  document.querySelectorAll("#auditFilters .chip").forEach((c) => c.addEventListener("click", () => {
    auditSev = c.dataset.sev;
    document.querySelectorAll("#auditFilters .chip").forEach((x) => x.classList.toggle("active", x === c));
    renderAuditList();
  }));
  document.getElementById("btnRunTrace").addEventListener("click", runTrace);
  document.getElementById("traceQuery").addEventListener("keydown", (e) => { if (e.key === "Enter") runTrace(); });
  document.querySelectorAll("#panel-trace [data-q]").forEach((c) => c.addEventListener("click", async () => {
    if (!currentBackup.content) await loadDemoMain("day1");
    document.getElementById("traceQuery").value = c.dataset.q;
    runTrace();
  }));
  document.getElementById("btnRunPlc").addEventListener("click", runPlc);
  document.getElementById("btnCloseModal").addEventListener("click", () => document.getElementById("codeModal").classList.remove("open"));
  document.getElementById("codeModal").addEventListener("click", (e) => { if (e.target.id === "codeModal") e.target.classList.remove("open"); });

  // Git Split / Merge
  document.getElementById("btnBrowseSplitSrc").addEventListener("click", () => browse("openFile", "splitBackupPath"));
  document.getElementById("btnBrowseSplitOut").addEventListener("click", () => browse("folder", "splitOutDir"));
  document.getElementById("btnBrowseMergeSrc").addEventListener("click", () => browse("folder", "mergeDirPath"));
  document.getElementById("btnBrowseMergeOut").addEventListener("click", () => browse("saveFile", "mergeOutFile"));
  document.getElementById("btnDoSplit").addEventListener("click", async () => {
    try {
      const r = await api("/api/split", "POST", {
        backupPath: document.getElementById("splitBackupPath").value,
        outDir: document.getElementById("splitOutDir").value,
        verify: document.getElementById("splitVerify").checked
      });
      document.getElementById("splitResult").innerHTML =
        '<div class="sel-card selected" style="cursor:default;"><span class="pill pill-green">✓ Split OK (' + r.fileCount + ' files)</span>' +
        '<div class="mono muted" style="font-size:11px; margin-top:4px;">SHA-256: ' + esc(r.originalSha256) + '</div>' +
        (r.verifiedRoundTrip ? '<div style="color:#6ee7b7; font-size:12px;">Round-trip verified!</div>' : '') + '</div>';
    } catch (err) { toast(err.message, true); }
  });
  document.getElementById("btnDoMerge").addEventListener("click", async () => {
    try {
      const r = await api("/api/merge", "POST", {
        dirPath: document.getElementById("mergeDirPath").value,
        outFilePath: document.getElementById("mergeOutFile").value
      });
      document.getElementById("mergeResult").innerHTML =
        '<div class="sel-card selected" style="cursor:default;"><span class="pill pill-green">✓ Merged (' + r.fileCount + ' sections)</span>' +
        '<div class="mono muted" style="font-size:11px; margin-top:4px;">SHA-256: ' + esc(r.sha256) + '</div>' +
        '<div style="font-size:12px; color:' + (r.matchesOriginalSha256 ? "#6ee7b7" : "#fcd34d") + ';">' +
        (r.matchesOriginalSha256 ? "Matches original SHA-256!" : "Modified from original (expected after edits)") + '</div></div>';
    } catch (err) { toast(err.message, true); }
  });

  // Init (supports optional ?lang=es|en&tab=...&step=1..4&demo=day1|buggy|diff|plc)
  const params = new URLSearchParams(window.location.search);
  const qLang = params.get("lang");
  if (qLang === "es" || qLang === "en") lang = qLang;
  const qTab = params.get("tab") || INITIAL_TAB;
  const qStep = Number.parseInt(params.get("step") || "1", 10);
  const qDemo = params.get("demo");

  applyLang();
  switchTab(qTab);
  setWizardStep(Number.isInteger(qStep) && qStep >= 1 && qStep <= 4 ? qStep : 1);
  loadSystem()
    .then(async () => {
      if (qDemo === "day1" || qDemo === "buggy") {
        await loadDemoMain(qDemo);
      } else if (qDemo === "diff") {
        const [d1, d2] = await Promise.all([api("/api/demo/day1"), api("/api/demo/day2")]);
        diffOld = { name: d1.fileName, content: d1.content };
        diffNew = { name: d2.fileName, content: d2.content };
        document.getElementById("oldFileLabel").textContent = d1.fileName;
        document.getElementById("newFileLabel").textContent = d2.fileName;
        await runDiff();
      } else if (qDemo === "plc") {
        await loadDemoMain("day1");
        const d = await api("/api/demo/plc");
        plcCsv = { name: d.fileName, content: d.content };
        document.getElementById("plcFileLabel").textContent = d.fileName;
        await runPlc();
      }
    })
    .catch((err) => toast(err.message, true));
})();
</script>
</body>
</html>`;
}
