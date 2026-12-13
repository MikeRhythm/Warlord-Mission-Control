// TARGET_FILE: C:\Warlord_Inc\Warlord_WASP\MCNC\Owner_HQ.js
'use strict';

const fs = require('fs');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');

function getDirectorySizeBytes(dirPath) {
    if (!fs.existsSync(dirPath)) return 0;
    let total = 0;
    const stack = [dirPath];
    while (stack.length > 0) {
        const current = stack.pop();
        let entries = [];
        try {
            entries = fs.readdirSync(current, { withFileTypes: true });
        } catch (_) {
            continue;
        }
        for (const entry of entries) {
            const full = path.join(current, entry.name);
            if (entry.isDirectory()) {
                stack.push(full);
            } else if (entry.isFile()) {
                try {
                    total += fs.statSync(full).size;
                } catch (_) {}
            }
        }
    }
    return total;
}

function decodeJwtPayloadUnsafe(token) {
    try {
        const parts = String(token || '').split('.');
        if (parts.length !== 3) return null;
        const pad = 4 - (parts[1].length % 4);
        const padded = parts[1] + (pad < 4 ? '='.repeat(pad) : '');
        return JSON.parse(Buffer.from(padded.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8'));
    } catch (_) {
        return null;
    }
}

module.exports = function mountOwnerHQ(app, DATA_PATH, requireExecAdmin, broadcast) {
    const AUTH_DB_PATH = path.join(DATA_PATH, 'MCNC_Auth.db');
    const BILLING_DB_PATH = path.join(DATA_PATH, 'MCNC_Billing.db');
    const TENANTS_ROOT = path.join(DATA_PATH, 'Tenants');
    const SENTINEL_STATE_FILE = path.join(DATA_PATH, 'State', 'hq_sentinel_state.json');

    // Ensure Account_Status & Billing_Notes columns exist on Users (Zero-State Migration)
    function ensureOwnerHqSchema() {
        if (!fs.existsSync(AUTH_DB_PATH)) return;
        let db;
        try {
            db = new DatabaseSync(AUTH_DB_PATH);
            const cols = db.prepare('PRAGMA table_info(Users)').all().map(c => c.name);
            if (!cols.includes('Account_Status')) {
                db.exec("ALTER TABLE Users ADD COLUMN Account_Status TEXT NOT NULL DEFAULT 'ACTIVE'");
            }
            if (!cols.includes('Suspended_Reason')) {
                db.exec("ALTER TABLE Users ADD COLUMN Suspended_Reason TEXT NOT NULL DEFAULT ''");
            }
            if (!cols.includes('Suspended_At')) {
                db.exec("ALTER TABLE Users ADD COLUMN Suspended_At TEXT NOT NULL DEFAULT ''");
            }
            if (!cols.includes('Hosting_Mode')) {
                db.exec("ALTER TABLE Users ADD COLUMN Hosting_Mode TEXT NOT NULL DEFAULT ''");
            }
        } catch (err) {
            console.error('[OWNER_HQ SCHEMA INIT]', err.message);
        } finally {
            if (db) db.close();
        }
    }

    ensureOwnerHqSchema();

    function isAccountSuspended(identifier) {
        if (!identifier || !fs.existsSync(AUTH_DB_PATH)) return null;
        let db;
        try {
            db = new DatabaseSync(AUTH_DB_PATH);
            const row = db.prepare(
                'SELECT User_ID, Username, Tenant_ID, Role, Account_Status, Suspended_Reason FROM Users WHERE LOWER(Username) = LOWER(?) OR LOWER(Tenant_ID) = LOWER(?) OR User_ID = ?'
            ).get(String(identifier).trim(), String(identifier).trim(), String(identifier).trim());
            if (row && row.Role !== 'EXEC_ADMIN' && String(row.Account_Status).toUpperCase() === 'SUSPENDED') {
                return row;
            }
            return null;
        } catch (_) {
            return null;
        } finally {
            if (db) db.close();
        }
    }

    // Real-Time Kill-Switch Interceptor (blocks suspended users on login AND active API sessions)
    app.use('/api', (req, res, next) => {
        if (req.path.startsWith('/owner-hq')) return next();

        if (req.path === '/auth/login' && req.method === 'POST') {
            const loginUser = req.body && req.body.username;
            const suspended = isAccountSuspended(loginUser);
            if (suspended) {
                return res.status(403).json({
                    success: false,
                    suspended: true,
                    error: `ACCOUNT SUSPENDED: ${suspended.Suspended_Reason || 'Billing arrears / administrative hold. Contact support@rhythmtradingco.com.'}`
                });
            }
            return next();
        }

        const authHeader = req.headers['authorization'] || '';
        const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
        if (token) {
            const claims = decodeJwtPayloadUnsafe(token);
            if (claims && claims.role !== 'EXEC_ADMIN') {
                const suspended = isAccountSuspended(claims.userId) || isAccountSuspended(claims.tenantId);
                if (suspended) {
                    return res.status(403).json({
                        success: false,
                        suspended: true,
                        error: `ACCESS REVOKED: ${suspended.Suspended_Reason || 'Account suspended. Contact RhythmTradingCo billing.'}`
                    });
                }
            }
        }
        next();
    });

    async function fetchContaboTelemetry() {
        const rawUrl = (process.env.CONTABO_TELEMETRY_URL || '').trim().replace(/\/+$/, '');
        const token = (process.env.CONTABO_TELEMETRY_TOKEN || '').trim();
        const maxTenants = Number(process.env.CONTABO_MAX_TENANTS || 10);

        if (!rawUrl) {
            return {
                configured: false,
                online: false,
                nodeLabel: 'CONTABO-FR-01 (Unlinked)',
                cpuPercent: null,
                ramPercent: null,
                ramUsedGb: null,
                ramTotalGb: null,
                diskPercent: null,
                diskUsedGb: null,
                diskTotalGb: null,
                uptimeHours: null,
                maxTenants,
                note: 'Set CONTABO_TELEMETRY_URL in MCNC/.env to stream live France VPS stats over Tailscale.'
            };
        }

        const targetUrl = rawUrl.endsWith('/telemetry') ? rawUrl : `${rawUrl}/telemetry`;
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 4500);

        try {
            const headers = { 'Accept': 'application/json' };
            if (token) headers['Authorization'] = `Bearer ${token}`;
            const res = await fetch(targetUrl, { headers, signal: controller.signal });
            clearTimeout(timer);
            if (!res.ok) {
                return {
                    configured: true,
                    online: false,
                    nodeLabel: 'CONTABO-FR-01',
                    maxTenants,
                    error: `HTTP ${res.status} from Contabo telemetry probe`
                };
            }
            const data = await res.json();
            return {
                configured: true,
                online: true,
                nodeLabel: data.hostname || 'CONTABO-FR-01',
                cpuPercent: Number(data.cpuPercent ?? 0),
                ramPercent: Number(data.ramPercent ?? 0),
                ramUsedGb: Number(data.ramUsedGb ?? 0),
                ramTotalGb: Number(data.ramTotalGb ?? 0),
                diskPercent: Number(data.diskPercent ?? 0),
                diskUsedGb: Number(data.diskUsedGb ?? 0),
                diskTotalGb: Number(data.diskTotalGb ?? 0),
                uptimeHours: Number(data.uptimeHours ?? 0),
                loadAvg: data.loadAvg || [],
                maxTenants,
                checkedAt: new Date().toISOString()
            };
        } catch (err) {
            clearTimeout(timer);
            return {
                configured: true,
                online: false,
                nodeLabel: 'CONTABO-FR-01',
                maxTenants,
                error: err.name === 'AbortError' ? 'Contabo Tailscale probe timed out (4.5s)' : err.message
            };
        }
    }

    function buildOwnerHqSnapshot() {
        ensureOwnerHqSchema();
        const byoZar = Number(process.env.PAYFAST_PRICE_BYO_ZAR || 899);
        const managedZar = Number(process.env.PAYFAST_PRICE_MANAGED_ZAR || 1449);

        let users = [];
        let pfOrders = [];
        let recentLogins = [];

        if (fs.existsSync(AUTH_DB_PATH)) {
            const authDb = new DatabaseSync(AUTH_DB_PATH);
            try {
                users = authDb.prepare(`
                    SELECT User_ID, Username, Role, Tenant_ID, Storage_Quota_MB, Proxy_URL,
                           Plan_Tier, Credit_Balance_USD, Credits_Used_USD, Total_Tokens_Used,
                           Created_At, Account_Status, Suspended_Reason, Suspended_At, Hosting_Mode
                    FROM Users
                    ORDER BY Created_At ASC
                `).all();

                pfOrders = authDb.prepare(`
                    SELECT m_payment_id, pf_payment_id, token, email, tenant_name, plan_id,
                           amount_zar, quota_mb, status, created_at, paid_at
                    FROM payfast_orders
                    ORDER BY created_at DESC
                `).all();

                recentLogins = authDb.prepare(`
                    SELECT Actor_ID, Target_Tenant, Action, MAX(Timestamp) AS Last_Seen
                    FROM Audit_Log
                    WHERE Action IN ('LOGIN_SUCCESS', 'GUEST_LOGIN')
                    GROUP BY Target_Tenant
                `).all();
            } finally {
                authDb.close();
            }
        }

        let pfSubs = [];
        let stripeSubs = [];
        if (fs.existsSync(BILLING_DB_PATH)) {
            const billDb = new DatabaseSync(BILLING_DB_PATH);
            try {
                pfSubs = billDb.prepare('SELECT * FROM PayFast_Subscriptions ORDER BY Created_At DESC').all();
                stripeSubs = billDb.prepare('SELECT * FROM Stripe_Subscriptions ORDER BY Created_At DESC').all();
            } catch (_) {
            } finally {
                billDb.close();
            }
        }

        const loginByTenant = new Map();
        for (const row of recentLogins) {
            loginByTenant.set(String(row.Target_Tenant || '').toLowerCase(), row.Last_Seen);
        }

        const nowMs = Date.now();
        const clients = users.map(u => {
            const tenantKey = String(u.Tenant_ID || u.Username || '').toLowerCase();
            const isExec = u.Role === 'EXEC_ADMIN';

            // Match billing records by tenant name or username
            const matchingPfSub = pfSubs.find(s => String(s.Tenant_ID || '').toLowerCase() === tenantKey);
            const matchingStripeSub = stripeSubs.find(s => String(s.Tenant_ID || '').toLowerCase() === tenantKey);
            const matchingOrders = pfOrders.filter(o => String(o.tenant_name || '').toLowerCase() === tenantKey);
            const latestPaidOrder = matchingOrders.find(o => ['COMPLETE', 'PAID', 'ACTIVE'].includes(String(o.status || '').toUpperCase()));
            const latestPendingOrder = matchingOrders.find(o => String(o.status || '').toUpperCase() === 'PENDING');

            const resolvedPlan = matchingPfSub?.Plan_Tier
                || matchingStripeSub?.Plan_Tier
                || latestPaidOrder?.plan_id
                || u.Plan_Tier
                || (isExec ? 'MASTER_EXEC' : 'STARTER');

            // Infer hosting mode: BYO_49 or explicit Proxy_URL => BYO-VPS; MANAGED_79 => CONTABO-FR
            let hostingMode = (u.Hosting_Mode || '').trim().toUpperCase();
            if (!hostingMode) {
                if (isExec) hostingMode = 'BASE-1-MASTER';
                else if (resolvedPlan === 'BYO_49' || (u.Proxy_URL && u.Proxy_URL.trim() !== '')) hostingMode = 'BYO-VPS';
                else if (resolvedPlan === 'MANAGED_79') hostingMode = 'CONTABO-FR';
                else hostingMode = 'CONTABO-FR';
            }

            const lastPaidAt = latestPaidOrder?.paid_at
                || matchingPfSub?.Created_At
                || matchingStripeSub?.Created_At
                || null;

            const daysSincePayment = lastPaidAt
                ? Math.floor((nowMs - new Date(lastPaidAt).getTime()) / 86400000)
                : null;

            const accountStatus = String(u.Account_Status || 'ACTIVE').toUpperCase();
            let billingStatus = 'FREE / COMP';
            if (isExec) {
                billingStatus = 'OWNER';
            } else if (accountStatus === 'SUSPENDED') {
                billingStatus = 'SUSPENDED';
            } else if (matchingPfSub?.Status === 'ACTIVE' || matchingStripeSub?.Status === 'ACTIVE' || latestPaidOrder) {
                if (daysSincePayment !== null && daysSincePayment > 35) {
                    billingStatus = 'OVERDUE';
                } else if (daysSincePayment !== null && daysSincePayment > 30) {
                    billingStatus = 'GRACE_PERIOD';
                } else {
                    billingStatus = 'PAID';
                }
            } else if (latestPendingOrder) {
                billingStatus = 'UNPAID_PENDING';
            }

            const monthlyZar = isExec
                ? 0
                : resolvedPlan === 'MANAGED_79'
                    ? Number(matchingPfSub?.Amount_ZAR || managedZar)
                    : resolvedPlan === 'BYO_49'
                        ? Number(matchingPfSub?.Amount_ZAR || byoZar)
                        : 0;

            const tenantDir = path.join(TENANTS_ROOT, u.Tenant_ID || u.Username);
            const diskUsedMb = Number((getDirectorySizeBytes(tenantDir) / (1024 * 1024)).toFixed(1));

            return {
                userId: u.User_ID,
                username: u.Username,
                role: u.Role,
                tenantId: u.Tenant_ID,
                planTier: resolvedPlan,
                hostingMode,
                proxyUrl: u.Proxy_URL || '',
                accountStatus,
                suspendedReason: u.Suspended_Reason || '',
                suspendedAt: u.Suspended_At || '',
                billingStatus,
                customerEmail: matchingPfSub?.Customer_Email || matchingStripeSub?.Customer_Email || latestPaidOrder?.email || latestPendingOrder?.email || '',
                monthlyZar,
                lastPaidAt,
                daysSincePayment,
                lastLogin: loginByTenant.get(tenantKey) || null,
                diskUsedMb,
                storageQuotaMb: Number(u.Storage_Quota_MB || 500),
                creditBalanceUsd: Number(u.Credit_Balance_USD || 0),
                creditsUsedUsd: Number(u.Credits_Used_USD || 0),
                totalTokensUsed: Number(u.Total_Tokens_Used || 0),
                createdAt: u.Created_At
            };
        });

        const nonExecClients = clients.filter(c => c.role !== 'EXEC_ADMIN');
        const activePaying = nonExecClients.filter(c => c.billingStatus === 'PAID' || c.billingStatus === 'GRACE_PERIOD');
        const overdueOrUnpaid = nonExecClients.filter(c => ['OVERDUE', 'UNPAID_PENDING'].includes(c.billingStatus));
        const suspendedClients = nonExecClients.filter(c => c.accountStatus === 'SUSPENDED');
        const contaboHostedClients = nonExecClients.filter(c => c.hostingMode === 'CONTABO-FR' && c.accountStatus !== 'SUSPENDED');
        const byoVpsClients = nonExecClients.filter(c => c.hostingMode === 'BYO-VPS');

        const mrrZar = activePaying.reduce((sum, c) => sum + c.monthlyZar, 0);
        const atRiskZar = overdueOrUnpaid.reduce((sum, c) => sum + c.monthlyZar, 0);

        // Orphaned pending checkouts (initiated PayFast checkout but never completed or registered)
        const registeredTenants = new Set(users.map(u => String(u.Tenant_ID || '').toLowerCase()));
        const abandonedCheckouts = pfOrders.filter(
            o => String(o.status || '').toUpperCase() === 'PENDING' && !registeredTenants.has(String(o.tenant_name || '').toLowerCase())
        ).slice(0, 15);

        return {
            summary: {
                totalRegistered: nonExecClients.length,
                activePayingCount: activePaying.length,
                overdueOrUnpaidCount: overdueOrUnpaid.length,
                suspendedCount: suspendedClients.length,
                contaboHostedCount: contaboHostedClients.length,
                byoVpsCount: byoVpsClients.length,
                mrrZar,
                atRiskZar,
                abandonedCheckoutsCount: abandonedCheckouts.length
            },
            clients,
            abandonedCheckouts
        };
    }

    function evaluateSentinelRecommendations(snapshot, contabo) {
        const alerts = [];
        const maxTenants = contabo.maxTenants || 10;
        const slotPct = Math.round((snapshot.summary.contaboHostedCount / Math.max(1, maxTenants)) * 100);

        // 1. Contabo France Capacity & Upgrade Triggers
        if (!contabo.configured) {
            alerts.push({
                id: 'contabo-unlinked',
                severity: 'INFO',
                category: 'INFRASTRUCTURE',
                title: 'Contabo France Telemetry Probe Not Linked',
                detail: `Hosting ${snapshot.summary.contaboHostedCount}/${maxTenants} managed tenants (${slotPct}% slot allocation). Add CONTABO_TELEMETRY_URL in MCNC/.env for live CPU/RAM metrics.`,
                actionLabel: 'VIEW PROBE SETUP'
            });
        } else if (!contabo.online) {
            alerts.push({
                id: 'contabo-offline',
                severity: 'CRITICAL',
                category: 'INFRASTRUCTURE',
                title: 'Contabo France VPS Unreachable',
                detail: contabo.error || 'Telemetry endpoint failed health check over Tailscale.',
                actionLabel: 'CHECK CONTABO NODE'
            });
        } else {
            const maxMetric = Math.max(contabo.cpuPercent || 0, contabo.ramPercent || 0, contabo.diskPercent || 0, slotPct);
            if (maxMetric >= 80) {
                alerts.push({
                    id: 'contabo-upgrade-required',
                    severity: 'CRITICAL',
                    category: 'INFRASTRUCTURE',
                    title: 'UPGRADE CONTABO FRANCE VPS NOW',
                    detail: `CPU ${contabo.cpuPercent}% | RAM ${contabo.ramPercent}% | Disk ${contabo.diskPercent}% | Slots ${snapshot.summary.contaboHostedCount}/${maxTenants}. Threshold (>80%) breached.`,
                    actionLabel: 'SCALE CONTABO TIER'
                });
            } else if (maxMetric >= 65) {
                alerts.push({
                    id: 'contabo-amber-watch',
                    severity: 'WARN',
                    category: 'INFRASTRUCTURE',
                    title: 'Contabo France Approaching Capacity Warning',
                    detail: `CPU ${contabo.cpuPercent}% | RAM ${contabo.ramPercent}% | Disk ${contabo.diskPercent}% | Slots ${snapshot.summary.contaboHostedCount}/${maxTenants}. Plan upgrade before onboarding next batch.`,
                    actionLabel: 'MONITOR LOAD'
                });
            }
        }

        // 2. Billing Arrears & Cutoff Triggers
        for (const c of snapshot.clients) {
            if (c.role === 'EXEC_ADMIN' || c.accountStatus === 'SUSPENDED') continue;
            if (c.billingStatus === 'OVERDUE') {
                alerts.push({
                    id: `overdue-${c.userId}`,
                    severity: 'CRITICAL',
                    category: 'BILLING',
                    userId: c.userId,
                    username: c.username,
                    tenantId: c.tenantId,
                    title: `CUT OFF CANDIDATE: ${c.username} (${c.tenantId})`,
                    detail: `Plan ${c.planTier} (R${c.monthlyZar}/mo) is ${c.daysSincePayment} days since last payment. Ready for 1-click suspension.`,
                    actionLabel: 'SUSPEND NOW'
                });
            } else if (c.billingStatus === 'GRACE_PERIOD') {
                alerts.push({
                    id: `grace-${c.userId}`,
                    severity: 'WARN',
                    category: 'BILLING',
                    userId: c.userId,
                    username: c.username,
                    tenantId: c.tenantId,
                    title: `Grace Period: ${c.username} (${c.daysSincePayment}d)`,
                    detail: `PayFast renewal window active (R${c.monthlyZar}/mo). Sentinel watching before staging cutoff.`,
                    actionLabel: 'REVIEW'
                });
            } else if (c.billingStatus === 'UNPAID_PENDING') {
                alerts.push({
                    id: `unpaid-${c.userId}`,
                    severity: 'WARN',
                    category: 'BILLING',
                    userId: c.userId,
                    username: c.username,
                    tenantId: c.tenantId,
                    title: `Unpaid Account: ${c.username}`,
                    detail: `Registered on ${c.planTier} with pending PayFast checkout and no confirmed ITN payment.`,
                    actionLabel: 'SUSPEND / FOLLOW UP'
                });
            }
        }

        if (alerts.length === 0) {
            alerts.push({
                id: 'all-clear',
                severity: 'OK',
                category: 'SYSTEM',
                title: 'ALL CLEAR — Zero Overdue Accounts & Contabo France Nominal',
                detail: `${snapshot.summary.activePayingCount} paying client(s) active | MRR R${snapshot.summary.mrrZar.toFixed(2)}.`,
                actionLabel: 'NOMINAL'
            });
        }

        return alerts;
    }

    function readSentinelState() {
        try {
            if (fs.existsSync(SENTINEL_STATE_FILE)) {
                return JSON.parse(fs.readFileSync(SENTINEL_STATE_FILE, 'utf8'));
            }
        } catch (_) {}
        return {
            enabled: true,
            autoSuspendAfterDays: 38,
            autoSuspendEnabled: false,
            lastRunAt: null,
            lastAlertsCount: 0,
            history: []
        };
    }

    function writeSentinelState(state) {
        try {
            fs.mkdirSync(path.dirname(SENTINEL_STATE_FILE), { recursive: true });
            fs.writeFileSync(SENTINEL_STATE_FILE, JSON.stringify(state, null, 2), 'utf8');
        } catch (_) {}
    }

    function setClientAccountStatus(userId, newStatus, reason = '') {
        ensureOwnerHqSchema();
        const db = new DatabaseSync(AUTH_DB_PATH);
        try {
            const target = db.prepare('SELECT User_ID, Username, Tenant_ID, Role FROM Users WHERE User_ID = ?').get(userId);
            if (!target) return { ok: false, error: 'User not found' };
            if (target.Role === 'EXEC_ADMIN') return { ok: false, error: 'Cannot suspend EXEC_ADMIN master account' };

            const suspendedAt = newStatus === 'SUSPENDED' ? new Date().toISOString() : '';
            const cleanReason = newStatus === 'SUSPENDED' ? (reason || 'Suspended by HQ // MIKE (Billing / Admin Hold)') : '';

            db.prepare(
                'UPDATE Users SET Account_Status = ?, Suspended_Reason = ?, Suspended_At = ? WHERE User_ID = ?'
            ).run(newStatus, cleanReason, suspendedAt, userId);

            db.prepare(
                'INSERT INTO Audit_Log (Actor_ID, Target_Tenant, Action, Target_Path, Timestamp) VALUES (?, ?, ?, ?, ?)'
            ).run('HQ_MIKE', target.Tenant_ID, `OWNER_${newStatus}`, cleanReason, new Date().toISOString());

            return { ok: true, user: target, status: newStatus };
        } finally {
            db.close();
        }
    }

    async function runHqSentinelCycle(trigger = 'CRON') {
        const state = readSentinelState();
        if (!state.enabled && trigger === 'CRON') return state;

        const snapshot = buildOwnerHqSnapshot();
        const contabo = await fetchContaboTelemetry();
        const alerts = evaluateSentinelRecommendations(snapshot, contabo);

        // Optional autonomous cutoff if Mike explicitly enables autoSuspendEnabled in Sentinel settings
        const autoCutoffs = [];
        if (state.autoSuspendEnabled) {
            const cutoffDays = Number(state.autoSuspendAfterDays || 38);
            for (const c of snapshot.clients) {
                if (c.role !== 'EXEC_ADMIN' && c.accountStatus === 'ACTIVE' && c.daysSincePayment !== null && c.daysSincePayment >= cutoffDays) {
                    const res = setClientAccountStatus(c.userId, 'SUSPENDED', `Auto-suspended by HQ Sentinel (${c.daysSincePayment}d overdue)`);
                    if (res.ok) autoCutoffs.push(c.username);
                }
            }
        }

        const criticalAlerts = alerts.filter(a => a.severity === 'CRITICAL');
        state.lastRunAt = new Date().toISOString();
        state.lastAlertsCount = criticalAlerts.length;
        state.history = [
            {
                ts: state.lastRunAt,
                trigger,
                criticalCount: criticalAlerts.length,
                summary: criticalAlerts.length > 0
                    ? criticalAlerts.map(a => a.title).join(' | ')
                    : 'Nominal — no critical exceptions',
                autoCutoffs
            },
            ...(state.history || []).slice(0, 19)
        ];
        writeSentinelState(state);

        if (criticalAlerts.length > 0 && typeof broadcast === 'function') {
            broadcast('HQ_SENTINEL_ALERT', {
                criticalCount: criticalAlerts.length,
                alerts: criticalAlerts,
                autoCutoffs
            });
        }

        return { state, snapshot, contabo, alerts };
    }

    // Autonomous HQ Sentinel background sweep every 15 minutes
    setInterval(() => {
        runHqSentinelCycle('CRON_15M').catch(() => {});
    }, 15 * 60 * 1000);

    // ==========================================
    // EXEC_ADMIN ONLY API ROUTES (/api/owner-hq/*)
    // ==========================================
    app.get('/api/owner-hq/overview', async (req, res) => {
        if (!requireExecAdmin(req, res)) return;
        try {
            const snapshot = buildOwnerHqSnapshot();
            const contabo = await fetchContaboTelemetry();
            const alerts = evaluateSentinelRecommendations(snapshot, contabo);
            const sentinel = readSentinelState();
            res.json({
                success: true,
                generatedAt: new Date().toISOString(),
                ...snapshot,
                contabo,
                alerts,
                sentinel
            });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    app.post('/api/owner-hq/client/status', (req, res) => {
        if (!requireExecAdmin(req, res)) return;
        try {
            const { userId, status, reason } = req.body || {};
            const normalized = String(status || '').toUpperCase();
            if (!userId || !['ACTIVE', 'SUSPENDED'].includes(normalized)) {
                return res.status(400).json({ success: false, error: 'userId and valid status (ACTIVE | SUSPENDED) required' });
            }
            const outcome = setClientAccountStatus(userId, normalized, reason);
            if (!outcome.ok) {
                return res.status(400).json({ success: false, error: outcome.error });
            }
            if (typeof broadcast === 'function') {
                broadcast('TRACE', `[HQ // MIKE] Client ${outcome.user.Username} set to ${normalized}`);
            }
            res.json({ success: true, ...outcome });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    app.post('/api/owner-hq/client/hosting', (req, res) => {
        if (!requireExecAdmin(req, res)) return;
        try {
            const { userId, hostingMode } = req.body || {};
            const mode = String(hostingMode || '').toUpperCase();
            if (!userId || !['BYO-VPS', 'CONTABO-FR'].includes(mode)) {
                return res.status(400).json({ success: false, error: 'userId and hostingMode (BYO-VPS | CONTABO-FR) required' });
            }
            ensureOwnerHqSchema();
            const db = new DatabaseSync(AUTH_DB_PATH);
            try {
                db.prepare('UPDATE Users SET Hosting_Mode = ? WHERE User_ID = ?').run(mode, userId);
            } finally {
                db.close();
            }
            res.json({ success: true, userId, hostingMode: mode });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    app.post('/api/owner-hq/sentinel/run', async (req, res) => {
        if (!requireExecAdmin(req, res)) return;
        try {
            const result = await runHqSentinelCycle('MANUAL_MIKE');
            res.json({ success: true, ...result });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    app.post('/api/owner-hq/sentinel/config', (req, res) => {
        if (!requireExecAdmin(req, res)) return;
        try {
            const { enabled, autoSuspendEnabled, autoSuspendAfterDays } = req.body || {};
            const state = readSentinelState();
            if (typeof enabled === 'boolean') state.enabled = enabled;
            if (typeof autoSuspendEnabled === 'boolean') state.autoSuspendEnabled = autoSuspendEnabled;
            if (autoSuspendAfterDays !== undefined) state.autoSuspendAfterDays = Math.max(31, Number(autoSuspendAfterDays) || 38);
            writeSentinelState(state);
            res.json({ success: true, sentinel: state });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });
};