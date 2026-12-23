// MCNC_AUTO_SUBCHAT_V1_START
(function initMcncAutoSubchat() {
    let attemptedAutoOpen = false;
    setInterval(() => {
        const overlay = document.getElementById('mcnc-login-overlay');
        if (overlay && overlay.offsetParent !== null) return;

        // Hide hardcoded "* MASTER CHAT [LOCK]" placeholder rows from Project Chat Ledgers
        document.querySelectorAll('div, li, button, span').forEach((el) => {
            const txt = (el.textContent || '').replace(/\s+/g, ' ').trim().toUpperCase();
            if (txt.startsWith('* MASTER CHAT') && txt.includes('[LOCK]') && txt.length < 45) {
                el.style.display = 'none';
            }
        });

        // Clean read-only placeholder text so "Master Chat" never appears
        document.querySelectorAll('textarea').forEach((ta) => {
            if ((ta.placeholder || '').toLowerCase().includes('master chat is read-only')) {
                ta.placeholder = 'Select an existing thread on the left or click [+ NEW] to start chatting.';
            }
        });

        // Detect if the main prompt textarea is locked in read-only Master Chat mode
        const lockedBox = Array.from(document.querySelectorAll('textarea')).find((ta) => {
            if (ta.offsetParent === null) return false;
            const ph = (ta.placeholder || '').toLowerCase();
            return ph.includes('master chat is read-only') || ta.disabled || ta.readOnly;
        });

        if (!lockedBox) {
            attemptedAutoOpen = false;
            return;
        }
        if (attemptedAutoOpen) return;
        attemptedAutoOpen = true;

        // 1. First try clicking an existing non-locked sub-chat item (e.g. "- Master Chat" or "- Initial PRD")
        const subChatCandidates = Array.from(document.querySelectorAll('div, button, span, li')).filter((el) => {
            if (el.offsetParent === null || el.children.length > 2) return false;
            const txt = (el.textContent || '').trim();
            return /^-\s+\S+/.test(txt) && !txt.includes('[LOCK]');
        });

        if (subChatCandidates.length > 0) {
            subChatCandidates[0].click();
            return;
        }

        // 2. Otherwise click "+ NEW CHAT" or "+ NEW" so a fresh editable thread opens immediately
        const newChatBtn = Array.from(document.querySelectorAll('button')).find((b) => {
            if (b.offsetParent === null) return false;
            const txt = (b.textContent || '').replace(/\?/g, '').trim().toUpperCase();
            return txt === '+ NEW CHAT' || txt === '+ NEW';
        });

        if (newChatBtn) {
            newChatBtn.click();
        }
    }, 600);
})();
// MCNC_AUTO_SUBCHAT_V1_END

// MCNC_TAB_PROPORTION_V2_START
(function initMcncTabProportionV2() {
    const applyProportion = () => {
        let style = document.getElementById('mcnc-tab-proportion-v2');
        if (!style) {
            style = document.createElement('style');
            style.id = 'mcnc-tab-proportion-v2';
            document.head.appendChild(style);
        }
        style.textContent = `
            /* Proportional 11px tab polish so 04 TASK BOARD & 14 PIPE-LINE fit with zero clipping */
            body button:has(.mcnc-tab-info-badge) {
                font-size: 11px !important;
                font-weight: 600 !important;
                letter-spacing: 0.1px !important;
                padding-left: 3px !important;
                padding-right: 3px !important;
                gap: 3px !important;
            }
            body button:has(.mcnc-tab-info-badge) .mcnc-tab-info-badge {
                width: 14px !important;
                height: 14px !important;
                min-width: 14px !important;
                font-size: 9px !important;
                line-height: 12px !important;
                margin-left: 2px !important;
                border-width: 1.5px !important;
            }

            /* Keep floating HUD clear of [ HEARTBEAT ] */
            body #mcnc-floating-hud {
                right: 410px !important;
            }
        `;
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', applyProportion);
    } else {
        applyProportion();
    }
    setInterval(applyProportion, 800);
})();
// MCNC_TAB_PROPORTION_V2_END

// MCNC_UNIFIED_GOLD_Q_V1: Universal Goldenrod [?] badges + Spacing & Overflow Fix
(function initMcncUnifiedGoldQ() {
    const applyUnifiedStyle = () => {
        if (!document.getElementById('mcnc-unified-gold-q-v1')) {
            const style = document.createElement('style');
            style.id = 'mcnc-unified-gold-q-v1';
            style.textContent = `
                /* 1. Unify all tab & control badges to compact Goldenrod [?] */
                .mcnc-tab-info-badge,
                .mcnc-q-badge {
                    width: 12px !important;
                    height: 12px !important;
                    min-width: 12px !important;
                    margin-left: 3px !important;
                    font-size: 8px !important;
                    line-height: 10px !important;
                    color: #DAA520 !important;
                    border-color: #DAA520 !important;
                    background: rgba(218, 165, 32, 0.14) !important;
                    flex-shrink: 0 !important;
                    position: relative !important;
                    z-index: 5 !important;
                }
                .mcnc-tab-info-badge:hover,
                .mcnc-q-badge:hover {
                    color: #080a0c !important;
                    background: #ffb800 !important;
                    border-color: #ffb800 !important;
                }

                /* 2. Tighten top navigation tabs so all 14 tabs + [?] icons fit cleanly */
                button:has(.mcnc-tab-info-badge) {
                    padding-left: 5px !important;
                    padding-right: 5px !important;
                    font-size: 10px !important;
                    letter-spacing: 0.2px !important;
                    display: inline-flex !important;
                    align-items: center !important;
                    justify-content: center !important;
                    gap: 2px !important;
                    white-space: nowrap !important;
                }

                /* 3. Tighten action buttons & allow bottom toolbar to wrap cleanly */
                button:has(.mcnc-q-badge) {
                    padding-left: 6px !important;
                    padding-right: 6px !important;
                    gap: 2px !important;
                }
                div:has(> button > .mcnc-q-badge) {
                    flex-wrap: wrap !important;
                    row-gap: 4px !important;
                }

                /* 4. Shift top-bar floating HUD left so LOGOUT clears [ HEARTBEAT ] */
                #mcnc-floating-hud {
                    right: 380px !important;
                    gap: 5px !important;
                }
                #mcnc-floating-hud button,
                #mcnc-floating-hud select,
                #mcnc-floating-hud span {
                    font-size: 10px !important;
                    padding-left: 6px !important;
                    padding-right: 6px !important;
                }
            `;
            document.head.appendChild(style);
        }

                // Strip our injected badge if a button ALREADY renders its own native React '?' circle
        document.querySelectorAll('button').forEach((btn) => {
            const injected = btn.querySelectorAll('.mcnc-tab-info-badge, .mcnc-q-badge');
            if (injected.length > 0) {
                const clone = btn.cloneNode(true);
                clone.querySelectorAll('.mcnc-tab-info-badge, .mcnc-q-badge').forEach((n) => n.remove());
                if ((clone.textContent || '').includes('?')) {
                    injected.forEach((n) => n.remove());
                }
            }
        });
        // Convert every tab badge character to "?" and strip any duplicate '?' badge on the same button
        document.querySelectorAll('button').forEach((btn) => {
            const badges = btn.querySelectorAll('.mcnc-tab-info-badge, .mcnc-q-badge');
            if (badges.length > 1) {
                for (let i = 1; i < badges.length; i++) badges[i].remove();
            }
            // Also strip any raw trailing '?' text node if a badge already exists
            if (badges.length >= 1) {
                btn.childNodes.forEach((n) => {
                    if (n.nodeType === 3 && n.textContent.trim() === '?') n.remove();
                });
            }
        });
        document.querySelectorAll('.mcnc-tab-info-badge').forEach((el) => {
            if (el.textContent.trim() !== '?') {
                el.textContent = '?';
            }
        });
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', applyUnifiedStyle);
    } else {
        applyUnifiedStyle();
    }
    setInterval(applyUnifiedStyle, 500);
})();

// MCNC_PWD_EYE_V2: Guaranteed SHOW/HIDE toggle on all password inputs
(function initMcncPasswordEye() {
    setInterval(() => {
        document.querySelectorAll('input[type="password"]').forEach((inp) => {
            if (inp.dataset.mcncEyeBound) return;
            inp.dataset.mcncEyeBound = '1';
            const wrap = document.createElement('div');
            wrap.style.cssText = 'position:relative;width:100%;display:block;';
            inp.parentNode.insertBefore(wrap, inp);
            wrap.appendChild(inp);
            inp.style.paddingRight = '58px';

            const btn = document.createElement('button');
            btn.type = 'button';
            btn.textContent = 'SHOW';
            btn.style.cssText = 'position:absolute;right:8px;top:50%;transform:translateY(-50%);background:#131720;border:1px solid #DAA520;color:#ffb800;font-size:10px;font-weight:700;font-family:"JetBrains Mono",Consolas,monospace;padding:3px 7px;border-radius:3px;cursor:pointer;z-index:9999;';
            btn.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                const hidden = inp.type === 'password';
                inp.type = hidden ? 'text' : 'password';
                btn.textContent = hidden ? 'HIDE' : 'SHOW';
            });
            wrap.appendChild(btn);
        });
    }, 300);
})();

(function () {
    'use strict';

    const TOKEN_KEY = 'mcnc_jwt_token';
    const USER_KEY = 'mcnc_user_profile';
    const TARGET_TENANT_KEY = 'mcnc_target_tenant';
    const LAST_LOGIN_USER_KEY = 'mcnc_last_login_user';
    const API_BASE = '';

    function escHtml(str) {
        return String(str || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function getMonogram(name) {
        const clean = String(name || '').trim();
        if (!clean) return 'MC';
        const parts = clean.split(/[\s._-]+/).filter(Boolean);
        if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
        return clean.slice(0, 2).toUpperCase();
    }

    // MCNC_CONTEXT_HELP_V6: Verified Ground-Truth Tab, Control & HQ // MIKE Dictionary
    const TAB_OVERVIEW_DICTIONARY = {
        '01': {
            title: '01 EXEC // Executive Command & Chief of Staff Chat',
            what: 'Your daily command desk to brainstorm, plan, and give instructions to Monty (Chief of Staff) and specialist AI Directors.',
            when: 'Start here whenever you have a new idea, want to polish a prompt, or plan a strategy.',
            next: 'Once your idea is clear, click "PUSH TO WAR ROOM" to turn it into a structured project blueprint.'
        },
        '02': {
            title: '02 WAR ROOM // Multi-Director Strategy & Code Synthesis',
            what: 'An assembly line where your AI Directors collaborate in stages to build blueprints (Stage 1 PRD) and working code/deliverables (Stage 2).',
            when: 'Use this tab after brainstorming in 01 EXEC when you are ready to generate real deliverables.',
            next: 'Run Stage 1 (PRD) first, then Stage 2 (Build), and inspect results in 09 PREVIEWS or 12 REVIEW.'
        },
        '03': {
            title: '03 PROJECTS // Disk-Truth Project Workspaces',
            what: 'Shows every active venture workspace stored on Base 1 along with its live folder tree, pillars, and file counts.',
            when: 'Come here to create a new project folder (+ NEW PROJECT INTAKE) or inspect existing project files and daemons.',
            next: 'Select any project to view its subfolders, blueprints, and generated assets.'
        },
        '04': {
            title: '04 TASK BOARD // 5-Floor Kanban & Human Approval Gate',
            what: 'Tracks work from Floor 1 Capture through mandatory Floor 3 Human Sign-Off before anything deploys.',
            when: 'Use this to break goals into action items and approve or reject pending agent deliverables.',
            next: 'Review items waiting in Floor 03 Human Gate or add new tasks at the top.'
        },
        '05': {
            title: '05 CALENDAR // Automated Cron Daemons & Schedules',
            what: 'Displays all recurring background routines, model registry syncs, and timed campaign dispatches (SAST).',
            when: 'Check here to confirm scheduled background workers are armed and review daily execution blocks.',
            next: 'Verify active cron daemons or inspect scheduled SAST timeline events.'
        },
        '06': {
            title: '06 LAUNCH-PAD // Go-Live, Payments, Member Gate & Edge SEO',
            what: 'Your commercial launch playbook—connects your live domain, PayFast/PayPal/Stripe links, member access gate, and Cloudflare Edge SEO.',
            when: 'Use this when preparing a site or offer for public checkout and search engine indexing.',
            next: 'Verify your 4 pre-flight release gates and run an Edge SEO Dry Run or Live Deploy.'
        },
        '07': {
            title: '07 CEO ENGINE // Autonomous Project CEOs & Founder Override',
            what: 'Assigns a dedicated AI Project CEO to manage deliverables and accept direct Founder override directives.',
            when: 'Use this to dispatch priority instructions to a project lead and sign off on completed work.',
            next: 'Select a target project, issue a directive, or review completed items in the ledger.'
        },
        '08': {
            title: '08 PALETTES // High-Finance Visual & Material Studio',
            what: 'Standardizes brand colors, metallic gradients, and woven textures across dashboards and client websites.',
            when: 'Use this to configure visual themes, blend custom textures, and bind colors to UI slots.',
            next: 'Select a metallic suite or map swatches to headers, cards, borders, and CTA buttons.'
        },
        '09': {
            title: '09 PREVIEWS // Live Multi-Device Artifact Approval Cockpit',
            what: 'Renders generated web pages and visual deliverables across Desktop (1920), Tablet (768), and Mobile (375).',
            when: 'Open this after running a Stage 2 build in 02 WAR ROOM to inspect how your asset looks live.',
            next: 'Click [ACCEPT & STAGE] to lock a clean build or [RED-LINE / REVISE] to request changes.'
        },
        '10': {
            title: '10 TOKENS // AI Compute Telemetry & Cost Guardian',
            what: 'Tracks real-time AI usage, free-tier credits (NVIDIA NIM, Gemini, Groq, Kaggle), and routing guardrails.',
            when: 'Check here to monitor credit balances and verify heavy workloads offload to free/local tiers first.',
            next: 'Confirm Engine Routing Guardrails are active to prevent unnecessary API spend.'
        },
        '11': {
            title: '11 CAMPAIGNS // Universal Automated Campaign Action Station',
            what: 'Runs multi-channel automated campaigns, creator clipping bounties, and fund outreach from one central desk.',
            when: 'Use this to discover funded campaigns, extract viral hooks, and run automated clipping pipelines.',
            next: 'Click DISCOVER to scan live campaigns or run EXTRACT VIRAL HOOKS on a source video.'
        },
        '12': {
            title: '12 REVIEW // Research & Intelligence Refinery',
            what: 'Distills long videos, transcripts, or raw notes into clean, duplicate-free knowledge dossiers.',
            when: 'Use this to strip fluff from external research and save structured nuggets into your library.',
            next: 'Paste a URL or transcript, click [HARVEST PURE NUGGET], and push verified notes to 13 DOCS.'
        },
        '13': {
            title: '13 DOCS // Knowledge Vault & Standard Operating Procedures',
            what: 'Your searchable library of system manuals, agent protocols, Stage 1 blueprints, and business playbooks.',
            when: 'Open this anytime you want to read, search, copy, or edit your structured Markdown documents.',
            next: 'Filter by domain on the left or click any dossier to inspect its full contents.'
        },
        '14': {
            title: '14 PIPE-LINE // Provider Key Pools, Failover & Voice Studio',
            what: 'Manages multi-key API provider pools, automatic RPM rollover/failover, and ElevenLabs voice synthesis profiles.',
            when: 'Open this station to audit API pool health, configure key rollover rules, or test agent voice profiles.',
            next: 'Click [AUDIT POOL] on any provider card to verify live endpoint readiness.'
        }
    };

    const HELP_DICTIONARY = {
        // --- HQ // MIKE OWNER COCKPIT CONTROLS ---
        'RUN SENTINEL SCAN': {
            title: 'HQ // MIKE — Run Autonomous Sentinel Scan',
            what: 'Audits every client PayFast billing cycle, flags overdue or unpaid seats, checks open support tickets, and polls Contabo France VPS capacity.',
            why: 'Gives you an immediate executive exception radar without waiting for the 15-minute background sweep.'
        },
        'REFRESH TELEMETRY': {
            title: 'HQ // MIKE — Refresh Live Telemetry',
            what: 'Re-fetches the latest client roster, PayFast billing ledger, disk usage per tenant, support tickets, and Contabo France VPS metrics.',
            why: 'Ensures you are looking at live database and server state before taking billing or kill-switch actions.'
        },
        'FULL HQ // MIKE': {
            title: 'HQ // MIKE — Return to Master Cockpit',
            what: 'Exits the Focused Client Dossier and returns to the full multi-client HQ // MIKE command overview.',
            why: 'Lets you jump back to aggregate MRR, Contabo capacity, and the full client roster in one click.'
        },
        'CONTABO PROBE SETUP': {
            title: 'Contabo France Tailscale Telemetry Setup',
            what: 'Displays the exact `.env` keys and lightweight Port 9105 JSON endpoint format to link your Contabo France VPS.',
            why: 'Enables live CPU, RAM, and NVMe disk capacity bars so HQ Sentinel warns you before a server hits 80% load.'
        },
        'HIDE PROBE SCRIPT': {
            title: 'Hide Contabo Probe Instructions',
            what: 'Collapses the Contabo France Tailscale telemetry setup guide.',
            why: 'Keeps the HQ // MIKE cockpit compact once your probe configuration is noted.'
        },
        'AUTO-CUTOFF': {
            title: 'HQ Sentinel Autonomous Cutoff Mode',
            what: 'Toggles between manual owner approval and automatic seat suspension for clients overdue by 38+ days.',
            why: 'Lets you decide whether overdue accounts are suspended automatically on the 15-minute sweep or held for your manual click.'
        },
        'PAYING': {
            title: 'Filter: Active Paying Clients',
            what: 'Filters the HQ // MIKE roster to show only confirmed paid or grace-period PayFast subscribers.',
            why: 'Isolates revenue-generating accounts contributing to your monthly recurring revenue (MRR).'
        },
        'OVERDUE / UNPAID': {
            title: 'Filter: Overdue & Unpaid Seats',
            what: 'Filters the roster to show clients with overdue renewals or uncompleted PayFast checkouts.',
            why: 'Surfaces immediate follow-up and cutoff candidates in one click.'
        },
        'CONTABO-FR': {
            title: 'Hosting Classification: Contabo France Managed',
            what: 'Filters or toggles a client seat to Managed Contabo France hosting (counts toward your Contabo slot capacity).',
            why: 'Tracks exact managed tenant density on your France VPS so you know when to scale.'
        },
        'BYO-VPS': {
            title: 'Hosting Classification: Bring-Your-Own VPS',
            what: 'Filters or toggles a client seat to self-hosted BYO-VPS mode (does not consume Contabo France managed slots).',
            why: 'Separates self-hosted license holders from managed infrastructure clients.'
        },
        'SUSPENDED': {
            title: 'Filter: Suspended Seats',
            what: 'Filters the roster to show accounts currently locked by the HQ // MIKE kill-switch.',
            why: 'Makes it fast to locate and reactivate a client seat as soon as arrears are settled.'
        },
        'SUSPEND / CUT OFF': {
            title: 'Instant Client Kill-Switch',
            what: 'Immediately revokes login and active API access for this client seat and logs the reason in the audit trail.',
            why: 'Enforces real-time billing discipline—blocked clients are halted on their very next API call.'
        },
        'REACTIVATE': {
            title: 'Restore Client Access',
            what: 'Lifts the suspension lock on this client seat and restores full workspace login and API access immediately.',
            why: 'Re-enables a client workspace in one click once payment or support review clears.'
        },
        'SWITCH TO': {
            title: 'Reassign Client Hosting Node',
            what: 'Switches this client between Managed Contabo France (`CONTABO-FR`) and self-hosted (`BYO-VPS`) classification.',
            why: 'Keeps your Contabo France slot radar and client plan metadata aligned with reality.'
        },
        'IN PROGRESS': {
            title: 'Mark Support Ticket In Progress',
            what: 'Updates this client ticket status to `IN_PROGRESS` in MCNC so both HQ and the client see it is being worked.',
            why: 'Tracks active support triage without leaving the HQ // MIKE cockpit.'
        },
        'RESOLVE': {
            title: 'Resolve Support Ticket',
            what: 'Marks this client support ticket as `RESOLVED` with a timestamp and clears it from the open ticket counter.',
            why: 'Keeps your open support queue clean and gives the client confirmation in their portal.'
        },
        'REOPEN': {
            title: 'Reopen Support Ticket',
            what: 'Moves a resolved ticket back to `OPEN` status if follow-up is required.',
            why: 'Ensures recurring client issues stay visible in your HQ Sentinel radar.'
        },
        '[ ESC ]': {
            title: 'Close Active Overlay (Shortcut: Esc)',
            what: 'Closes the currently open modal or cockpit overlay and returns to your active MCNC station.',
            why: 'Fast keyboard-friendly exit without losing any saved workspace state.'
        },

        // --- GLOBAL TOP HEADER CONTROLS ---
        'OVERVIEW': {
            title: 'MCNC Client Orientation & 14-Tab Field Manual',
            what: 'Opens the illustrated 14-chapter interactive walkthrough showing live screenshots and step-by-step guides for every station.',
            why: 'Gives new operators and clients a visual map of how ideas move from 01 EXEC to live commercial launch.'
        },
        'TAB BRIEF': {
            title: 'Executive Station Briefing (Shortcut: Shift + ?)',
            what: 'Opens a focused summary card explaining the exact purpose, inputs, and workflow of whichever tab you are currently viewing.',
            why: 'Lets you orient yourself on any station in seconds without leaving your current screen.'
        },
        'ONBOARDING': {
            title: 'Contextual Setup & Readiness Checklist',
            what: 'Opens the workspace readiness drawer showing missing API keys, VPS/payment gates, and setup steps for the active tab.',
            why: 'Highlights urgent setup blockers in Goldenrod so you know immediately what needs configuration.'
        },
        'TODO': {
            title: 'Quick Capture To-Do Ledger (Shortcut: Alt + T)',
            what: 'Opens your persistent side-drawer checklist to capture quick action items, voice notes, or tasks and promote them to 13 DOCS.',
            why: 'Prevents great ideas or follow-ups from getting lost while you are mid-build on another tab.'
        },
        'HEARTBEAT': {
            title: 'Warlord WASP // Infrastructure & Conduit Pulse',
            what: 'Opens live port & service health diagnostics for OpenClaw Bridge (8081), Pipeline Server (8082), Vite UI (5173), CEO Ingestion Pipe, Hermes/Ollama (11434), and Mail Gateway (8085).',
            why: 'Confirms every local daemon, neural engine, and mail conduit on Base 1 is [OPEN] and responsive.'
        },

        // --- 01 EXEC ---
        '+ NEW': {
            title: 'Create New Workspace Thread',
            what: 'Starts a fresh, blank conversation thread under your selected project.',
            why: 'Keeps each topic separate so your AI Chief remembers exact context without mixing ideas.'
        },
        '+ NEW CHAT': {
            title: 'Start New Conversation',
            what: 'Opens an active chat thread where you can type instructions or brainstorm.',
            why: 'Keeps each conversation organized cleanly inside its own editable project thread.'
        },
        'SUBMIT': {
            title: 'Send Instruction to AI Team',
            what: 'Dispatches your typed message (and any attached screenshot/file) to your selected AI engine.',
            why: 'Generates an immediate structured response, plan, or draft right in your workspace.'
        },
        'AUTO-ROUTE': {
            title: 'Smart Engine Selector',
            what: 'Automatically picks the best AI engine for your message (Included Standard vs. Pro).',
            why: 'Protects your AI Compute Credits by using free engines for simple tasks and Pro models only when needed.'
        },
        'CREATE PROMPT': {
            title: 'AI Prompt Polisher',
            what: 'Rewrites a rough, everyday sentence into a clear, detailed instruction.',
            why: 'Gives you much better results without needing any prompt-writing experience.'
        },
        'PUSH TO WAR ROOM': {
            title: 'Send Idea to Production (02 War Room)',
            what: 'Transfers your brainstormed idea from 01 EXEC into 02 WAR ROOM.',
            why: 'Turns a casual chat idea into a structured project blueprint and deliverable asset.'
        },
        'REFINE': {
            title: 'Improve & Tighten Draft',
            what: 'Asks your AI Directors to review and upgrade the current output.',
            why: 'Polishes rough drafts into clean, client-ready material in one click.'
        },
        'COPY ALL': {
            title: 'Copy Full Output',
            what: 'Copies the entire conversation or generated deliverable to your clipboard.',
            why: 'Lets you paste your finished work straight into emails, docs, or social posts.'
        },
        'PRUNE CRAP': {
            title: 'Clean Up Noise',
            what: 'Strips out redundant filler and keeps only the essential, actionable points.',
            why: 'Saves reading time and keeps your project workspace crisp.'
        },
        'CLS': {
            title: 'Clear Screen View',
            what: 'Clears the visible terminal window without deleting your saved project files.',
            why: 'Gives you a clean visual slate when starting a fresh thought.'
        },
        'ALL STOP': {
            title: 'Emergency Stop',
            what: 'Immediately halts any active AI generation or background task.',
            why: 'Saves credits and lets you redirect the system right away if you change your mind.'
        },
        'VOICE BRIEF': {
            title: 'Listen to Audio Summary',
            what: 'Reads out an executive voice briefing of your current workspace status.',
            why: 'Lets you catch up hands-free instead of reading long blocks of text.'
        },
        'CHROME MIC': {
            title: 'Voice-to-Text Input',
            what: 'Turns on your microphone so you can speak your instructions instead of typing.',
            why: 'Fastest way to capture ideas naturally in plain speech.'
        },
        'ATTACH FILE': {
            title: 'Upload Reference File or Screenshot',
            what: 'Attaches an image, PDF, or document to your prompt.',
            why: 'Allows your AI team to inspect screenshots, briefs, or examples directly.'
        },
        'STANDARD ENGINE': {
            title: 'Included Standard AI Engine',
            what: 'Selects the fast, zero-credit local/standard AI model for everyday brainstorming and drafting.',
            why: 'Unlimited usage included with your workspace—great for drafting, organizing, and Q&A.'
        },
        'FAST CLOUD': {
            title: 'Included Fast Cloud AI Engine',
            what: 'Selects high-speed cloud clusters included at no extra credit cost.',
            why: 'Delivers fast responses for summaries, rewrites, and structured lists.'
        },
        'ELITE PRO': {
            title: 'Elite Pro Deep-Think Engine',
            what: 'Routes your request to top-tier reasoning models (uses a small amount of your Compute Credits).',
            why: 'Best for complex business architecture, legal/financial structuring, or heavy code builds.'
        },
        'TIER 1': {
            title: 'Tier 1: Local Ollama Engine',
            what: 'Runs on dedicated local hardware at zero API credit cost.',
            why: 'Fast, private, and completely free for routine prompts.'
        },
        'TIER 2': {
            title: 'Tier 2: Harvested Cloud Clusters',
            what: 'Routes through zero-cost cloud inference endpoints.',
            why: 'Great balance of speed and intelligence without consuming paid credits.'
        },
        'TIER 3': {
            title: 'Tier 3: OpenRouter Elite Models',
            what: 'Connects to flagship frontier models using your metered credit balance.',
            why: 'Maximum reasoning power for mission-critical blueprints and complex builds.'
        },
        'STAGE 1': {
            title: 'Stage 1: Project Blueprint (PRD)',
            what: 'Switches the War Room to planning and strategy mode.',
            why: 'Defines what you are building, who it is for, and the exact steps before creating assets.'
        },
        'STAGE 2': {
            title: 'Stage 2: Deliverable Build',
            what: 'Switches the War Room to full asset and code generation mode.',
            why: 'Produces the actual working page, script, or campaign asset from your blueprint.'
        },
        'RUN SOLO': {
            title: 'Run Single Specialist Director',
            what: 'Runs only that specific AI specialist instead of the entire 4-step board.',
            why: 'Faster and uses fewer credits when you only need one quick review or tweak.'
        },
        'RUN ARTIFACT BUILD': {
            title: 'Build Full Project Deliverable',
            what: 'Runs your selected AI Directors in sequence to produce the complete asset.',
            why: 'Combines strategy, writing, refinement, and quality check into one finished output.'
        },
        'INITIATE DIR': {
            title: 'Assign Lead Director',
            what: 'Wakes up the specialist Director best suited for your active project.',
            why: 'Ensures the right persona (Creative, Strategy, or Technical) leads the task.'
        },
        'AUTHORIZED': {
            title: 'Execution Gate Status',
            what: 'Confirms your workspace is authorized and has sufficient credits/storage to run.',
            why: 'Prevents half-finished runs or unexpected account limits.'
        },
        '+ NEW PROJECT': {
            title: 'Create New Private Project',
            what: 'Creates a brand-new, isolated project workspace with organized subfolders.',
            why: 'Keeps all files, plans, and clips for each venture separated and easy to find.'
        },
        'VIEW PILLARS': {
            title: 'Inspect Project Structure',
            what: 'Opens the internal folders, pillars, and automated helpers attached to this project.',
            why: 'Shows you every asset created inside the project at a glance.'
        },
        'ALL': {
            title: 'Show All Records',
            what: 'Clears active filters and displays every item in the current list or roster.',
            why: 'Gives you a complete, unfiltered view at a glance.'
        },
        'ACTIVE': {
            title: 'Filter Active Items',
            what: 'Shows only items currently active or in progress.',
            why: 'Keeps your view focused on live work.'
        },
        'ARCHIVED': {
            title: 'Filter Archived Items',
            what: 'Shows completed or paused items stored safely out of the way.',
            why: 'Declutters your main screen without permanently deleting past work.'
        },
        'DISCOVER': {
            title: 'Scan Live Bounty Campaigns',
            what: 'Searches supported clipping platforms for open, funded campaigns.',
            why: 'Shows payout rates ($ per 1,000 views) and rules before you start clipping.'
        },
        'FIND HOOKS': {
            title: 'AI Viral Hook Finder',
            what: 'Scans a long video or topic to pinpoint the highest-attention 30–60 second moments.',
            why: 'Finds the exact clips most likely to hit minimum view payouts.'
        },
        'EXTRACT VIRAL HOOKS': {
            title: 'AI Viral Hook Extractor',
            what: 'Analyzes the source video transcript to pinpoint high-retention 30–60 second short-form hooks.',
            why: 'Identifies the strongest moments most likely to generate views and campaign payouts.'
        },
        'AUTO-EXECUTE': {
            title: 'Automated Clipping Pipeline',
            what: 'Runs the end-to-end clipping workflow (hook detection, vertical crop, and captions).',
            why: 'Turns raw source video into ready-to-upload Shorts with minimal manual editing.'
        },
        'CLEAR LOGS': {
            title: 'Clear Activity Log',
            what: 'Resets the on-screen status log for your current campaign run.',
            why: 'Makes it easy to spot fresh status updates on your next run.'
        },
        'APPROVE': {
            title: 'Approve Deliverable',
            what: 'Marks this generated item as approved and ready for publishing or export.',
            why: 'Moves verified work forward in your pipeline.'
        },
        'REJECT': {
            title: 'Request Revision',
            what: 'Flags the item as needing changes so it is not published prematurely.',
            why: 'Keeps quality control tight before anything goes live.'
        },
        'AUDIT POOL': {
            title: 'Audit Provider Key Pool',
            what: 'Tests live API key latency, rate-limit headroom, and automatic failover status for this provider.',
            why: 'Ensures uninterrupted inference and instant rollover if a single API key hits its quota.'
        },

        // --- 04 TASK BOARD ---
        '+ ADD TASK': {
            title: 'Add New Action Task',
            what: 'Places a new task card onto Floor 01 (Capture) of your Kanban board.',
            why: 'Lets you record a concrete next step so nothing is forgotten while building.'
        },
        'SIGN OFF': {
            title: 'Human Gate Sign-Off',
            what: 'Approves a pending task on Floor 03 so it can move forward to completion.',
            why: 'Keeps you in final control—nothing goes live without your explicit approval.'
        },
        'MOVE TO': {
            title: 'Move Task Floor',
            what: 'Advances or returns this task card to the selected workflow stage.',
            why: 'Updates your live progress tracker cleanly in one click.'
        },

        // --- 05 CALENDAR ---
        'SYNC REGISTRY': {
            title: 'Sync Model & Schedule Registry',
            what: 'Refreshes the list of available AI engines and verifies scheduled background tasks.',
            why: 'Ensures your automated routines run on the latest healthy AI endpoints.'
        },
        'RUN NOW': {
            title: 'Trigger Scheduled Routine Immediately',
            what: 'Runs this automated background task right now instead of waiting for its next timer.',
            why: 'Useful when you want immediate results or want to test that a routine works properly.'
        },
        'PAUSE': {
            title: 'Pause Automated Routine',
            what: 'Temporarily stops this scheduled routine from running automatically until you resume it.',
            why: 'Gives you full control to halt background activity anytime without deleting your setup.'
        },
        'RESUME': {
            title: 'Resume Automated Routine',
            what: 'Re-enables this paused background routine so it runs on its normal schedule again.',
            why: 'Restarts hands-free automation once you are ready.'
        },

        // --- 06 LAUNCH-PAD ---
        'DRY RUN': {
            title: 'Safe Preview / Dry Run Check',
            what: 'Simulates your launch or SEO update and shows what will happen without changing your live site.',
            why: 'Lets non-technical operators verify everything is safe before publishing publicly.'
        },
        'LIVE DEPLOY': {
            title: 'Publish Live Update',
            what: 'Pushes your verified pages, checkout links, and SEO tags to your live domain.',
            why: 'Makes your offer and payment links immediately accessible to customers.'
        },
        'TEST CHECKOUT': {
            title: 'Verify Payment Checkout Link',
            what: 'Opens a test checkout session to confirm your PayFast or payment gateway responds cleanly.',
            why: 'Prevents broken payment buttons before you send traffic to your page.'
        },

        // --- 07 CEO ENGINE ---
        'DISPATCH DIRECTIVE': {
            title: 'Send Founder Directive to Project CEO',
            what: 'Assigns a high-priority instruction directly to the AI Project CEO managing your selected venture.',
            why: 'Turns an executive goal into tracked deliverables without micromanaging individual steps.'
        },
        'OVERRIDE': {
            title: 'Founder Priority Override',
            what: 'Instructs the Project CEO to pause routine tasks and execute your instruction immediately.',
            why: 'Guarantees your direct command always takes top priority.'
        },

        // --- 08 PALETTES ---
        'APPLY SUITE': {
            title: 'Apply Visual Color Suite',
            what: 'Applies this curated color and metallic gradient theme to your active project preview.',
            why: 'Gives your pages a cohesive, high-finance look without needing graphic design skills.'
        },
        'SAVE PALETTE': {
            title: 'Save Custom Brand Colors',
            what: 'Locks your chosen primary, accent, and background colors into your project settings.',
            why: 'Keeps your brand identity consistent across every page and asset you generate.'
        },

        // --- 09 PREVIEWS ---
        'DESKTOP': {
            title: 'Desktop Screen Preview (1920px)',
            what: 'Displays your generated page at full widescreen desktop size.',
            why: 'Lets you check layout spacing and readability on a computer monitor.'
        },
        'TABLET': {
            title: 'Tablet Screen Preview (768px)',
            what: 'Resizes the preview window to standard iPad/tablet width.',
            why: 'Confirms buttons and text stack cleanly on medium-sized screens.'
        },
        'MOBILE': {
            title: 'Mobile Phone Preview (375px)',
            what: 'Resizes the preview window to smartphone width.',
            why: 'Verifies that visitors on phones can read and tap everything easily.'
        },
        'ACCEPT & STAGE': {
            title: 'Accept & Lock Clean Build',
            what: 'Marks this previewed page or asset as approved and ready for live deployment.',
            why: 'Saves a verified snapshot so accidental edits never overwrite a working build.'
        },
        'RED-LINE': {
            title: 'Request Visual Changes (Red-Line)',
            what: 'Opens revision notes so you can tell the AI exactly what to adjust on this preview.',
            why: 'Lets you refine colors, wording, or layout in plain English without touching code.'
        },

        // --- 10 TOKENS ---
        'REFRESH BALANCE': {
            title: 'Refresh AI Credit & Usage Telemetry',
            what: 'Polls live usage counters across free-tier engines and your Elite Pro credit balance.',
            why: 'Shows exact remaining credits so you never run into surprise limits.'
        },
        'SAVE GUARDRAILS': {
            title: 'Save Cost Protection Guardrails',
            what: 'Locks your routing rules so routine tasks stay on free/included engines automatically.',
            why: 'Protects your budget by reserving paid credits only for heavy reasoning tasks.'
        },

        // --- 11 CAMPAIGNS ---
        'LAUNCH CAMPAIGN': {
            title: 'Start Automated Campaign Run',
            what: 'Activates your configured campaign pipeline using the selected source material and schedule.',
            why: 'Automates repetitive outreach or short-form content production hands-free.'
        },
        'STOP CAMPAIGN': {
            title: 'Halt Active Campaign',
            what: 'Cleanly stops the currently running campaign batch after finishing its current step.',
            why: 'Gives you an instant off-switch whenever you want to adjust targeting or copy.'
        },

        // --- 12 REVIEW ---
        'HARVEST PURE NUGGET': {
            title: 'Extract Clean Knowledge Summary',
            what: 'Strips out fluff from a pasted video link, transcript, or article and saves only the core facts.',
            why: 'Turns hours of raw research into a crisp, readable brief in seconds.'
        },
        'PUSH TO DOCS': {
            title: 'Save Summary to 13 Docs Library',
            what: 'Files your distilled research brief permanently into your searchable 13 DOCS vault.',
            why: 'Builds an organized knowledge base your AI Directors can reference later.'
        },

        // --- 13 DOCS ---
        'NEW DOC': {
            title: 'Create New Document',
            what: 'Opens a clean Markdown document inside your permanent knowledge vault.',
            why: 'Lets you store standard operating procedures, notes, or playbooks in one place.'
        },
        'SAVE DOC': {
            title: 'Save Document Changes',
            what: 'Writes your latest edits safely to disk inside your 13 DOCS vault.',
            why: 'Ensures your updated notes and playbooks are preserved permanently.'
        },
        'DELETE DOC': {
            title: 'Delete Document',
            what: 'Removes the selected document from your 13 DOCS vault.',
            why: 'Keeps your library tidy by clearing out outdated drafts.'
        },

        // --- 14 PIPE-LINE ---
        'ADD KEY': {
            title: 'Add API Provider Key to Pool',
            what: 'Adds an additional API key into the rotation pool for this AI provider.',
            why: 'Increases speed and prevents rate-limit pauses by rotating across multiple keys.'
        },
        'TEST VOICE': {
            title: 'Preview Agent Voice Profile',
            what: 'Plays a short audio sample using the selected voice settings.',
            why: 'Lets you verify tone and clarity before using voice briefings or audio outputs.'
        },
        'MANAGE & INJECT KEYS': {
            title: '14 Pipe-Line // Add or Rotate Provider API Keys',
            what: 'Opens the secure key vault modal for this AI provider so you can paste new API keys, replace expired keys, or remove old ones.',
            why: 'Allows non-technical users on BYO plans to add provider keys safely without touching `.env` files or server code.'
        },
        'PROVIDER INSTANCE CARDS': {
            title: '14 Pipe-Line // Live Provider Key Pool View',
            what: 'Displays every connected AI provider card (NVIDIA NIM, Google Gemini, OpenRouter, ElevenLabs), its response latency, and each pooled key slot.',
            why: 'Shows at a glance which AI engines are active, how many total calls remain, and whether every key slot is valid.'
        },
        'ROLLOVER & FAILOVER PLAN': {
            title: '14 Pipe-Line // Automatic Key Rotation & Failover',
            what: 'Switches the view to your automatic rate-limit rollover rules—when Key #1 hits its per-minute limit, traffic shifts instantly to Key #2.',
            why: 'Prevents "rate limit exceeded" errors during busy runs so your work never stalls mid-task.'
        },
        '16-DIRECTOR VOICE MATRIX': {
            title: '14 Pipe-Line // Specialist AI Voice Profiles',
            what: 'Opens the voice calibration matrix mapping distinct ElevenLabs voice tones to your 16 specialist AI Directors.',
            why: 'Lets you customize and test how each AI Director sounds during spoken executive briefings.'
        },
        '[CLEAR]': {
            title: '14 Pipe-Line // Clear Key Pool Audit Trace',
            what: 'Clears the on-screen log messages inside the right-hand Key Pool & Audit Trace panel without changing any saved API keys.',
            why: 'Gives you a clean trace log before running a fresh pool audit.'
        }
    };

    const CLIENT_ENGINE_LABELS = {
        'TIER 1: OLLAMA (LOCAL)': 'STANDARD ENGINE // INCLUDED (FREE)',
        'TIER 2: HARVESTED CLUSTERS (FREE)': 'FAST CLOUD ENGINE // INCLUDED (FREE)',
        'TIER 3: OPENROUTER (ELITE)': 'ELITE PRO ENGINE // USES CREDITS',
        'TIER 4: KAGGLE T4 (CLOUD COMPUTE)': 'HEAVY MEDIA COMPUTE // STANDBY'
    };

    function getActiveTabPrefix() {
        const activeBtn = Array.from(document.querySelectorAll('button')).find((b) => {
            const txt = (b.textContent || '').trim();
            if (!/^\d{2}\s+/.test(txt)) return false;
            const style = window.getComputedStyle(b);
            return style.borderBottomColor === 'rgb(255, 184, 0)' || style.color === 'rgb(255, 184, 0)' || b.className.includes('active');
        });
        return activeBtn ? (activeBtn.textContent || '').trim().slice(0, 2) : '01';
    }

    function getNearestContextHeading(el) {
        let cur = el.parentElement;
        for (let depth = 0; cur && depth < 5; depth++) {
            const heading = cur.querySelector('h1, h2, h3, h4, .section-title, .card-title');
            if (heading) {
                const txt = (heading.textContent || '').replace(/\?/g, '').replace(/\s+/g, ' ').trim();
                if (txt && txt.length <= 65) return txt;
            }
            cur = cur.parentElement;
        }
        return '';
    }

    function describeFormControl(el) {
        const tag = el.tagName.toLowerCase();
        const type = (el.type || '').toLowerCase();
        const placeholder = (el.placeholder || '').trim();
        const name = (el.name || el.id || '').trim();
        const aria = (el.getAttribute('aria-label') || el.title || '').trim();
        const parentText = (el.closest('label') ? el.closest('label').textContent : '').trim();
        const prevSiblingText = (el.previousElementSibling && el.previousElementSibling.textContent)
            ? el.previousElementSibling.textContent.replace(/\?/g, '').replace(/\s+/g, ' ').trim()
            : '';
        const sectionHeading = getNearestContextHeading(el);
        const rawHint = (aria || placeholder || parentText || prevSiblingText || name || sectionHeading || 'Workspace Setting')
            .replace(/\?/g, '').replace(/\s+/g, ' ').slice(0, 75);

        if (type === 'checkbox' || type === 'radio') {
            return {
                title: 'Setting Switch: ' + rawHint,
                what: `Click to turn "${rawHint}" ON or OFF. Nothing runs automatically until you click an action button.`,
                why: 'Lets you safely choose which options apply to this step before executing.'
            };
        }
        if (tag === 'select') {
            const firstOpt = el.options && el.options[0] ? el.options[0].text.trim() : '';
            return {
                title: 'Selection Menu: ' + rawHint,
                what: `Click to open a list of choices${firstOpt ? ` (currently set to "${firstOpt}")` : ''}. Selecting an option only updates your choice—it does not spend credits.`,
                why: 'Tells the system which project, AI engine, or mode you want to work with.'
            };
        }
        if (tag === 'textarea') {
            return {
                title: sectionHeading ? `Text Area: ${sectionHeading}` : 'Instruction & Notes Box',
                what: placeholder
                    ? `Type or paste your text here (${placeholder}). Plain everyday English works best.`
                    : 'Type or paste your goal, notes, or instructions here in plain everyday English.',
                why: 'Your AI Chief reads this box to understand exactly what you want created or updated.'
            };
        }
        if (type === 'url' || /url|link|youtube|http/i.test(rawHint)) {
            return {
                title: 'Web Link Input: ' + rawHint,
                what: 'Copy and paste a complete web address (starting with https://) into this box.',
                why: 'Points the station directly to the exact page or video you want analyzed.'
            };
        }
        if (type === 'number') {
            return {
                title: 'Numeric Value: ' + rawHint,
                what: `Type a number here${el.min || el.max ? ` (allowed range: ${el.min || '0'} to ${el.max || 'any'})` : ''}.`,
                why: 'Controls exact counts, durations, or thresholds for this station.'
            };
        }
        return {
            title: 'Text Field: ' + rawHint,
            what: placeholder
                ? `Type the requested detail here: "${placeholder}".`
                : `Enter the name, keyword, or value for "${rawHint}"${sectionHeading ? ` inside ${sectionHeading}` : ''}.`,
            why: 'Supplies the exact label or search term needed before you click the next action button.'
        };
    }

    function describeGenericButton(btn) {
        const tabCode = getActiveTabPrefix();
        const tabInfo = TAB_OVERVIEW_DICTIONARY[tabCode];
        const stationName = tabInfo ? tabInfo.title.split('//')[0].trim() : 'Current Station';
        const sectionHeading = getNearestContextHeading(btn);
        const clone = btn.cloneNode(true);
        clone.querySelectorAll('.mcnc-q-badge, .mcnc-tab-info-badge').forEach((n) => n.remove());
        const rawLabel = (clone.textContent || btn.getAttribute('aria-label') || btn.title || '').replace(/\s+/g, ' ').trim();
        const btnTitle = (btn.title || '').trim();
        const label = rawLabel || 'Station Action';

        // Smart verb-based clinical explanation so no button ever sounds vague
        let clinicalWhat = btnTitle ? `${btnTitle}.` : '';
        if (!clinicalWhat) {
            if (/^SAVE|^APPLY|^UPDATE|^SET/i.test(label)) {
                clinicalWhat = `Saves your current "${label.replace(/^(SAVE|APPLY|UPDATE|SET)\s*/i, '') || sectionHeading || 'settings'}" changes in ${stationName}.`;
            } else if (/^LOAD|^OPEN|^VIEW|^INSPECT|^SHOW/i.test(label)) {
                clinicalWhat = `Opens and displays "${label.replace(/^(LOAD|OPEN|VIEW|INSPECT|SHOW)\s*/i, '') || sectionHeading || 'this item'}" on screen without changing any data.`;
            } else if (/^RUN|^EXECUTE|^START|^GENERATE|^BUILD|^LAUNCH/i.test(label)) {
                clinicalWhat = `Starts the "${label}" process inside ${sectionHeading || stationName} using your currently selected inputs.`;
            } else if (/^REFRESH|^SYNC|^SCAN|^CHECK|^TEST/i.test(label)) {
                clinicalWhat = `Checks live status and refreshes "${label.replace(/^(REFRESH|SYNC|SCAN|CHECK|TEST)\s*/i, '') || sectionHeading || 'data'}" on screen.`;
            } else if (/^DELETE|^REMOVE|^CLEAR|^RESET/i.test(label)) {
                clinicalWhat = `Clears or removes "${label.replace(/^(DELETE|REMOVE|CLEAR|RESET)\s*/i, '') || sectionHeading || 'the selected item'}" from your current view.`;
            } else if (/^COPY|^EXPORT|^DOWNLOAD/i.test(label)) {
                clinicalWhat = `Copies or downloads "${label.replace(/^(COPY|EXPORT|DOWNLOAD)\s*/i, '') || 'the output'}" so you can paste or save it outside MCNC.`;
            } else {
                clinicalWhat = `Triggers "${label}"${sectionHeading ? ` inside the ${sectionHeading} panel` : ` in ${stationName}`}.`;
            }
        }

        return {
            title: `${stationName} // ${label}`,
            what: clinicalWhat,
            why: sectionHeading
                ? `Part of your ${sectionHeading} workflow—safe to click whenever your inputs in this box are ready.`
                : (tabInfo ? `${tabInfo.next}` : 'Executes this action cleanly using your current project context.')
        };
    }

    function injectHelpStyles() {
        if (document.getElementById('mcnc-help-styles')) return;
        const s = document.createElement('style');
        s.id = 'mcnc-help-styles';
        s.textContent = `
            .mcnc-tab-info-badge {
                display: inline-flex; align-items: center; justify-content: center;
                width: 14px; height: 14px; min-width: 14px; margin-left: 5px;
                border-radius: 50%; border: 1px solid #DAA520;
                background: rgba(218, 165, 32, 0.16); color: #ffb800;
                font-family: 'JetBrains Mono', 'Consolas', monospace;
                font-size: 9px; font-weight: 800; line-height: 1;
                cursor: pointer; vertical-align: middle;
                transition: all 0.15s ease;
                user-select: none;
            }
            .mcnc-tab-info-badge:hover {
                background: #ffb800; color: #080a0c; transform: scale(1.15);
            }
            .mcnc-q-badge {
                display: inline-flex; align-items: center; justify-content: center;
                width: 14px; height: 14px; min-width: 14px; margin-left: 5px;
                border-radius: 50%; border: 1px solid #DAA520;
                background: rgba(255, 184, 0, 0.16); color: #ffb800;
                font-family: 'JetBrains Mono', 'Consolas', monospace;
                font-size: 9px; font-weight: 800; line-height: 1;
                cursor: pointer; vertical-align: middle;
                transition: all 0.15s ease;
                user-select: none;
            }
            .mcnc-q-badge:hover {
                background: #ffb800; color: #080a0c; transform: scale(1.15);
            }
            #mcnc-q-popover {
                position: fixed; z-index: 2147483647; width: 355px; padding: 15px 16px;
                background: linear-gradient(180deg, rgba(20, 23, 28, 0.99) 0%, rgba(10, 12, 16, 0.99) 100%);
                backdrop-filter: blur(14px);
                border: 1px solid #DAA520;
                border-top: 3px solid #ffb800;
                border-radius: 6px;
                box-shadow: 0 18px 44px rgba(0,0,0,0.95), 0 0 18px rgba(218, 165, 32, 0.18);
                font-family: 'JetBrains Mono', 'Consolas', monospace;
                display: none;
            }
            .mcnc-q-pop-title {
                color: #ffb800; font-size: 11px; font-weight: 800;
                text-transform: uppercase; letter-spacing: 0.7px; margin-bottom: 10px;
                display: flex; justify-content: space-between; align-items: center; gap: 8px;
                border-bottom: 1px solid #1f242d; padding-bottom: 7px;
            }
            .mcnc-q-pop-row {
                font-size: 11px; color: #E2E8F0; line-height: 1.5; margin-bottom: 9px;
            }
            .mcnc-q-pop-tag {
                color: #DAA520; font-weight: 800; text-transform: uppercase; font-size: 9.5px;
                letter-spacing: 0.5px; display: block; margin-bottom: 2px;
            }
            #mcnc-quickstart-bar {
                position: fixed; bottom: 10px; right: 14px; z-index: 99985;
                background: rgba(13, 15, 18, 0.95);
                border: 1px solid #1f242d; border-left: 3px solid #ffb800;
                border-radius: 5px; padding: 8px 12px;
                font-family: 'JetBrains Mono', 'Consolas', monospace;
                font-size: 10px; color: #C5BD9F;
                display: flex; align-items: center; gap: 10px;
                box-shadow: 0 8px 24px rgba(0,0,0,0.75);
            }
            .mcnc-qs-step { color: #E2E8F0; }
            .mcnc-qs-step b { color: #ffb800; }
        `;
        document.head.appendChild(s);
    }

    // Global capture-phase interceptor: blocks React & native button activation when clicking any (?) badge
    let captureShieldInstalled = false;
    function installHelpCaptureShield() {
        if (captureShieldInstalled) return;
        captureShieldInstalled = true;

        const blockUnderlyingEvent = (e) => {
            const badge = e.target && e.target.closest ? e.target.closest('.mcnc-q-badge, .mcnc-tab-info-badge') : null;
            if (!badge) return;
            e.preventDefault();
            e.stopPropagation();
            if (typeof e.stopImmediatePropagation === 'function') {
                e.stopImmediatePropagation();
            }
            if (e.type === 'click') {
                const payload = badge._mcncHelpPayload;
                if (payload && payload.info) {
                    showHelpPopover(badge, payload.info, !!payload.isTabOverview);
                } else if (typeof badge._mcncGetInfo === 'function') {
                    showHelpPopover(badge, badge._mcncGetInfo(), !!badge._mcncIsTabOverview);
                }
            }
        };

        ['pointerdown', 'mousedown', 'mouseup', 'touchstart', 'click'].forEach((evtName) => {
            document.addEventListener(evtName, blockUnderlyingEvent, true);
        });

        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                const pop = document.getElementById('mcnc-q-popover');
                if (pop) pop.style.display = 'none';
            }
        }, true);
    }

    function createQBadge(getInfoFn) {
        const q = document.createElement('span');
        q.className = 'mcnc-q-badge';
        q.textContent = '?';
        q.setAttribute('role', 'button');
        q.setAttribute('tabindex', '-1');
        q.title = 'Click for Goldenrod tactical guide';
        q._mcncGetInfo = getInfoFn;
        q._mcncIsTabOverview = false;
        return q;
    }

    function createTabInfoBadge(tabCode) {
        const info = TAB_OVERVIEW_DICTIONARY[tabCode];
        if (!info) return null;
        const badge = document.createElement('span');
        badge.className = 'mcnc-tab-info-badge';
        badge.textContent = '?';
        badge.setAttribute('role', 'button');
        badge.setAttribute('tabindex', '-1');
        badge.title = 'Click for overview of what this tab does';
        badge._mcncHelpPayload = { isTabOverview: true, info };
        return badge;
    }

    function showHelpPopover(anchorEl, info, isTabOverview) {
        let pop = document.getElementById('mcnc-q-popover');
        if (!pop) {
            pop = document.createElement('div');
            pop.id = 'mcnc-q-popover';
            document.body.appendChild(pop);
            document.addEventListener('pointerdown', (e) => {
                if (!pop.contains(e.target) && !(e.target.closest && e.target.closest('.mcnc-q-badge, .mcnc-tab-info-badge'))) {
                    pop.style.display = 'none';
                }
            }, true);
        }
        pop.style.borderColor = '#DAA520';
        pop.style.borderTopColor = '#ffb800';

        const calmReassuranceHtml = `
            <div style="margin-top:9px;padding-top:7px;border-top:1px dashed #262c38;font-size:10px;color:#94A3B8;line-height:1.4;">
                New to AI? Take your time—pause here anytime and click <strong style="color:#FFE082;">ACCOUNT // SUPPORT</strong> at the top if anything feels unclear.
            </div>
        `;
        if (isTabOverview) {
            pop.innerHTML = `
                <div class="mcnc-q-pop-title">
                    <span>${info.title}</span>
                    <span id="mcnc-q-pop-close" style="cursor:pointer;color:#94A3B8;padding:0 4px;">[X]</span>
                </div>
                <div class="mcnc-q-pop-row"><span class="mcnc-q-pop-tag">What This Station Is</span>${info.what}</div>
                <div class="mcnc-q-pop-row"><span class="mcnc-q-pop-tag">When To Use It</span>${info.when}</div>
                <div class="mcnc-q-pop-row" style="margin-bottom:0;"><span class="mcnc-q-pop-tag" style="color:#10b981;">Recommended Next Step</span>${info.next}</div>
                ${calmReassuranceHtml}
            `;
        } else {
            pop.innerHTML = `
                <div class="mcnc-q-pop-title">
                    <span>${info.title}</span>
                    <span id="mcnc-q-pop-close" style="cursor:pointer;color:#94A3B8;padding:0 4px;">[X]</span>
                </div>
                <div class="mcnc-q-pop-row"><span class="mcnc-q-pop-tag">What It Does</span>${info.what}</div>
                <div class="mcnc-q-pop-row" style="margin-bottom:0;"><span class="mcnc-q-pop-tag" style="color:#10b981;">Why &amp; When To Use</span>${info.why}</div>
                ${calmReassuranceHtml}
            `;
        }

        const closeBtn = document.getElementById('mcnc-q-pop-close');
        if (closeBtn) {
            closeBtn.addEventListener('click', () => {
                pop.style.display = 'none';
            });
        }

        pop.style.display = 'block';
        const rect = anchorEl.getBoundingClientRect();
        const popHeight = pop.offsetHeight || 195;
        const left = Math.min(window.innerWidth - 372, Math.max(12, rect.left));
        const top = (rect.bottom + popHeight + 14 > window.innerHeight)
            ? Math.max(12, rect.top - popHeight - 8)
            : (rect.bottom + 8);
        pop.style.left = left + 'px';
        pop.style.top = top + 'px';
    }

    function applyContextualHelpAndClientLabels(user) {
        injectHelpStyles();
        installHelpCaptureShield();
        const activeTenant = getTargetTenant();
        const isClientView = (user && (user.role !== 'EXEC_ADMIN' || activeTenant !== 'Mike'));

        // 1. Attach Goldenrod [?] badges to Top Navigation Tabs & ALL Action Buttons
        document.querySelectorAll('button, [role="button"]').forEach((btn) => {
            if (btn.classList.contains('mcnc-q-badge') || btn.classList.contains('mcnc-tab-info-badge')) return;
            if ((btn.textContent || '').includes('?')) { btn.dataset.mcncHelpBound = '1'; return; }
            if (btn.querySelector('.mcnc-tab-info-badge, .mcnc-q-badge') || (btn.textContent || '').includes('?')) { btn.dataset.mcncHelpBound = '1'; return; }
            if (btn.dataset.mcncHelpBound) return;
            if (btn.closest('#mcnc-floating-hud') || btn.closest('#mcnc-login-overlay') || btn.closest('#mcnc-usage-drawer') || btn.closest('#mcnc-invite-modal') || btn.closest('#mcnc-pwd-modal') || btn.closest('#mcnc-q-popover')) return;
            if (btn.offsetParent === null) return;

            const rawText = (btn.textContent || '').trim().toUpperCase();
            const ariaOrTitle = (btn.getAttribute('aria-label') || btn.title || '').trim().toUpperCase();
            const searchKey = rawText || ariaOrTitle;
            if (!searchKey) return;

            btn.dataset.mcncHelpBound = '1';

            const tabMatch = rawText.match(/^(\d{2})\s+/);
            if (tabMatch) {
                const infoBadge = createTabInfoBadge(tabMatch[1]);
                if (infoBadge) btn.appendChild(infoBadge);
                return;
            }

            const matchedKey = Object.keys(HELP_DICTIONARY).find((k) => searchKey === k || searchKey.includes(k));
            const q = createQBadge(() => matchedKey ? HELP_DICTIONARY[matchedKey] : describeGenericButton(btn));
            btn.appendChild(q);
        });

        // 2. Attach Goldenrod [?] micro-help badges to ALL visible form inputs, textareas, dropdowns & checkboxes
        document.querySelectorAll('input, textarea, select').forEach((field) => {
            if (field.dataset.mcncHelpBound) return;
            if (field.type === 'hidden' || field.type === 'file') return;
            if (field.closest('#mcnc-floating-hud') || field.closest('#mcnc-login-overlay') || field.closest('#mcnc-usage-drawer') || field.closest('#mcnc-invite-modal') || field.closest('#mcnc-pwd-modal') || field.closest('#mcnc-q-popover')) return;
            if (field.offsetParent === null) return;

            field.dataset.mcncHelpBound = '1';
            const q = createQBadge(() => describeFormControl(field));
            const labelParent = field.closest('label');
            if (labelParent) {
                labelParent.appendChild(q);
            } else if (field.parentElement) {
                field.insertAdjacentElement('afterend', q);
            }
        });

        // 3. Plain-English Engine Labels & Quick-Start Guide Bar for Collaborators
        if (isClientView) {
            document.querySelectorAll('button, div, span').forEach((el) => {
                if (el.children.length === 0) {
                    const txt = (el.textContent || '').trim().toUpperCase();
                    if (CLIENT_ENGINE_LABELS[txt]) {
                        el.textContent = CLIENT_ENGINE_LABELS[txt];
                    }
                }
            });

            if (!sessionStorage.getItem('mcnc_hide_qs') && !document.getElementById('mcnc-quickstart-bar')) {
                const bar = document.createElement('div');
                bar.id = 'mcnc-quickstart-bar';
                bar.innerHTML = `
                    <span class="mcnc-qs-step">Click any <b style="color:#ffb800;">[?]</b> next to a tab, button, or box for instant help</span>
                    <button type="button" id="mcnc-qs-close" class="mcnc-hud-btn" style="padding:2px 6px;">HIDE</button>
                `;
                document.body.appendChild(bar);
                document.getElementById('mcnc-qs-close').addEventListener('click', () => {
                    sessionStorage.setItem('mcnc_hide_qs', '1');
                    bar.remove();
                });
            }
        }
    }

    const COLLABORATOR_ALLOWED_TABS = ['01 EXEC', '02 WAR ROOM', '03 PROJECTS', '04 TASK BOARD', '05 CALENDAR', '06 LAUNCH-PAD', '11 CAMPAIGNS', '12 REVIEW'];

    function getToken() {
        return sessionStorage.getItem(TOKEN_KEY) || '';
    }

    function getUser() {
        try {
            return JSON.parse(sessionStorage.getItem(USER_KEY) || 'null');
        } catch (_) {
            return null;
        }
    }

    function getTargetTenant() {
        const user = getUser();
        if (!user) return '';
        if (user.role !== 'EXEC_ADMIN') return user.tenantId;
        return sessionStorage.getItem(TARGET_TENANT_KEY) || user.tenantId;
    }

    function clearSession() {
        sessionStorage.removeItem(TOKEN_KEY);
        sessionStorage.removeItem(USER_KEY);
        sessionStorage.removeItem(TARGET_TENANT_KEY);
    }

    // Intercept all /api/ fetch calls to inject Bearer token & X-Target-Tenant
    // IMPORTANT: /api/owner-hq/* ALWAYS uses master user.tenantId so switching VIEW to a client never triggers FORBIDDEN
    const originalFetch = window.fetch.bind(window);
    window.fetch = function (input, init) {
        const url = typeof input === 'string' ? input : (input && input.url) || '';
        const token = getToken();
        if (token && url.includes('/api/')) {
            const nextInit = Object.assign({}, init);
            const headers = new Headers(nextInit.headers || (typeof input !== 'string' && input.headers) || {});
            headers.set('Authorization', 'Bearer ' + token);
            const user = getUser();
            const targetTenant = url.includes('/api/owner-hq/')
                ? ((user && user.tenantId) || 'Mike')
                : getTargetTenant();
            if (targetTenant) {
                headers.set('X-Target-Tenant', targetTenant);
            }
            nextInit.headers = headers;
            return originalFetch(input, nextInit);
        }
        return originalFetch(input, init);
    };

    function injectStyles() {
        if (document.getElementById('mcnc-auth-styles')) return;
        const style = document.createElement('style');
        style.id = 'mcnc-auth-styles';
        style.textContent = `
            #mcnc-login-overlay {
                position: fixed; inset: 0; z-index: 99999;
                background: #080a0c;
                display: flex; align-items: center; justify-content: center;
                font-family: 'JetBrains Mono', 'Consolas', monospace;
            }
            .mcnc-auth-card {
                width: 100%; max-width: 390px; padding: 28px;
                background: rgba(13, 15, 18, 0.96);
                backdrop-filter: blur(12px);
                border: 1px solid #1f242d;
                border-radius: 6px;
                box-shadow: 0 20px 50px rgba(0,0,0,0.9);
            }
            .mcnc-login-avatar-wrap {
                display: flex; flex-direction: column; align-items: center;
                margin-bottom: 16px;
            }
            .mcnc-login-avatar-ring {
                width: 66px; height: 66px; border-radius: 50%;
                border: 2px solid #DAA520;
                background: linear-gradient(135deg, #271b0b 0%, #0d1016 100%);
                box-shadow: 0 0 18px rgba(218, 165, 32, 0.25);
                display: flex; align-items: center; justify-content: center;
                overflow: hidden; color: #ffb800;
                font-size: 20px; font-weight: 900; letter-spacing: 1px;
            }
            .mcnc-login-avatar-ring img {
                width: 100%; height: 100%; object-fit: cover; display: block;
            }
            .mcnc-auth-title {
                color: #ffb800; font-size: 13px; font-weight: 700;
                letter-spacing: 1.2px; margin-bottom: 6px; text-transform: uppercase;
            }
            .mcnc-auth-sub {
                color: #94A3B8; font-size: 11px; margin-bottom: 20px;
            }
            .mcnc-auth-label {
                display: block; color: #C5BD9F; font-size: 11px;
                margin-bottom: 6px; text-transform: uppercase; letter-spacing: 0.6px;
            }
            .mcnc-auth-input {
                width: 100%; box-sizing: border-box; padding: 10px 12px;
                margin-bottom: 14px; background: #080a0c; color: #E2E8F0;
                border: 1px solid #1f242d; border-radius: 4px;
                font-family: inherit; font-size: 12px; outline: none;
            }
            .mcnc-auth-input:focus { border-color: #DAA520; }
            .mcnc-auth-btn {
                width: 100%; padding: 10px; background: #ffb800; color: #080a0c;
                border: none; border-radius: 4px; font-family: inherit;
                font-size: 12px; font-weight: 800; letter-spacing: 1px;
                cursor: pointer; text-transform: uppercase;
            }
            .mcnc-auth-btn:hover { background: #DAA520; }
            .mcnc-auth-err {
                color: #ef4444; font-size: 11px; margin-top: 10px; min-height: 15px;
            }
            #mcnc-floating-hud {
                position: fixed; top: 8px; right: 360px; z-index: 99990;
                display: flex; align-items: center; gap: 6px;
                font-family: 'JetBrains Mono', 'Consolas', monospace;
            }
            .mcnc-hud-badge {
                padding: 4px 8px; border-radius: 3px; font-size: 10px;
                font-weight: 700; letter-spacing: 0.6px; text-transform: uppercase;
                background: #14171c; color: #C5BD9F; border: 1px solid #1f242d;
            }
            .mcnc-hud-badge.admin-override {
                background: rgba(56, 189, 248, 0.14);
                color: #38bdf8; border-color: #38bdf8;
            }
            .mcnc-hud-select, .mcnc-hud-btn {
                background: #14171c; color: #C5BD9F; border: 1px solid #1f242d;
                border-radius: 3px; padding: 4px 8px; font-family: inherit;
                font-size: 10px; font-weight: 700; cursor: pointer; text-transform: uppercase;
            }
            .mcnc-hud-select:focus, .mcnc-hud-btn:hover {
                border-color: #ffb800; color: #ffb800;
            }
            #mcnc-pwd-modal {
                position: fixed; inset: 0; z-index: 99998;
                background: rgba(8, 10, 12, 0.88);
                display: none; align-items: center; justify-content: center;
                font-family: 'JetBrains Mono', 'Consolas', monospace;
            }
            .mcnc-portal-tabs {
                display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px;
                margin-bottom: 14px;
            }
            .mcnc-portal-tab {
                padding: 7px 6px; background: #080a0c; border: 1px solid #1f242d;
                border-radius: 4px; color: #94A3B8; font-family: inherit;
                font-size: 10px; font-weight: 800; cursor: pointer; text-align: center;
                text-transform: uppercase; letter-spacing: 0.4px;
            }
            .mcnc-portal-tab.active {
                background: rgba(218, 165, 32, 0.18);
                border-color: #DAA520; color: #FFE082;
            }
        `;
        document.head.appendChild(style);
    }

    // Loads user's avatar STRICTLY inside the login popup (never rendered anywhere in the dashboard)
    async function refreshLoginPopupAvatar(username) {
        const ring = document.getElementById('mcnc-login-avatar-ring');
        if (!ring) return;
        const cleanUser = String(username || '').trim();
        ring.innerHTML = escHtml(getMonogram(cleanUser));
        if (!cleanUser) return;
        try {
            const res = await originalFetch(API_BASE + '/api/support/login-avatar?username=' + encodeURIComponent(cleanUser));
            const data = await res.json();
            if (res.ok && data.success && data.hasAvatar && data.avatarUrl) {
                ring.innerHTML = `<img src="${escHtml(data.avatarUrl)}" alt="${escHtml(cleanUser)}" />`;
            }
        } catch (_) {}
    }

    function renderLoginOverlay(errorMsg = '') {
        let overlay = document.getElementById('mcnc-login-overlay');
        const rememberedUser = localStorage.getItem(LAST_LOGIN_USER_KEY) || '';
        if (!overlay) {
            overlay = document.createElement('div');
            overlay.id = 'mcnc-login-overlay';
            overlay.innerHTML = `
                <div class="mcnc-auth-card">
                    <div class="mcnc-login-avatar-wrap">
                        <div id="mcnc-login-avatar-ring" class="mcnc-login-avatar-ring">${escHtml(getMonogram(rememberedUser))}</div>
                    </div>
                    <div class="mcnc-auth-title" style="text-align:center;">MCNC // SOVEREIGN ACCESS GATE</div>
                    <div class="mcnc-auth-sub" style="text-align:center;">Authenticate to initialize isolated tenant workspace.</div>

                    <form id="mcnc-login-form" name="mcnc_login" action="#" method="post" autocomplete="on">
                        <label class="mcnc-auth-label" for="mcnc-user-in">Operator Username</label>
                        <input id="mcnc-user-in" name="username" class="mcnc-auth-input" type="text" autocomplete="username" value="${escHtml(rememberedUser)}" required />
                        <label class="mcnc-auth-label" for="mcnc-pass-in">Access Key / Password</label>
                        <input id="mcnc-pass-in" name="password" class="mcnc-auth-input" type="password" autocomplete="current-password" required />
                        <button type="submit" class="mcnc-auth-btn">AUTHENTICATE</button>
                        <div style="display:flex;justify-content:space-between;align-items:center;margin-top:10px;">
                            <button type="button" id="mcnc-forgot-toggle" style="background:none;border:none;color:#38bdf8;font-family:inherit;font-size:11px;cursor:pointer;padding:0;text-decoration:underline;">
                                FORGOT PASSWORD?
                            </button>
                            <span style="color:#64748b;font-size:10px;">ROBOFORM READY</span>
                        </div>
                        <div id="mcnc-login-err" class="mcnc-auth-err"></div>
                    </form>

                    <form id="mcnc-reset-form" name="mcnc_password_reset" action="#" method="post" autocomplete="on" style="display:none;margin-top:14px;padding-top:14px;border-top:1px solid #1f242d;">
                        <div class="mcnc-auth-title" style="font-size:11px;color:#38bdf8;">EMAIL PASSWORD RECOVERY</div>
                        <label class="mcnc-auth-label" for="mcnc-rec-user">Operator Username</label>
                        <input id="mcnc-rec-user" name="username" class="mcnc-auth-input" type="text" autocomplete="username" placeholder="Mike" required />
                        <label class="mcnc-auth-label" for="mcnc-rec-email">Recovery Email (Optional for Mike)</label>
                        <input id="mcnc-rec-email" name="email" class="mcnc-auth-input" type="email" autocomplete="email" placeholder="mike@rhythmtradingco.com" />
                        <button type="button" id="mcnc-send-code-btn" class="mcnc-hud-btn" style="width:100%;padding:8px;margin-bottom:12px;border-color:#38bdf8;color:#38bdf8;">
                            1. EMAIL 6-DIGIT RECOVERY CODE
                        </button>
                        <label class="mcnc-auth-label" for="mcnc-rec-code">6-Digit Code From Email</label>
                        <input id="mcnc-rec-code" name="one-time-code" class="mcnc-auth-input" type="text" inputmode="numeric" maxlength="6" autocomplete="one-time-code" placeholder="123456" />
                        <label class="mcnc-auth-label" for="mcnc-rec-newpass">New Password (Min 8 Chars)</label>
                        <input id="mcnc-rec-newpass" name="password" class="mcnc-auth-input" type="password" minlength="8" autocomplete="new-password" />
                        <button type="submit" class="mcnc-auth-btn" style="background:#10b981;">2. RESET & SAVE PASSWORD</button>
                        <div id="mcnc-rec-msg" class="mcnc-auth-err"></div>
                    </form>
                </div>
            `;
            document.body.appendChild(overlay);

            const userInput = document.getElementById('mcnc-user-in');
            if (rememberedUser) {
                refreshLoginPopupAvatar(rememberedUser);
            }
            userInput.addEventListener('blur', () => refreshLoginPopupAvatar(userInput.value));
            userInput.addEventListener('change', () => refreshLoginPopupAvatar(userInput.value));

            document.getElementById('mcnc-forgot-toggle').addEventListener('click', () => {
                const rf = document.getElementById('mcnc-reset-form');
                const loginUser = document.getElementById('mcnc-user-in').value.trim();
                if (loginUser) document.getElementById('mcnc-rec-user').value = loginUser;
                rf.style.display = rf.style.display === 'none' ? 'block' : 'none';
            });

            document.getElementById('mcnc-send-code-btn').addEventListener('click', async () => {
                const msgEl = document.getElementById('mcnc-rec-msg');
                msgEl.style.color = '#ef4444';
                msgEl.textContent = '';
                const username = document.getElementById('mcnc-rec-user').value.trim();
                const email = document.getElementById('mcnc-rec-email').value.trim();
                if (!username) {
                    msgEl.textContent = 'Enter your Operator Username first.';
                    return;
                }
                try {
                    const res = await originalFetch(API_BASE + '/api/auth/forgot-password', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ username, email })
                    });
                    const data = await res.json();
                    if (!res.ok || !data.success) {
                        msgEl.textContent = data.error || 'Could not send recovery code.';
                        return;
                    }
                    msgEl.style.color = '#10b981';
                    msgEl.textContent = data.message;
                } catch (err) {
                    msgEl.textContent = 'Server error: ' + err.message;
                }
            });

            document.getElementById('mcnc-reset-form').addEventListener('submit', async (e) => {
                e.preventDefault();
                const msgEl = document.getElementById('mcnc-rec-msg');
                msgEl.style.color = '#ef4444';
                msgEl.textContent = '';
                const username = document.getElementById('mcnc-rec-user').value.trim();
                const code = document.getElementById('mcnc-rec-code').value.trim();
                const newPassword = document.getElementById('mcnc-rec-newpass').value;
                try {
                    const res = await originalFetch(API_BASE + '/api/auth/reset-password', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ username, code, newPassword })
                    });
                    const data = await res.json();
                    if (!res.ok || !data.success) {
                        msgEl.textContent = data.error || 'Password reset failed.';
                        return;
                    }
                    msgEl.style.color = '#10b981';
                    msgEl.textContent = data.message;
                    document.getElementById('mcnc-user-in').value = username;
                    document.getElementById('mcnc-pass-in').value = newPassword;
                    setTimeout(() => {
                        document.getElementById('mcnc-reset-form').style.display = 'none';
                    }, 1200);
                } catch (err) {
                    msgEl.textContent = 'Server error: ' + err.message;
                }
            });

            document.getElementById('mcnc-login-form').addEventListener('submit', async (e) => {
                e.preventDefault();
                const errEl = document.getElementById('mcnc-login-err');
                errEl.textContent = '';
                const username = document.getElementById('mcnc-user-in').value.trim();
                const password = document.getElementById('mcnc-pass-in').value;

                try {
                    const res = await originalFetch(API_BASE + '/api/auth/login', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ username, password })
                    });
                    const data = await res.json();
                    if (!res.ok || !data.success) {
                        errEl.textContent = data.error || 'Authentication denied.';
                        return;
                    }
                    localStorage.setItem(LAST_LOGIN_USER_KEY, data.user.username || username);
                    sessionStorage.setItem(TOKEN_KEY, data.token);
                    sessionStorage.setItem(USER_KEY, JSON.stringify(data.user));
                    sessionStorage.setItem(TARGET_TENANT_KEY, data.user.tenantId);
                    overlay.remove();
                    applyAuthenticatedState(data.user);
                } catch (err) {
                    errEl.textContent = 'Backend unreachable: ' + err.message;
                }
            });
        }
        if (errorMsg) {
            const errEl = document.getElementById('mcnc-login-err');
            if (errEl) errEl.textContent = errorMsg;
        }
    }

    function enforceCollaboratorTabs(user) {
        if (!user || user.role === 'EXEC_ADMIN' || /mikey|mike\s*van/i.test(user.username || '')) return;
        const buttons = document.querySelectorAll('button');
        let campaignsBtn = null;
        buttons.forEach((btn) => {
            const label = (btn.textContent || '').trim().toUpperCase();
            if (/^\d{2}\s+/.test(label)) {
                if (!COLLABORATOR_ALLOWED_TABS.includes(label)) {
                    btn.style.display = 'none';
                } else if (label === '11 CAMPAIGNS') {
                    campaignsBtn = btn;
                }
            }
        });
        if (campaignsBtn && !sessionStorage.getItem('mcnc_collab_routed')) {
            sessionStorage.setItem('mcnc_collab_routed', '1');
            campaignsBtn.click();
        }
    }

    function applyAuthenticatedState(user) {
        installHelpCaptureShield();
        enforceCollaboratorTabs(user);
        setTimeout(() => { enforceCollaboratorTabs(user); applyContextualHelpAndClientLabels(user); }, 400);
        setInterval(() => applyContextualHelpAndClientLabels(user), 900);

        let hud = document.getElementById('mcnc-floating-hud');
        if (!hud) {
            hud = document.createElement('div');
            hud.id = 'mcnc-floating-hud';
            document.body.appendChild(hud);
        }

        const activeTenant = getTargetTenant();
        const isOverride = user.role === 'EXEC_ADMIN' && activeTenant !== user.tenantId;

        let switcherHtml = '';
        if (user.role === 'EXEC_ADMIN') {
            const options = (user.availableTenants || ['Mike', 'Adine', 'Claire'])
                .map((t) => `<option value="${t}" ${t === activeTenant ? 'selected' : ''}>VIEW: ${t.toUpperCase()}</option>`)
                .join('');
            switcherHtml = `<select id="mcnc-tenant-switcher" class="mcnc-hud-select" title="Switch Active Tenant Workspace">${options}</select>`;
        }

        // Note: NO avatar is ever rendered in the dashboard HUD or navigation
        hud.innerHTML = `
            ${user.role === 'EXEC_ADMIN'
                ? `<span id="mcnc-owner-hq-trigger" class="mcnc-hud-badge ${isOverride ? 'admin-override' : ''}" style="cursor:pointer;border-color:#DAA520;color:#FFE082;background:linear-gradient(135deg,#3a2810 0%,#1c1306 100%);font-weight:900;letter-spacing:0.8px;" title="HQ // MIKE — Client Billing, Kill-Switch & Contabo France Cockpit (Alt+H)">${isOverride ? 'HQ // ' + activeTenant.toUpperCase() : 'HQ // MIKE'}</span>`
                : `<span id="mcnc-usage-trigger" class="mcnc-hud-badge" style="cursor:pointer;border-color:#DAA520;color:#FFE082;background:linear-gradient(135deg,#2a1e0c 0%,#14171c 100%);font-weight:800;" title="Click to open your Account, Subscription, Storage & Support Portal">ACCOUNT // ${escHtml(user.username)}</span>`
            }
            ${switcherHtml}
            ${user.role === 'EXEC_ADMIN' ? `<button id="mcnc-invite-open-btn" class="mcnc-hud-btn" type="button" style="border-color:#DAA520;color:#ffb800;">+ INVITE</button>` : ''}<button id="mcnc-pwd-open-btn" class="mcnc-hud-btn" type="button">PASSWORD</button>
            <button id="mcnc-logout-btn" class="mcnc-hud-btn" type="button">LOGOUT</button>
        `;

        const switcher = document.getElementById('mcnc-tenant-switcher');
        if (switcher) {
            switcher.addEventListener('change', (e) => {
                sessionStorage.setItem(TARGET_TENANT_KEY, e.target.value);
                window.dispatchEvent(new CustomEvent('mcnc:tenant-changed', { detail: { tenant: e.target.value } }));
                applyAuthenticatedState(user);
            });
        }

        document.getElementById('mcnc-logout-btn').addEventListener('click', () => {
            clearSession();
            sessionStorage.removeItem('mcnc_collab_routed');
            window.location.reload();
        });

        const invBtn = document.getElementById('mcnc-invite-open-btn');
        if (invBtn) {
            ensureInviteModal();
            invBtn.addEventListener('click', () => {
                document.getElementById('mcnc-invite-modal').style.display = 'flex';
            });
        }
        const ownerHqTrigger = document.getElementById('mcnc-owner-hq-trigger');
        if (ownerHqTrigger) {
            ownerHqTrigger.addEventListener('click', () => {
                window.dispatchEvent(new CustomEvent('mcnc-open-owner-hq'));
            });
        }
        const usageTrigger = document.getElementById('mcnc-usage-trigger');
        if (usageTrigger) {
            usageTrigger.addEventListener('click', () => openClientAccountPortal(user, 'PROFILE'));
        }
        ensurePasswordModal();
        document.getElementById('mcnc-pwd-open-btn').addEventListener('click', () => {
            document.getElementById('mcnc-pwd-modal').style.display = 'flex';
        });
    }

    // 4-Tab Client Back-Office Portal (NO avatar image rendered anywhere in dashboard)
    async function openClientAccountPortal(user, activeTab = 'PROFILE') {
        let drawer = document.getElementById('mcnc-usage-drawer');
        if (!drawer) {
            drawer = document.createElement('div');
            drawer.id = 'mcnc-usage-drawer';
            drawer.style.cssText = 'position:fixed;inset:0;z-index:99998;background:rgba(8,10,12,0.92);backdrop-filter:blur(6px);display:flex;align-items:center;justify-content:center;padding:16px;font-family:"JetBrains Mono",Consolas,monospace;';
            document.body.appendChild(drawer);
        }
        drawer.style.display = 'flex';
        drawer.innerHTML = '<div class="mcnc-auth-card" style="max-width:650px;"><div class="mcnc-auth-title">LOADING CLIENT BACK-OFFICE...</div></div>';

        try {
            const res = await window.fetch(API_BASE + '/api/support/account');
            const data = await res.json();
            if (!res.ok || !data.success) throw new Error(data.error || 'Failed to load account telemetry');
            const u = data.account;
            const tickets = Array.isArray(data.tickets) ? data.tickets : [];
            const catalog = data.catalog || { plans: [], addons: [] };

            const diskPct = Math.min(100, Math.round((u.diskUsedMb / Math.max(1, u.diskQuotaMb)) * 100));
            const diskColor = diskPct >= 95 ? '#ef4444' : (diskPct >= 80 ? '#f59e0b' : '#10b981');
            const renderPct = Math.min(100, Math.round((u.rendersUsed / Math.max(1, u.rendersLimit)) * 100));
            const creditDisplay = '$' + Number(u.creditBalanceUsd || 0).toFixed(2);
            const billingBadgeColor = u.billingStatus === 'PAID' ? '#10b981' : (u.billingStatus === 'OVERDUE' ? '#ef4444' : '#ffb800');
            const nextCycleLabel = u.nextBillingDate
                ? `${u.nextBillingDate} (R${Number(u.monthlyZar || 0).toFixed(0)}/mo)`
                : (u.monthlyZar > 0 ? `R${Number(u.monthlyZar).toFixed(0)}/mo via PayFast` : 'Comp / Active Seat');

            const tzOptions = ['Africa/Johannesburg', 'UTC', 'Europe/London', 'Europe/Paris', 'America/New_York', 'Australia/Sydney']
                .map((tz) => `<option value="${tz}" ${u.timezone === tz ? 'selected' : ''}>${tz}</option>`)
                .join('');

            const tab01Html = `
                <form id="mcnc-profile-form">
                    <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
                        <div>
                            <label class="mcnc-auth-label" for="mcnc-prof-display">Display Name</label>
                            <input id="mcnc-prof-display" class="mcnc-auth-input" type="text" value="${escHtml(u.displayName || u.username)}" placeholder="Your Name" style="margin-bottom:10px;" />
                        </div>
                        <div>
                            <label class="mcnc-auth-label" for="mcnc-prof-biz">Business / Brand Name</label>
                            <input id="mcnc-prof-biz" class="mcnc-auth-input" type="text" value="${escHtml(u.businessName || '')}" placeholder="e.g. Studio / Brand" style="margin-bottom:10px;" />
                        </div>
                    </div>
                    <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
                        <div>
                            <label class="mcnc-auth-label" for="mcnc-prof-email">Contact &amp; Billing Email</label>
                            <input id="mcnc-prof-email" class="mcnc-auth-input" type="email" value="${escHtml(u.contactEmail || u.customerEmail || '')}" placeholder="you@example.com" style="margin-bottom:10px;" />
                        </div>
                        <div>
                            <label class="mcnc-auth-label" for="mcnc-prof-phone">Phone / WhatsApp</label>
                            <input id="mcnc-prof-phone" class="mcnc-auth-input" type="text" value="${escHtml(u.phoneNumber || '')}" placeholder="+27 82 000 0000" style="margin-bottom:10px;" />
                        </div>
                    </div>
                    <label class="mcnc-auth-label" for="mcnc-prof-tz">Timezone</label>
                    <select id="mcnc-prof-tz" class="mcnc-auth-input" style="margin-bottom:10px;">${tzOptions}</select>

                    <div style="display:flex;gap:8px;margin-bottom:12px;">
                        <button id="mcnc-prof-save" type="submit" class="mcnc-auth-btn" style="flex:1;">SAVE PROFILE DETAILS</button>
                        <button id="mcnc-prof-pwd-btn" type="button" class="mcnc-hud-btn" style="padding:10px 12px;border-color:#DAA520;color:#FFE082;">CHANGE PASSWORD</button>
                    </div>
                    <div id="mcnc-prof-msg" class="mcnc-auth-err" style="margin-top:0;margin-bottom:10px;"></div>
                </form>

                <div style="border-top:1px solid #1f242d;padding-top:12px;">
                    <div class="mcnc-auth-label" style="color:#DAA520;">LOGIN SCREEN AVATAR (SHOWN ONLY ON SIGN-IN POPUP)</div>
                    <div style="font-size:10px;color:#94A3B8;margin-bottom:8px;">
                        Status: <strong style="color:${u.hasAvatar ? '#10b981' : '#C5BD9F'};">${u.hasAvatar ? 'Custom Sign-In Photo Active' : 'Default Monogram (' + escHtml(getMonogram(u.displayName || u.username)) + ')'}</strong> • Max 512 KB (PNG, JPG, WEBP)
                    </div>
                    <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
                        <input id="mcnc-avatar-file" type="file" accept="image/png,image/jpeg,image/webp" style="font-size:10px;color:#cbd5e1;flex:1;" />
                        <button id="mcnc-avatar-upload-btn" type="button" class="mcnc-hud-btn" style="border-color:#38bdf8;color:#7dd3fc;">UPLOAD PHOTO</button>
                        ${u.hasAvatar ? `<button id="mcnc-avatar-del-btn" type="button" class="mcnc-hud-btn" style="border-color:#ef4444;color:#fca5a5;">REMOVE</button>` : ''}
                    </div>
                    <div id="mcnc-avatar-msg" class="mcnc-auth-err" style="margin-top:6px;"></div>
                </div>
            `;

            const planCardsHtml = (catalog.plans || []).map((pl) => {
                const isCurrent = String(u.planTier || '').toUpperCase() === String(pl.id).toUpperCase();
                return `
                    <div style="background:#080a0c;border:1px solid ${isCurrent ? '#10b981' : '#1f242d'};border-radius:5px;padding:10px;">
                        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
                            <span style="color:#FFE082;font-size:11px;font-weight:800;">${escHtml(pl.name)}</span>
                            <span style="color:#10b981;font-size:11px;font-weight:900;">R ${Number(pl.amountZar).toLocaleString()}/mo</span>
                        </div>
                        <div style="font-size:9.5px;color:#94A3B8;line-height:1.4;margin-bottom:8px;">${escHtml(pl.summary)}</div>
                        ${isCurrent
                            ? `<div style="font-size:9.5px;color:#10b981;font-weight:800;">[ ACTIVE PLAN ]</div>`
                            : `<button type="button" class="mcnc-auth-btn mcnc-checkout-trigger" data-kind="PLAN" data-id="${escHtml(pl.id)}" style="padding:7px;font-size:10px;">SWITCH TO ${escHtml(pl.id)} VIA PAYFAST</button>`
                        }
                    </div>
                `;
            }).join('');

            const tab02Html = `
                <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:12px;">
                    <div style="background:#080a0c;border:1px solid #1f242d;border-radius:4px;padding:9px;">
                        <div style="font-size:9.5px;color:#94A3B8;">BILLING STATUS</div>
                        <div style="font-size:12px;font-weight:800;color:${billingBadgeColor};margin-top:2px;">${escHtml(u.billingStatus)}</div>
                    </div>
                    <div style="background:#080a0c;border:1px solid #1f242d;border-radius:4px;padding:9px;">
                        <div style="font-size:9.5px;color:#94A3B8;">NEXT PAYFAST RENEWAL</div>
                        <div style="font-size:11px;font-weight:700;color:#E2E8F0;margin-top:2px;">${escHtml(nextCycleLabel)}</div>
                    </div>
                </div>

                <div class="mcnc-auth-label" style="color:#DAA520;margin-bottom:6px;">SUBSCRIPTION TIERS (PAYFAST)</div>
                <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:14px;">
                    ${planCardsHtml}
                </div>

                <div style="border-top:1px solid #1f242d;padding-top:12px;">
                    <div class="mcnc-auth-label" style="color:#38bdf8;">INFRASTRUCTURE &amp; VPS MIGRATION (${escHtml(u.hostingMode)})</div>
                    <div style="font-size:10px;color:#94A3B8;margin-bottom:8px;">
                        Move between Managed Contabo France hosting and your own Pay-As-You-Go VPS anytime.
                    </div>
                    <form id="mcnc-hosting-form">
                        <label class="mcnc-auth-label" for="mcnc-host-mode">Active Hosting Node</label>
                        <select id="mcnc-host-mode" class="mcnc-auth-input" style="margin-bottom:8px;">
                            <option value="CONTABO-FR" ${u.hostingMode === 'CONTABO-FR' ? 'selected' : ''}>CONTABO-FR (Managed Contabo France NVMe)</option>
                            <option value="BYO-VPS" ${u.hostingMode === 'BYO-VPS' ? 'selected' : ''}>BYO-VPS (My Own Pay-As-You-Go VPS)</option>
                        </select>
                        <label class="mcnc-auth-label" for="mcnc-host-proxy">BYO-VPS Endpoint URL (Optional / When Self-Hosted)</label>
                        <input id="mcnc-host-proxy" class="mcnc-auth-input" type="url" value="${escHtml(u.proxyUrl || '')}" placeholder="https://your-vps.rhythmtradingco.com" style="margin-bottom:8px;" />
                        <button id="mcnc-host-save" type="submit" class="mcnc-auth-btn" style="background:#38bdf8;">SAVE HOSTING CONFIGURATION</button>
                        <div id="mcnc-host-msg" class="mcnc-auth-err" style="margin-top:6px;"></div>
                    </form>
                </div>
            `;

            const addonCardsHtml = (catalog.addons || []).map((ad) => `
                <div style="background:#080a0c;border:1px solid #1f242d;border-radius:4px;padding:9px;display:flex;flex-direction:column;justify-content:space-between;gap:6px;">
                    <div>
                        <div style="color:#E2E8F0;font-size:10.5px;font-weight:800;">${escHtml(ad.name)}</div>
                        <div style="color:#ffb800;font-size:11px;font-weight:900;margin-top:2px;">R ${Number(ad.amountZar).toLocaleString()} (One-Time)</div>
                    </div>
                    <button type="button" class="mcnc-hud-btn mcnc-checkout-trigger" data-kind="ADDON" data-id="${escHtml(ad.id)}" style="border-color:#DAA520;color:#FFE082;width:100%;padding:6px;">
                        BUY VIA PAYFAST
                    </button>
                </div>
            `).join('');

            const tab03Html = `
                <div style="margin-bottom:12px;">
                    <div style="display:flex;justify-content:space-between;font-size:11px;color:#C5BD9F;margin-bottom:4px;">
                        <span>CONTABO NVME DISK STORAGE</span>
                        <span>${u.diskUsedMb} MB / ${u.diskQuotaMb} MB (${diskPct}%)</span>
                    </div>
                    <div style="height:7px;background:#14171c;border-radius:3px;overflow:hidden;">
                        <div style="height:100%;width:${diskPct}%;background:${diskColor};"></div>
                    </div>
                </div>

                <div style="margin-bottom:12px;">
                    <div style="display:flex;justify-content:space-between;font-size:11px;color:#C5BD9F;margin-bottom:4px;">
                        <span>AI COMPUTE CREDITS (ELITE PRO)</span>
                        <span style="color:#10b981;font-weight:700;">${creditDisplay}</span>
                    </div>
                    <div style="font-size:10px;color:#94A3B8;">Spent this cycle: $${Number(u.creditsUsedUsd || 0).toFixed(4)} | Tokens metered: ${Number(u.totalTokensUsed || 0).toLocaleString()}</div>
                </div>

                <div style="margin-bottom:14px;">
                    <div style="display:flex;justify-content:space-between;font-size:11px;color:#C5BD9F;margin-bottom:4px;">
                        <span>MEDIA RENDER QUOTA</span>
                        <span>${u.rendersUsed} / ${u.rendersLimit} CLIPS</span>
                    </div>
                    <div style="height:7px;background:#14171c;border-radius:3px;overflow:hidden;">
                        <div style="height:100%;width:${renderPct}%;background:#ffb800;"></div>
                    </div>
                </div>

                <div style="border-top:1px solid #1f242d;padding-top:12px;">
                    <div class="mcnc-auth-label" style="color:#DAA520;margin-bottom:8px;">EXPAND CONTABO STORAGE OR TOP UP AI CREDITS</div>
                    <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
                        ${addonCardsHtml}
                    </div>
                </div>
            `;

            const ticketRowsHtml = tickets.length === 0
                ? '<div style="font-size:10px;color:#64748b;padding:8px;background:#080a0c;border:1px solid #1f242d;border-radius:4px;">No support tickets logged yet.</div>'
                : tickets.slice(0, 6).map((t) => {
                    const stColor = t.Status === 'RESOLVED' ? '#10b981' : (t.Status === 'IN_PROGRESS' ? '#38bdf8' : '#ffb800');
                    return `
                        <div style="padding:7px 9px;background:#080a0c;border:1px solid #1f242d;border-radius:4px;margin-bottom:6px;">
                            <div style="display:flex;justify-content:space-between;align-items:center;font-size:10px;">
                                <span style="color:#E2E8F0;font-weight:700;">${escHtml(t.Ticket_ID)} — ${escHtml(t.Subject)}</span>
                                <span style="color:${stColor};font-weight:700;">[${escHtml(t.Status)}]</span>
                            </div>
                            <div style="font-size:9.5px;color:#94A3B8;margin-top:2px;">${escHtml(t.Category)} | ${escHtml((t.Created_At || '').slice(0, 10))}</div>
                        </div>
                    `;
                }).join('');

            const tab04Html = `
                <form id="mcnc-support-form" style="margin-bottom:14px;">
                    <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
                        <div>
                            <label class="mcnc-auth-label" for="mcnc-sup-cat">Category</label>
                            <select id="mcnc-sup-cat" class="mcnc-auth-input" style="margin-bottom:8px;">
                                <option value="BILLING">Billing / PayFast</option>
                                <option value="STORAGE_CREDITS">Storage / Compute Credits</option>
                                <option value="VPS_MIGRATION">VPS Migration / Hosting</option>
                                <option value="TECHNICAL">Technical Support</option>
                                <option value="GENERAL">General Inquiry</option>
                            </select>
                        </div>
                        <div>
                            <label class="mcnc-auth-label" for="mcnc-sup-email">Your Reply Email</label>
                            <input id="mcnc-sup-email" class="mcnc-auth-input" type="email" value="${escHtml(u.contactEmail || u.customerEmail || '')}" placeholder="you@example.com" style="margin-bottom:8px;" />
                        </div>
                    </div>
                    <label class="mcnc-auth-label" for="mcnc-sup-subj">Subject</label>
                    <input id="mcnc-sup-subj" class="mcnc-auth-input" type="text" placeholder="How can we assist you?" required style="margin-bottom:8px;" />
                    <label class="mcnc-auth-label" for="mcnc-sup-msg">Message (Dispatched to support@rhythmtradingco.com)</label>
                    <textarea id="mcnc-sup-msg" class="mcnc-auth-input" rows="3" placeholder="Describe your request..." required style="margin-bottom:8px;resize:vertical;"></textarea>
                    <button id="mcnc-sup-submit" type="submit" class="mcnc-auth-btn">DISPATCH SUPPORT TICKET</button>
                    <div id="mcnc-sup-status" class="mcnc-auth-err" style="margin-top:6px;"></div>
                </form>

                <div>
                    <div class="mcnc-auth-label" style="margin-bottom:6px;">YOUR SUPPORT TICKET LEDGER (${tickets.length})</div>
                    <div style="max-height:150px;overflow-y:auto;">${ticketRowsHtml}</div>
                </div>
            `;

            const activePanelHtml = activeTab === 'BILLING'
                ? tab02Html
                : activeTab === 'STORAGE'
                    ? tab03Html
                    : activeTab === 'SUPPORT'
                        ? tab04Html
                        : tab01Html;

            drawer.innerHTML = `
                <div class="mcnc-auth-card" style="max-width:650px;max-height:92vh;overflow-y:auto;border-color:#DAA520;">
                    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;border-bottom:1px solid #1f242d;padding-bottom:10px;">
                        <div>
                            <div class="mcnc-auth-title" style="margin:0;">CLIENT BACK-OFFICE // ${escHtml(u.displayName || u.tenantId).toUpperCase()}</div>
                            <div style="font-size:10px;color:#94A3B8;margin-top:2px;">Workspace: ${escHtml(u.tenantId)} • Node: ${escHtml(u.hostingMode)} • Plan: ${escHtml(u.planTier)}</div>
                        </div>
                        <span class="mcnc-hud-badge" style="color:${billingBadgeColor};border-color:${billingBadgeColor};">${escHtml(u.billingStatus)}</span>
                    </div>

                    <div class="mcnc-portal-tabs">
                        <button type="button" class="mcnc-portal-tab ${activeTab === 'PROFILE' ? 'active' : ''}" data-ptab="PROFILE">01 PROFILE</button>
                        <button type="button" class="mcnc-portal-tab ${activeTab === 'BILLING' ? 'active' : ''}" data-ptab="BILLING">02 PLAN &amp; VPS</button>
                        <button type="button" class="mcnc-portal-tab ${activeTab === 'STORAGE' ? 'active' : ''}" data-ptab="STORAGE">03 STORAGE &amp; AI</button>
                        <button type="button" class="mcnc-portal-tab ${activeTab === 'SUPPORT' ? 'active' : ''}" data-ptab="SUPPORT">04 SUPPORT (${tickets.length})</button>
                    </div>

                    <div id="mcnc-portal-body">
                        ${activePanelHtml}
                    </div>

                    <div id="mcnc-checkout-feedback" class="mcnc-auth-err" style="margin-top:8px;"></div>
                    <button id="mcnc-usage-close" type="button" class="mcnc-hud-btn" style="width:100%;margin-top:10px;padding:8px;">CLOSE BACK-OFFICE</button>
                </div>
            `;

            document.getElementById('mcnc-usage-close').addEventListener('click', () => {
                drawer.style.display = 'none';
            });

            drawer.querySelectorAll('.mcnc-portal-tab').forEach((btn) => {
                btn.addEventListener('click', () => {
                    openClientAccountPortal(user, btn.getAttribute('data-ptab'));
                });
            });

            // PayFast checkout triggers (plans & storage/credit add-ons)
            drawer.querySelectorAll('.mcnc-checkout-trigger').forEach((btn) => {
                btn.addEventListener('click', async () => {
                    const fb = document.getElementById('mcnc-checkout-feedback');
                    fb.style.color = '#38bdf8';
                    fb.textContent = 'Generating signed PayFast checkout link...';
                    try {
                        const r = await window.fetch(API_BASE + '/api/support/checkout-link', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                                kind: btn.getAttribute('data-kind'),
                                itemId: btn.getAttribute('data-id')
                            })
                        });
                        const d = await r.json();
                        if (!r.ok || !d.success || !d.checkoutUrl) {
                            fb.style.color = '#ef4444';
                            fb.textContent = d.error || 'Could not generate PayFast checkout link.';
                            return;
                        }
                        fb.style.color = '#10b981';
                        fb.textContent = 'Opening PayFast Secure Checkout in a new tab...';
                        window.open(d.checkoutUrl, '_blank', 'noopener');
                    } catch (err) {
                        fb.style.color = '#ef4444';
                        fb.textContent = 'Error: ' + err.message;
                    }
                });
            });

            // Tab 01: Profile save & Login-only Avatar handlers
            const profForm = document.getElementById('mcnc-profile-form');
            if (profForm) {
                profForm.addEventListener('submit', async (e) => {
                    e.preventDefault();
                    const msgEl = document.getElementById('mcnc-prof-msg');
                    msgEl.style.color = '#38bdf8';
                    msgEl.textContent = 'Saving profile...';
                    try {
                        const r = await window.fetch(API_BASE + '/api/support/profile', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                                displayName: document.getElementById('mcnc-prof-display').value.trim(),
                                businessName: document.getElementById('mcnc-prof-biz').value.trim(),
                                contactEmail: document.getElementById('mcnc-prof-email').value.trim(),
                                phoneNumber: document.getElementById('mcnc-prof-phone').value.trim(),
                                timezone: document.getElementById('mcnc-prof-tz').value
                            })
                        });
                        const d = await r.json();
                        if (!r.ok || !d.success) {
                            msgEl.style.color = '#ef4444';
                            msgEl.textContent = d.error || 'Failed to save profile.';
                            return;
                        }
                        msgEl.style.color = '#10b981';
                        msgEl.textContent = 'Profile saved cleanly.';
                    } catch (err) {
                        msgEl.style.color = '#ef4444';
                        msgEl.textContent = 'Error: ' + err.message;
                    }
                });

                const pwdBtn = document.getElementById('mcnc-prof-pwd-btn');
                if (pwdBtn) {
                    pwdBtn.addEventListener('click', () => {
                        drawer.style.display = 'none';
                        document.getElementById('mcnc-pwd-modal').style.display = 'flex';
                    });
                }

                const avUploadBtn = document.getElementById('mcnc-avatar-upload-btn');
                if (avUploadBtn) {
                    avUploadBtn.addEventListener('click', () => {
                        const fileInp = document.getElementById('mcnc-avatar-file');
                        const avMsg = document.getElementById('mcnc-avatar-msg');
                        const file = fileInp && fileInp.files && fileInp.files[0];
                        if (!file) {
                            avMsg.style.color = '#ef4444';
                            avMsg.textContent = 'Choose a PNG, JPG, or WEBP image first.';
                            return;
                        }
                        if (file.size > 512 * 1024) {
                            avMsg.style.color = '#ef4444';
                            avMsg.textContent = 'Image exceeds 512 KB limit.';
                            return;
                        }
                        const reader = new FileReader();
                        reader.onload = async () => {
                            try {
                                avMsg.style.color = '#38bdf8';
                                avMsg.textContent = 'Uploading login-screen avatar...';
                                const r = await window.fetch(API_BASE + '/api/support/avatar', {
                                    method: 'POST',
                                    headers: { 'Content-Type': 'application/json' },
                                    body: JSON.stringify({ dataUrl: reader.result })
                                });
                                const d = await r.json();
                                if (!r.ok || !d.success) {
                                    avMsg.style.color = '#ef4444';
                                    avMsg.textContent = d.error || 'Upload failed.';
                                    return;
                                }
                                avMsg.style.color = '#10b981';
                                avMsg.textContent = 'Login-screen avatar updated!';
                                setTimeout(() => openClientAccountPortal(user, 'PROFILE'), 700);
                            } catch (err) {
                                avMsg.style.color = '#ef4444';
                                avMsg.textContent = 'Error: ' + err.message;
                            }
                        };
                        reader.readAsDataURL(file);
                    });
                }

                const avDelBtn = document.getElementById('mcnc-avatar-del-btn');
                if (avDelBtn) {
                    avDelBtn.addEventListener('click', async () => {
                        const avMsg = document.getElementById('mcnc-avatar-msg');
                        try {
                            const r = await window.fetch(API_BASE + '/api/support/avatar', { method: 'DELETE' });
                            const d = await r.json();
                            if (r.ok && d.success) {
                                avMsg.style.color = '#10b981';
                                avMsg.textContent = 'Login-screen avatar removed.';
                                setTimeout(() => openClientAccountPortal(user, 'PROFILE'), 600);
                            }
                        } catch (err) {
                            avMsg.style.color = '#ef4444';
                            avMsg.textContent = 'Error: ' + err.message;
                        }
                    });
                }
            }

            // Tab 02: Self-service Hosting / BYO-VPS form
            const hostForm = document.getElementById('mcnc-hosting-form');
            if (hostForm) {
                hostForm.addEventListener('submit', async (e) => {
                    e.preventDefault();
                    const msgEl = document.getElementById('mcnc-host-msg');
                    msgEl.style.color = '#38bdf8';
                    msgEl.textContent = 'Updating hosting node...';
                    try {
                        const r = await window.fetch(API_BASE + '/api/support/hosting-mode', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                                hostingMode: document.getElementById('mcnc-host-mode').value,
                                proxyUrl: document.getElementById('mcnc-host-proxy').value.trim()
                            })
                        });
                        const d = await r.json();
                        if (!r.ok || !d.success) {
                            msgEl.style.color = '#ef4444';
                            msgEl.textContent = d.error || 'Could not update hosting mode.';
                            return;
                        }
                        msgEl.style.color = '#10b981';
                        msgEl.textContent = `Hosting switched to ${d.hostingMode}!`;
                        setTimeout(() => openClientAccountPortal(user, 'BILLING'), 800);
                    } catch (err) {
                        msgEl.style.color = '#ef4444';
                        msgEl.textContent = 'Error: ' + err.message;
                    }
                });
            }

            // Tab 04: Support ticket submission
            const supForm = document.getElementById('mcnc-support-form');
            if (supForm) {
                supForm.addEventListener('submit', async (e) => {
                    e.preventDefault();
                    const btn = document.getElementById('mcnc-sup-submit');
                    const statusEl = document.getElementById('mcnc-sup-status');
                    statusEl.style.color = '#ef4444';
                    statusEl.textContent = '';
                    btn.disabled = true;
                    btn.textContent = 'DISPATCHING...';

                    try {
                        const payload = {
                            category: document.getElementById('mcnc-sup-cat').value,
                            email: document.getElementById('mcnc-sup-email').value.trim(),
                            subject: document.getElementById('mcnc-sup-subj').value.trim(),
                            message: document.getElementById('mcnc-sup-msg').value.trim()
                        };
                        const r = await window.fetch(API_BASE + '/api/support/tickets', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify(payload)
                        });
                        const d = await r.json();
                        if (!r.ok || !d.success) {
                            statusEl.textContent = d.error || 'Could not submit ticket.';
                            btn.disabled = false;
                            btn.textContent = 'DISPATCH SUPPORT TICKET';
                            return;
                        }
                        statusEl.style.color = '#10b981';
                        statusEl.textContent = `Ticket ${d.ticketId} logged! (${d.emailNote})`;
                        setTimeout(() => openClientAccountPortal(user, 'SUPPORT'), 1000);
                    } catch (err) {
                        statusEl.textContent = 'Error: ' + err.message;
                        btn.disabled = false;
                        btn.textContent = 'DISPATCH SUPPORT TICKET';
                    }
                });
            }
        } catch (err) {
            drawer.innerHTML = `<div class="mcnc-auth-card"><div class="mcnc-auth-err">${escHtml(err.message)}</div><button type="button" class="mcnc-hud-btn" style="margin-top:10px;" onclick="document.getElementById('mcnc-usage-drawer').style.display='none'">CLOSE</button></div>`;
        }
    }

    function ensurePasswordModal() {
        if (document.getElementById('mcnc-pwd-modal')) return;
        const modal = document.createElement('div');
        modal.id = 'mcnc-pwd-modal';
        modal.innerHTML = `
            <div class="mcnc-auth-card">
                <div class="mcnc-auth-title">ROTATE ACCESS PASSWORD</div>
                <div class="mcnc-auth-sub">Minimum 8 characters required.</div>
                <form id="mcnc-pwd-form">
                    <label class="mcnc-auth-label" for="mcnc-cur-pwd">Current Password</label>
                    <input id="mcnc-cur-pwd" class="mcnc-auth-input" type="password" required />
                    <label class="mcnc-auth-label" for="mcnc-new-pwd">New Password</label>
                    <input id="mcnc-new-pwd" class="mcnc-auth-input" type="password" minlength="8" required />
                    <div style="display:flex; gap:8px;">
                        <button type="submit" class="mcnc-auth-btn">UPDATE KEY</button>
                        <button type="button" id="mcnc-pwd-cancel" class="mcnc-hud-btn" style="padding:10px 14px;">CANCEL</button>
                    </div>
                    <div id="mcnc-pwd-msg" class="mcnc-auth-err"></div>
                </form>
            </div>
        `;
        document.body.appendChild(modal);

        document.getElementById('mcnc-pwd-cancel').addEventListener('click', () => {
            modal.style.display = 'none';
            document.getElementById('mcnc-pwd-msg').textContent = '';
        });

        document.getElementById('mcnc-pwd-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            const msgEl = document.getElementById('mcnc-pwd-msg');
            msgEl.style.color = '#ef4444';
            msgEl.textContent = '';

            const currentPassword = document.getElementById('mcnc-cur-pwd').value;
            const newPassword = document.getElementById('mcnc-new-pwd').value;

            try {
                const res = await window.fetch(API_BASE + '/api/auth/change-password', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ currentPassword, newPassword })
                });
                const data = await res.json();
                if (!res.ok || !data.success) {
                    msgEl.textContent = data.error || 'Failed to update password.';
                    return;
                }
                msgEl.style.color = '#10b981';
                msgEl.textContent = 'Password updated cleanly.';
                document.getElementById('mcnc-cur-pwd').value = '';
                document.getElementById('mcnc-new-pwd').value = '';
                setTimeout(() => { modal.style.display = 'none'; msgEl.textContent = ''; }, 1100);
            } catch (err) {
                msgEl.textContent = 'Error: ' + err.message;
            }
        });
    }

    function ensureInviteModal() {
        if (document.getElementById('mcnc-invite-modal')) return;
        const modal = document.createElement('div');
        modal.id = 'mcnc-invite-modal';
        modal.style.cssText = 'position:fixed;inset:0;z-index:99998;background:rgba(8,10,12,0.88);display:none;align-items:center;justify-content:center;font-family:"JetBrains Mono",Consolas,monospace;';
        modal.innerHTML = `
            <div class="mcnc-auth-card">
                <div class="mcnc-auth-title">GENERATE CLIENT INVITE LINK</div>
                <div class="mcnc-auth-sub">Creates a single-use onboarding link with a 100% clean-slate workspace.</div>
                <form id="mcnc-invite-form">
                    <label class="mcnc-auth-label" for="mcnc-inv-name">Client / Tenant Name (e.g. Adine)</label>
                    <input id="mcnc-inv-name" class="mcnc-auth-input" type="text" placeholder="Adine" required />
                    <label class="mcnc-auth-label" for="mcnc-inv-email">Client Email (Optional)</label>
                    <input id="mcnc-inv-email" class="mcnc-auth-input" type="email" placeholder="adine@example.com" />
                    <label class="mcnc-auth-label" for="mcnc-inv-quota">Storage Quota (MB)</label>
                    <input id="mcnc-inv-quota" class="mcnc-auth-input" type="number" value="500" min="100" required />
                    <div style="display:flex;gap:8px;">
                        <button type="submit" class="mcnc-auth-btn">GENERATE LINK</button>
                        <button type="button" id="mcnc-inv-cancel" class="mcnc-hud-btn" style="padding:10px 14px;">CLOSE</button>
                    </div>
                    <input id="mcnc-inv-output" class="mcnc-auth-input" type="text" readonly style="margin-top:12px;display:none;color:#10b981;border-color:#10b981;" />
                    <div id="mcnc-inv-msg" class="mcnc-auth-err"></div>
                </form>
            </div>
        `;
        document.body.appendChild(modal);

        document.getElementById('mcnc-inv-cancel').addEventListener('click', () => {
            modal.style.display = 'none';
        });

        document.getElementById('mcnc-invite-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            const msgEl = document.getElementById('mcnc-inv-msg');
            const outEl = document.getElementById('mcnc-inv-output');
            msgEl.textContent = '';
            const tenantName = document.getElementById('mcnc-inv-name').value.trim();
            const email = document.getElementById('mcnc-inv-email').value.trim();
            const quotaMb = Number(document.getElementById('mcnc-inv-quota').value || 500);

            try {
                const res = await window.fetch(API_BASE + '/api/auth/invite', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ tenantName, email, quotaMb })
                });
                const data = await res.json();
                if (!res.ok || !data.success) {
                    msgEl.textContent = data.error || 'Failed to generate invite.';
                    return;
                }
                const inviteUrl = window.location.origin + '/?invite=' + encodeURIComponent(data.inviteToken);
                outEl.style.display = 'block';
                outEl.value = inviteUrl;
                outEl.select();
                if (navigator.clipboard) navigator.clipboard.writeText(inviteUrl).catch(() => {});
                msgEl.style.color = '#10b981';
                msgEl.textContent = 'Invite link generated & copied to clipboard!';
            } catch (err) {
                msgEl.textContent = 'Error: ' + err.message;
            }
        });
    }

    function renderInviteClaimOverlay(inviteToken) {
        clearSession();
        const overlay = document.createElement('div');
        overlay.id = 'mcnc-login-overlay';
        overlay.innerHTML = `
            <div class="mcnc-auth-card">
                <div class="mcnc-auth-title">WELCOME TO MCNC // CLAIM PROFILE</div>
                <div class="mcnc-auth-sub">Set up your private workspace credentials to begin.</div>
                <form id="mcnc-claim-form">
                    <label class="mcnc-auth-label" for="mcnc-claim-user">Choose Your Username</label>
                    <input id="mcnc-claim-user" class="mcnc-auth-input" type="text" placeholder="Adine" required />
                    <label class="mcnc-auth-label" for="mcnc-claim-pass">Create Password (Min 8 Chars)</label>
                    <input id="mcnc-claim-pass" class="mcnc-auth-input" type="password" minlength="8" required />
                    <label class="mcnc-auth-label" for="mcnc-claim-ai">Name Your Lead AI Chief (Optional)</label>
                    <input id="mcnc-claim-ai" class="mcnc-auth-input" type="text" placeholder="e.g. Monty, Nova, Atlas" />
                    <button type="submit" class="mcnc-auth-btn">ACTIVATE MY WORKSPACE</button>
                    <div id="mcnc-claim-err" class="mcnc-auth-err"></div>
                </form>
            </div>
        `;
        document.body.appendChild(overlay);

        document.getElementById('mcnc-claim-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            const errEl = document.getElementById('mcnc-claim-err');
            errEl.textContent = '';
            const username = document.getElementById('mcnc-claim-user').value.trim();
            const password = document.getElementById('mcnc-claim-pass').value;
            const customDirectorName = document.getElementById('mcnc-claim-ai').value.trim();

            try {
                const res = await originalFetch(API_BASE + '/api/auth/accept-invite', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ inviteToken, username, password, customDirectorName })
                });
                const data = await res.json();
                if (!res.ok || !data.success) {
                    errEl.textContent = data.error || 'Could not claim invite.';
                    return;
                }
                window.history.replaceState({}, document.title, '/');
                localStorage.setItem(LAST_LOGIN_USER_KEY, data.user.username || username);
                sessionStorage.setItem(TOKEN_KEY, data.token);
                sessionStorage.setItem(USER_KEY, JSON.stringify(data.user));
                sessionStorage.setItem(TARGET_TENANT_KEY, data.user.tenantId);
                overlay.remove();
                applyAuthenticatedState(data.user);
            } catch (err) {
                errEl.textContent = 'Error: ' + err.message;
            }
        });
    }

    async function bootAuthGate() {
        injectStyles();
        installHelpCaptureShield();
        const params = new URLSearchParams(window.location.search);
        const inviteParam = params.get('invite');
        if (inviteParam) { renderInviteClaimOverlay(inviteParam); return; }
        const token = getToken();
        const user = getUser();
        if (!token || !user) {
            renderLoginOverlay();
            return;
        }
        try {
            const res = await window.fetch(API_BASE + '/api/auth/me');
            if (!res.ok) {
                clearSession();
                renderLoginOverlay('Session expired. Re-authenticate.');
                return;
            }
            applyAuthenticatedState(user);
        } catch (_) {
            renderLoginOverlay();
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', bootAuthGate);
    } else {
        bootAuthGate();
    }
})();

// MCNC_DEDUPE_TAB14_Q_FINAL
(function dedupeTab14Q() {
    const fix = () => {
        document.querySelectorAll('button').forEach((btn) => {
            const txt = (btn.textContent || '').toUpperCase();
            if (!txt.includes('PIPE-LINE')) return;

            // Remove any .mcnc-tab-info-badge or .mcnc-q-badge injected by Auth_Gate if the button already has another '?' or SVG icon
            const injected = btn.querySelectorAll('.mcnc-tab-info-badge, .mcnc-q-badge');
            const svgs = btn.querySelectorAll('svg');
            if (injected.length > 0 && svgs.length > 0) {
                injected.forEach((el) => el.remove());
            } else if (injected.length > 1) {
                for (let i = 1; i < injected.length; i++) injected[i].remove();
            }

            // Also remove any trailing sibling element after the first '?' badge
            const firstBadge = btn.querySelector('.mcnc-tab-info-badge, .mcnc-q-badge, svg');
            if (firstBadge && firstBadge.nextElementSibling) {
                firstBadge.nextElementSibling.remove();
            }
        });
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fix);
    else fix();
    setInterval(fix, 200);
})();
// MCNC_HELP_TOGGLE_V1: Persistent ON/OFF toggle for Goldenrod [?] help badges
(function initMcncHelpToggle() {
    const STORAGE_KEY = 'mcnc_hide_help_badges';

    function ensureStyle() {
        if (document.getElementById('mcnc-help-toggle-style')) return;
        const style = document.createElement('style');
        style.id = 'mcnc-help-toggle-style';
        style.textContent = `
            body.mcnc-hide-help-badges .mcnc-tab-info-badge,
            body.mcnc-hide-help-badges .mcnc-q-badge {
                display: none !important;
            }
            #mcnc-help-toggle-btn.off {
                border-color: rgba(148, 163, 184, 0.38) !important;
                color: #94a3b8 !important;
            }
            #mcnc-help-toggle-btn.on {
                border-color: #DAA520 !important;
                color: #ffb800 !important;
            }
        `;
        document.head.appendChild(style);
    }

    function isHidden() {
        return localStorage.getItem(STORAGE_KEY) === '1';
    }

    function applyState() {
        ensureStyle();
        const hidden = isHidden();
        document.body.classList.toggle('mcnc-hide-help-badges', hidden);
        if (hidden) {
            const pop = document.getElementById('mcnc-q-popover');
            if (pop) pop.style.display = 'none';
        }
        const btn = document.getElementById('mcnc-help-toggle-btn');
        if (btn) {
            btn.textContent = hidden ? '?: OFF' : '?: ON';
            btn.title = hidden
                ? 'Show goldenrod [?] help icons across the dashboard'
                : 'Hide goldenrod [?] help icons across the dashboard';
            btn.classList.toggle('off', hidden);
            btn.classList.toggle('on', !hidden);
        }
    }

    function injectButton() {
        const hud = document.getElementById('mcnc-floating-hud');
        if (!hud || document.getElementById('mcnc-help-toggle-btn')) return;

        const btn = document.createElement('button');
        btn.id = 'mcnc-help-toggle-btn';
        btn.type = 'button';
        btn.className = 'mcnc-hud-btn';
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            localStorage.setItem(STORAGE_KEY, isHidden() ? '0' : '1');
            applyState();
        });

        const logoutBtn = document.getElementById('mcnc-logout-btn');
        if (logoutBtn && logoutBtn.parentNode === hud) {
            hud.insertBefore(btn, logoutBtn);
        } else {
            hud.appendChild(btn);
        }
        applyState();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => {
            applyState();
            injectButton();
        });
    } else {
        applyState();
        injectButton();
    }

    setInterval(() => {
        injectButton();
        applyState();
    }, 600);
})();
// MCNC_SETTINGS_GEAR_V1: Consolidated ⚙ SETTINGS modal (Profile, [?] Help Toggle, ROIs/SOPs, Admin)
(function initMcncSettingsGear() {
    const HELP_KEY = 'mcnc_hide_help_badges';
    let activeTab = 'DISPLAY';

    function isHelpHidden() {
        return localStorage.getItem(HELP_KEY) === '1';
    }

    function applyHelpVisibility() {
        const hidden = isHelpHidden();
        document.body.classList.toggle('mcnc-hide-help-badges', hidden);
        if (hidden) {
            const pop = document.getElementById('mcnc-q-popover');
            if (pop) pop.style.display = 'none';
        }
    }

    function ensureStyles() {
        if (document.getElementById('mcnc-settings-gear-style')) return;
        const style = document.createElement('style');
        style.id = 'mcnc-settings-gear-style';
        style.textContent = `
            body.mcnc-hide-help-badges .mcnc-tab-info-badge,
            body.mcnc-hide-help-badges .mcnc-q-badge {
                display: none !important;
            }
            /* Collapse secondary floating HUD controls into ⚙ SETTINGS */
            #mcnc-floating-hud #mcnc-tenant-switcher,
            #mcnc-floating-hud #mcnc-invite-open-btn,
            #mcnc-floating-hud #mcnc-pwd-open-btn,
            #mcnc-floating-hud #mcnc-logout-btn,
            #mcnc-floating-hud #mcnc-help-toggle-btn {
                display: none !important;
            }
            #mcnc-settings-gear-btn {
                background: #14171c;
                color: #ffb800;
                border: 1px solid #DAA520;
                border-radius: 3px;
                padding: 4px 9px;
                font-family: 'JetBrains Mono', 'Consolas', monospace;
                font-size: 10px;
                font-weight: 800;
                letter-spacing: 0.6px;
                cursor: pointer;
                text-transform: uppercase;
            }
            #mcnc-settings-gear-btn:hover {
                background: rgba(218, 165, 32, 0.18);
                color: #FFE082;
            }
            #mcnc-settings-modal {
                position: fixed;
                inset: 0;
                z-index: 100020;
                background: rgba(4, 6, 10, 0.72);
                backdrop-filter: blur(5px);
                display: none;
                align-items: center;
                justify-content: center;
                padding: 16px;
                font-family: 'JetBrains Mono', 'Consolas', monospace;
            }
            #mcnc-settings-modal.open { display: flex; }
            .mcnc-set-card {
                width: 100%;
                max-width: 560px;
                background: linear-gradient(180deg, #10141d 0%, #090c12 100%);
                border: 1px solid #DAA520;
                border-top: 3px solid #ffb800;
                border-radius: 8px;
                padding: 20px;
                color: #e2e8f0;
                box-shadow: 0 24px 60px rgba(0,0,0,0.92);
            }
            .mcnc-set-tabs {
                display: grid;
                grid-template-columns: repeat(4, 1fr);
                gap: 6px;
                margin: 14px 0;
            }
            .mcnc-set-tab {
                padding: 7px 6px;
                background: #080a0c;
                border: 1px solid #1f242d;
                border-radius: 4px;
                color: #94a3b8;
                font-family: inherit;
                font-size: 9.5px;
                font-weight: 800;
                cursor: pointer;
                text-transform: uppercase;
            }
            .mcnc-set-tab.active {
                background: rgba(218, 165, 32, 0.18);
                border-color: #DAA520;
                color: #FFE082;
            }
            .mcnc-set-row {
                display: flex;
                justify-content: space-between;
                align-items: center;
                gap: 12px;
                padding: 12px;
                background: #080a0c;
                border: 1px solid #1f242d;
                border-radius: 6px;
                margin-bottom: 10px;
            }
            .mcnc-set-action {
                background: #14171c;
                color: #ffb800;
                border: 1px solid #DAA520;
                border-radius: 4px;
                padding: 7px 12px;
                font-family: inherit;
                font-size: 10px;
                font-weight: 800;
                cursor: pointer;
                text-transform: uppercase;
                white-space: nowrap;
            }
            .mcnc-set-action:hover { background: rgba(218, 165, 32, 0.22); }
            .mcnc-set-action.danger {
                border-color: #ef4444;
                color: #fca5a5;
            }
        `;
        document.head.appendChild(style);
    }

    function getUser() {
        try { return JSON.parse(sessionStorage.getItem('mcnc_user_profile') || 'null'); } catch (_) { return null; }
    }

    function renderModal() {
        let modal = document.getElementById('mcnc-settings-modal');
        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'mcnc-settings-modal';
            modal.addEventListener('click', (e) => {
                if (e.target === modal) modal.classList.remove('open');
            });
            document.body.appendChild(modal);
        }

        const user = getUser();
        const isAdmin = user && user.role === 'EXEC_ADMIN';
        const helpHidden = isHelpHidden();
        const tenants = (user && Array.isArray(user.availableTenants)) ? user.availableTenants : ['Mike', 'Adine', 'Claire'];
        const curTenant = sessionStorage.getItem('mcnc_target_tenant') || (user && user.tenantId) || 'Mike';

        let bodyHtml = '';
        if (activeTab === 'PROFILE') {
            bodyHtml = `
                <div class="mcnc-set-row">
                    <div>
                        <div style="font-size:11px;font-weight:800;color:#FFE082;">Account &amp; Password</div>
                        <div style="font-size:10px;color:#94a3b8;">Signed in as ${user ? user.username : 'Operator'}.</div>
                    </div>
                    <button type="button" class="mcnc-set-action" id="mcnc-set-pwd">PASSWORD</button>
                </div>
                ${!isAdmin ? `
                <div class="mcnc-set-row">
                    <div>
                        <div style="font-size:11px;font-weight:800;color:#FFE082;">Client Back-Office</div>
                        <div style="font-size:10px;color:#94a3b8;">Profile, plan, storage &amp; support tickets.</div>
                    </div>
                    <button type="button" class="mcnc-set-action" id="mcnc-set-account">OPEN PORTAL</button>
                </div>` : ''}
                <div class="mcnc-set-row">
                    <div>
                        <div style="font-size:11px;font-weight:800;color:#fca5a5;">End Session</div>
                        <div style="font-size:10px;color:#94a3b8;">Sign out of your MCNC workspace.</div>
                    </div>
                    <button type="button" class="mcnc-set-action danger" id="mcnc-set-logout">LOGOUT</button>
                </div>
            `;
        } else if (activeTab === 'DISPLAY') {
            bodyHtml = `
                <div class="mcnc-set-row">
                    <div>
                        <div style="font-size:11px;font-weight:800;color:#FFE082;">Goldenrod [?] Help Icons</div>
                        <div style="font-size:10px;color:#94a3b8;">Currently <strong style="color:${helpHidden ? '#94a3b8' : '#10b981'};">${helpHidden ? 'HIDDEN (Clean View)' : 'VISIBLE'}</strong> across all tabs &amp; drawers.</div>
                    </div>
                    <button type="button" class="mcnc-set-action" id="mcnc-set-help-toggle">${helpHidden ? 'SHOW [?]' : 'HIDE [?]'}</button>
                </div>
            `;
        } else if (activeTab === 'BOARD') {
            bodyHtml = `
                <div class="mcnc-set-row">
                    <div>
                        <div style="font-size:11px;font-weight:800;color:#FFE082;">16-Director Naming &amp; ROIs / SOPs</div>
                        <div style="font-size:10px;color:#94a3b8;">Next module slot: rename your 16 Directors with suggestions, edit mission statement, and toggle/add ROIs &amp; SOPs.</div>
                    </div>
                </div>
            `;
        } else if (activeTab === 'ADMIN' && isAdmin) {
            const opts = tenants.map((t) => `<option value="${t}" ${t === curTenant ? 'selected' : ''}>VIEW: ${String(t).toUpperCase()}</option>`).join('');
            bodyHtml = `
                <div class="mcnc-set-row">
                    <div>
                        <div style="font-size:11px;font-weight:800;color:#FFE082;">Active Tenant View</div>
                        <div style="font-size:10px;color:#94a3b8;">Switch workspace context cleanly.</div>
                    </div>
                    <select id="mcnc-set-tenant" style="background:#14171c;color:#e2e8f0;border:1px solid #DAA520;border-radius:4px;padding:6px 8px;font-family:inherit;font-size:10px;">${opts}</select>
                </div>
                <div class="mcnc-set-row">
                    <div>
                        <div style="font-size:11px;font-weight:800;color:#FFE082;">Client Invite Link</div>
                        <div style="font-size:10px;color:#94a3b8;">Generate a single-use onboarding link.</div>
                    </div>
                    <button type="button" class="mcnc-set-action" id="mcnc-set-invite">+ INVITE</button>
                </div>
            `;
        }

        modal.innerHTML = `
            <div class="mcnc-set-card">
                <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #1f242d;padding-bottom:10px;">
                    <div style="color:#ffb800;font-size:12px;font-weight:900;letter-spacing:1px;">&#9881; MCNC // SETTINGS</div>
                    <button type="button" id="mcnc-set-close" style="background:none;border:none;color:#94a3b8;font-family:inherit;font-size:12px;cursor:pointer;">[ X ]</button>
                </div>
                <div class="mcnc-set-tabs">
                    <button type="button" class="mcnc-set-tab ${activeTab === 'PROFILE' ? 'active' : ''}" data-stab="PROFILE">01 PROFILE</button>
                    <button type="button" class="mcnc-set-tab ${activeTab === 'DISPLAY' ? 'active' : ''}" data-stab="DISPLAY">02 DISPLAY</button>
                    <button type="button" class="mcnc-set-tab ${activeTab === 'BOARD' ? 'active' : ''}" data-stab="BOARD">03 ROIs/SOPs</button>
                    ${isAdmin ? `<button type="button" class="mcnc-set-tab ${activeTab === 'ADMIN' ? 'active' : ''}" data-stab="ADMIN">04 ADMIN</button>` : ''}
                </div>
                <div>${bodyHtml}</div>
            </div>
        `;

        modal.querySelector('#mcnc-set-close').addEventListener('click', () => modal.classList.remove('open'));
        modal.querySelectorAll('.mcnc-set-tab').forEach((btn) => {
            btn.addEventListener('click', () => {
                activeTab = btn.getAttribute('data-stab');
                renderModal();
            });
        });

        const helpBtn = modal.querySelector('#mcnc-set-help-toggle');
        if (helpBtn) {
            helpBtn.addEventListener('click', () => {
                localStorage.setItem(HELP_KEY, isHelpHidden() ? '0' : '1');
                applyHelpVisibility();
                renderModal();
            });
        }

        const pwdBtn = modal.querySelector('#mcnc-set-pwd');
        if (pwdBtn) {
            pwdBtn.addEventListener('click', () => {
                modal.classList.remove('open');
                const orig = document.getElementById('mcnc-pwd-open-btn');
                if (orig) orig.click();
            });
        }

        const accBtn = modal.querySelector('#mcnc-set-account');
        if (accBtn) {
            accBtn.addEventListener('click', () => {
                modal.classList.remove('open');
                const orig = document.getElementById('mcnc-usage-trigger');
                if (orig) orig.click();
            });
        }

        const outBtn = modal.querySelector('#mcnc-set-logout');
        if (outBtn) {
            outBtn.addEventListener('click', () => {
                const orig = document.getElementById('mcnc-logout-btn');
                if (orig) orig.click();
            });
        }

        const invBtn = modal.querySelector('#mcnc-set-invite');
        if (invBtn) {
            invBtn.addEventListener('click', () => {
                modal.classList.remove('open');
                const orig = document.getElementById('mcnc-invite-open-btn');
                if (orig) orig.click();
            });
        }

        const tSel = modal.querySelector('#mcnc-set-tenant');
        if (tSel) {
            tSel.addEventListener('change', (e) => {
                const origSel = document.getElementById('mcnc-tenant-switcher');
                if (origSel) {
                    origSel.value = e.target.value;
                    origSel.dispatchEvent(new Event('change'));
                } else {
                    sessionStorage.setItem('mcnc_target_tenant', e.target.value);
                    window.dispatchEvent(new CustomEvent('mcnc:tenant-changed', { detail: { tenant: e.target.value } }));
                }
            });
        }
    }

    function injectGear() {
        ensureStyles();
        applyHelpVisibility();
        const hud = document.getElementById('mcnc-floating-hud');
        if (!hud || document.getElementById('mcnc-settings-gear-btn')) return;

        const gear = document.createElement('button');
        gear.id = 'mcnc-settings-gear-btn';
        gear.type = 'button';
        gear.innerHTML = '&#9881; SETTINGS';
        gear.title = 'Open Settings (Profile, [?] Help Toggle, ROIs/SOPs, Admin)';
        gear.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            renderModal();
            document.getElementById('mcnc-settings-modal').classList.add('open');
        });
        hud.appendChild(gear);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', injectGear);
    } else {
        injectGear();
    }
    setInterval(injectGear, 500);
})();
// MCNC_SETTINGS_STYLE_V2: Low-key slate/gray Settings button placed LEFT of HQ // MIKE
(function refineMcncSettingsButton() {
    function applyCss() {
        if (document.getElementById('mcnc-settings-v2-style')) return;
        const style = document.createElement('style');
        style.id = 'mcnc-settings-v2-style';
        style.textContent = `
            #mcnc-settings-gear-btn {
                order: -1 !important;
                background: #0b0f17 !important;
                color: #cbd5e1 !important;
                border: 1px solid #2c3544 !important;
                border-radius: 5px !important;
                padding: 5px 11px !important;
                font-family: 'JetBrains Mono', 'Consolas', monospace !important;
                font-size: 10px !important;
                font-weight: 700 !important;
                letter-spacing: 0.7px !important;
                display: inline-flex !important;
                align-items: center !important;
                gap: 6px !important;
                box-shadow: none !important;
                transition: border-color 0.18s, color 0.18s, background 0.18s !important;
            }
            #mcnc-settings-gear-btn:hover {
                background: #131926 !important;
                border-color: #475569 !important;
                color: #f1f5f9 !important;
            }
            #mcnc-settings-gear-btn svg {
                width: 12px;
                height: 12px;
                stroke: #94a3b8;
                fill: none;
                stroke-width: 2;
                flex-shrink: 0;
            }
            #mcnc-settings-gear-btn:hover svg {
                stroke: #cbd5e1;
            }
        `;
        document.head.appendChild(style);
    }

    function updateGear() {
        applyCss();
        const hud = document.getElementById('mcnc-floating-hud');
        const gear = document.getElementById('mcnc-settings-gear-btn');
        if (!hud || !gear) return;

        // MCNC_SETTINGS_CENTER_V3 handles positioning on document.body (no DOM tug-of-war)

        // Replace unicode gold cog with crisp standard gray SVG cog
        if (!gear.querySelector('svg')) {
            gear.innerHTML = `<svg viewBox="0 0 24 24" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"></path></svg><span>SETTINGS</span>`;
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', updateGear);
    } else {
        updateGear();
    }
    setInterval(updateGear, 500);
})();
// MCNC_SETTINGS_CENTER_V3: Dynamically center SETTINGS between TODO and HQ // MIKE
(function centerMcncSettingsButton() {
    function findTodoButton() {
        const buttons = Array.from(document.querySelectorAll('button, a, div[role="button"]'));
        return buttons.find((el) => {
            if (el.id === 'mcnc-settings-gear-btn' || el.offsetParent === null) return false;
            const txt = (el.textContent || '').trim().toUpperCase();
            return txt.includes('TODO') && el.getBoundingClientRect().top < 120 && el.getBoundingClientRect().width < 220;
        }) || null;
    }

    function positionCentered() {
        const gear = document.getElementById('mcnc-settings-gear-btn');
        const hud  = document.getElementById('mcnc-floating-hud');
        if (!gear || !hud) return;

        // Move gear to body so fixed coordinates aren't clipped by #mcnc-floating-hud
        if (gear.parentElement !== document.body) {
            document.body.appendChild(gear);
        }

        const todoBtn = findTodoButton();
        const hudRect = hud.getBoundingClientRect();
        const gearRect = gear.getBoundingClientRect();

        if (!todoBtn || hudRect.width === 0) return;

        const todoRect = todoBtn.getBoundingClientRect();
        const gapLeft = todoRect.right;
        const gapRight = hudRect.left;
        const gapWidth = gapRight - gapLeft;

        // Vertically align with HQ // MIKE
        const centerY = hudRect.top + (hudRect.height / 2);

        if (gapWidth > gearRect.width + 16) {
            const centerX = gapLeft + (gapWidth / 2);
            gear.style.setProperty('position', 'fixed', 'important');
            gear.style.setProperty('left', `${Math.round(centerX - gearRect.width / 2)}px`, 'important');
            gear.style.setProperty('top', `${Math.round(centerY - gearRect.height / 2)}px`, 'important');
            gear.style.setProperty('right', 'auto', 'important');
            gear.style.setProperty('z-index', '100010', 'important');
        }
    }

    window.addEventListener('resize', positionCentered);
    window.addEventListener('scroll', positionCentered, { passive: true });
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', positionCentered);
    } else {
        positionCentered();
    }
    setInterval(positionCentered, 400);
})();

// === MCNC_HQ_SEND_INVITE_START ===
(function initMcncVipInviteButton() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  if (window.__mcncVipInviteInit) return;
  window.__mcncVipInviteInit = true;

  var API_URL = (location.hostname === 'localhost' || location.hostname === '127.0.0.1' || location.hostname === 'api.rhythmtradingco.com')
    ? '/api/invites/send-vip'
    : 'https://api.rhythmtradingco.com/api/invites/send-vip';

  function ensureStyles() {
    if (document.getElementById('mcnc-vip-invite-style')) return;
    var st = document.createElement('style');
    st.id = 'mcnc-vip-invite-style';
    st.textContent = [
      '#mcnc-hq-send-invite-btn{display:inline-flex;align-items:center;margin-left:8px;padding:5px 11px;border-radius:6px;border:1px solid #DAA520;background:linear-gradient(135deg,#3a2810 0%,#1c1306 100%);color:#FFE082;font-weight:900;font-size:11px;letter-spacing:0.8px;text-transform:uppercase;cursor:pointer;vertical-align:middle;line-height:1.2;transition:all .15s ease;}',
      '#mcnc-hq-send-invite-btn:hover{background:#f5c542;color:#0b0d12;box-shadow:0 0 12px rgba(245,197,66,.4);}',
      '#mcnc-vip-modal-backdrop{display:none;position:fixed;inset:0;z-index:2147483000;background:rgba(4,6,12,.82);backdrop-filter:blur(4px);align-items:center;justify-content:center;padding:16px;}',
      '#mcnc-vip-modal-backdrop.open{display:flex;}',
      '#mcnc-vip-modal{width:100%;max-width:480px;background:#0e121b;border:1px solid #daa520;border-radius:10px;padding:24px;color:#e2e8f0;font-family:Segoe UI,Arial,sans-serif;box-shadow:0 20px 60px rgba(0,0,0,.75);}',
      '#mcnc-vip-modal-hdr{display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;}',
      '#mcnc-vip-modal-hdr h3{margin:0;color:#f5c542;font-size:17px;letter-spacing:.6px;text-transform:uppercase;}',
      '#mcnc-vip-close{background:transparent;border:none;color:#94a3b8;font-size:14px;font-weight:700;cursor:pointer;padding:4px 8px;}',
      '#mcnc-vip-close:hover{color:#ffffff;}',
      '.mcnc-vip-sub{margin:0 0 16px;color:#94a3b8;font-size:13px;line-height:1.45;}',
      '.mcnc-vip-lbl{display:block;font-size:11px;letter-spacing:.8px;color:#94a3b8;text-transform:uppercase;margin:12px 0 5px;}',
      '.mcnc-vip-inp,.mcnc-vip-txt{width:100%;box-sizing:border-box;background:#07090f;border:1px solid #2b3244;border-radius:6px;padding:10px 12px;color:#ffffff;font-size:14px;font-family:inherit;}',
      '.mcnc-vip-inp:focus,.mcnc-vip-txt:focus{outline:none;border-color:#f5c542;}',
      '.mcnc-vip-txt{min-height:92px;resize:vertical;}',
      '#mcnc-vip-submit{width:100%;margin-top:16px;padding:12px;border:none;border-radius:6px;background:#f5c542;color:#0a0c12;font-weight:800;font-size:13px;letter-spacing:.8px;text-transform:uppercase;cursor:pointer;}',
      '#mcnc-vip-submit:disabled{opacity:.6;cursor:wait;}',
      '#mcnc-vip-status{margin-top:12px;font-size:13px;min-height:18px;font-weight:600;}'
    ].join('\n');
    document.head.appendChild(st);
  }

  function ensureModal() {
    if (document.getElementById('mcnc-vip-modal-backdrop')) return;
    ensureStyles();

    var wrap = document.createElement('div');
    wrap.id = 'mcnc-vip-modal-backdrop';
    wrap.innerHTML = [
      '<div id="mcnc-vip-modal" role="dialog" aria-modal="true">',
      '  <div id="mcnc-vip-modal-hdr">',
      '    <h3>Send Client Invite</h3>',
      '    <button type="button" id="mcnc-vip-close">[ X ]</button>',
      '  </div>',
      '  <p class="mcnc-vip-sub">Sends a branded invite from Mike pointing to <strong>rhythmtradingco.com</strong> with instructions on how to request a free Read-Only MCNC trial.</p>',
      '  <form id="mcnc-vip-form">',
      '    <label class="mcnc-vip-lbl" for="mcnc-vip-name">Client Name</label>',
      '    <input class="mcnc-vip-inp" id="mcnc-vip-name" type="text" placeholder="e.g. John" required />',
      '    <label class="mcnc-vip-lbl" for="mcnc-vip-email">Client Email Address</label>',
      '    <input class="mcnc-vip-inp" id="mcnc-vip-email" type="email" placeholder="client@example.com" required />',
      '    <label class="mcnc-vip-lbl" for="mcnc-vip-note">Personalized Message (Optional)</label>',
      '    <textarea class="mcnc-vip-txt" id="mcnc-vip-note" placeholder="e.g. Thought of you when I wrapped this up — take a look before our Dec 22 launch."></textarea>',
      '    <button type="submit" id="mcnc-vip-submit">Send Invite Email</button>',
      '    <div id="mcnc-vip-status"></div>',
      '  </form>',
      '</div>'
    ].join('\n');
    document.body.appendChild(wrap);

    var closeBtn = document.getElementById('mcnc-vip-close');
    var form = document.getElementById('mcnc-vip-form');
    var statusEl = document.getElementById('mcnc-vip-status');
    var submitBtn = document.getElementById('mcnc-vip-submit');

    function closeModal() { wrap.classList.remove('open'); }
    closeBtn.addEventListener('click', closeModal);
    wrap.addEventListener('click', function (e) { if (e.target === wrap) closeModal(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeModal(); });

    form.addEventListener('submit', async function (e) {
      e.preventDefault();
      var name = document.getElementById('mcnc-vip-name').value.trim();
      var email = document.getElementById('mcnc-vip-email').value.trim();
      var note = document.getElementById('mcnc-vip-note').value.trim();

      statusEl.style.color = '#f5c542';
      statusEl.textContent = 'Sending personalized invite...';
      submitBtn.disabled = true;

      try {
        var res = await fetch(API_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: name, email: email, note: note })
        });
        var data = await res.json().catch(function () { return {}; });
        if (res.ok && data.success) {
          statusEl.style.color = '#4ade80';
          statusEl.textContent = 'SENT: ' + (data.message || ('Invite delivered to ' + email));
          form.reset();
        } else {
          statusEl.style.color = '#f87171';
          statusEl.textContent = 'ERROR: ' + (data.error || ('HTTP ' + res.status));
        }
      } catch (err) {
        statusEl.style.color = '#f87171';
        statusEl.textContent = 'Could not reach MCNC server (' + err.message + ').';
      } finally {
        submitBtn.disabled = false;
      }
    });
  }

  function openModal() {
    ensureModal();
    var st = document.getElementById('mcnc-vip-status');
    if (st) st.textContent = '';
    document.getElementById('mcnc-vip-modal-backdrop').classList.add('open');
    var nameInput = document.getElementById('mcnc-vip-name');
    if (nameInput) setTimeout(function () { nameInput.focus(); }, 40);
  }

  function attachButton() {
    var hqTrigger = document.getElementById('mcnc-owner-hq-trigger');
    if (!hqTrigger) return;
    if (document.getElementById('mcnc-hq-send-invite-btn')) return;
    ensureStyles();

    var btn = document.createElement('span');
    btn.id = 'mcnc-hq-send-invite-btn';
    btn.className = 'mcnc-hud-badge';
    btn.setAttribute('role', 'button');
    btn.setAttribute('tabindex', '0');
    btn.textContent = 'SEND INVITE';
    btn.title = 'Send a personalized preview invite to a client';
    btn.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      openModal();
    });

    hqTrigger.insertAdjacentElement('afterend', btn);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', attachButton);
  } else {
    attachButton();
  }

  var obs = new MutationObserver(attachButton);
  obs.observe(document.documentElement || document.body, { childList: true, subtree: true });
  setInterval(attachButton, 1000);
})();
// === MCNC_HQ_SEND_INVITE_END ===
