$chapters = @(
  @{ tab='01 EXEC'; title='01 EXEC // Executive Command & Chief of Staff Chat'; img='tabs/Tab_01_Exec.png'; role='Your daily command desk to brainstorm, plan, and give instructions in plain English.'; steps=@('Select an existing project sub-chat on the left ledger or click [+ NEW] to start a clean thread.','Type or dictate your goal in the bottom console and choose a mode (GENERAL, CODE, MQL, GRAPHICS, CONTENT, or QUANT).','Click [PUSH TO WAR ROOM] whenever a raw idea is ready to become a formal project specification.') },
  @{ tab='02 WAR ROOM'; title='02 WAR ROOM // Multi-AI Strategy & Code Synthesis'; img='tabs/Tab_02_WarRoom.png'; role='Turns your approved idea into a full architectural blueprint (Stage 1 PRD) and working code (Stage 2 HTML/App).'; steps=@('Confirm your active project in the top-left [PROJECT CONTAINER] dropdown.','Run Stage 1 (PRD) to lock the specification, then switch to Stage 2 (HTML) to synthesize the build.','Use the 4-Turn Elite cascade or click [RUN SOLO] on an individual model, then click [RUN ARTIFACT BUILD (STAGE 2)].') },
  @{ tab='03 PROJECTS'; title='03 PROJECTS // Disk-Truth Project Directory'; img='tabs/Tab_03_Projects.png'; role='Shows every active venture workspace stored on Base 1 along with its live folder tree and file count.'; steps=@('Click [+ NEW PROJECT INTAKE] to spin up a clean folder structure for a new client or business line.','Inspect folder badges (/01_PRD, /Web_And_Social, /clips) to verify where build artifacts live.','Click [VIEW PILLARS & DAEMONS] on any project card to inspect its assigned automation rules.') },
  @{ tab='04 TASK BOARD'; title='04 TASK BOARD // 5-Floor Kanban & Human Approval Gate'; img='tabs/Tab_04_TaskBoard.png'; role='Tracks work from initial idea intake through mandatory human sign-off before anything ships.'; steps=@('Drop a new task into the [FLOOR 1 CAPTURE] bar and assign it to Monty or a specialist director.','Review pending items in [FLOOR 03 // HUMAN GATE]—nothing deploys without explicit sign-off.','Monitor active builds in Floor 04 and verify completed deliveries archived in Floor 05.') },
  @{ tab='05 CALENDAR'; title='05 CALENDAR // Automated Cron Daemons & Schedules'; img='tabs/Tab_05_Calendar.png'; role='Displays all recurring background routines, model registry syncs, and timed campaign dispatches (SAST).'; steps=@('Check the top [Active Cron Daemons] strip to confirm scheduled background workers are armed.','Review daily SAST execution blocks across Sunday–Saturday to verify when automated audits run.') },
  @{ tab='06 LAUNCH-PAD'; title='06 LAUNCH-PAD // Go-Live, Payments, Member Gate & Edge SEO'; img='tabs/Tab_06_LaunchPad.png'; role='Your commercial launch playbook—connects your domain, payment rails, member access gate, and Cloudflare Edge SEO.'; steps=@('Sub-tab 01: Verify your production domain, Cloudflare Tunnel status, and 4 pre-flight release gates.','Sub-tabs 02–05: Configure PayPal/Stripe/PayFast links, VPS health, member pricing, and break-even ROI.','Sub-tab 06: Run a Dry Run or Live Deploy to inject SEO meta tags, OpenGraph cards, and JSON-LD schema directly at the Cloudflare edge.') },
  @{ tab='07 CEO ENGINE'; title='07 CEO ENGINE // Autonomous Project CEOs & Founder Override'; img='tabs/Tab_07_CEOEngine.png'; role='Assigns a dedicated AI Project CEO (such as Charlie) to manage deliverables and accept direct Founder overrides.'; steps=@('Select your target enterprise project from the top-left dropdown.','Issue a high-priority instruction via [FOUNDER DIRECT OVERRIDE] and click [DISPATCH DIRECTIVE].','Approve or reject completed deliverables in the right-hand sign-off ledger.') },
  @{ tab='08 PALETTES'; title='08 PALETTES // High-Finance Visual & Material Studio'; img='tabs/Tab_08_Palettes.png'; role='Standardizes brand colors, metallic gradients, and woven textures across dashboards and client websites.'; steps=@('Pick a metallic swatch (such as Metal Sage, Metal Champagne, or Obsidian) or blend a custom weave in the sandbox.','Use the right-hand [UI DROP SHELF] to map colors directly to headers, cards, borders, and CTA buttons.') },
  @{ tab='09 PREVIEWS'; title='09 PREVIEWS // Live Multi-Device Artifact Approval Cockpit'; img='tabs/Tab_09_Previews.png'; role='Lets you visually inspect rendered web pages across Desktop, Tablet, and Mobile before publishing.'; steps=@('Select a staged file (such as index.html) from the left [STAGED ARTIFACTS] list.','Toggle between [DESKTOP 1920], [TABLET 768], and [MOBILE 375], or switch between [RENDER], [SPLIT], and [CODE].','Click [ACCEPT & STAGE] to lock the build for launch, or [RED-LINE / REVISE] to request changes.') },
  @{ tab='10 TOKENS'; title='10 TOKENS // AI Compute Telemetry & Cost Guardian'; img='tabs/Tab_10_Tokens.png'; role='Tracks real-time AI usage, free tier credits, and routing guardrails so compute costs stay predictable.'; steps=@('Monitor remaining credits across NVIDIA NIM, Google Gemini, Groq LPU, Kaggle GPU, and OpenRouter.','Verify [ENGINE ROUTING GUARDRAILS] on the bottom right to ensure heavy tasks offload to free/local tiers first.') },
  @{ tab='11 CAMPAIGNS'; title='11 CAMPAIGNS // Universal Automated Campaign Action Station'; img='tabs/Tab_11_Campaigns.png'; role='Runs multi-channel automated campaigns, creator bounties, and fund outreach from one central desk.'; steps=@('Switch campaign modes across the top bar (Creator Bounties, Chief Madothi Fund, Automated Campaigns, Becks Soccer Academy).','Configure campaign rules on the left, monitor live daemon logs in the center, and manage output files on the right.') },
  @{ tab='12 REVIEW'; title='12 REVIEW // Research & Intelligence Refinery'; img='tabs/Tab_12_Review.png'; role='Distills long videos, transcripts, or raw notes into clean, duplicate-free knowledge dossiers.'; steps=@('Paste a video URL or raw transcript on the left and select the target Topic Domain and Sub-Niche.','Click [HARVEST PURE NUGGET] to strip fluff, review the extracted summary on the right, and click [PUSH TO 13 DOCS LIBRARY].') },
  @{ tab='13 DOCS'; title='13 DOCS // Knowledge Vault & Standard Operating Procedures'; img='tabs/Tab_13_Docs.png'; role='Your searchable library of system manuals, agent protocols, and business playbooks.'; steps=@('Filter by Knowledge Domain or Subject, or type any keyword into [QUICK SEARCH ACROSS VAULT].','Click any dossier on the left to read, copy, or edit its Markdown source directly.') },
  @{ tab='14 PIPE-LINE'; title='14 PIPE-LINE // Provider Key Pools & Failover Control'; img='tabs/Tab_14_PipeLine.png'; role='Manages multi-key API pools, latency health checks, and automatic failover across AI and voice providers.'; steps=@('Check the left summary cards for active key counts, RPM capacity, and remaining voice synthesis hours.','Click [AUDIT POOL] on any provider card to verify live endpoint health and automatic rollover readiness.') }
)

$cards = foreach ($c in $chapters) {
  $imgPath = Join-Path 'C:\Warlord_Inc\Warlord_WASP\MCNC_V2\public\docs' $c.img
  $b64 = if (Test-Path $imgPath) { 'data:image/png;base64,' + [Convert]::ToBase64String([IO.File]::ReadAllBytes($imgPath)) } else { $c.img }
  $li = ($c.steps | ForEach-Object { "<li>$_</li>" }) -join "`n"
  @"
  <section class="chapter">
    <div class="ch-head">
      <h2>$($c.title)</h2>
      <p class="role">$($c.role)</p>
    </div>
    <div class="shot-box"><img src="$b64" alt="$($c.title)" /></div>
    <div class="steps-box">
      <div class="steps-label">WHAT YOU DO ON THIS SCREEN:</div>
      <ol>$li</ol>
    </div>
  </section>
"@
}

$html = @"
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<title>MCNC Master System Overview & 14-Station Field Manual</title>
<style>
  body { background:#080b10; color:#e2e8f0; font-family:'Segoe UI',Consolas,monospace; margin:0; padding:32px; }
  .wrap { max-width:1100px; margin:0 auto; }
  header { border:1px solid #9BB5A2; background:#0c1017; padding:24px; border-radius:8px; margin-bottom:28px; }
  .badge { display:inline-block; border:1px solid #9BB5A2; color:#C5E1CD; padding:4px 10px; font-size:11px; font-weight:700; border-radius:4px; margin-bottom:10px; }
  h1 { margin:0 0 8px 0; font-size:24px; color:#f8fafc; }
  .sub { color:#94a3b8; font-size:14px; margin:0; }
  .chapter { background:#0c1017; border:1px solid #1e2636; border-radius:8px; padding:22px; margin-bottom:24px; page-break-inside:avoid; }
  .ch-head h2 { margin:0 0 6px 0; color:#FFE082; font-size:17px; }
  .role { margin:0 0 14px 0; color:#cbd5e1; font-size:13.5px; }
  .shot-box { border:1px solid #2b3545; border-radius:6px; overflow:hidden; background:#05070a; margin-bottom:14px; }
  .shot-box img { width:100%; display:block; }
  .steps-box { background:#080b10; border:1px solid #1e2636; border-radius:6px; padding:12px 18px; }
  .steps-label { color:#9BB5A2; font-size:11px; font-weight:700; letter-spacing:0.8px; margin-bottom:6px; }
  ol { margin:0; padding-left:20px; font-size:13px; line-height:1.6; }
  @media print { body { background:#080b10 !important; -webkit-print-color-adjust:exact; print-color-adjust:exact; } }
</style>
</head>
<body>
<div class="wrap">
  <header>
    <div class="badge">RHYTHM HOLDINGS // MCNC MASTER CLIENT FIELD MANUAL</div>
    <h1>Mission Control Nerve Center (MCNC) — Complete 14-Station Guide</h1>
    <p class="sub">Self-contained illustrated reference manual with embedded live interface captures for Tabs 01 through 14.</p>
  </header>
  $($cards -join "`n")
</div>
</body>
</html>
"@

$outFile = 'C:\Warlord_Inc\Warlord_WASP\MCNC_V2\public\docs\MCNC_Master_Field_Manual.html'
[IO.File]::WriteAllText($outFile, $html, [Text.UTF8Encoding]::new($false))
Write-Host "[OK] Self-contained illustrated manual saved to: $outFile" -ForegroundColor Green
Start-Process $outFile
