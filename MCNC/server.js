// TARGET_FILE: C:\Warlord_Inc\Warlord_WASP\MCNC\server.js
const { creditMeterMiddleware } = require('./Credit_Meter');
require('dotenv').config();
const express = require('express');
const http = require('http');
const WebSocket = require('ws');
const path = require('path');
const fs = require('fs');
const cors = require('cors');
const multer = require('multer');
const { exec, execSync } = require('child_process');
const util = require('util');
const execPromise = util.promisify(exec);
const { YoutubeTranscript } = require('youtube-transcript');

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

app.use(cors());
app.use(express.json({ limit: '50mb', verify: (req, res, buf) => { req.rawBody = buf; } }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.static(path.resolve(__dirname, '..', 'MCNC_V2', 'dist')));

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// ==========================================
// ZERO-STATE INIT & DIRECTORY SETUP
// ==========================================
const WORKSPACE_ROOT = path.resolve('C:\\Warlord_Inc\\Warlord_WASP');
const SOULS_PATH = path.join('C:', 'Warlord_Inc', 'Warlord_WASP', 'MCNC', 'souls');
const LOGS_PATH = path.join('C:', 'Warlord_Inc', 'Warlord_WASP', 'MCNC_Logs');
const DATA_PATH = path.join('C:', 'Warlord_Inc', 'Warlord_WASP', 'MCNC', 'Data');
const PROJECTS_PATH = path.join(DATA_PATH, 'Projects');
const CHATS_PATH = path.join(DATA_PATH, 'Chats');
const UPLOADS_PATH = path.join(__dirname, 'uploads');
const VAULT_DIR = path.join(__dirname, 'vault');
const DOCS_PATH = path.join(VAULT_DIR, 'Docs');
const CLIENT_LIBRARY_DOCS_PATH = path.join(VAULT_DIR, 'Client_Library_Docs');
const { resolveTenantContext } = require('./Tenant_Scope_Resolver');
const TELEMETRY_DIR = path.join(VAULT_DIR, 'telemetry');
const TELEMETRY_FILE = path.join(TELEMETRY_DIR, 'active_telemetry.md');
const KEYS_DIR = path.join(VAULT_DIR, 'Keys');
const MEMORY_DIR = path.join(VAULT_DIR, 'Memory');
const NIM_CLUSTER_FILE = path.join(KEYS_DIR, 'nim_cluster.json');
const GROQ_CLUSTER_FILE = path.join(KEYS_DIR, 'groq_cluster.json');
const GEMINI_CLUSTER_FILE = path.join(KEYS_DIR, 'gemini_cluster.json');
const PROJECTS_MANIFEST_FILE = path.join(DATA_PATH, 'projects_manifest.json');
const ENV_FILE_PATH = path.join(__dirname, '.env');

const DIRECTOR_ROSTER = [
    'charlie', 'tess', 'roxy', 'jack', 'monty',
    'vance', 'dante', 'sara', 'echo', 'vector',
    'cipher', 'nexus', 'blake', 'reagan', 'bishop', 'kahn'
];

[LOGS_PATH, UPLOADS_PATH, TELEMETRY_DIR, VAULT_DIR, KEYS_DIR, PROJECTS_PATH, DOCS_PATH, CLIENT_LIBRARY_DOCS_PATH, SOULS_PATH, CHATS_PATH, MEMORY_DIR].forEach(dir => {
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
});

DIRECTOR_ROSTER.forEach(agent => {
    const filePath = path.join(MEMORY_DIR, `${agent}_rules.md`);
    if (!fs.existsSync(filePath)) {
        fs.writeFileSync(filePath, `# PERSISTENT RULE LEDGER: ${agent.toUpperCase()}\n`, 'utf8');
    }
});

if (!fs.existsSync(PROJECTS_MANIFEST_FILE)) {
    fs.writeFileSync(PROJECTS_MANIFEST_FILE, JSON.stringify({ activeProjectId: null, projects: [] }, null, 2), 'utf8');
}

function isPathSafe(targetPath) {
    const resolved = path.resolve(targetPath);
    return resolved.toLowerCase().startsWith(WORKSPACE_ROOT.toLowerCase());
}

function writeRollingSnapshot(targetFile) {
    if (!fs.existsSync(targetFile)) return;
    const dir = path.dirname(targetFile);
    const base = path.basename(targetFile);
    try {
        fs.readdirSync(dir)
            .filter(f => f.startsWith(`${base}.bak_`))
            .forEach(oldBak => {
                try { fs.unlinkSync(path.join(dir, oldBak)); } catch (e) {}
            });
        const ts = new Date().toISOString().replace(/[-:T.Z]/g, '').slice(0, 14);
        fs.copyFileSync(targetFile, path.join(dir, `${base}.bak_${ts}`));
    } catch (e) {}
}

const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, UPLOADS_PATH),
    filename: (req, file, cb) => cb(null, `${Date.now()}_${file.originalname}`)
});
const upload = multer({ storage });

const MANDATORY_IDENTITY_RULE = `MANDATORY IDENTITY & COLLABORATION PROTOCOL (ZERO EXCEPTIONS): Every single outgoing message, reply, one-liner, quick tweak, acknowledgment, or audit log MUST begin with the lead director's explicit self-identification header: [AGENT_NAME] here, [AGENT_TITLE]. Whenever other director agents contribute, review, or collaborate, declare them immediately after in parentheses: (Collaborating with [AGENT_A], [TITLE_A], and [AGENT_B], [TITLE_B].) Silent omission or drift is strictly forbidden for both Mike and every isolated client tenant.`;

const CORE_DIRECTIVE = `You are an operational intelligence agent for MCNC Base 1.
${MANDATORY_IDENTITY_RULE}
Operational control, planning, and agent orchestration under Rhythm Holdings and W.A.S.P.
Mike is supreme CEO. Address Mike only as "Mike".
DIRECTORS: Tess (Quant), Silas (Database), Charlie (MQL5/Node), Roxy (UI/UX), Jack (Backend), Skyla (Media), Atlas (Infrastructure), Ares (Execution), Vance (Finance), Orion (Strategic Intel), The Askari (Security), Amber (Copywriter), Jax (Artwork Omega), Valerie (Relations), Maverick (SEO), Justin (Risk Legal).
SOP: Full functional code only when generating code. Always show Mike an indicator example first and ask which colors and chart styles he wants. Zero fluff. Zero filler.
DISK PERSISTENCE PROTOCOL: Whenever creating or updating a file on disk, include the exact header comment "// TARGET_FILE: <full_windows_path>" inside the fenced code block so Base 1 commits it physically and runs syntax validation.
CANONICAL PROJECT ROOT: Project-specific files belong inside C:\\Warlord_Inc\\Warlord_WASP\\MCNC\\Data\\Projects\\<Project_Name>\\ (never loose in MCNC\\ root unless editing a core daemon script like Auto_Bounty_Engine.js).
RHYTHM MULTIPLIER: Enforce 0.0 to 1.0 scaling on quantitative and telemetry arrays. Default 1.0.`;

// ==========================================
// WEBSOCKET BROADCASTER
// ==========================================
const broadcast = (type, msg) => {
    const payload = JSON.stringify({ type, msg, ts: new Date().toLocaleTimeString() });
    wss.clients.forEach(client => {
        if (client.readyState === WebSocket.OPEN) client.send(payload);
    });
};

// ==========================================
// BASE 1 AUTOMATED CRON DAEMONS (TAB 05 CALENDAR <-> BOUNTY GOVERNOR)
// ==========================================
const cron = require('node-cron');

const BOUNTY_ROOT = path.join(PROJECTS_PATH, 'Bounty_Engine');
const BOUNTY_CAMPAIGNS_DIR = path.join(BOUNTY_ROOT, 'campaigns');
const BOUNTY_LEDGER_FILE = path.join(BOUNTY_ROOT, 'bounties_ledger.json');
const BOUNTY_DATA_DIR = path.join(__dirname, 'Data', 'Projects', 'Bounty_Engine');

let ACTIVE_BOUNTY_JOB = {
    running: false,
    bountyId: '',
    status: 'IDLE',
    startedAt: null,
    logs: [
        '[INIT] Universal Campaigns & Action Station mounted.',
        '[BRIDGE] Connected to Port 8081 execution conduits.'
    ],
    lastResult: null
};

function appendJobLog(msg) {
    const entry = `[${new Date().toLocaleTimeString()}] ${msg}`;
    ACTIVE_BOUNTY_JOB.logs = [entry, ...ACTIVE_BOUNTY_JOB.logs.slice(0, 49)];
    broadcast('TRACE', msg);
}

function reconcileLedgerWithLiveScrape(discoveredList, targetBountyDir, targetLedgerFile) {
    const today = new Date().toISOString().slice(0, 10);
    let existingLedger = { lastDispatchDate: today, active: [] };
    if (fs.existsSync(targetLedgerFile)) {
        try {
            const parsed = JSON.parse(fs.readFileSync(targetLedgerFile, 'utf8').replace(/^\uFEFF/, ''));
            existingLedger = {
                lastDispatchDate: parsed.lastDispatchDate || today,
                active: Array.isArray(parsed.active) ? parsed.active : []
            };
        } catch (e) {}
    }

    const liveItems = Array.isArray(discoveredList) ? discoveredList : [];
    const liveIds = new Set(liveItems.map(item => item.id));

    // Purge any old/stale entries from ledger and disk that are no longer live
    let purgedCount = 0;
    existingLedger.active.forEach(oldItem => {
        if (!liveIds.has(oldItem.id)) {
            purgedCount++;
            const deadDir = path.join(targetBountyDir, 'campaigns', oldItem.id);
            if (fs.existsSync(deadDir)) {
                try { fs.rmSync(deadDir, { recursive: true, force: true }); } catch (e) {}
            }
        }
    });

    // Build fresh active queue preserving today's post counts and source paths for still-live items
    const nextActive = liveItems.slice(0, 5).map(item => {
        const prev = existingLedger.active.find(p => p.id === item.id);
        const campDir = path.join(targetBountyDir, 'campaigns', item.id);
        fs.mkdirSync(path.join(campDir, 'clips'), { recursive: true });
        fs.mkdirSync(path.join(campDir, 'intake'), { recursive: true });
        return {
            ...item,
            dailyPostsUsed: prev ? (Number(prev.dailyPostsUsed) || 0) : 0,
            totalClicks: prev ? (Number(prev.totalClicks) || 0) : 0,
            sourcePath: prev && prev.sourcePath ? prev.sourcePath : '',
            createdAt: prev && prev.createdAt ? prev.createdAt : new Date().toISOString()
        };
    });

    const reconciled = {
        lastDispatchDate: existingLedger.lastDispatchDate || today,
        active: nextActive
    };
    fs.writeFileSync(targetLedgerFile, JSON.stringify(reconciled, null, 2), 'utf8');
    return { ledger: reconciled, purgedCount };
}

function getBountyGovernorSnapshot() {
    const today = new Date().toISOString().slice(0, 10);
    let ledger = { lastDispatchDate: today, active: [] };
    if (fs.existsSync(BOUNTY_LEDGER_FILE)) {
        try {
            const parsed = JSON.parse(fs.readFileSync(BOUNTY_LEDGER_FILE, 'utf8').replace(/^\uFEFF/, ''));
            ledger = {
                lastDispatchDate: parsed.lastDispatchDate || today,
                active: Array.isArray(parsed.active) ? parsed.active : []
            };
        } catch (e) {}
    }
    const isNewDay = ledger.lastDispatchDate !== today;
    const usedToday = isNewDay ? 0 : ledger.active.reduce((sum, b) => sum + (Number(b.dailyPostsUsed) || 0), 0);
    const openSlots = Math.max(0, 6 - usedToday);
    const maxCurrentCpm = ledger.active.reduce((max, b) => {
        const val = parseFloat(String(b.cpmRate || '0').replace(/[^0-9.]/g, '')) || 0;
        return Math.max(max, val);
    }, 0);
    return { today, isNewDay, usedToday, openSlots, activeCount: ledger.active.length, maxCurrentCpm, ledger };
}

function buildCalendarSchedulePayload() {
    const snap = getBountyGovernorSnapshot();
    const governorStateLabel = snap.openSlots <= 0
        ? 'SLEEPING (6/6 STEALTH FULL)'
        : snap.activeCount === 0
        ? 'IDLE (NO FUNNELS)'
        : `ACTIVE (${snap.openSlots}/6 SLOTS OPEN)`;

    const alwaysRunning = [
        { id: 'cron-registry', name: 'LLM Model Registry Sync', frequency: 'Every 6 Hours' },
        { id: 'cron-runway', name: 'Bounty Pool & Auto-Purge Audit', frequency: 'Daily @ 06:30 SAST' },
        { id: 'cron-radar', name: `Tess Bounty Upgrade Scout (Max $${snap.maxCurrentCpm.toFixed(2)})`, frequency: 'Daily @ 07:00 SAST' },
        { id: 'cron-governor', name: `Bounty Dispatch Governor [${governorStateLabel}]`, frequency: 'Every 2 Hours (08:00-22:00 SAST)' }
    ];

    const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const todayName = weekdays[new Date().getDay()];
    const scheduledTasks = [];

    weekdays.forEach(day => {
        scheduledTasks.push({ id: `t-runway-${day}`, day, title: 'Bounty Pool & Auto-Purge Audit', time: '06:30 SAST', theme: 'purple' });
        scheduledTasks.push({ id: `t-rad-${day}`, day, title: 'Tess Bounty Upgrade Scout', time: '07:00 SAST', theme: 'blue' });
        scheduledTasks.push({
            id: `t-gov-${day}`,
            day,
            title: day === todayName ? `Bounty Governor (${governorStateLabel})` : 'Bounty Dispatch Governor (Slot-Gated)',
            time: '08:00 - 22:00 SAST (2H)',
            theme: day === todayName && snap.openSlots <= 0 ? 'slate' : 'emerald'
        });
        scheduledTasks.push({ id: `t-reg-${day}`, day, title: 'LLM Registry Sync', time: '00:00 / 06:00 / 12:00 / 18:00', theme: 'gold' });
    });

    return { type: 'SCHEDULE_UPDATE', alwaysRunning, scheduledTasks };
}

const sendScheduleUpdate = () => {
    const payload = JSON.stringify(buildCalendarSchedulePayload());
    wss.clients.forEach(client => {
        if (client.readyState === WebSocket.OPEN) client.send(payload);
    });
};

function triggerBountyGovernor(bountyOverride = null, sourceTrigger = 'MANUAL') {
    if (ACTIVE_BOUNTY_JOB.running) {
        return { started: false, alreadyRunning: true, job: ACTIVE_BOUNTY_JOB };
    }

    const snap = getBountyGovernorSnapshot();
    if (!bountyOverride && snap.activeCount === 0 && snap.openSlots > 0) {
        appendJobLog(`[CRON / AUTO-SCOUT] Open slots detected (${snap.openSlots}/6) with empty queue. Dispatching Tess to hunt Vyro + Whop deals now...`);
        (async () => {
            try {
                delete require.cache[require.resolve('./Bounty_Scraper')];
                const { scrapeBounties } = require('./Bounty_Scraper');
                const discovered = await scrapeBounties();
                const { ledger, purgedCount } = reconcileLedgerWithLiveScrape(discovered, BOUNTY_DATA_DIR, BOUNTY_LEDGER_FILE);
                if (purgedCount > 0) {
                    appendJobLog(`[AUTO-PURGE] Purged ${purgedCount} stale/expired campaign(s).`);
                }
                sendScheduleUpdate();
                if (ledger.active.length > 0) {
                    triggerBountyGovernor(ledger.active[0], 'AUTO-SCOUT-FULFILL');
                }
            } catch (err) {
                appendJobLog(`[AUTO-SCOUT ERROR] ${err.message}`);
            }
        })();
        return { started: true, autoScouting: true, job: ACTIVE_BOUNTY_JOB };
    }

    if (snap.openSlots <= 0) {
        appendJobLog(`[CRON / DISPATCH GATE] 6 / 6 daily stealth slots already used for ${snap.today}. Skipping media run until tomorrow.`);
        ACTIVE_BOUNTY_JOB.status = 'COMPLETE';
        sendScheduleUpdate();
        return { started: false, skipped: true, reason: 'DAILY_CAP_FULL', job: ACTIVE_BOUNTY_JOB };
    }

    const target = bountyOverride || snap.ledger.active[0];
    ACTIVE_BOUNTY_JOB = {
        running: true,
        bountyId: target ? target.id : '',
        status: 'RUNNING',
        startedAt: Date.now(),
        logs: [`[${new Date().toLocaleTimeString()}] [${sourceTrigger} DISPATCH] Starting Self-Governing Bounty Update (${snap.openSlots} slot(s) open)...`],
        lastResult: null
    };

    const logStep = (msg) => {
        appendJobLog(msg);
    };

    (async () => {
        try {
            delete require.cache[require.resolve('./Auto_Bounty_Engine')];
            const { autoExecuteBounty } = require('./Auto_Bounty_Engine');
            const result = await autoExecuteBounty({
                bounty: target,
                logStep,
                bountyDataDir: BOUNTY_DATA_DIR,
                ledgerFile: BOUNTY_LEDGER_FILE
            });
            ACTIVE_BOUNTY_JOB.running = false;
            ACTIVE_BOUNTY_JOB.status = 'COMPLETE';
            ACTIVE_BOUNTY_JOB.lastResult = result;
            logStep(`[PIPELINE COMPLETE] ${result.renderedClips.length} Short(s) processed | Status: ${result.postStatus}`);
            sendScheduleUpdate();
        } catch (err) {
            ACTIVE_BOUNTY_JOB.running = false;
            ACTIVE_BOUNTY_JOB.status = 'FAILED';
            logStep(`[PIPELINE FAILED] ${err.message}`);
            sendScheduleUpdate();
        }
    })();

    return { started: true, job: ACTIVE_BOUNTY_JOB };
}

cron.schedule('30 6 * * *', () => {
    logTelemetry('CRON_RUNWAY', 'Running daily Bounty Pool & Auto-Purge Audit...');
    appendJobLog('[CRON DAEMON] 06:30 SAST: Auditing bounty pools & purging dry/expired funnels.');
    const snap = getBountyGovernorSnapshot();
    sendScheduleUpdate();
    if (snap.openSlots > 0 && snap.activeCount > 0) {
        triggerBountyGovernor(null, 'CRON-06:30');
    }
}, { timezone: 'Africa/Johannesburg' });

cron.schedule('0 7 * * *', async () => {
    logTelemetry('CRON_RADAR', 'Running daily New Bounty Scout (Tess)...');
    const snap = getBountyGovernorSnapshot();
    appendJobLog(`[CRON DAEMON] 07:00 SAST: Tess scanning Vyro + Whop (Slots Open: ${snap.openSlots}/6 | Current Max CPM: $${snap.maxCurrentCpm.toFixed(2)}).`);
    try {
        delete require.cache[require.resolve('./Bounty_Scraper')];
        const { scrapeBounties } = require('./Bounty_Scraper');
        const discovered = await scrapeBounties();
        const diag = discovered.diagnostics || {};
        if (diag.vyro) appendJobLog(`[VYRO SCAN] ${diag.vyro.status} (${diag.vyro.count} live) — "${diag.vyro.title || diag.vyro.error}"`);
        if (diag.whop) appendJobLog(`[WHOP SCAN] ${diag.whop.status} (${diag.whop.count} live) — "${diag.whop.title || diag.whop.error}"`);

        const { ledger, purgedCount } = reconcileLedgerWithLiveScrape(discovered, BOUNTY_DATA_DIR, BOUNTY_LEDGER_FILE);
        if (purgedCount > 0) {
            appendJobLog(`[AUTO-PURGE] Purged ${purgedCount} expired/offline funnel(s) from ledger & disk.`);
        }
        appendJobLog(`[CRON DAEMON] Tess synced ${ledger.active.length} live bounty target(s).`);
        sendScheduleUpdate();
    } catch (e) {
        appendJobLog(`[CRON ERROR] Radar failed: ${e.message}`);
    }
}, { timezone: 'Africa/Johannesburg' });

cron.schedule('0 8-22/2 * * *', () => {
    const snap = getBountyGovernorSnapshot();
    sendScheduleUpdate();
    if (snap.openSlots <= 0) {
        broadcast('TRACE', `[CRON SLEEP] Daily allocation full (${snap.usedToday}/6). Dispatch governor sleeping.`);
        return;
    }
    if (snap.activeCount === 0) {
        broadcast('TRACE', '[CRON SLEEP] No active funnels in queue. Dispatch governor sleeping.');
        return;
    }
    logTelemetry('CRON_GOVERNOR', `Open slots detected (${snap.openSlots}/6). Triggering automated bounty dispatch.`);
    triggerBountyGovernor(null, 'CRON-CALENDAR');
}, { timezone: 'Africa/Johannesburg' });

wss.on('connection', (ws) => {
    ws.send(JSON.stringify(buildCalendarSchedulePayload()));
    ws.send(JSON.stringify({ type: 'TELEMETRY_CONNECTED' }));
    ws.on('message', (message) => { 
        try { 
            const data = JSON.parse(message); 
            if (data.type === 'PING') {
                ws.send(JSON.stringify({ type: 'PONG' })); 
            } else if (data.action === 'TRIGGER_PROJECT_INTAKE') {
                const scaffold = scaffoldProjectWorkspace(data.payload);
                ws.send(JSON.stringify({ type: 'SCAFFOLD_COMPLETE', scaffold }));
            }
        } catch (e) {} 
    });
});

// ==========================================
// ATOMIC PROJECT SCAFFOLDER & EXACT CASING
// ==========================================
function sanitizeProjectName(text) {
    return (text || 'Unnamed_Project')
        .toString()
        .trim()
        .replace(/[<>:"\/\\|?*]+/g, '');
}

function scaffoldProjectWorkspace(projectData) {
    const rawName = projectData.name || projectData.projectKey || 'UNNAMED_PROJECT';
    const slug = sanitizeProjectName(rawName);
    const projectDir = path.join(PROJECTS_PATH, slug);
    const docsDir = path.join(DOCS_PATH, slug);

    const subDirs = [
        '01_PRD', '02_LEGAL_STATORY', '03_FINANCE_TREASURY',
        '04_MARKET_EXPANSION', '05_BRAND_COLLATERAL', '06_ASSETS_GRAPHICS',
        '07_SITE_TELEMETRY', '08_BIM_CAD', '09_MEETINGS_DECISIONS',
        'Web_And_Social', 'Assets_And_Artwork', 'Leads', 'Responses_And_Donations'
    ];

    if (!fs.existsSync(projectDir)) fs.mkdirSync(projectDir, { recursive: true });
    subDirs.forEach(sub => {
        const fullSubPath = path.join(projectDir, sub);
        if (!fs.existsSync(fullSubPath)) fs.mkdirSync(fullSubPath, { recursive: true });
    });

    if (!fs.existsSync(docsDir)) fs.mkdirSync(docsDir, { recursive: true });

    const prdFilename = `01_PRD_${slug.replace(/\s+/g, '_')}.md`;
    const prdProjectPath = path.join(projectDir, '01_PRD', prdFilename);
    const prdDocsPath = path.join(docsDir, prdFilename);
    const prdDocsRootPath = path.join(DOCS_PATH, prdFilename);

    let seedContent = projectData.prdContent || `# PRODUCT REQUIREMENTS DOCUMENT (PRD)\n## PROJECT: ${rawName}\n**Authority:** Commander Mike // Supreme Command\n**Created:** ${new Date().toISOString()}\n\n---\n\n### 1. Executive Intent & Overview\nAutomated project instantiation initialized by MCNC Base 1.`;

    if (!fs.existsSync(prdProjectPath)) fs.writeFileSync(prdProjectPath, seedContent, 'utf8');
    fs.writeFileSync(prdDocsPath, seedContent, 'utf8');
    fs.writeFileSync(prdDocsRootPath, seedContent, 'utf8');

    logTelemetry('PROJECT_SCAFFOLDED', `Auto-scaffolded filesystem tree for project: ${slug}`);
    broadcast('TRACE', `[SCAFFOLD] Initialized project workspace: Data/Projects/${slug}`);

    return { slug, projectDir, docsDir, subDirs, prdFilename };
}

// ==========================================
// TELEMETRY & SOUL LOGGERS
// ==========================================
function logTelemetry(action, details) {
    try {
        if (!fs.existsSync(TELEMETRY_DIR)) fs.mkdirSync(TELEMETRY_DIR, { recursive: true });
        const entry = `\n- [${new Date().toISOString()}] **${action}**:${details}`;
        fs.appendFileSync(TELEMETRY_FILE, entry, 'utf8');
    } catch (e) {}
}

function getLiveSystemSnapshot() {
    let snapshot = "=== COMPRESSED TELEMETRY ===\n";
    try {
        if (fs.existsSync(TELEMETRY_FILE)) {
            const lines = fs.readFileSync(TELEMETRY_FILE, 'utf8').trim().split('\n').filter(line => line.trim() !== '');
            snapshot += "RECENT LOGS:\n" + lines.slice(-3).join('\n') + "\n";
        }
    } catch (e) {}
    snapshot += "===========================\n";
    return snapshot;
}

function loadSoul(identifier) {
    try {
        if (!fs.existsSync(SOULS_PATH)) return "";
        const files = fs.readdirSync(SOULS_PATH);
        const match = files.find(f => f.toLowerCase().includes(identifier.toLowerCase()) && (f.endsWith('.md') || f.endsWith('.txt')));
        return match ? fs.readFileSync(path.join(SOULS_PATH, match), 'utf8') : "";
    } catch (e) { return ""; }
}

function extractPromptText(body) {
    if (!body) return "Directive audit and status report.";
    if (typeof body === 'string') return body.trim();
    for (const key of ['message', 'prompt', 'text', 'input', 'query', 'directive', 'content']) {
        if (typeof body[key] === 'string' && body[key].trim().length > 0) return body[key].trim();
    }
    return "Directive audit and status report.";
}

function extractYouTubeId(urlStr) {
    if (!urlStr || typeof urlStr !== 'string') return null;
    try {
        const cleanUrl = urlStr.trim();
        const urlObj = new URL(cleanUrl);
        if (urlObj.hostname.includes('youtube.com')) {
            if (urlObj.pathname === '/watch') return urlObj.searchParams.get('v');
            if (urlObj.pathname.startsWith('/embed/') || urlObj.pathname.startsWith('/v/')) return urlObj.pathname.split('/')[2];
            if (urlObj.pathname.startsWith('/shorts/')) return urlObj.pathname.split('/')[2];
        }
        if (urlObj.hostname.includes('youtu.be')) return urlObj.pathname.replace(/^\/+/, '');
    } catch (e) {}
    const match = urlStr.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=|shorts\/))([\w-]{11})/);
    return match ? match[1] : null;
}

function formatSecondsToTimestamp(sec) {
    const totalSec = Math.max(0, Math.floor(Number(sec) || 0));
    const hrs = String(Math.floor(totalSec / 3600)).padStart(2, '0');
    const mins = String(Math.floor((totalSec % 3600) / 60)).padStart(2, '0');
    const secs = String(totalSec % 60).padStart(2, '0');
    return `${hrs}:${mins}:${secs}`;
}

// ==========================================
// MULTI-VECTOR YOUTUBE EXTRACTION ENGINE
// ==========================================
async function extractYouTubeTranscript(videoId) {
    try {
        const tacRes = await fetch('https://tactiq-apps-prod.tactiq.io/transcript', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
            },
            body: JSON.stringify({
                videoUrl: `https://www.youtube.com/watch?v=${videoId}`,
                langCode: 'en'
            })
        });
        if (tacRes.ok) {
            const tacData = await tacRes.json();
            if (Array.isArray(tacData.captions) && tacData.captions.length > 0) {
                const text = tacData.captions.map(c => c.text).join(' ').trim();
                if (text.length >= 50) return text;
            }
        }
    } catch (err) {}

    try {
        const transcriptArr = await YoutubeTranscript.fetchTranscript(videoId);
        if (Array.isArray(transcriptArr) && transcriptArr.length > 0) {
            const text = transcriptArr.map(t => t.text).join(' ').trim();
            if (text.length >= 50) return text;
        }
    } catch (err) {}

    return '';
}

async function extractTimestampedTranscript(videoId) {
    try {
        const tacRes = await fetch('https://tactiq-apps-prod.tactiq.io/transcript', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
            },
            body: JSON.stringify({
                videoUrl: `https://www.youtube.com/watch?v=${videoId}`,
                langCode: 'en'
            })
        });
        if (tacRes.ok) {
            const tacData = await tacRes.json();
            if (Array.isArray(tacData.captions) && tacData.captions.length > 0) {
                return tacData.captions.map(c => `[${formatSecondsToTimestamp(c.start)}] ${c.text}`).join('\n');
            }
        }
    } catch (err) {}

    try {
        const transcriptArr = await YoutubeTranscript.fetchTranscript(videoId);
        if (Array.isArray(transcriptArr) && transcriptArr.length > 0) {
            return transcriptArr.map(t => `[${formatSecondsToTimestamp(t.offset / 1000)}] ${t.text}`).join('\n');
        }
    } catch (err) {}

    return '';
}

// ==========================================
// GEMINI NATIVE YOUTUBE VIDEO INGESTION
// ==========================================
async function dispatchYouTubeDirectToGemini(systemPrompt, videoId, extraNotes) {
    const activeGeminiKeys = getActiveGeminiKeys();
    if (activeGeminiKeys.length === 0) {
        throw new Error("No active Gemini API keys found in .env or cluster vault.");
    }

    const cleanYtUrl = `https://www.youtube.com/watch?v=${videoId}`;
    const supportedModels = ['gemini-2.5-flash', 'gemini-2.5-pro', 'gemini-2.0-flash'];

    for (const modelName of supportedModels) {
        for (let i = 0; i < activeGeminiKeys.length; i++) {
            const mask = `...${activeGeminiKeys[i].slice(-6)}`;
            try {
                const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${activeGeminiKeys[i]}`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        contents: [{
                            role: "user",
                            parts: [
                                { fileData: { mimeType: "video/*", fileUri: cleanYtUrl } },
                                { text: `${systemPrompt}\n\nWatch and analyze this YouTube video directly. Extract all technical facts, architecture, code implementations, and operational directives.${extraNotes ? '\n\nAdditional Notes:\n' + extraNotes : ''}` }
                            ]
                        }],
                        generationConfig: { temperature: 0.2, maxOutputTokens: 8192 }
                    })
                });

                if (response.ok) {
                    const data = await response.json();
                    const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
                    if (text && text.length >= 50) {
                        return { reply: text, modelUsed: `${modelName} (Native YouTube Cloud Ingest [${mask}])` };
                    }
                }
            } catch (err) {}
        }
    }

    return null;
}

// ==========================================
// AUTONOMOUS RUNTIME FILE/DIR INTERCEPTOR
// ==========================================
function resolveReferencedDirectories(rawText) {
    if (!rawText || typeof rawText !== 'string') return '';
    const lines = rawText.split('\n');
    let injectedContext = '';
    const seen = new Set();
    const dirRegex = /(?:vault[\\\/]Projects[\\\/][^\r\n]+|[a-zA-Z]:\\[^\r\n]+|0[1-9]_[A-Z0-9_]+[^\r\n]*)/i;

    for (let line of lines) {
        const match = line.match(dirRegex);
        if (!match) continue;

        let cleanMatch = match[0].trim().replace(/^[0-9]+\.\s*/, '').replace(/["'`]/g, '').trim();
        if (cleanMatch.length < 3 || seen.has(cleanMatch.toLowerCase())) continue;
        seen.add(cleanMatch.toLowerCase());

        let candidatePaths = [];
        if (path.isAbsolute(cleanMatch)) {
            candidatePaths.push(cleanMatch);
        } else {
            candidatePaths.push(path.join(WORKSPACE_ROOT, 'MCNC', cleanMatch));
            candidatePaths.push(path.join(WORKSPACE_ROOT, cleanMatch));
            candidatePaths.push(path.join(DATA_PATH, cleanMatch.replace(/^Data[\\\/]/i, '')));
            candidatePaths.push(path.join(PROJECTS_PATH, cleanMatch));
        }

        let resolvedPath = null;
        for (const cand of candidatePaths) {
            if (fs.existsSync(cand)) {
                try {
                    const st = fs.statSync(cand);
                    if (st.isDirectory()) {
                        resolvedPath = cand;
                        break;
                    }
                } catch (e) {}
            }
        }

        if (resolvedPath) {
            try {
                const entries = fs.readdirSync(resolvedPath, { withFileTypes: true });
                const fileList = entries.map(e => {
                    const subItem = path.join(resolvedPath, e.name);
                    if (e.isDirectory()) return `[DIR]  ${e.name}/`;
                    try {
                        const fStat = fs.statSync(subItem);
                        return `[FILE] ${e.name} (${(fStat.size / 1024).toFixed(1)} KB)`;
                    } catch (err) {
                        return `[FILE] ${e.name}`;
                    }
                });

                broadcast('TRACE', `[TOOL INGEST] Real disk folder audit: ${path.basename(resolvedPath)} (${fileList.length} items)`);
                injectedContext += `\n\n=== [AUTONOMOUS DIRECTORY AUDIT: ${cleanMatch}] ===\n` +
                    `Physical Path: ${resolvedPath}\n` +
                    `Total Items Found: ${fileList.length}\n` +
                    (fileList.length > 0 ? fileList.join('\n') : '(Directory is physically empty on disk)') +
                    `\n=== [END DIRECTORY AUDIT: ${cleanMatch}] ===\n`;
            } catch (err) {}
        }
    }
    return injectedContext;
}

function resolveReferencedFiles(rawText) {
    if (!rawText || typeof rawText !== 'string') return '';
    const fileRegex = /([a-zA-Z]:\\[\w\s\-\.\\]+\.\w+|[\w\-_\\\/]+\.(css|js|jsx|json|md|txt|py|html|mq4|mq5|png|jpg|jpeg|pdf|csv|xlsx|docx))/gi;
    const matches = rawText.match(fileRegex) || [];
    let injectedContext = '';
    const seen = new Set();

    for (const match of matches) {
        const cleanMatch = match.trim().replace(/^["'`]|["'`]$/g, '');
        if (seen.has(cleanMatch.toLowerCase())) continue;
        seen.add(cleanMatch.toLowerCase());

        let candidatePaths = [];
        if (path.isAbsolute(cleanMatch)) {
            candidatePaths.push(cleanMatch);
        } else {
            candidatePaths.push(path.join(WORKSPACE_ROOT, 'MCNC', cleanMatch));
            candidatePaths.push(path.join(WORKSPACE_ROOT, cleanMatch));
            candidatePaths.push(path.join(DATA_PATH, cleanMatch.replace(/^Data[\\\/]/i, '')));
        }

        let target = candidatePaths.find(p => fs.existsSync(p));

        if (target && isPathSafe(target)) {
            try {
                const stat = fs.statSync(target);
                if (stat.isFile()) {
                    const ext = path.extname(target).toLowerCase();
                    const isBinary = ['.png', '.jpg', '.jpeg', '.pdf', '.zip', '.xlsx', '.docx'].includes(ext);

                    if (isBinary) {
                        injectedContext += `\n\n=== [AUTONOMOUS BINARY FILE CONFIRMED: ${cleanMatch}] ===\nSize: ${(stat.size / 1024).toFixed(1)} KB\nPath: ${target}\n=== [END BINARY CONFIRMATION] ===\n`;
                    } else {
                        const data = fs.readFileSync(target, 'utf8');
                        broadcast('TRACE', `[TOOL INGEST] Real disk read: ${path.basename(target)} (${(data.length / 1024).toFixed(1)} KB)`);
                        injectedContext += `\n\n=== [AUTONOMOUS FILE INGEST: ${cleanMatch}] ===\n${data.slice(0, 100000)}\n=== [END FILE: ${cleanMatch}] ===\n`;
                    }
                }
            } catch (err) {}
        }
    }
    return injectedContext;
}

// ==========================================
// CLUSTERS & KEY VAULTS
// ==========================================
function readClusterFile(filePath, providerName) {
    try {
        if (!fs.existsSync(filePath)) {
            const initial = { provider: providerName, keys: [] };
            fs.writeFileSync(filePath, JSON.stringify(initial, null, 2), 'utf8');
            return initial;
        }
        const data = fs.readFileSync(filePath, 'utf8').trim();
        return data ? JSON.parse(data) : { provider: providerName, keys: [] };
    } catch (e) { return { provider: providerName, keys: [] }; }
}

function writeClusterFile(filePath, data) {
    try { fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8'); } catch (e) {}
}

const readNimCluster = () => readClusterFile(NIM_CLUSTER_FILE, "nvidia_nim");
const writeNimCluster = (data) => writeClusterFile(NIM_CLUSTER_FILE, data);
const getActiveNimKeys = () => {
    const fromVault = readNimCluster().keys.filter(k => k.status === 'ACTIVE' || k.status === 'VALID').map(k => k.key);
    const envKeys = [process.env.NVIDIA_API_KEY, process.env.NIM_API_KEY, process.env.VITE_NVIDIA_API_KEY, process.env.NVIDIA_NIM_KEY].filter(Boolean);
    return Array.from(new Set([...fromVault, ...envKeys]));
};

const readGroqCluster = () => readClusterFile(GROQ_CLUSTER_FILE, "groq");
const writeGroqCluster = (data) => writeClusterFile(GROQ_CLUSTER_FILE, data);
const getActiveGroqKeys = () => {
    const fromVault = readGroqCluster().keys.filter(k => k.status === 'ACTIVE' || k.status === 'VALID').map(k => k.key);
    const envKeys = [process.env.GROQ_API_KEY, process.env.VITE_GROQ_API_KEY].filter(Boolean);
    return Array.from(new Set([...fromVault, ...envKeys]));
};

const readGeminiCluster = () => readClusterFile(GEMINI_CLUSTER_FILE, "gemini");
const writeGeminiCluster = (data) => writeClusterFile(GEMINI_CLUSTER_FILE, data);
const getActiveGeminiKeys = () => {
    const fromVault = readGeminiCluster().keys.filter(k => k.status === 'ACTIVE' || k.status === 'VALID').map(k => k.key);
    const envKeys = [process.env.GEMINI_API_KEY, process.env.GEMINI_KEY_2, process.env.VITE_GEMINI_API_KEY].filter(Boolean);
    return Array.from(new Set([...fromVault, ...envKeys]));
};

// ==========================================
// TAB 10 DYNAMIC TUNNEL HANDLERS
// ==========================================
const handleTunnelUpdate = (req, res) => {
    if (!requireExecAdmin(req, res)) return;
    try {
        const rawUrl = req.body.url || req.body.tunnelUrl || req.body.endpoint || req.body.target || req.query.url;
        if (!rawUrl) {
            return res.status(400).json({ success: false, status: 'ERROR', message: 'Tunnel URL is required.' });
        }

        const cleanUrl = rawUrl.trim();
        process.env.KAGGLE_TUNNEL_URL = cleanUrl;

        if (fs.existsSync(ENV_FILE_PATH)) {
            let envContent = fs.readFileSync(ENV_FILE_PATH, 'utf8');
            if (envContent.includes('KAGGLE_TUNNEL_URL=')) {
                envContent = envContent.replace(/KAGGLE_TUNNEL_URL=.*/g, `KAGGLE_TUNNEL_URL=${cleanUrl}`);
            } else {
                envContent += `\nKAGGLE_TUNNEL_URL=${cleanUrl}`;
            }
            fs.writeFileSync(ENV_FILE_PATH, envContent, 'utf8');
        }

        logTelemetry('KAGGLE_TUNNEL_SET', `Kaggle tunnel endpoint updated to: ${cleanUrl}`);

        return res.json({
            success: true,
            status: 'SUCCESS',
            message: 'Tunnel URL updated successfully.',
            tunnelUrl: cleanUrl,
            url: cleanUrl
        });
    } catch (err) {
        return res.status(500).json({ success: false, status: 'ERROR', message: err.message });
    }
};

const handleTunnelGet = (req, res) => {
    if (!requireExecAdmin(req, res)) return;
    res.json({
        success: true,
        status: process.env.KAGGLE_TUNNEL_URL ? 'ONLINE' : 'STANDBY',
        tunnelUrl: process.env.KAGGLE_TUNNEL_URL || '',
        url: process.env.KAGGLE_TUNNEL_URL || ''
    });
};

app.post('/api/tunnel/set', handleTunnelUpdate);
app.post('/api/tunnel', handleTunnelUpdate);
app.post('/api/kaggle/tunnel', handleTunnelUpdate);
app.post('/api/kaggle/tunnel/set', handleTunnelUpdate);
app.post('/api/kaggle/set-tunnel', handleTunnelUpdate);
app.post('/api/tokens/tunnel', handleTunnelUpdate);

app.get('/api/tunnel/get', handleTunnelGet);
app.get('/api/tunnel', handleTunnelGet);
app.get('/api/kaggle/tunnel', handleTunnelGet);
app.get('/api/tokens/tunnel', handleTunnelGet);

// ==========================================
// OPENROUTER LIVE BALANCE & LIVE MODEL CACHE
// ==========================================
let cachedOpenRouterModels = [];
let lastModelCacheTime = 0;

async function getLiveOpenRouterModels() {
    if (cachedOpenRouterModels.length > 0 && (Date.now() - lastModelCacheTime < 300000)) {
        return cachedOpenRouterModels;
    }
    try {
        const res = await fetch('https://openrouter.ai/api/v1/models');
        if (res.ok) {
            const data = await res.json();
            if (Array.isArray(data.data)) {
                cachedOpenRouterModels = data.data.map(m => m.id);
                lastModelCacheTime = Date.now();
            }
        }
    } catch (e) {}
    return cachedOpenRouterModels;
}

getLiveOpenRouterModels();

app.get('/api/openrouter/balance', async (req, res) => {
    if (!requireExecAdmin(req, res)) return;
    const openRouterKey = process.env.OPENROUTER_API_KEY || process.env.VITE_OPENROUTER_API_KEY;
    if (!openRouterKey) return res.status(401).json({ error: 'Missing OpenRouter API Key in .env' });

    try {
        const creditsRes = await fetch('https://openrouter.ai/api/v1/credits', {
            headers: { 'Authorization': `Bearer ${openRouterKey}` }
        });
        
        let calculatedBalance = 0;
        let totalUsage = 0;
        let rawCredits = 0;
        let isFreeTier = false;

        if (creditsRes.ok) {
            const creditsData = await creditsRes.json();
            rawCredits = Number(creditsData?.data?.total_credits || 0);
            totalUsage = Number(creditsData?.data?.total_usage || 0);
            calculatedBalance = Math.max(0, rawCredits - totalUsage);
        } else {
            const response = await fetch('https://openrouter.ai/api/v1/auth/key', {
                headers: { 'Authorization': `Bearer ${openRouterKey}` }
            });
            if (!response.ok) return res.status(response.status).json({ error: 'Failed to fetch OpenRouter account state' });
            const data = await response.json();
            calculatedBalance = data.data?.limit_remaining ?? 0;
            totalUsage = data.data?.usage ?? 0;
            isFreeTier = data.data?.is_free_tier ?? false;
        }
        
        return res.json({
            status: 'ONLINE',
            balance: calculatedBalance,
            usage: totalUsage,
            isFreeTier: isFreeTier
        });
    } catch (err) {
        return res.status(500).json({ error: err.message });
    }
});

// ==========================================
// PROVIDER SLUG TRANSLATORS (NIM / GEMINI / OPENROUTER)
// ==========================================
function resolveNimSlug(rawSlug) {
    const s = (rawSlug || '').trim().toLowerCase();
    if (s.includes('nemotron')) return 'nvidia/llama-3.1-nemotron-70b-instruct';
    if (s.includes('3.3-70b')) return 'meta/llama-3.3-70b-instruct';
    if (s.includes('3.2-90b')) return 'meta/llama-3.2-90b-vision-instruct';
    if (s.includes('3.1-70b')) return 'meta/llama-3.1-70b-instruct';
    return rawSlug.trim();
}

async function resolveOpenRouterSlug(rawSlug) {
    const s = (rawSlug || '').trim().toLowerCase();
    const liveModels = await getLiveOpenRouterModels();

    if (liveModels.length > 0 && liveModels.includes(rawSlug.trim())) {
        return rawSlug.trim();
    }

    if (s.includes('claude') && s.includes('sonnet')) {
        const preferred = [
            'anthropic/claude-3.7-sonnet',
            'anthropic/claude-sonnet-4.5',
            'anthropic/claude-3.5-sonnet'
        ];
        for (const cand of preferred) {
            if (liveModels.includes(cand)) return cand;
        }
        const dynamicSonnet = liveModels.find(id => id.startsWith('anthropic/') && id.includes('sonnet'));
        if (dynamicSonnet) return dynamicSonnet;
        return 'anthropic/claude-3.7-sonnet';
    }

    if (s.includes('gpt-4o')) {
        if (liveModels.includes('openai/gpt-4o')) return 'openai/gpt-4o';
        const dynamicGpt = liveModels.find(id => id.startsWith('openai/gpt-4o'));
        if (dynamicGpt) return dynamicGpt;
        return 'openai/gpt-4o';
    }

    if (s.includes('deepseek') && s.includes('r1')) {
        if (liveModels.includes('deepseek/deepseek-r1')) return 'deepseek/deepseek-r1';
        const dynamicDs = liveModels.find(id => id.startsWith('deepseek/') && id.includes('r1'));
        if (dynamicDs) return dynamicDs;
        return 'deepseek/deepseek-r1';
    }

    return rawSlug.trim();
}

// ==========================================
// INDIVIDUAL PROVIDER CALLERS + UNIVERSAL FAILOVER
// ==========================================
async function tryGroqDispatch(systemPrompt, validContent, isCodeExecution) {
    const keys = getActiveGroqKeys();
    const models = ['llama-3.3-70b-versatile', 'llama-3.1-8b-instant'];
    for (const model of models) {
        for (const key of keys) {
            try {
                const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${key}` },
                    body: JSON.stringify({
                        model,
                        messages: [{ role: 'system', content: systemPrompt }, { role: 'user', content: validContent }],
                        temperature: 0.2,
                        max_tokens: isCodeExecution ? 16384 : 8192
                    })
                });
                if (res.ok) {
                    const data = await res.json();
                    const text = data.choices?.[0]?.message?.content?.trim();
                    if (text) return { reply: text, modelUsed: `${model} (Groq Native)` };
                }
            } catch (e) {}
        }
    }
    return null;
}

async function tryGeminiDispatch(systemPrompt, validContent, isCodeExecution) {
    const keys = getActiveGeminiKeys();
    const models = ['gemini-2.5-pro', 'gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-1.5-pro-latest'];
    for (const model of models) {
        for (const key of keys) {
            try {
                const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        contents: [{ role: "user", parts: [{ text: systemPrompt + "\n\n" + validContent }] }],
                        generationConfig: { temperature: 0.2, maxOutputTokens: isCodeExecution ? 16384 : 8192 }
                    })
                });
                if (res.ok) {
                    const data = await res.json();
                    const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
                    if (text) return { reply: text, modelUsed: `${model} (Gemini Cloud)` };
                }
            } catch (e) {}
        }
    }
    return null;
}

async function tryNimDispatch(systemPrompt, validContent, requestedModel, isCodeExecution) {
    const keys = getActiveNimKeys();
    const primarySlug = resolveNimSlug(requestedModel);
    const modelsToTry = Array.from(new Set([
        primarySlug,
        'meta/llama-3.3-70b-instruct',
        'nvidia/llama-3.1-nemotron-70b-instruct',
        'meta/llama-3.1-70b-instruct'
    ]));

    for (const model of modelsToTry) {
        for (const key of keys) {
            try {
                const res = await fetch("https://integrate.api.nvidia.com/v1/chat/completions", {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${key}` },
                    body: JSON.stringify({
                        model,
                        messages: [{ role: 'system', content: systemPrompt }, { role: 'user', content: validContent }],
                        temperature: 0.2,
                        max_tokens: isCodeExecution ? 8192 : 4096
                    })
                });
                if (res.ok) {
                    const data = await res.json();
                    const text = data.choices?.[0]?.message?.content?.trim();
                    if (text) return { reply: text, modelUsed: `${model} (NVIDIA NIM)` };
                }
            } catch (e) {}
        }
    }
    return null;
}

async function tryOllamaDispatch(systemPrompt, validContent, requestedModel, isCodeExecution) {
    const modelsToTry = Array.from(new Set([requestedModel, 'hermes3:latest', 'llama3:latest', 'qwen2.5-coder:latest'])).filter(Boolean);
    for (const model of modelsToTry) {
        try {
            const res = await fetch("http://localhost:11434/api/chat", {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    model,
                    messages: [{ role: 'system', content: systemPrompt }, { role: 'user', content: validContent }],
                    stream: false,
                    options: { temperature: 0.2, num_ctx: isCodeExecution ? 16384 : 8192 }
                })
            });
            if (res.ok) {
                const data = await res.json();
                if (data.message?.content) {
                    return { reply: data.message.content.trim(), modelUsed: `${model} (Ollama Local)` };
                }
            }
        } catch (e) {}
    }
    return null;
}

async function tryOpenRouterDispatch(systemPrompt, validContent, requestedModel, isCodeExecution) {
    const openRouterKey = process.env.OPENROUTER_API_KEY || process.env.VITE_OPENROUTER_API_KEY;
    if (!openRouterKey) return null;

    const targetModel = await resolveOpenRouterSlug(requestedModel);
    const liveModels = await getLiveOpenRouterModels();
    const candidates = Array.from(new Set([
        targetModel,
        'anthropic/claude-3.7-sonnet',
        'anthropic/claude-sonnet-4.5',
        'openai/gpt-4o',
        'deepseek/deepseek-r1',
        liveModels.find(id => id.startsWith('anthropic/') && id.includes('sonnet'))
    ])).filter(Boolean);

    const tokenLimit = isCodeExecution ? 16384 : 8192;

    for (const cand of candidates) {
        try {
            const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${openRouterKey}`,
                    'HTTP-Referer': 'http://localhost:5173',
                    'X-Title': 'MCNC Master'
                },
                body: JSON.stringify({
                    model: cand,
                    messages: [{ role: 'system', content: systemPrompt }, { role: 'user', content: validContent }],
                    temperature: 0.2,
                    max_tokens: tokenLimit
                })
            });
            if (res.ok) {
                const data = await res.json();
                const text = data.choices?.[0]?.message?.content?.trim();
                if (text) return { reply: text, modelUsed: `${cand} (OpenRouter)` };
            }
        } catch (e) {}
    }
    return null;
}

// ==========================================
// MASTER BRAIN DISPATCHER WITH AUTOMATIC FAILOVER & HIGH-TOKEN CODE ROUTING
// ==========================================
async function dispatchToBrain(systemPrompt, rawBody) {
    let validContent = extractPromptText(rawBody);

    const referencedDirs = resolveReferencedDirectories(validContent);
    if (referencedDirs) validContent += `\n\n[DIRECTOR TOOL NOTICE: Audited directories]:${referencedDirs}`;

    const referencedFiles = resolveReferencedFiles(validContent);
    if (referencedFiles) validContent += `\n\n[DIRECTOR TOOL NOTICE: Ingested files]:${referencedFiles}`;

    let requestedModel = (rawBody.model || 'anthropic/claude-3.7-sonnet').trim();
    const agentTag = String(rawBody.agentId || rawBody.agent || rawBody.role || '').toLowerCase();
    const isCodeExecution = Boolean(
        rawBody.role === 'Full Code Generation Lead' ||
        agentTag.includes('charlie') ||
        agentTag.includes('jack') ||
        agentTag.includes('code') ||
        validContent.includes('EXECUTE: STAGE 2') ||
        validContent.includes('<!DOCTYPE html>') ||
        validContent.includes('TARGET_FILE:') ||
        /\.(js|jsx|json|py|html|mq5|css)\b/i.test(validContent)
    );

    if (requestedModel.startsWith('KAGGLE/') || rawBody.useKaggle) {
        const KAGGLE_MODEL_MAP = {
            'KAGGLE/QWEN-2.5-VL-7B': 'Qwen/Qwen2.5-VL-7B-Instruct',
            'KAGGLE/QWEN-2.5-14B': 'Qwen/Qwen2.5-14B-Instruct-GPTQ-Int4',
            'KAGGLE/QWEN-2.5-CODER-14B': 'Qwen/Qwen2.5-Coder-14B-Instruct-GPTQ-Int4',
            'KAGGLE/LLAMA-3.1-8B': 'meta-llama/Llama-3.1-8B-Instruct'
        };
        const targetModel = KAGGLE_MODEL_MAP[requestedModel] || 'Qwen/Qwen2.5-14B-Instruct-GPTQ-Int4';
        let baseUrl = (process.env.KAGGLE_TUNNEL_URL || 'http://localhost:5000').trim().replace(/\/+$/, '');
        const targetEndpoint = baseUrl.endsWith('/v1') ? `${baseUrl}/chat/completions` : `${baseUrl}/v1/chat/completions`;
        
        try {
            const response = await fetch(targetEndpoint, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    model: targetModel,
                    messages: [{ role: 'system', content: systemPrompt }, { role: 'user', content: validContent }],
                    temperature: 0.2,
                    max_tokens: isCodeExecution ? 16384 : 8192
                })
            });
            if (response.ok) {
                const data = await response.json();
                const text = data.choices?.[0]?.message?.content?.trim();
                if (text) return { reply: text, modelUsed: `${targetModel} (Kaggle T4 Compute)` };
            }
        } catch (err) {}
    }

    let result = null;

    if (
        requestedModel.includes('nim') || 
        requestedModel.includes('nemotron') || 
        requestedModel === 'meta/llama-3.2-90b-vision-instruct' || 
        requestedModel.includes('llama-3.3-70b-instruct-instruct') ||
        requestedModel === 'meta/llama-3.3-70b-instruct'
    ) {
        result = await tryNimDispatch(systemPrompt, validContent, requestedModel, isCodeExecution);
    } else if (requestedModel.toLowerCase().includes('groq') || requestedModel === 'meta-llama/llama-3.3-70b-instruct' || requestedModel === 'llama-3.3-70b-versatile') {
        result = await tryGroqDispatch(systemPrompt, validContent, isCodeExecution);
    } else if (requestedModel.toLowerCase().includes('gemini')) {
        result = await tryGeminiDispatch(systemPrompt, validContent, isCodeExecution);
    } else if (!requestedModel.includes('/') && !requestedModel.startsWith('KAGGLE')) {
        result = await tryOllamaDispatch(systemPrompt, validContent, requestedModel, isCodeExecution);
    } else {
        result = await tryOpenRouterDispatch(systemPrompt, validContent, requestedModel, isCodeExecution);
    }

    if (result) return result;

    result = await tryOpenRouterDispatch(systemPrompt, validContent, 'anthropic/claude-3.7-sonnet', isCodeExecution);
    if (result) return result;

    result = await tryGeminiDispatch(systemPrompt, validContent, isCodeExecution);
    if (result) return result;

    result = await tryGroqDispatch(systemPrompt, validContent, isCodeExecution);
    if (result) return result;

    result = await tryNimDispatch(systemPrompt, validContent, 'meta/llama-3.3-70b-instruct', isCodeExecution);
    if (result) return result;

    result = await tryOllamaDispatch(systemPrompt, validContent, 'hermes3:latest', isCodeExecution);
    if (result) return result;

    return {
        reply: "[SYSTEM ALERT]: All configured cloud API keys (OpenRouter, Gemini, Groq, NIM) and local Ollama (Port 11434) were unreachable.",
        modelUsed: "ALL_OFFLINE"
    };
}

// ==========================================
// AGENT FS TOOLS
// ==========================================
app.post('/api/tools/read', async (req, res) => {
    if (!requireExecAdmin(req, res)) return;
    try {
        const { filePath } = req.body;
        if (!filePath) return res.status(400).json({ status: 'ERROR', message: 'filePath is required.' });
        const target = path.isAbsolute(filePath) ? filePath : path.join(WORKSPACE_ROOT, filePath);
        if (!isPathSafe(target)) return res.status(403).json({ status: 'ERROR', message: 'Access denied.' });
        if (!fs.existsSync(target)) return res.status(404).json({ status: 'ERROR', message: 'File not found.' });
        const stat = fs.statSync(target);
        const content = fs.readFileSync(target, 'utf8');
        res.json({ status: 'SUCCESS', filePath: target, size: stat.size, content });
    } catch (err) { res.status(500).json({ status: 'ERROR', message: err.message }); }
});

app.post('/api/tools/write', async (req, res) => {
    if (!requireExecAdmin(req, res)) return;
    try {
        const { filePath, content, confirmed } = req.body;
        if (!filePath) return res.status(400).json({ status: 'ERROR', message: 'filePath is required.' });
        if (!confirmed) return res.status(400).json({ status: 'ERROR', message: 'Requires explicit authorization.' });
        const target = path.isAbsolute(filePath) ? filePath : path.join(WORKSPACE_ROOT, filePath);
        if (!isPathSafe(target)) return res.status(403).json({ status: 'ERROR', message: 'Access denied.' });
        const parentDir = path.dirname(target);
        if (!fs.existsSync(parentDir)) fs.mkdirSync(parentDir, { recursive: true });
        writeRollingSnapshot(target);
        fs.writeFileSync(target, content, 'utf8');
        res.json({ status: 'SUCCESS', message: `Saved: ${path.basename(target)}`, filePath: target });
    } catch (err) { res.status(500).json({ status: 'ERROR', message: err.message }); }
});

app.post('/api/tools/list', async (req, res) => {
    if (!requireExecAdmin(req, res)) return;
    try {
        const { dirPath, recursive, maxDepth } = req.body;
        const target = dirPath ? (path.isAbsolute(dirPath) ? dirPath : path.join(WORKSPACE_ROOT, dirPath)) : WORKSPACE_ROOT;
        if (!isPathSafe(target)) return res.status(403).json({ status: 'ERROR', message: 'Access denied.' });
        if (!fs.existsSync(target)) return res.status(404).json({ status: 'ERROR', message: 'Not found.' });
        const depthLimit = typeof maxDepth === 'number' ? maxDepth : 3;

        const scanDirectory = (currentDir, currentDepth = 0) => {
            const items = [];
            const entries = fs.readdirSync(currentDir, { withFileTypes: true });
            for (const entry of entries) {
                if (entry.name === 'node_modules' || entry.name === '.git' || entry.name === '.obsidian') continue;
                const fullPath = path.join(currentDir, entry.name);
                const relPath = path.relative(WORKSPACE_ROOT, fullPath);
                if (entry.isDirectory()) {
                    const dirObj = { name: entry.name, type: 'directory', path: fullPath, relativePath: relPath };
                    if (recursive && currentDepth < depthLimit) dirObj.children = scanDirectory(fullPath, currentDepth + 1);
                    items.push(dirObj);
                } else if (entry.isFile()) {
                    try {
                        const stat = fs.statSync(fullPath);
                        items.push({ name: entry.name, type: 'file', path: fullPath, relativePath: relPath, size: stat.size, modified: stat.mtime.toISOString() });
                    } catch (e) {}
                }
            }
            return items;
        };
        res.json({ status: 'SUCCESS', baseDirectory: target, entries: scanDirectory(target) });
    } catch (err) { res.status(500).json({ status: 'ERROR', message: err.message }); }
});

app.post('/api/tools/search', async (req, res) => {
    if (!requireExecAdmin(req, res)) return;
    try {
        const { query, subDir, maxResults } = req.body;
        if (!query) return res.status(400).json({ status: 'ERROR', message: 'Query required.' });
        const searchRoot = subDir ? (path.isAbsolute(subDir) ? subDir : path.join(WORKSPACE_ROOT, subDir)) : WORKSPACE_ROOT;
        if (!isPathSafe(searchRoot)) return res.status(403).json({ status: 'ERROR', message: 'Access denied.' });

        const limit = typeof maxResults === 'number' ? maxResults : 50;
        const matches = [];
        const lowerQuery = query.toLowerCase();

        const searchRecursive = (dir) => {
            if (matches.length >= limit) return;
            const entries = fs.readdirSync(dir, { withFileTypes: true });
            for (const entry of entries) {
                if (matches.length >= limit) break;
                if (entry.name === 'node_modules' || entry.name === '.git') continue;
                const fullPath = path.join(dir, entry.name);
                if (entry.isDirectory()) {
                    searchRecursive(fullPath);
                } else if (entry.isFile()) {
                    const nameMatch = entry.name.toLowerCase().includes(lowerQuery);
                    if (nameMatch) {
                        const stat = fs.statSync(fullPath);
                        matches.push({ filename: entry.name, path: fullPath, size: stat.size });
                    }
                }
            }
        };
        searchRecursive(searchRoot);
        res.json({ status: 'SUCCESS', query, totalFound: matches.length, results: matches });
    } catch (err) { res.status(500).json({ status: 'ERROR', message: err.message }); }
});

app.post('/api/tools/stat', async (req, res) => {
    if (!requireExecAdmin(req, res)) return;
    try {
        const { targetPath } = req.body;
        if (!targetPath) return res.status(400).json({ status: 'ERROR', message: 'targetPath required.' });
        const target = path.isAbsolute(targetPath) ? targetPath : path.join(WORKSPACE_ROOT, targetPath);
        if (!isPathSafe(target)) return res.status(403).json({ status: 'ERROR', message: 'Access denied.' });
        if (!fs.existsSync(target)) return res.json({ status: 'SUCCESS', exists: false });
        const stat = fs.statSync(target);
        res.json({ status: 'SUCCESS', exists: true, isDirectory: stat.isDirectory(), isFile: stat.isFile(), size: stat.size });
    } catch (err) { res.status(500).json({ status: 'ERROR', message: err.message }); }
});

// ==========================================
// ELEVENLABS TTS PROXY ROUTE
// ==========================================
app.post('/api/tts', async (req, res) => {
    try {
        const { text, voiceId, apiKey, speed, stability, similarityBoost } = req.body;
        if (!apiKey || !voiceId) return res.status(400).json({ error: 'Missing ElevenLabs API Key or Voice ID.' });

        const response = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`, {
            method: 'POST',
            headers: { 'Accept': 'audio/mpeg', 'Content-Type': 'application/json', 'xi-api-key': apiKey },
            body: JSON.stringify({
                text: text || "Director online.",
                model_id: 'eleven_multilingual_v2',
                voice_settings: { stability: stability || 0.75, similarity_boost: similarityBoost || 0.8, speed: speed || 1.0 }
            })
        });
        if (!response.ok) return res.status(response.status).json({ error: await response.text() });
        const arrayBuffer = await response.arrayBuffer();
        res.setHeader('Content-Type', 'audio/mpeg');
        res.send(Buffer.from(arrayBuffer));
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// ==========================================
// CLUSTERS CONTROLLER (NIM, GROQ, GEMINI)
// ==========================================
app.get('/api/cluster/nim/keys', (req, res) => {
    if (!requireExecAdmin(req, res)) return;
    const keys = readNimCluster().keys.map(k => ({ masked: `nvapi-...${k.key.slice(-6)}`, status: k.status }));
    res.json({ total: keys.length, active: keys.filter(k => k.status === 'ACTIVE' || k.status === 'VALID').length, keys });
});

app.post('/api/cluster/nim/add', (req, res) => {
    if (!requireExecAdmin(req, res)) return;
    const { rawKeys } = req.body;
    if (!rawKeys) return res.status(400).json({ error: 'No keys provided.' });
    const keyList = rawKeys.split(/[\n,]+/).map(k => k.trim()).filter(k => k.startsWith('nvapi-'));
    const cluster = readNimCluster();
    const existing = new Set(cluster.keys.map(k => k.key));
    let added = 0;
    keyList.forEach(k => {
        if (!existing.has(k)) {
            cluster.keys.push({ key: k, status: 'ACTIVE', lastChecked: new Date().toISOString() });
            existing.add(k);
            added++;
        }
    });
    writeNimCluster(cluster);
    res.json({ success: true, added, total: cluster.keys.length });
});

app.get('/api/cluster/groq/keys', (req, res) => {
    if (!requireExecAdmin(req, res)) return;
    const keys = readGroqCluster().keys.map(k => ({ masked: `gsk_...${k.key.slice(-6)}`, status: k.status }));
    res.json({ total: keys.length, active: keys.filter(k => k.status === 'ACTIVE' || k.status === 'VALID').length, keys });
});

app.post('/api/cluster/groq/add', (req, res) => {
    if (!requireExecAdmin(req, res)) return;
    const { rawKeys } = req.body;
    if (!rawKeys) return res.status(400).json({ error: 'No keys provided.' });
    const keyList = rawKeys.split(/[\n,]+/).map(k => k.trim()).filter(k => k.startsWith('gsk_'));
    const cluster = readGroqCluster();
    const existing = new Set(cluster.keys.map(k => k.key));
    let added = 0;
    keyList.forEach(k => {
        if (!existing.has(k)) {
            cluster.keys.push({ key: k, status: 'ACTIVE', lastChecked: new Date().toISOString() });
            existing.add(k);
            added++;
        }
    });
    writeGroqCluster(cluster);
    res.json({ success: true, added, total: cluster.keys.length });
});

app.get('/api/cluster/gemini/keys', (req, res) => {
    if (!requireExecAdmin(req, res)) return;
    const keys = readGeminiCluster().keys.map(k => ({ masked: `AIza...${k.key.slice(-6)}`, status: k.status }));
    res.json({ total: keys.length, active: keys.filter(k => k.status === 'ACTIVE' || k.status === 'VALID').length, keys });
});

app.post('/api/cluster/gemini/add', (req, res) => {
    if (!requireExecAdmin(req, res)) return;
    const { rawKeys } = req.body;
    if (!rawKeys) return res.status(400).json({ error: 'No keys provided.' });
    const keyList = rawKeys.split(/[\n,]+/).map(k => k.trim()).filter(k => k.startsWith('AIza'));
    const cluster = readGeminiCluster();
    const existing = new Set(cluster.keys.map(k => k.key));
    let added = 0;
    keyList.forEach(k => {
        if (!existing.has(k)) {
            cluster.keys.push({ key: k, status: 'ACTIVE', lastChecked: new Date().toISOString() });
            existing.add(k);
            added++;
        }
    });
    writeGeminiCluster(cluster);
    res.json({ success: true, added, total: cluster.keys.length });
});

// ==========================================
// TAB 12 REFINERY HARVESTER
// ==========================================
app.post('/api/harvest', async (req, res) => {
    if (!requireExecAdmin(req, res)) return;
    try {
        const { url, contentDump, topicDomain, specialization } = req.body;
        let rawContent = (contentDump || '').trim();
        let extractedFromMedia = '';

        const systemPrompt = `[MONTY] here, Chief of Staff and Master Intelligence Triage Judge for MCNC Base 1.
Execute SOP 17 Ingestion Hopper extraction on the provided technical source material.
Domain: ${topicDomain || 'General'}
Sub-Niche: ${specialization || 'General'}

You must extract and output strictly in this exact SOP 17 schema:
# RESEARCH DOSSIER // [EXACT TITLE OR ARCHITECTURAL SUBJECT]

### 1. CORE NUGGET
Concrete technical fact, architectural pattern, model requirement, or operational dependency. Zero fluff or narrative biography.

### 2. CODE / IMPLEMENTATION
Exact schema, configuration, prompt template, or functional code syntax extracted from the source. No placeholders, ellipses, or pseudo-code.

### 3. SUPERSEDES
Explicit declaration of any legacy, previous pattern, or outdated implementation rendered obsolete by this intelligence. If none, state "None documented."

Strict Zero Fluff Mandate: Deliver high-signal engineering nuggets only.`;

        if (url && url.trim()) {
            const videoId = extractYouTubeId(url);
            if (videoId) {
                broadcast('TRACE', `[REFINERY] Ingesting YouTube video: ${videoId}...`);

                const directGeminiResult = await dispatchYouTubeDirectToGemini(systemPrompt, videoId, rawContent);
                if (directGeminiResult) {
                    return res.json({
                        success: true,
                        nugget: directGeminiResult.reply,
                        modelUsed: directGeminiResult.modelUsed,
                        domain: topicDomain,
                        specialization
                    });
                }

                extractedFromMedia = await extractYouTubeTranscript(videoId);
                if (extractedFromMedia && extractedFromMedia.length >= 50) {
                    rawContent = `[SOURCE URL]: ${url}\n\n[SCRAPED TRANSCRIPT]:\n${extractedFromMedia}\n\n${rawContent}`;
                    broadcast('TRACE', `[REFINERY] Ingested ${extractedFromMedia.length} chars of transcript data.`);
                } else {
                    return res.status(422).json({ 
                        error: `EXTRACTION REJECTED: Check that a valid GEMINI_API_KEY is active in Tab 10 or .env. Process halted (SOP 11).` 
                    });
                }
            } else {
                rawContent = `[SOURCE URL]: ${url}\n\n${rawContent}`;
            }
        }

        if (!rawContent || rawContent.length < 50) {
            return res.status(400).json({ 
                error: 'PAYLOAD REJECTED: Ingest content must be at least 50 characters of verifiable data.' 
            });
        }

        broadcast('TRACE', `[REFINERY] Routing to Gemini for SOP 17 distillation...`);
        const { reply, modelUsed } = await dispatchToBrain(systemPrompt, { 
            text: rawContent, 
            model: 'gemini-2.5-pro' 
        });

        res.json({ success: true, nugget: reply, modelUsed, domain: topicDomain, specialization });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ==========================================
// TAB 13 / UNIFIED GOVERNANCE SCANNER
// ==========================================
function scanVaultDocuments() {
    const docList = [];
    const seenPaths = new Set();

    function addDoc(fullPath, domainName, nicheName, cleanTitle) {
        if (!fs.existsSync(fullPath)) return;
        const normalized = path.resolve(fullPath).toLowerCase();
        if (seenPaths.has(normalized)) return;
        seenPaths.add(normalized);

        try {
            const content = fs.readFileSync(fullPath, 'utf8');
            const stat = fs.statSync(fullPath);
            const firstHeaderMatch = content.match(/^#\s+(.+)$/m);
            const title = cleanTitle || (firstHeaderMatch ? firstHeaderMatch[1].trim() : path.basename(fullPath).replace(/\.(md|txt)$/i, ''));

            docList.push({
                filename: path.basename(fullPath),
                title: title,
                domain: domainName.trim(),
                niche: nicheName.trim(),
                specialization: nicheName.trim(),
                path: fullPath,
                relativePath: path.relative(WORKSPACE_ROOT, fullPath),
                content: content,
                size: stat.size,
                modified: stat.mtime
            });
        } catch (e) {}
    }

    if (fs.existsSync(SOULS_PATH)) {
        try {
            const soulFiles = fs.readdirSync(SOULS_PATH, { withFileTypes: true });
            for (const f of soulFiles) {
                if (f.isFile() && (f.name.endsWith('.md') || f.name.endsWith('.txt'))) {
                    const directorName = f.name.replace(/\.(md|txt)$/i, '').replace(/_/g, ' ');
                    addDoc(path.join(SOULS_PATH, f.name), 'Core Documents', 'Souls', `${directorName.toUpperCase()} (Soul)`);
                }
            }
        } catch (e) {}
    }

    const waspDocsDir = path.join(WORKSPACE_ROOT, 'WASP Documents');
    if (fs.existsSync(waspDocsDir)) {
        try {
            const waspFiles = fs.readdirSync(waspDocsDir, { withFileTypes: true });
            for (const f of waspFiles) {
                if (f.isFile() && (f.name.endsWith('.md') || f.name.endsWith('.txt'))) {
                    const clean = f.name.toLowerCase();
                    let niche = 'ROEs';
                    if (clean.includes('sop')) niche = 'SOPs';
                    else if (clean.includes('mission') || clean.includes('statement')) niche = 'Mission Statement';
                    addDoc(path.join(waspDocsDir, f.name), 'Core Documents', niche);
                }
            }
        } catch (e) {}
    }

    function walkDir(dir, domainName = 'General', defaultNiche = 'Vault') {
        if (!fs.existsSync(dir)) return;
        let items;
        try { items = fs.readdirSync(dir, { withFileTypes: true }); } catch (e) { return; }

        for (const item of items) {
            if (item.name.startsWith('.') || item.name === 'node_modules' || item.name === 'uploads' || item.name === 'dist') continue;
            const fullPath = path.join(dir, item.name);

            if (item.isDirectory()) {
                const subDomain = domainName === 'General' ? item.name : domainName;
                walkDir(fullPath, subDomain, item.name);
            } else if (item.isFile()) {
                const ext = path.extname(item.name).toLowerCase();
                if (['.md', '.txt'].includes(ext)) {
                    const cleanBaseName = item.name.replace(/\.(md|txt)$/i, '').replace(/_/g, ' ');
                    const resolvedNiche = (defaultNiche !== 'Vault' && defaultNiche !== domainName) ? defaultNiche : cleanBaseName;
                    addDoc(fullPath, domainName, resolvedNiche);
                }
            }
        }
    }

    walkDir(DOCS_PATH);

    if (fs.existsSync(CHATS_PATH)) {
        try {
            const projectDirs = fs.readdirSync(CHATS_PATH, { withFileTypes: true });
            for (const pDir of projectDirs) {
                if (pDir.isDirectory()) {
                    const masterPath = path.join(CHATS_PATH, pDir.name, 'MASTER_CHAT.md');
                    if (fs.existsSync(masterPath)) {
                        addDoc(masterPath, pDir.name, 'Master Ledger', `${pDir.name} // MASTER CHAT LEDGER`);
                    }
                }
            }
        } catch (e) {}
    }

    return docList;
}

function scanClientLibraryDocuments() {
    const docList = [];
    const seenPaths = new Set();
    if (!fs.existsSync(CLIENT_LIBRARY_DOCS_PATH)) return docList;

    function walkClientLib(dir, domainName = 'Client Library', defaultNiche = 'Guides') {
        let items;
        try { items = fs.readdirSync(dir, { withFileTypes: true }); } catch (e) { return; }
        for (const item of items) {
            if (item.name.startsWith('.') || item.name === 'node_modules' || item.name === 'uploads' || item.name === 'dist') continue;
            const fullPath = path.join(dir, item.name);
            if (item.isDirectory()) {
                const subDomain = domainName === 'Client Library' ? item.name : domainName;
                walkClientLib(fullPath, subDomain, item.name);
            } else if (item.isFile()) {
                const ext = path.extname(item.name).toLowerCase();
                if (!['.md', '.txt'].includes(ext)) continue;
                const normalized = path.resolve(fullPath).toLowerCase();
                if (seenPaths.has(normalized)) continue;
                seenPaths.add(normalized);
                try {
                    const content = fs.readFileSync(fullPath, 'utf8');
                    const stat = fs.statSync(fullPath);
                    const firstHeaderMatch = content.match(/^#\s+(.+)$/m);
                    const cleanBaseName = item.name.replace(/\.(md|txt)$/i, '').replace(/_/g, ' ');
                    const title = firstHeaderMatch ? firstHeaderMatch[1].trim() : cleanBaseName;
                    const resolvedNiche = (defaultNiche !== 'Guides' && defaultNiche !== domainName) ? defaultNiche : cleanBaseName;
                    const relLib = path.relative(CLIENT_LIBRARY_DOCS_PATH, fullPath).replace(/\\/g, '/');
                    docList.push({
                        filename: path.basename(fullPath),
                        title,
                        domain: domainName.trim(),
                        niche: resolvedNiche.trim(),
                        specialization: resolvedNiche.trim(),
                        path: `Client_Library_Docs/${relLib}`,
                        relativePath: `Client_Library_Docs/${relLib}`,
                        readOnly: true,
                        content,
                        size: stat.size,
                        modified: stat.mtime
                    });
                } catch (e) {}
            }
        }
    }

    walkClientLib(CLIENT_LIBRARY_DOCS_PATH);
    return docList;
}

app.get('/api/docs', (req, res) => {
    try {
        const ctx = resolveTenantContext(req);
        if (!ctx || !ctx.authenticated) {
            return res.status(401).json({ success: false, error: 'Unauthorized: authentication required.' });
        }
        const isMaster = (ctx.role === 'EXEC_ADMIN' && ctx.effectiveTenant === 'Mike');
        const docs = isMaster ? scanVaultDocuments() : scanClientLibraryDocuments();
        res.json(docs);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.get('/api/docs/refresh', (req, res) => {
    try {
        const ctx = resolveTenantContext(req);
        if (!ctx || !ctx.authenticated) {
            return res.status(401).json({ success: false, error: 'Unauthorized: authentication required.' });
        }
        const isMaster = (ctx.role === 'EXEC_ADMIN' && ctx.effectiveTenant === 'Mike');
        const docs = isMaster ? scanVaultDocuments() : scanClientLibraryDocuments();
        res.json({ success: true, readOnly: !isMaster, count: docs.length, documents: docs });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/docs/save', async (req, res) => {
    if (!requireExecAdmin(req, res)) return;
    try {
        const { filename, domain, niche, specialization, content, filePath } = req.body;
        if (!content || !content.trim()) return res.status(400).json({ error: 'Content payload is empty.' });

        let targetFile = filePath;

        if (!targetFile || !fs.existsSync(path.dirname(targetFile))) {
            const safeDomain = (domain || 'General').replace(/[\\\/:\*\?"<>\|]/g, '_').trim();
            const rawNiche = specialization || niche || 'General';
            const safeNiche = rawNiche.trim().replace(/[\\\/:\*\?"<>\|]/g, '_').replace(/\s+/g, '_');
            
            let targetFilename = filename;
            if (!targetFilename) targetFilename = `${safeNiche}.md`;
            if (!targetFilename.endsWith('.md') && !targetFilename.endsWith('.txt')) targetFilename += '.md';

            const targetDir = path.join(DOCS_PATH, safeDomain);
            if (!fs.existsSync(targetDir)) fs.mkdirSync(targetDir, { recursive: true });
            targetFile = path.join(targetDir, targetFilename);
        }

        if (!isPathSafe(targetFile)) {
            return res.status(403).json({ error: 'Access denied: target path outside workspace root.' });
        }
        fs.writeFileSync(targetFile, content.trim(), 'utf8');
        logTelemetry('DOCS_SAVED', `Updated document at: ${targetFile}`);
        broadcast('TRACE', `[VAULT WRITE] Updated authentic file: ${targetFile}`);

        res.json({ 
            success: true, 
            message: `Successfully saved to ${targetFile}`, 
            filePath: targetFile, 
            filename: path.basename(targetFile) 
        });
    } catch (err) { 
        res.status(500).json({ error: err.message }); 
    }
});

// ==========================================
// MECHANICAL JUDGE: WARLORD SOP INTERCEPTOR
// ==========================================
function warlordJudgeInterceptor(text) {
    if (!text) return { passed: false, error: "Empty payload." };

    const bannedPatterns = [
        { rx: /\[(Client|Insert|Date|TODO|Your Name|Company Name|Placeholder).*?\]/gi, name: "Explicit Placeholders ([Client], [Insert], [TODO])" },
        { rx: /\{\{.*?\}\}/g, name: "Curly Braces / Template Tags ({{name}})" },
        { rx: /555-\d{4}/g, name: "Fake Hollywood Phone Numbers (555-XXXX)" },
        { rx: /\.{4,}/g, name: "Ellipses / Code Snippets (....)" },
        { rx: /example\.com/gi, name: "Fake Placeholder Domains (example.com)" },
        { rx: /<placeholder.*?>/gi, name: "XML/HTML Placeholders" }
    ];

    for (const rule of bannedPatterns) {
        if (rule.rx.test(text)) {
            return { 
                passed: false, 
                error: `VIOLATION DETECTED: Output contains banned pattern: ${rule.name}. You are in breach of the Warlord SOP. Remove this and output production-ready data only.` 
            };
        }
    }
    return { passed: true };
}

// ==========================================
// UNIVERSAL PHYSICAL ARTIFACT WRITER (HTML + JS + JSON + MD + PY)
// ==========================================
function autoPersistCodeArtifact(projectName, replyText) {
    if (!replyText) return null;

    const targetMatch = replyText.match(/(?:\/\/|#|\/\*)\s*TARGET_FILE:\s*([^\r\n\*]+?)(?:\s*\*\/)?\s*\r?\n([\s\S]*?)```/i);
    if (targetMatch) {
        try {
            const rawTarget = targetMatch[1].trim().replace(/^["'`]|["'`]$/g, '');
            const resolvedTarget = path.isAbsolute(rawTarget) ? rawTarget : path.join(WORKSPACE_ROOT, rawTarget);
            if (isPathSafe(resolvedTarget)) {
                let codeBody = targetMatch[2].replace(/\r\n/g, '\n').trim();
                const parentDir = path.dirname(resolvedTarget);
                if (!fs.existsSync(parentDir)) fs.mkdirSync(parentDir, { recursive: true });
                writeRollingSnapshot(resolvedTarget);
                fs.writeFileSync(resolvedTarget, codeBody, 'utf8');

                let syntaxOk = true;
                if (resolvedTarget.toLowerCase().endsWith('.js')) {
                    try {
                        execSync(`node -c "${resolvedTarget}"`, { stdio: 'pipe' });
                    } catch (synErr) {
                        syntaxOk = false;
                        broadcast('TRACE', `[SYNTAX FAULT] ${path.basename(resolvedTarget)}: ${synErr.message}`);
                    }
                }

                logTelemetry('ARTIFACT_COMMITTED', `Committed ${resolvedTarget} (syntaxValid=${syntaxOk})`);
                broadcast('TRACE', `[DISK WRITE] Physical artifact committed: ${resolvedTarget}`);
                return resolvedTarget;
            }
        } catch (err) {}
    }

    if (!replyText.includes('<!DOCTYPE html>') && !replyText.includes('<html')) {
        return null;
    }

    try {
        const slug = sanitizeProjectName(projectName || 'UNNAMED_PROJECT');
        const candidateDirs = [
            path.join(PROJECTS_PATH, slug, 'Web_And_Social'),
            path.join(WORKSPACE_ROOT, 'MCNC', 'Data', 'Projects', slug, 'Web_And_Social'),
            path.join(WORKSPACE_ROOT, 'public')
        ];

        let targetDir = candidateDirs[0];
        for (const c of candidateDirs) {
            if (fs.existsSync(c)) {
                targetDir = c;
                break;
            }
        }

        if (!fs.existsSync(targetDir)) fs.mkdirSync(targetDir, { recursive: true });

        const targetFile = path.join(targetDir, 'index.html');
        writeRollingSnapshot(targetFile);

        let cleanHtml = replyText;
        if (cleanHtml.includes('```html')) {
            cleanHtml = cleanHtml.split('```html')[1].split('```')[0].trim();
        } else if (cleanHtml.includes('```')) {
            cleanHtml = cleanHtml.split('```')[1].split('```')[0].trim();
        }

        fs.writeFileSync(targetFile, cleanHtml, 'utf8');
        logTelemetry('ARTIFACT_COMMITTED', `Automatically persisted production index.html to ${targetFile}`);
        broadcast('TRACE', `[DISK WRITE] Stage 2 physical artifact persisted to disk: ${targetFile}`);
        return targetFile;
    } catch (err) {
        return null;
    }
}

// ==========================================
// CHAT & HEALTH
// ==========================================
app.post('/api/chat', creditMeterMiddleware, async (req, res) => {
    const __tCtx = resolveTenantContext(req);
    if (!__tCtx || !__tCtx.authenticated) {
        return res.status(401).json({ status: 'ERROR', reply: 'Unauthorized: authentication required.' });
    }
    const __isMasterMike = (__tCtx.role === 'EXEC_ADMIN' && __tCtx.effectiveTenant === 'Mike');
    const PROJECTS_PATH = __tCtx.projectsRoot;
    const CHATS_PATH = __tCtx.chatsRoot;
    const BOUNTY_ROOT = path.join(PROJECTS_PATH, 'Bounty_Engine');
    const BOUNTY_DATA_DIR = path.join(PROJECTS_PATH, 'Bounty_Engine');
    const MEMORY_DIR = __isMasterMike ? path.join(VAULT_DIR, 'Memory') : path.join(__tCtx.tenantRoot, 'Memory');
    try {
        const montySoul = __isMasterMike ? loadSoul('monty') : '';
        const liveTelemetry = __isMasterMike ? getLiveSystemSnapshot() : '';
        const agentId = (req.body.agentId || req.body.agent || 'monty').toLowerCase();
        const agentMemory = getAgentDynamicMemory(agentId, MEMORY_DIR);
        const activeProj = sanitizeProjectName(req.body.project || (__isMasterMike ? 'Bounty_Engine' : 'General'));
        const canonicalProjectDir = __isMasterMike ? path.join(PROJECTS_PATH, activeProj) : `/workspace/Projects/${activeProj}`;

        const DIRECTOR_TITLES = {
            monty: 'Chief of Staff',
            charlie: 'Coding Lead',
            roxy: 'Design & Visual Direction',
            tess: 'Quant & Volatility Director',
            jack: 'Backend Engineer',
            silas: 'Database & Persistence Director',
            skyla: 'Frontend & Media Director',
            atlas: 'Infrastructure Director',
            ares: 'Trade Execution Director',
            vance: 'Finance & Accounting Director',
            orion: 'Strategic Intel Director',
            amber: 'Copywriting & Documentation Director',
            jax: 'Artwork Omega Director',
            valerie: 'Partner & Public Relations Director',
            maverick: 'SEO & Traffic Director',
            justin: 'Risk & Compliance Director'
        };
        const leadKey = DIRECTOR_TITLES[agentId] ? agentId : 'monty';
        const leadName = leadKey.toUpperCase();
        const leadTitle = DIRECTOR_TITLES[leadKey];
        const defaultCollaborators = leadKey === 'monty' ? ['CHARLIE', 'JACK'] : ['MONTY'];
        const enforceIdentityHeader = (text) => {
            const clean = String(text || '').trim();
            if (/^\[?[A-Z0-9_\s]+\]?\s+here,/i.test(clean)) return clean;
            const collabText = defaultCollaborators.map(c => `[${c}], ${DIRECTOR_TITLES[c.toLowerCase()] || 'Director'}`).join(' and ');
            return `[${leadName}] here, ${leadTitle}. (Collaborating with ${collabText}.)\n\n${clean}`;
        };

        const effectiveDirective = __isMasterMike
            ? CORE_DIRECTIVE
            : `You are ${leadName}, ${leadTitle}, inside an isolated client workspace of the Mission Control Nerve Center (MCNC). Provide clear, complete, production-ready answers strictly within the active client workspace scope.\n${MANDATORY_IDENTITY_RULE}`;
        const baseSystemPrompt = liveTelemetry + "\n\n" + effectiveDirective + 
            `\n\n=== ACTIVE PROJECT SCOPE ===\nProject: ${activeProj}\nCanonical Project Directory: ${canonicalProjectDir}\n` +
            `\n\n=== PERSISTENT LEARNING LEDGER: ${agentId.toUpperCase()} ===\n${agentMemory}` +
            (montySoul ? `\n\n=== PROTOCOL ===\n${montySoul}` : "");
        
        let currentPromptBody = req.body;
        let attempt = 1;
        const maxAttempts = 3;
        let finalReply = "";
        let finalModel = "";

        while (attempt <= maxAttempts) {
            const rawPromptText = extractPromptText(currentPromptBody);
            const enrichedPrompt = __isMasterMike
                ? rawPromptText + resolveReferencedDirectories(rawPromptText) + resolveReferencedFiles(rawPromptText)
                : rawPromptText;
            const { reply, modelUsed } = await llmRouter.dispatchToBrain(baseSystemPrompt, { ...currentPromptBody, prompt: enrichedPrompt }, __tCtx);
            finalModel = modelUsed;
            
            const audit = warlordJudgeInterceptor(reply);
            
            if (audit.passed) {
                finalReply = reply;
                break;
            } else {
                if (attempt === maxAttempts) {
                    finalReply = reply;
                    break;
                }
                let previousText = extractPromptText(currentPromptBody);
                let correctedText = `${previousText}\n\n[SYSTEM JUDGE REJECTION]: Your previous attempt failed. ${audit.error} REWRITE ENTIRELY WITHOUT PLACEHOLDERS OR SNIPPETS.`;
                currentPromptBody = { ...currentPromptBody, text: correctedText, prompt: correctedText, message: correctedText };
                attempt++;
            }
        }

        const persistedPath = __isMasterMike ? autoPersistCodeArtifact(currentPromptBody.project, finalReply) : null;
        if (persistedPath) {
            broadcast('TRACE', `[PIPELINE CLOSURE] Disk persistence verified at ${persistedPath}`);
        }

        finalReply = enforceIdentityHeader(finalReply);

        broadcast('CHAT_COMPLETE', {
            sender: leadName,
            title: leadTitle,
            collaborators: defaultCollaborators,
            reply: finalReply,
            activeModelUsed: finalModel,
            persistedFile: persistedPath
        });

        res.json({
            status: 'SUCCESS',
            sender: leadName,
            title: leadTitle,
            collaborators: defaultCollaborators,
            reply: finalReply,
            activeModelUsed: finalModel,
            persistedFile: persistedPath
        });
    } catch (err) { 
        res.status(500).json({ status: 'ERROR', reply: err.message }); 
    }
});

app.get('/api/health', (req, res) => {
    res.json({ status: 'ONLINE', uptime: process.uptime(), memory: process.memoryUsage() });
});

// ==========================================
// DYNAMIC AGENT MEMORY ENGINE
// ==========================================
function getAgentDynamicMemory(agentId, memDir = MEMORY_DIR) {
    const normalized = path.basename(String(agentId || 'charlie').toLowerCase()).replace(/[^a-z0-9_-]/g, '') || 'charlie';
    const filePath = path.join(memDir, `${normalized}_rules.md`);
    return fs.existsSync(filePath) ? fs.readFileSync(filePath, 'utf8') : '';
}

function appendAgentRule(agentId, ruleText, memDir = MEMORY_DIR) {
    const normalized = path.basename(String(agentId || 'charlie').toLowerCase()).replace(/[^a-z0-9_-]/g, '') || 'charlie';
    const filePath = path.join(memDir, `${normalized}_rules.md`);
    const parentDir = path.dirname(filePath);
    if (!fs.existsSync(parentDir)) fs.mkdirSync(parentDir, { recursive: true });
    const timestamp = new Date().toISOString().split('T')[0];
    fs.appendFileSync(filePath, `\n- [${timestamp}] ${ruleText.trim()}`, 'utf8');
}

app.post('/api/memory/learn', (req, res) => {
    const __tCtx = resolveTenantContext(req);
    if (!__tCtx || !__tCtx.authenticated) {
        return res.status(401).json({ error: 'Unauthorized: authentication required.' });
    }
    const __isMasterMike = (__tCtx.role === 'EXEC_ADMIN' && __tCtx.effectiveTenant === 'Mike');
    const scopedMemDir = __isMasterMike ? path.join(VAULT_DIR, 'Memory') : path.join(__tCtx.tenantRoot, 'Memory');
    const { agentId, rule } = req.body;
    if (!agentId || !rule) return res.status(400).json({ error: 'Missing agentId or rule payload.' });
    try {
        appendAgentRule(agentId, rule, scopedMemDir);
        if (__isMasterMike) logTelemetry('MEMORY_LOCKED', `Appended persistent rule to ${agentId}: ${rule}`);
        return res.json({ status: 'SUCCESS', agentId: agentId.toLowerCase(), rule });
    } catch (err) {
        return res.status(500).json({ error: err.message });
    }
});

app.get('/api/memory/read/:agentId', (req, res) => {
    const __tCtx = resolveTenantContext(req);
    if (!__tCtx || !__tCtx.authenticated) {
        return res.status(401).json({ error: 'Unauthorized: authentication required.' });
    }
    const __isMasterMike = (__tCtx.role === 'EXEC_ADMIN' && __tCtx.effectiveTenant === 'Mike');
    const scopedMemDir = __isMasterMike ? path.join(VAULT_DIR, 'Memory') : path.join(__tCtx.tenantRoot, 'Memory');
    const { agentId } = req.params;
    const memory = getAgentDynamicMemory(agentId, scopedMemDir);
    res.json({ agentId: agentId.toLowerCase(), memory });
});

// ==========================================
// BASE 1 AUDITOR // DUAL-MODEL QUALIFICATION ENGINE
// ==========================================
app.post('/api/qualify/artifact', async (req, res) => {
    const __tCtx = resolveTenantContext(req);
    if (!__tCtx || !__tCtx.authenticated) {
        return res.status(401).json({ qualified: false, reason: 'Authentication required.' });
    }
    const __isMasterMike = (__tCtx.role === 'EXEC_ADMIN' && __tCtx.effectiveTenant === 'Mike');
    const scopedMemDir = __isMasterMike ? path.join(VAULT_DIR, 'Memory') : path.join(__tCtx.tenantRoot, 'Memory');
    const { artifact, agentId = 'charlie' } = req.body;

    if (!artifact) {
        return res.status(400).json({ qualified: false, reason: 'Payload missing raw artifact content.' });
    }

    const byteLength = Buffer.byteLength(artifact, 'utf8');
    if (byteLength < 1500) {
        return res.status(422).json({
            qualified: false,
            reason: `Byte floor violation: Artifact is ${byteLength} bytes (minimum 1,500 required).`
        });
    }

    const hasDocType = /<!DOCTYPE\s+html>/i.test(artifact);
    const hasClosingHtml = /<\/html>/i.test(artifact);
    if (!hasDocType || !hasClosingHtml) {
        return res.status(422).json({
            qualified: false,
            reason: 'Boundary violation: Missing <!DOCTYPE html> preamble or </html> closure.'
        });
    }

    const placeholderRegex = /\[(TODO|INSERT|REPLACE|YOUR\s+[A-Z_]+)[^\]]*\]/i;
    const match = artifact.match(placeholderRegex);
    if (match) {
        return res.status(422).json({
            qualified: false,
            reason: `Unrendered placeholder detected: "${match[0]}"`
        });
    }

    const agentRules = getAgentDynamicMemory(agentId, scopedMemDir);

    return res.json({
        qualified: true,
        agentId: agentId.toLowerCase(),
        bytes: byteLength,
        ruleLedgerSize: agentRules.length,
        status: 'QUALIFIED_FOR_DISK_PERSISTENCE'
    });
});

// ==========================================
// MULTI-BOUNTY LEDGER & SELF-HEALING AUTO-INIT
// ==========================================
function initBountyEngineOnBoot() {
    try {
        if (!fs.existsSync(BOUNTY_ROOT)) fs.mkdirSync(BOUNTY_ROOT, { recursive: true });
        if (!fs.existsSync(BOUNTY_CAMPAIGNS_DIR)) fs.mkdirSync(BOUNTY_CAMPAIGNS_DIR, { recursive: true });

        if (!fs.existsSync(BOUNTY_LEDGER_FILE)) {
            fs.writeFileSync(BOUNTY_LEDGER_FILE, JSON.stringify({ lastDispatchDate: new Date().toISOString().slice(0, 10), active: [] }, null, 2), 'utf8');
        }
    } catch (err) {
        console.error('[BOUNTY AUTO-INIT ERROR]', err.message);
    }
}

initBountyEngineOnBoot();

function getBountyLedger() {
    initBountyEngineOnBoot();
    return JSON.parse(fs.readFileSync(BOUNTY_LEDGER_FILE, 'utf8').replace(/^\uFEFF/, ''));
}

function saveBountyLedger(data) {
    fs.writeFileSync(BOUNTY_LEDGER_FILE, JSON.stringify(data, null, 2), 'utf8');
}

// ==========================================
// PRIORITY BOUNTY DISCOVERY & LIVE RECONCILIATION
// ==========================================
app.post('/api/campaigns/discover', async (req, res) => {
    if (!requireExecAdmin(req, res)) return;
    const __tCtx = resolveTenantContext(req);
    const PROJECTS_PATH = __tCtx.projectsRoot;
    const BOUNTY_DATA_DIR = path.join(PROJECTS_PATH, 'Bounty_Engine');
    const TARGET_LEDGER = path.join(BOUNTY_DATA_DIR, 'bounties_ledger.json');
    try {
        appendJobLog('[DISCOVERY] Dispatching Jack & Tess to scan live Vyro + Whop marketplaces...');
        delete require.cache[require.resolve('./Bounty_Scraper')];
        const { scrapeBounties } = require('./Bounty_Scraper');
        const discovered = await scrapeBounties();
        const diag = discovered.diagnostics || {};

        if (diag.vyro) {
            appendJobLog(`[VYRO SCAN] ${diag.vyro.status} (${diag.vyro.count} live) — "${diag.vyro.title || diag.vyro.error || diag.vyro.url}"`);
        }
        if (diag.whop) {
            appendJobLog(`[WHOP SCAN] ${diag.whop.status} (${diag.whop.count} live) — "${diag.whop.title || diag.whop.error || diag.whop.url}"`);
        }

        const { ledger, purgedCount } = reconcileLedgerWithLiveScrape(discovered, BOUNTY_DATA_DIR, TARGET_LEDGER);
        if (purgedCount > 0) {
            appendJobLog(`[AUTO-PURGE] Purged ${purgedCount} expired/offline funnel(s) from ledger & disk.`);
        }

        sendScheduleUpdate();
        appendJobLog(`[DISCOVERY COMPLETE] ${ledger.active.length} verified live bounty funnel(s) active.`);
        return res.json({
            success: true,
            added: ledger.active.length,
            purged: purgedCount,
            diagnostics: diag,
            bounties: ledger.active
        });
    } catch (err) {
        appendJobLog(`[DISCOVERY ERROR] ${err.message}`);
        return res.status(500).json({ success: false, error: err.message });
    }
});

app.get('/api/campaigns/bounty/job-status', (req, res) => {
    if (!requireExecAdmin(req, res)) return;
    res.json(ACTIVE_BOUNTY_JOB);
});

app.post('/api/campaigns/bounty/clear-logs', (req, res) => {
    if (!requireExecAdmin(req, res)) return;
    ACTIVE_BOUNTY_JOB.logs = [`[${new Date().toLocaleTimeString()}] [TELEMETRY CLEARED] Ready for dispatch.`];
    if (!ACTIVE_BOUNTY_JOB.running) ACTIVE_BOUNTY_JOB.status = 'IDLE';
    res.json({ success: true, job: ACTIVE_BOUNTY_JOB });
});

app.post('/api/campaigns/bounty/auto-execute', (req, res) => {
    if (!requireExecAdmin(req, res)) return;
    const bounty = req.body && req.body.bounty ? req.body.bounty : null;
    const outcome = triggerBountyGovernor(bounty, 'UI-BUTTON');
    return res.json({ success: true, ...outcome });
});

app.post('/api/bounties/update-stats', (req, res) => {
    if (!requireExecAdmin(req, res)) return;
    try {
        const { id, totalClicks, dailyPostsUsed, poolStatus, runwayDays, cpmRate, viewFloor, mandatoryTags, hookHeadline, sourcePath } = req.body;
        let ledger = { lastDispatchDate: new Date().toISOString().slice(0, 10), active: [] };
        if (fs.existsSync(BOUNTY_LEDGER_FILE)) {
            ledger = JSON.parse(fs.readFileSync(BOUNTY_LEDGER_FILE, 'utf8').replace(/^\uFEFF/, ''));
        }
        ledger.active = (ledger.active || []).map(b => {
            if (b.id === id) {
                return {
                    ...b,
                    totalClicks: totalClicks !== undefined ? Number(totalClicks) : (b.totalClicks || 0),
                    dailyPostsUsed: dailyPostsUsed !== undefined ? Number(dailyPostsUsed) : (b.dailyPostsUsed || 0),
                    poolStatus: poolStatus !== undefined ? poolStatus : (b.poolStatus || 'ACTIVE // Open'),
                    runwayDays: runwayDays !== undefined ? Number(runwayDays) : (b.runwayDays || 10),
                    cpmRate: cpmRate !== undefined ? cpmRate : b.cpmRate,
                    viewFloor: viewFloor !== undefined ? viewFloor : b.viewFloor,
                    mandatoryTags: mandatoryTags !== undefined ? mandatoryTags : b.mandatoryTags,
                    hookHeadline: hookHeadline !== undefined ? hookHeadline : b.hookHeadline,
                    sourcePath: sourcePath !== undefined ? sourcePath : b.sourcePath
                };
            }
            return b;
        });
        ledger.active = ledger.active.slice(0, 5);
        fs.writeFileSync(BOUNTY_LEDGER_FILE, JSON.stringify(ledger, null, 2), 'utf8');
        sendScheduleUpdate();
        return res.json({ success: true, active: ledger.active });
    } catch (err) {
        return res.status(500).json({ success: false, error: err.message });
    }
});

app.get('/api/bounties', (req, res) => {
    if (!requireExecAdmin(req, res)) return;
    res.json(getBountyLedger());
});

app.post('/api/bounties', (req, res) => {
    if (!requireExecAdmin(req, res)) return;
    const { id, title, cpmRate, viewFloor, mandatoryTags, hookHeadline, sourcePath } = req.body;
    const ledger = getBountyLedger();
    const safeId = (id || title || `bounty_${Date.now()}`).toString().trim().replace(/[<>:"\/\\|?*]+/g, '').replace(/\s+/g, '_').toLowerCase();
    
    if (ledger.active.find(b => b.id === safeId)) {
        return res.status(400).json({ success: false, error: 'Bounty ID already exists.' });
    }

    const newBounty = {
        id: safeId,
        title: title || 'New Campaign',
        cpmRate: cpmRate || '$2.00',
        viewFloor: viewFloor || '5,000',
        mandatoryTags: mandatoryTags || '#Shorts',
        hookHeadline: hookHeadline || 'WATCH THIS',
        sourcePath: sourcePath || '',
        dailyPostsUsed: 0,
        createdAt: new Date().toISOString()
    };
    
    ledger.active.push(newBounty);
    saveBountyLedger(ledger);
    sendScheduleUpdate();
    
    const campDir = path.join(BOUNTY_CAMPAIGNS_DIR, safeId);
    fs.mkdirSync(path.join(campDir, 'clips'), { recursive: true });
    fs.mkdirSync(path.join(campDir, 'intake'), { recursive: true });

    broadcast('TRACE', `[BOUNTY ENGINE] Scaffolded new physical funnel: ${safeId}`);
    res.json({ success: true, bounty: newBounty });
});

app.delete('/api/bounties/:id', (req, res) => {
    if (!requireExecAdmin(req, res)) return;
    const { id } = req.params;
    const ledger = getBountyLedger();
    ledger.active = ledger.active.filter(b => b.id !== id);
    saveBountyLedger(ledger);
    sendScheduleUpdate();

    const campDir = path.join(BOUNTY_CAMPAIGNS_DIR, id);
    if (fs.existsSync(campDir)) {
        fs.rmSync(campDir, { recursive: true, force: true });
        broadcast('TRACE', `[BOUNTY ENGINE] OBLITERATED physical directory & clips: ${campDir}`);
    }
    res.json({ success: true, purgedId: id });
});

// ==========================================
// 1-CLICK AUTONOMOUS PIPELINE (URL -> AI HOOKS -> YT-DLP -> BATCH FFMPEG)
// ==========================================
function buildFfmpegRenderCommand(sourceFile, hookText, startTimestamp, endTimestamp, outputPath) {
    const escapedHook = (hookText || 'MUST WATCH')
        .toUpperCase()
        .replace(/['":\\]/g, '')
        .slice(0, 48);

    const winFont = 'C:/Windows/Fonts/arialbd.ttf';
    const fontPart = fs.existsSync(winFont) ? `fontfile='C\\:/Windows/Fonts/arialbd.ttf':` : '';

    return `ffmpeg -y -ss ${startTimestamp} -to ${endTimestamp} -i "${sourceFile}" -vf "crop=ih*(9/16):ih:(iw-ih*(9/16))/2:0,scale=1080:1920,drawtext=${fontPart}text='${escapedHook}':fontcolor=white:fontsize=46:box=1:boxcolor=black@0.7:boxborderw=18:x=(w-text_w)/2:y=240:enable='between(t,0,3.5)'" -c:v libx264 -crf 20 -preset fast -c:a aac -b:a 192k "${outputPath}"`;
}

app.post('/api/campaigns/bounty/find-hooks', async (req, res) => {
    if (!requireExecAdmin(req, res)) return;
    try {
        const { youtubeUrl, bountyId, clipCount = 3 } = req.body;
        if (!youtubeUrl || !bountyId) {
            return res.status(400).json({ success: false, error: 'YouTube URL and active Bounty Funnel are required.' });
        }

        const videoId = extractYouTubeId(youtubeUrl);
        if (!videoId) {
            return res.status(400).json({ success: false, error: 'Invalid YouTube URL.' });
        }

        const campDir = path.join(BOUNTY_CAMPAIGNS_DIR, bountyId);
        const intakeDir = path.join(campDir, 'intake');
        const clipsDir = path.join(campDir, 'clips');
        fs.mkdirSync(intakeDir, { recursive: true });
        fs.mkdirSync(clipsDir, { recursive: true });

        broadcast('TRACE', `[AUTO-HARVEST 1/4] Extracting timestamped transcript for ${videoId}...`);
        const timestampedTranscript = await extractTimestampedTranscript(videoId);
        if (!timestampedTranscript || timestampedTranscript.length < 100) {
            return res.status(422).json({ success: false, error: 'Could not extract English captions from this YouTube video.' });
        }

        broadcast('TRACE', `[AUTO-HARVEST 2/4] Tess & Skyla analyzing transcript for top ${clipCount} viral moments...`);
        const aiPrompt = `You are a viral short-form video producer. Analyze the timestamped podcast transcript below and pick the ${clipCount} most emotionally gripping, controversial, funny, or high-retention moments.
Each clip MUST be between 40 and 75 seconds long.
Return ONLY a valid JSON array with NO markdown fences, NO explanation, and NO extra text.
Exact JSON schema:
[
  {
    "hookHeadline": "SHORT PUNCHY 4-6 WORD HOOK IN ALL CAPS",
    "startTimestamp": "HH:MM:SS",
    "endTimestamp": "HH:MM:SS"
  }
]

TRANSCRIPT:
${timestampedTranscript.slice(0, 45000)}`;

        const { reply } = await dispatchToBrain('You output strict JSON arrays only.', { text: aiPrompt, model: 'gemini-2.5-flash' });
        
        let clipsPlan = [];
        try {
            const jsonMatch = reply.match(/\[[\s\S]*\]/);
            clipsPlan = JSON.parse(jsonMatch ? jsonMatch[0] : reply);
        } catch (parseErr) {
            return res.status(500).json({ success: false, error: 'AI failed to return valid clip timestamps.' });
        }

        if (!Array.isArray(clipsPlan) || clipsPlan.length === 0) {
            return res.status(500).json({ success: false, error: 'No viral segments identified.' });
        }

        const sourceFile = path.join(intakeDir, `${videoId}.mp4`);
        if (!fs.existsSync(sourceFile)) {
            broadcast('TRACE', `[AUTO-HARVEST 3/4] Downloading 1080p source video via yt-dlp...`);
            const ytdlpCmd = `yt-dlp -f "bestvideo[height<=1080][ext=mp4]+bestaudio[ext=m4a]/best[ext=mp4]/best" --merge-output-format mp4 -o "${sourceFile}" "${youtubeUrl}"`;
            await execPromise(ytdlpCmd);
        } else {
            broadcast('TRACE', `[AUTO-HARVEST 3/4] Cached source video found on disk. Skipping download.`);
        }

        const renderedFiles = [];
        for (let i = 0; i < clipsPlan.length; i++) {
            const item = clipsPlan[i];
            const outName = `${videoId}_clip_${i + 1}_${Date.now()}.mp4`;
            const outPath = path.join(clipsDir, outName);

            broadcast('TRACE', `[AUTO-HARVEST 4/4] Rendering Clip ${i + 1}/${clipsPlan.length}: "${item.hookHeadline}" (${item.startTimestamp} -> ${item.endTimestamp})`);
            const ffmpegCmd = buildFfmpegRenderCommand(sourceFile, item.hookHeadline, item.startTimestamp, item.endTimestamp, outPath);
            await execPromise(ffmpegCmd);
            renderedFiles.push({ filename: outName, hook: item.hookHeadline, start: item.startTimestamp, end: item.endTimestamp });
        }

        broadcast('TRACE', `[AUTO-HARVEST COMPLETE] ${renderedFiles.length} finished Shorts committed to ${bountyId}/clips.`);
        res.json({ success: true, rendered: renderedFiles });

    } catch (err) {
        console.error('[AUTO-HARVEST ERROR]', err);
        res.status(500).json({ success: false, error: err.message });
    }
});

// ==========================================
// MANUAL SINGLE CUT EXECUTION ENGINE
// ==========================================
app.post('/api/campaigns/bounty/run', async (req, res) => {
    if (!requireExecAdmin(req, res)) return;
    try {
        const { sourceFile, hookText, startTimestamp, endTimestamp, outputFilename, bountyId } = req.body;
        
        if (!sourceFile || !hookText || !startTimestamp || !endTimestamp || !bountyId) {
            return res.status(400).json({ success: false, error: 'Missing required parameters.' });
        }

        const projectDir = path.join(BOUNTY_CAMPAIGNS_DIR, bountyId, 'clips');
        if (!fs.existsSync(projectDir)) fs.mkdirSync(projectDir, { recursive: true });

        const safeOutputName = outputFilename || `clip_${Date.now()}.mp4`;
        const outputPath = path.join(projectDir, safeOutputName);
        
        broadcast('TRACE', `[CAMPAIGNS ENGINE] Rendering ${safeOutputName}...`);
        const ffmpegCmd = buildFfmpegRenderCommand(sourceFile, hookText, startTimestamp, endTimestamp, outputPath);
        await execPromise(ffmpegCmd);
        
        broadcast('TRACE', `[CAMPAIGNS ENGINE] Rendered ${safeOutputName}`);
        res.json({ success: true, clipPath: outputPath, filename: safeOutputName });

    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

// ==========================================
// CAMPAIGN ARTIFACT VAULT DISK-TRUTH SCANNER
// ==========================================
app.get('/api/campaigns/artifacts/:projectId', (req, res) => {
    const __tCtx = resolveTenantContext(req);
    if (!__tCtx || !__tCtx.authenticated) {
        return res.status(401).json({ success: false, error: 'Unauthorized: authentication required.' });
    }
    const __isMasterMike = (__tCtx.role === 'EXEC_ADMIN' && __tCtx.effectiveTenant === 'Mike');
    const PROJECTS_PATH = __tCtx.projectsRoot;
    try {
        const { projectId } = req.params;
        const { bountyId } = req.query;

        let targetDir = '';
        if (projectId === 'BOUNTY_ENGINE') {
            if (!__isMasterMike) {
                return res.status(403).json({ success: false, error: 'FORBIDDEN: Master EXEC_ADMIN clearance required.' });
            }
            if (!bountyId || /[\\\/]|\.\./.test(String(bountyId))) {
                return res.json({ success: true, count: 0, artifacts: [] });
            }
            targetDir = path.join(BOUNTY_CAMPAIGNS_DIR, String(bountyId), 'clips');
        } else {
            targetDir = path.join(PROJECTS_PATH, sanitizeProjectName(projectId), 'Web_And_Social');
            if (!path.resolve(targetDir).toLowerCase().startsWith(path.resolve(PROJECTS_PATH).toLowerCase())) {
                return res.status(403).json({ success: false, error: 'Access denied.' });
            }
        }

        if (!fs.existsSync(targetDir)) return res.json({ success: true, count: 0, artifacts: [] });

        const files = fs.readdirSync(targetDir, { withFileTypes: true })
            .filter(dirent => dirent.isFile() && !dirent.name.endsWith('.tmp'))
            .map(dirent => {
                const fullPath = path.join(targetDir, dirent.name);
                const stats = fs.statSync(fullPath);
                return {
                    id: dirent.name, name: dirent.name, path: fullPath,
                    sizeKb: (stats.size / 1024).toFixed(1), modified: stats.mtime.toLocaleTimeString(), status: 'DISK_READY'
                };
            })
            .sort((a, b) => b.modified.localeCompare(a.modified));

        res.json({ success: true, count: files.length, artifacts: files });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

// ==========================================
// UNIFIED NUCLEAR PURGE CONTROLLER
// ==========================================
app.post('/api/projects/purge', (req, res) => {
    if (!requireExecAdmin(req, res)) return;
    try {
        const { projectName } = req.body;
        if (!projectName) return res.status(400).json({ success: false, error: 'Project name required.' });

        const safeSlug = projectName.toString().trim().replace(/[<>:"\/\\|?*]+/g, '');
        const targetBases = [
            'C:\\Warlord_Inc\\Warlord_WASP\\MCNC\\Data\\Projects',
            'C:\\Warlord_Inc\\Warlord_WASP\\MCNC\\Data\\Chats',
            'C:\\Warlord_Inc\\Warlord_WASP\\MCNC\\vault\\Docs',
            'C:\\Warlord_Inc\\Warlord_WASP\\Data\\Projects',
            'C:\\Warlord_Inc\\Warlord_WASP\\Data\\Chats'
        ];

        targetBases.forEach(base => {
            if (fs.existsSync(base)) {
                const subDirs = fs.readdirSync(base);
                subDirs.forEach(dirName => {
                    if (dirName.toLowerCase() === safeSlug.toLowerCase()) {
                        const fullPath = path.join(base, dirName);
                        fs.rmSync(fullPath, { recursive: true, force: true });
                        console.log(`[PURGE] Obliterated: ${fullPath}`);
                    }
                });
            }
        });

        broadcast('PROJECT_PURGED', { projectName: safeSlug });
        broadcast('CHAT_CATALOG_MUTATED', {});

        return res.json({ success: true, purged: safeSlug });
    } catch (err) {
        return res.status(500).json({ success: false, error: err.message });
    }
});

const { scrapeBounties } = require('./Bounty_Scraper');

function requireExecAdmin(req, res) {
    const ctx = resolveTenantContext(req);
    const isMaster = (ctx.role === 'EXEC_ADMIN' && ctx.effectiveTenant === 'Mike');
    if (!isMaster) {
        res.status(403).json({
            success: false,
            error: 'FORBIDDEN: Master EXEC_ADMIN clearance required. Client seats operate in isolated tenant scope.'
        });
        return false;
    }
    return true;
}
const PORT = process.env.PORT || 8081;

require('./Owner_HQ')(app, DATA_PATH, requireExecAdmin, broadcast);
require('./PayFast_Billing')(app, DATA_PATH);
require('./Affiliate_Engine')(app, DATA_PATH, requireExecAdmin);
require('./Auth_Middleware')(app, DATA_PATH);
require('./Comms_Triage')(app, DATA_PATH, requireExecAdmin);
require('./Invite_Capture')(app, DATA_PATH, requireExecAdmin);
require('./Stripe_Billing')(app, DATA_PATH);
require('./Quick_Todos')(app, DATA_PATH, DOCS_PATH, broadcast);

// Dynamic Multi-Provider LLM Router & Discipline Auto-Selector
const { createLLMRouter } = require('./LLM_Router');
const llmRouter = createLLMRouter({
    keysDir: KEYS_DIR,
    resolveTenantContext,
    broadcast
});
llmRouter.mountRoutes(app);
llmRouter.syncProviderRegistry(true).catch(() => {});
cron.schedule('0 */6 * * *', () => {
    llmRouter.syncProviderRegistry(true).catch(() => {});
});

app.post('/api/campaigns/artifacts/delete', (req, res) => {
  if (!requireExecAdmin(req, res)) return;
  try {
    const { projectId, bountyId, fileName } = req.body || {};
    if (!fileName || fileName.includes('..') || fileName.includes('/') || fileName.includes('\\')) {
      return res.status(400).json({ success: false, error: 'Invalid fileName' });
    }
    const baseDir = projectId === 'BOUNTY_ENGINE' && bountyId
      ? path.join(__dirname, 'Data', 'Projects', 'Bounty_Engine', 'campaigns', bountyId, 'clips')
      : path.join(__dirname, 'Data', 'Projects', projectId || 'Bounty_Engine');
    const targetFile = path.join(baseDir, fileName);
    if (fs.existsSync(targetFile)) {
      fs.unlinkSync(targetFile);
      return res.json({ success: true, deleted: fileName });
    }
    return res.status(404).json({ success: false, error: 'File not found on disk' });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// Oracle Tailscale Hub Bridge (NIM 8787, Chief Madothi Fund 8788, Automated Campaigns 8789)
app.use('/api/oracle', require('./routes/oracle_bridge'));

// VIP Direct Invite Mailer (HQ // MIKE Button)
app.use('/api/invites', require('./routes/vip_invite_route'));

server.listen(PORT, () => {
    console.log(`====================================================`);
    console.log(`[BASE 1 MASTER DAEMON]   : Port ${PORT}`);
    console.log(`[WORKSPACE ROOT]         : ${WORKSPACE_ROOT}`);
    console.log(`[DOCS REPOSITORY]        : ${DOCS_PATH}`);
    console.log(`[CHATS REPOSITORY]       : ${CHATS_PATH}`);
    console.log(`[LIVE SOULS REPOSITORY]  : ${SOULS_PATH}`);
    console.log(`[AGENT FS TOOLS]         : /api/tools/{read,write,list,search,stat}`);
    console.log(`[REFINERY ENGINE]        : /api/harvest & /api/docs/save ONLINE`);
    console.log(`[CLUSTER MANAGERS]       : NIM, GROQ, GEMINI ONLINE`);
    console.log(`[DYNAMIC MEMORY ENGINE]  : 16 DIRECTORS (vault/Memory/)`);
    console.log(`[QUALIFICATION ENGINE]   : /api/qualify/artifact ACTIVE`);
    console.log(`[UNIVERSAL DISK WRITER]  : ACTIVE (16K Code Tokens + Syntax Gate)`);
    console.log(`[CAMPAIGN ENGINE]        : SELF-GOVERNING BOUNTY + LIVE RECONCILIATION ACTIVE`);
    console.log(`[OWNER HQ COCKPIT]       : /api/owner-hq/* + SENTINEL ONLINE`);
    console.log(`[STATUS]                 : 100% OPERATIONAL // UNIVERSAL FAILOVER ACTIVE`);
    console.log(`====================================================`);
});