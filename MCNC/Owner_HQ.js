// TARGET_FILE: C:\Warlord_Inc\Warlord_WASP\MCNC\Owner_HQ.js
'use strict';

const fs = require('fs');
const path = require('path');
const express = require('express');
const nodemailer = require('nodemailer');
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

function escapeHtml(str) {
    return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function computeNextBillingDate(lastPaidAt) {
    if (!lastPaidAt) return null;
    const d = new Date(lastPaidAt);
    if (Number.isNaN(d.getTime())) return null;
    d.setUTCDate(d.getUTCDate() + 30);
    return d.toISOString().slice(0, 10);
}

function getBillingCatalogSnapshot() {
    return {
        plans: [
            {
                id: 'BYO_49',
                name: 'BYO-VPS License',
                amountZar: Number(process.env.PAYFAST_PRICE_BYO_ZAR || 899),
                quotaMb: 500,
                hostingMode: 'BYO-VPS',
                summary: 'Self-hosted on your own Pay-As-You-Go VPS + Bring-Your-Own AI Keys'
            },
            {
                id: 'MANAGED_79',
                name: 'Managed Contabo France Cloud',
                amountZar: Number(process.env.PAYFAST_PRICE_MANAGED_ZAR || 1449),
                quotaMb: 2048,
                hostingMode: 'CONTABO-FR',
                summary: 'Zero-setup Managed Contabo France NVMe hosting (2 GB NVMe included)'
            },
            {
                id: 'TEAM_189',
                name: 'Team / Desk Workspace',
                amountZar: Number(process.env.PAYFAST_PRICE_TEAM_ZAR || 3490),
                quotaMb: 10240,
                hostingMode: 'CONTABO-FR',
                summary: 'Multi-operator managed NVMe workspace (up to 5 seats + 10 GB shared vault)'
            }
        ],
        addons: [
            {
                id: 'STORAGE_2GB',
                type: 'STORAGE',
                name: '+2 GB Contabo NVMe Storage',
                amountZar: Number(process.env.PAYFAST_PRICE_STORAGE_2GB_ZAR || 149),
                addQuotaMb: 2048,
                addCreditUsd: 0
            },
            {
                id: 'STORAGE_5GB',
                type: 'STORAGE',
                name: '+5 GB Contabo NVMe Storage',
                amountZar: Number(process.env.PAYFAST_PRICE_STORAGE_5GB_ZAR || 299),
                addQuotaMb: 5120,
                addCreditUsd: 0
            },
            {
                id: 'CREDITS_200',
                type: 'CREDITS',
                name: '+$10 AI Compute Credits',
                amountZar: Number(process.env.PAYFAST_PRICE_CREDITS_200_ZAR || 200),
                addQuotaMb: 0,
                addCreditUsd: 10
            },
            {
                id: 'CREDITS_500',
                type: 'CREDITS',
                name: '+$25 AI Compute Credits',
                amountZar: Number(process.env.PAYFAST_PRICE_CREDITS_500_ZAR || 500),
                addQuotaMb: 0,
                addCreditUsd: 25
            }
        ]
    };
}

module.exports = function mountOwnerHQ(app, DATA_PATH, requireExecAdmin, broadcast) {
    const AUTH_DB_PATH = path.join(DATA_PATH, 'MCNC_Auth.db');
    const BILLING_DB_PATH = path.join(DATA_PATH, 'MCNC_Billing.db');
    const TENANTS_ROOT = path.join(DATA_PATH, 'Tenants');
    const SENTINEL_STATE_FILE = path.join(DATA_PATH, 'State', 'hq_sentinel_state.json');

    // Zero-State Schema Migration for Users & Support_Tickets
    function ensureOwnerHqSchema() {
        if (!fs.existsSync(AUTH_DB_PATH)) return;
        let db;
        try {
            db = new DatabaseSync(AUTH_DB_PATH);
            const cols = db.prepare('PRAGMA table_info(Users)').all().map(c => c.name);
            const userAdditions = [
                ['Account_Status', "TEXT NOT NULL DEFAULT 'ACTIVE'"],
                ['Suspended_Reason', "TEXT NOT NULL DEFAULT ''"],
                ['Suspended_At', "TEXT NOT NULL DEFAULT ''"],
                ['Hosting_Mode', "TEXT NOT NULL DEFAULT ''"],
                ['Display_Name', "TEXT NOT NULL DEFAULT ''"],
                ['Business_Name', "TEXT NOT NULL DEFAULT ''"],
                ['Contact_Email', "TEXT NOT NULL DEFAULT ''"],
                ['Phone_Number', "TEXT NOT NULL DEFAULT ''"],
                ['Timezone', "TEXT NOT NULL DEFAULT 'Africa/Johannesburg'"],
                ['Avatar_File', "TEXT NOT NULL DEFAULT ''"]
            ];
            for (const [colName, colDef] of userAdditions) {
                if (!cols.includes(colName)) {
                    db.exec(`ALTER TABLE Users ADD COLUMN ${colName} ${colDef}`);
                }
            }

            db.exec(`
                CREATE TABLE IF NOT EXISTS Support_Tickets (
                    Ticket_ID TEXT PRIMARY KEY,
                    Tenant_ID TEXT NOT NULL,
                    Username TEXT NOT NULL,
                    Email TEXT NOT NULL DEFAULT '',
                    Category TEXT NOT NULL DEFAULT 'GENERAL',
                    Subject TEXT NOT NULL,
                    Message TEXT NOT NULL,
                    Status TEXT NOT NULL DEFAULT 'OPEN',
                    Email_Dispatched INTEGER NOT NULL DEFAULT 0,
                    Created_At TEXT NOT NULL,
                    Resolved_At TEXT NOT NULL DEFAULT ''
                );
            `);
        } catch (err) {
            console.error('[OWNER_HQ SCHEMA INIT]', err.message);
        } finally {
            if (db) db.close();
        }
    }

    ensureOwnerHqSchema();

    async function dispatchSupportEmail({ ticketId, tenantId, username, replyEmail, category, subject, message }) {
        const host = process.env.SMTP_SUPPORT_HOST || process.env.SMTP_RHYTHM_HOST || 'server706.web-hosting.com';
        const port = Number(process.env.SMTP_SUPPORT_PORT || process.env.SMTP_RHYTHM_PORT || 465);
        const secure = String(process.env.SMTP_SUPPORT_SECURE || process.env.SMTP_RHYTHM_SECURE || 'true').toLowerCase() !== 'false';
        const user = process.env.SMTP_SUPPORT_USER || process.env.SMTP_RHYTHM_USER;
        const pass = process.env.SMTP_SUPPORT_PASS || process.env.SMTP_RHYTHM_PASS;
        const toAddress = process.env.SUPPORT_INBOX_EMAIL || 'support@rhythmtradingco.com';

        if (!host || !user || !pass) {
            return { sent: false, reason: 'SMTP_CREDENTIALS_NOT_CONFIGURED' };
        }

        const transporter = nodemailer.createTransport({
            host,
            port,
            secure,
            auth: { user, pass }
        });

        await transporter.sendMail({
            from: `"MCNC Support Portal" <${user}>`,
            to: toAddress,
            replyTo: replyEmail || undefined,
            subject: `[MCNC TICKET ${ticketId}] [${category}] ${subject} — ${tenantId}`,
            text: `Ticket ID: ${ticketId}\nTenant: ${tenantId}\nUser: ${username}\nReply Email: ${replyEmail || 'N/A'}\nCategory: ${category}\nSubject: ${subject}\n\nMessage:\n${message}\n`,
            html: `
                <div style="background:#080a0c;color:#e2e8f0;font-family:'Segoe UI',Arial,sans-serif;padding:24px;border:1px solid #DAA520;border-radius:6px;max-width:600px;">
                    <div style="color:#ffb800;font-size:12px;font-weight:700;letter-spacing:1.2px;text-transform:uppercase;margin-bottom:8px;">
                        MCNC CLIENT SUPPORT TICKET // ${escapeHtml(ticketId)}
                    </div>
                    <div style="font-size:13px;margin-bottom:14px;color:#cbd5e1;">
                        <strong>Tenant:</strong> ${escapeHtml(tenantId)} &nbsp;|&nbsp;
                        <strong>User:</strong> ${escapeHtml(username)} &nbsp;|&nbsp;
                        <strong>Category:</strong> ${escapeHtml(category)}<br/>
                        <strong>Reply-To:</strong> ${escapeHtml(replyEmail || 'Not provided')}
                    </div>
                    <div style="background:#0d1016;border:1px solid #1f242d;border-radius:4px;padding:14px;margin-bottom:12px;">
                        <div style="color:#ffb800;font-weight:700;margin-bottom:6px;">${escapeHtml(subject)}</div>
                        <div style="white-space:pre-wrap;line-height:1.55;font-size:13px;color:#f8fafc;">${escapeHtml(message)}</div>
                    </div>
                </div>
            `
        });
        return { sent: true };
    }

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

    // Real-Time Kill-Switch Interceptor
    app.use('/api', (req, res, next) => {
        if (req.path.startsWith('/owner-hq') || req.path.startsWith('/support')) return next();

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
        let supportTickets = [];

        if (fs.existsSync(AUTH_DB_PATH)) {
            const authDb = new DatabaseSync(AUTH_DB_PATH);
            try {
                users = authDb.prepare(`
                    SELECT User_ID, Username, Role, Tenant_ID, Storage_Quota_MB, Proxy_URL,
                           Plan_Tier, Credit_Balance_USD, Credits_Used_USD, Total_Tokens_Used,
                           Created_At, Account_Status, Suspended_Reason, Suspended_At, Hosting_Mode,
                           Display_Name, Business_Name, Contact_Email, Phone_Number, Timezone, Avatar_File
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

                supportTickets = authDb.prepare(`
                    SELECT Ticket_ID, Tenant_ID, Username, Email, Category, Subject, Message,
                           Status, Email_Dispatched, Created_At, Resolved_At
                    FROM Support_Tickets
                    ORDER BY Created_At DESC
                    LIMIT 100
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

            const matchingPfSub = pfSubs.find(s => String(s.Tenant_ID || '').toLowerCase() === tenantKey);
            const matchingStripeSub = stripeSubs.find(s => String(s.Tenant_ID || '').toLowerCase() === tenantKey);
            const matchingOrders = pfOrders.filter(o => String(o.tenant_name || '').toLowerCase() === tenantKey);
            const latestPaidOrder = matchingOrders.find(o => ['COMPLETE', 'PAID', 'ACTIVE'].includes(String(o.status || '').toUpperCase()) && !String(o.m_payment_id || '').startsWith('MCNC-ADDON-'));
            const latestPendingOrder = matchingOrders.find(o => String(o.status || '').toUpperCase() === 'PENDING' && !String(o.m_payment_id || '').startsWith('MCNC-ADDON-'));

            const resolvedPlan = matchingPfSub?.Plan_Tier
                || matchingStripeSub?.Plan_Tier
                || latestPaidOrder?.plan_id
                || u.Plan_Tier
                || (isExec ? 'MASTER_EXEC' : 'STARTER');

            let hostingMode = (u.Hosting_Mode || '').trim().toUpperCase();
            if (!hostingMode) {
                if (isExec) hostingMode = 'BASE-1-MASTER';
                else if (resolvedPlan === 'BYO_49' || (u.Proxy_URL && u.Proxy_URL.trim() !== '')) hostingMode = 'BYO-VPS';
                else if (resolvedPlan === 'MANAGED_79' || resolvedPlan === 'TEAM_189') hostingMode = 'CONTABO-FR';
                else hostingMode = 'CONTABO-FR';
            }

            const lastPaidAt = latestPaidOrder?.paid_at
                || matchingPfSub?.Created_At
                || matchingStripeSub?.Created_At
                || null;

            const nextBillingDate = computeNextBillingDate(lastPaidAt);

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
                : resolvedPlan === 'TEAM_189'
                    ? Number(matchingPfSub?.Amount_ZAR || Number(process.env.PAYFAST_PRICE_TEAM_ZAR || 3490))
                    : resolvedPlan === 'MANAGED_79'
                        ? Number(matchingPfSub?.Amount_ZAR || managedZar)
                    : resolvedPlan === 'BYO_49'
                        ? Number(matchingPfSub?.Amount_ZAR || byoZar)
                        : 0;

            const tenantDir = path.join(TENANTS_ROOT, u.Tenant_ID || u.Username);
            const diskUsedMb = Number((getDirectorySizeBytes(tenantDir) / (1024 * 1024)).toFixed(1));
            const resolvedEmail = (u.Contact_Email || '').trim()
                || matchingPfSub?.Customer_Email
                || matchingStripeSub?.Customer_Email
                || latestPaidOrder?.email
                || latestPendingOrder?.email
                || '';

            return {
                userId: u.User_ID,
                username: u.Username,
                role: u.Role,
                tenantId: u.Tenant_ID,
                displayName: u.Display_Name || u.Username,
                businessName: u.Business_Name || '',
                contactEmail: u.Contact_Email || '',
                phoneNumber: u.Phone_Number || '',
                timezone: u.Timezone || 'Africa/Johannesburg',
                hasAvatar: Boolean(u.Avatar_File),
                avatarUrl: u.Avatar_File ? `/api/support/avatar/${encodeURIComponent(u.Tenant_ID)}?v=${encodeURIComponent(u.Avatar_File)}` : '',
                planTier: resolvedPlan,
                hostingMode,
                proxyUrl: u.Proxy_URL || '',
                accountStatus,
                suspendedReason: u.Suspended_Reason || '',
                suspendedAt: u.Suspended_At || '',
                billingStatus,
                customerEmail: resolvedEmail,
                monthlyZar,
                lastPaidAt,
                nextBillingDate,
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
        const openTicketsCount = supportTickets.filter(t => String(t.Status || '').toUpperCase() !== 'RESOLVED').length;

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
                abandonedCheckoutsCount: abandonedCheckouts.length,
                openTicketsCount
            },
            clients,
            abandonedCheckouts,
            supportTickets
        };
    }

    function evaluateSentinelRecommendations(snapshot, contabo) {
        const alerts = [];
        const maxTenants = contabo.maxTenants || 10;
        const slotPct = Math.round((snapshot.summary.contaboHostedCount / Math.max(1, maxTenants)) * 100);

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

        if (snapshot.summary.openTicketsCount > 0) {
            alerts.push({
                id: 'support-tickets-open',
                severity: 'WARN',
                category: 'SUPPORT',
                title: `${snapshot.summary.openTicketsCount} Open Client Support Ticket(s)`,
                detail: 'Review client tickets in HQ // MIKE or reply via support@rhythmtradingco.com.',
                actionLabel: 'VIEW TICKETS'
            });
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

    setInterval(() => {
        runHqSentinelCycle('CRON_15M').catch(() => {});
    }, 15 * 60 * 1000);

    // ==========================================
    // LOGIN-POPUP ONLY AVATAR ENDPOINTS
    // ==========================================
    app.get('/api/support/login-avatar', (req, res) => {
        try {
            const username = String(req.query.username || '').trim();
            if (!username || !fs.existsSync(AUTH_DB_PATH)) {
                return res.json({ success: true, hasAvatar: false, avatarUrl: '' });
            }
            ensureOwnerHqSchema();
            const db = new DatabaseSync(AUTH_DB_PATH);
            let row = null;
            try {
                row = db.prepare(
                    'SELECT Tenant_ID, Display_Name, Avatar_File FROM Users WHERE LOWER(Username) = LOWER(?) LIMIT 1'
                ).get(username);
            } finally {
                db.close();
            }
            if (!row || !row.Avatar_File) {
                return res.json({ success: true, hasAvatar: false, avatarUrl: '' });
            }
            return res.json({
                success: true,
                hasAvatar: true,
                displayName: row.Display_Name || username,
                avatarUrl: `/api/support/avatar/${encodeURIComponent(row.Tenant_ID)}?v=${encodeURIComponent(row.Avatar_File)}`
            });
        } catch (_) {
            return res.json({ success: true, hasAvatar: false, avatarUrl: '' });
        }
    });

    app.get('/api/support/avatar/:tenantId', (req, res) => {
        try {
            const safeTenant = String(req.params.tenantId || '').replace(/[^a-zA-Z0-9_-]/g, '');
            if (!safeTenant || !fs.existsSync(AUTH_DB_PATH)) return res.status(404).end();
            ensureOwnerHqSchema();
            const db = new DatabaseSync(AUTH_DB_PATH);
            let row = null;
            try {
                row = db.prepare('SELECT Avatar_File FROM Users WHERE LOWER(Tenant_ID) = LOWER(?) LIMIT 1').get(safeTenant);
            } finally {
                db.close();
            }
            if (!row || !row.Avatar_File) return res.status(404).end();
            const safeFile = path.basename(String(row.Avatar_File));
            const fullPath = path.resolve(TENANTS_ROOT, safeTenant, safeFile);
            if (!fullPath.startsWith(path.resolve(TENANTS_ROOT)) || !fs.existsSync(fullPath)) {
                return res.status(404).end();
            }
            const ext = path.extname(safeFile).toLowerCase();
            const mime = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
            res.setHeader('Content-Type', mime);
            res.setHeader('Cache-Control', 'no-cache');
            return fs.createReadStream(fullPath).pipe(res);
        } catch (_) {
            return res.status(404).end();
        }
    });

    // ==========================================
    // CLIENT SELF-SERVICE BACK-OFFICE API
    // ==========================================
    function getRequestClaims(req) {
        const authHeader = req.headers['authorization'] || '';
        const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
        if (!token) return null;
        return decodeJwtPayloadUnsafe(token);
    }

    function resolveEffectiveTenant(claims, req) {
        if (!claims) return '';
        if (claims.role === 'EXEC_ADMIN' && req.headers['x-target-tenant']) {
            return String(req.headers['x-target-tenant']).trim();
        }
        return String(claims.tenantId || '').trim();
    }

    app.get('/api/support/account', (req, res) => {
        try {
            const claims = getRequestClaims(req);
            if (!claims || !claims.tenantId) {
                return res.status(401).json({ success: false, error: 'Authentication required.' });
            }
            const snapshot = buildOwnerHqSnapshot();
            const targetTenant = resolveEffectiveTenant(claims, req);

            const client = snapshot.clients.find(
                c => String(c.tenantId || '').toLowerCase() === targetTenant.toLowerCase()
                    || String(c.username || '').toLowerCase() === String(claims.username || '').toLowerCase()
            );
            if (!client) {
                return res.status(404).json({ success: false, error: 'Account record not found.' });
            }

            const myTickets = snapshot.supportTickets.filter(
                t => String(t.Tenant_ID || '').toLowerCase() === String(client.tenantId || '').toLowerCase()
            );

            res.json({
                success: true,
                account: {
                    userId: client.userId,
                    tenantId: client.tenantId,
                    username: client.username,
                    role: client.role,
                    displayName: client.displayName,
                    businessName: client.businessName,
                    contactEmail: client.contactEmail,
                    phoneNumber: client.phoneNumber,
                    timezone: client.timezone,
                    hasAvatar: client.hasAvatar,
                    avatarUrl: client.avatarUrl,
                    planTier: client.planTier,
                    hostingMode: client.hostingMode,
                    proxyUrl: client.proxyUrl,
                    billingStatus: client.billingStatus,
                    monthlyZar: client.monthlyZar,
                    lastPaidAt: client.lastPaidAt,
                    nextBillingDate: client.nextBillingDate,
                    customerEmail: client.customerEmail,
                    diskUsedMb: client.diskUsedMb,
                    diskQuotaMb: client.storageQuotaMb,
                    creditBalanceUsd: client.creditBalanceUsd,
                    creditsUsedUsd: client.creditsUsedUsd,
                    totalTokensUsed: client.totalTokensUsed,
                    rendersUsed: 0,
                    rendersLimit: 100
                },
                tickets: myTickets,
                catalog: getBillingCatalogSnapshot()
            });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    app.post('/api/support/profile', (req, res) => {
        try {
            const claims = getRequestClaims(req);
            if (!claims || !claims.tenantId) {
                return res.status(401).json({ success: false, error: 'Authentication required.' });
            }
            ensureOwnerHqSchema();
            const targetTenant = resolveEffectiveTenant(claims, req);
            const { displayName = '', businessName = '', contactEmail = '', phoneNumber = '', timezone = 'Africa/Johannesburg' } = req.body || {};

            const cleanDisplay = String(displayName).trim().slice(0, 60);
            const cleanBiz = String(businessName).trim().slice(0, 80);
            const cleanEmail = String(contactEmail).trim().slice(0, 120);
            const cleanPhone = String(phoneNumber).trim().slice(0, 40);
            const cleanTz = String(timezone || 'Africa/Johannesburg').trim().slice(0, 60);

            const db = new DatabaseSync(AUTH_DB_PATH);
            try {
                db.prepare(`
                    UPDATE Users
                    SET Display_Name = ?, Business_Name = ?, Contact_Email = ?, Phone_Number = ?, Timezone = ?
                    WHERE LOWER(Tenant_ID) = LOWER(?)
                `).run(cleanDisplay, cleanBiz, cleanEmail, cleanPhone, cleanTz, targetTenant);

                db.prepare(
                    'INSERT INTO Audit_Log (Actor_ID, Target_Tenant, Action, Target_Path, Timestamp) VALUES (?, ?, ?, ?, ?)'
                ).run(claims.username || targetTenant, targetTenant, 'CLIENT_PROFILE_UPDATED', cleanEmail, new Date().toISOString());
            } finally {
                db.close();
            }

            res.json({ success: true });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    app.post('/api/support/avatar', express.json({ limit: '2mb' }), (req, res) => {
        try {
            const claims = getRequestClaims(req);
            if (!claims || !claims.tenantId) {
                return res.status(401).json({ success: false, error: 'Authentication required.' });
            }
            const targetTenant = resolveEffectiveTenant(claims, req).replace(/[^a-zA-Z0-9_-]/g, '');
            const dataUrl = String((req.body && req.body.dataUrl) || '').trim();
            const match = dataUrl.match(/^data:(image\/(?:png|jpeg|jpg|webp));base64,([A-Za-z0-9+/=]+)$/);
            if (!match) {
                return res.status(400).json({ success: false, error: 'Invalid image format. Use PNG, JPG, or WEBP.' });
            }
            const mime = match[1];
            const buf = Buffer.from(match[2], 'base64');
            if (buf.length > 512 * 1024) {
                return res.status(400).json({ success: false, error: 'Avatar image must be 512 KB or smaller.' });
            }

            const ext = mime === 'image/png' ? '.png' : mime === 'image/webp' ? '.webp' : '.jpg';
            const fileName = `login_avatar_${Date.now()}${ext}`;
            const tenantDir = path.resolve(TENANTS_ROOT, targetTenant);
            fs.mkdirSync(tenantDir, { recursive: true });

            // Remove previous login_avatar_* files so only one file remains
            for (const entry of fs.readdirSync(tenantDir)) {
                if (entry.startsWith('login_avatar_')) {
                    try { fs.unlinkSync(path.join(tenantDir, entry)); } catch (_) {}
                }
            }

            fs.writeFileSync(path.join(tenantDir, fileName), buf);
            ensureOwnerHqSchema();
            const db = new DatabaseSync(AUTH_DB_PATH);
            try {
                db.prepare('UPDATE Users SET Avatar_File = ? WHERE LOWER(Tenant_ID) = LOWER(?)').run(fileName, targetTenant);
            } finally {
                db.close();
            }

            res.json({
                success: true,
                avatarUrl: `/api/support/avatar/${encodeURIComponent(targetTenant)}?v=${encodeURIComponent(fileName)}`
            });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    app.delete('/api/support/avatar', (req, res) => {
        try {
            const claims = getRequestClaims(req);
            if (!claims || !claims.tenantId) {
                return res.status(401).json({ success: false, error: 'Authentication required.' });
            }
            const targetTenant = resolveEffectiveTenant(claims, req).replace(/[^a-zA-Z0-9_-]/g, '');
            const tenantDir = path.resolve(TENANTS_ROOT, targetTenant);
            if (fs.existsSync(tenantDir)) {
                for (const entry of fs.readdirSync(tenantDir)) {
                    if (entry.startsWith('login_avatar_')) {
                        try { fs.unlinkSync(path.join(tenantDir, entry)); } catch (_) {}
                    }
                }
            }
            ensureOwnerHqSchema();
            const db = new DatabaseSync(AUTH_DB_PATH);
            try {
                db.prepare("UPDATE Users SET Avatar_File = '' WHERE LOWER(Tenant_ID) = LOWER(?)").run(targetTenant);
            } finally {
                db.close();
            }
            res.json({ success: true });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    app.post('/api/support/hosting-mode', (req, res) => {
        try {
            const claims = getRequestClaims(req);
            if (!claims || !claims.tenantId) {
                return res.status(401).json({ success: false, error: 'Authentication required.' });
            }
            const targetTenant = resolveEffectiveTenant(claims, req);
            const { hostingMode, proxyUrl = '' } = req.body || {};
            const mode = String(hostingMode || '').trim().toUpperCase();
            if (!['CONTABO-FR', 'BYO-VPS'].includes(mode)) {
                return res.status(400).json({ success: false, error: 'Valid hostingMode (CONTABO-FR | BYO-VPS) required.' });
            }
            const cleanProxy = String(proxyUrl || '').trim().slice(0, 240);
            if (mode === 'BYO-VPS' && cleanProxy && !/^https?:\/\/.+/i.test(cleanProxy)) {
                return res.status(400).json({ success: false, error: 'BYO-VPS URL must start with http:// or https://' });
            }

            ensureOwnerHqSchema();
            const db = new DatabaseSync(AUTH_DB_PATH);
            try {
                db.prepare('UPDATE Users SET Hosting_Mode = ?, Proxy_URL = ? WHERE LOWER(Tenant_ID) = LOWER(?)')
                    .run(mode, mode === 'BYO-VPS' ? cleanProxy : '', targetTenant);

                db.prepare(
                    'INSERT INTO Audit_Log (Actor_ID, Target_Tenant, Action, Target_Path, Timestamp) VALUES (?, ?, ?, ?, ?)'
                ).run(claims.username || targetTenant, targetTenant, `CLIENT_HOSTING_${mode}`, cleanProxy, new Date().toISOString());
            } finally {
                db.close();
            }

            if (typeof broadcast === 'function') {
                broadcast('TRACE', `[CLIENT PORTAL] ${targetTenant} switched hosting to ${mode}`);
            }

            res.json({ success: true, hostingMode: mode, proxyUrl: mode === 'BYO-VPS' ? cleanProxy : '' });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    app.post('/api/support/checkout-link', (req, res) => {
        try {
            const claims = getRequestClaims(req);
            if (!claims || !claims.tenantId) {
                return res.status(401).json({ success: false, error: 'Authentication required.' });
            }
            const targetTenant = resolveEffectiveTenant(claims, req);
            const { kind = 'PLAN', itemId } = req.body || {};
            const cleanKind = String(kind).trim().toUpperCase();
            const cleanId = String(itemId || '').trim();

            const snapshot = buildOwnerHqSnapshot();
            const client = snapshot.clients.find(c => String(c.tenantId || '').toLowerCase() === targetTenant.toLowerCase());
            const buyerEmail = (client && client.customerEmail) || `${targetTenant.toLowerCase()}@rhythmtradingco.com`;
            const origin = `${req.protocol}://${req.get('host')}`;

            if (cleanKind === 'ADDON') {
                if (!['STORAGE_2GB', 'STORAGE_5GB', 'CREDITS_200', 'CREDITS_500'].includes(cleanId)) {
                    return res.status(400).json({ success: false, error: 'Invalid add-on selection.' });
                }
                const checkoutUrl = `${origin}/api/billing/payfast/addon-redirect/${encodeURIComponent(cleanId)}?email=${encodeURIComponent(buyerEmail)}&tenantName=${encodeURIComponent(targetTenant)}`;
                return res.json({ success: true, checkoutUrl });
            }

            if (!['BYO_49', 'MANAGED_79', 'TEAM_189'].includes(cleanId)) {
                return res.status(400).json({ success: false, error: 'Invalid plan selection.' });
            }
            const checkoutUrl = `${origin}/api/billing/payfast/redirect/${encodeURIComponent(cleanId)}?email=${encodeURIComponent(buyerEmail)}&tenantName=${encodeURIComponent(targetTenant)}`;
            return res.json({ success: true, checkoutUrl });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    app.post('/api/support/tickets', async (req, res) => {
        try {
            const claims = getRequestClaims(req);
            if (!claims || !claims.tenantId) {
                return res.status(401).json({ success: false, error: 'Authentication required.' });
            }
            const { category = 'GENERAL', subject, message, email = '' } = req.body || {};
            if (!subject || !String(subject).trim() || !message || !String(message).trim()) {
                return res.status(400).json({ success: false, error: 'Subject and message are required.' });
            }

            ensureOwnerHqSchema();
            const ticketId = `TKT-${Date.now().toString(36).toUpperCase()}`;
            const createdAt = new Date().toISOString();
            const cleanTenant = resolveEffectiveTenant(claims, req);
            const cleanUser = String(claims.username || cleanTenant).trim();
            const cleanCat = String(category).trim().toUpperCase().slice(0, 32);
            const cleanSubj = String(subject).trim().slice(0, 140);
            const cleanMsg = String(message).trim().slice(0, 4000);
            const cleanEmail = String(email || '').trim();

            let emailResult = { sent: false };
            try {
                emailResult = await dispatchSupportEmail({
                    ticketId,
                    tenantId: cleanTenant,
                    username: cleanUser,
                    replyEmail: cleanEmail,
                    category: cleanCat,
                    subject: cleanSubj,
                    message: cleanMsg
                });
            } catch (mailErr) {
                console.error('[SUPPORT SMTP ERROR]', mailErr.message);
                emailResult = { sent: false, reason: mailErr.message };
            }

            const db = new DatabaseSync(AUTH_DB_PATH);
            try {
                db.prepare(`
                    INSERT INTO Support_Tickets
                        (Ticket_ID, Tenant_ID, Username, Email, Category, Subject, Message, Status, Email_Dispatched, Created_At, Resolved_At)
                    VALUES (?, ?, ?, ?, ?, ?, ?, 'OPEN', ?, ?, '')
                `).run(ticketId, cleanTenant, cleanUser, cleanEmail, cleanCat, cleanSubj, cleanMsg, emailResult.sent ? 1 : 0, createdAt);
            } finally {
                db.close();
            }

            if (typeof broadcast === 'function') {
                broadcast('HQ_SUPPORT_TICKET', { ticketId, tenantId: cleanTenant, subject: cleanSubj, category: cleanCat });
            }

            res.json({
                success: true,
                ticketId,
                emailDispatched: Boolean(emailResult.sent),
                emailNote: emailResult.sent ? 'Dispatched to support@rhythmtradingco.com' : (emailResult.reason || 'Logged locally in MCNC')
            });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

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

    app.post('/api/owner-hq/tickets/status', (req, res) => {
        if (!requireExecAdmin(req, res)) return;
        try {
            const { ticketId, status } = req.body || {};
            const normalized = String(status || '').toUpperCase();
            if (!ticketId || !['OPEN', 'IN_PROGRESS', 'RESOLVED'].includes(normalized)) {
                return res.status(400).json({ success: false, error: 'ticketId and valid status (OPEN | IN_PROGRESS | RESOLVED) required' });
            }
            ensureOwnerHqSchema();
            const resolvedAt = normalized === 'RESOLVED' ? new Date().toISOString() : '';
            const db = new DatabaseSync(AUTH_DB_PATH);
            try {
                db.prepare('UPDATE Support_Tickets SET Status = ?, Resolved_At = ? WHERE Ticket_ID = ?')
                    .run(normalized, resolvedAt, String(ticketId).trim());
            } finally {
                db.close();
            }
            res.json({ success: true, ticketId, status: normalized });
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
