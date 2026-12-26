// TARGET_FILE: C:\Warlord_Inc\Warlord_WASP\MCNC\PayFast_Billing.js
'use strict';

const crypto = require('crypto');
const path = require('path');
const nodemailer = require('nodemailer');
const { DatabaseSync } = require('node:sqlite');

function getPlanCatalog() {
    const byoZar = Number(process.env.PAYFAST_PRICE_BYO_ZAR || 899).toFixed(2);
    const managedZar = Number(process.env.PAYFAST_PRICE_MANAGED_ZAR || 1449).toFixed(2);
    const teamZar = Number(process.env.PAYFAST_PRICE_TEAM_ZAR || 3490).toFixed(2);
    return {
        BYO_49: {
            id: 'BYO_49',
            name: 'RhythmTradingCo AI - BYO-VPS License',
            amountZar: byoZar,
            usdRef: 49,
            quotaMb: 500,
            description: 'Full 14-Station MCNC Dashboard + Bring-Your-Own AI Keys + Self-Hosted VPS Node'
        },
        MANAGED_79: {
            id: 'MANAGED_79',
            name: 'RhythmTradingCo AI - Managed Cloud',
            amountZar: managedZar,
            usdRef: 79,
            quotaMb: 2048,
            description: 'Full 14-Station MCNC Dashboard + Zero-Setup Managed Cloud Hosting (2 GB NVMe)'
        },
        TEAM_189: {
            id: 'TEAM_189',
            name: 'RhythmTradingCo AI - Team / Desk Workspace',
            amountZar: teamZar,
            usdRef: 189,
            quotaMb: 10240,
            description: 'Multi-Operator 14-Station MCNC Dashboard (Up to 5 Seats + 10 GB Managed NVMe)'
        }
    };
}

function getAddonCatalog() {
    return {
        STORAGE_2GB: {
            id: 'STORAGE_2GB',
            type: 'STORAGE',
            name: 'MCNC Cloud NVMe Storage +2 GB',
            amountZar: Number(process.env.PAYFAST_PRICE_STORAGE_2GB_ZAR || 149).toFixed(2),
            addQuotaMb: 2048,
            addCreditUsd: 0,
            description: 'One-time permanent +2048 MB NVMe storage quota expansion for your MCNC tenant workspace'
        },
        STORAGE_5GB: {
            id: 'STORAGE_5GB',
            type: 'STORAGE',
            name: 'MCNC Cloud NVMe Storage +5 GB',
            amountZar: Number(process.env.PAYFAST_PRICE_STORAGE_5GB_ZAR || 299).toFixed(2),
            addQuotaMb: 5120,
            addCreditUsd: 0,
            description: 'One-time permanent +5120 MB NVMe storage quota expansion for your MCNC tenant workspace'
        },
        CREDITS_200: {
            id: 'CREDITS_200',
            type: 'CREDITS',
            name: 'MCNC AI Compute Credits (+$10 USD)',
            amountZar: Number(process.env.PAYFAST_PRICE_CREDITS_200_ZAR || 200).toFixed(2),
            addQuotaMb: 0,
            addCreditUsd: 10,
            description: 'One-time AI Compute Credit top-up (+$10.00 USD) for Elite Pro frontier models'
        },
        CREDITS_500: {
            id: 'CREDITS_500',
            type: 'CREDITS',
            name: 'MCNC AI Compute Credits (+$25 USD)',
            amountZar: Number(process.env.PAYFAST_PRICE_CREDITS_500_ZAR || 500).toFixed(2),
            addQuotaMb: 0,
            addCreditUsd: 25,
            description: 'One-time AI Compute Credit top-up (+$25.00 USD) for Elite Pro frontier models'
        }
    };
}

function getPayFastConfig() {
    const env = String(process.env.PAYFAST_ENV || 'sandbox').trim().toLowerCase();
    const merchantId = String(process.env.PAYFAST_MERCHANT_ID || '').trim();
    const merchantKey = String(process.env.PAYFAST_MERCHANT_KEY || '').trim();
    const passphrase = String(process.env.PAYFAST_PASSPHRASE || '').trim();
    const processUrl = env === 'live'
        ? 'https://www.payfast.co.za/eng/process'
        : 'https://sandbox.payfast.co.za/eng/process';
    return {
        env,
        merchantId,
        merchantKey,
        passphrase,
        processUrl,
        configured: Boolean(merchantId && merchantKey)
    };
}

function getApiPublicUrl() {
    return String(process.env.API_PUBLIC_URL || process.env.PUBLIC_PORTAL_URL || 'https://api.rhythmtradingco.com').replace(/\/+$/, '');
}

function getFrontendPortalUrl() {
    return String(process.env.FRONTEND_PORTAL_URL || process.env.PUBLIC_WEBSITE_URL || 'https://rhythmtradingco.com').replace(/\/+$/, '');
}

function sanitizeTenantId(raw, fallback = 'member') {
    return String(raw || fallback)
        .trim()
        .replace(/\s+/g, '_')
        .replace(/[^a-zA-Z0-9_-]/g, '')
        .slice(0, 24) || fallback;
}

function pfEncode(val) {
    return encodeURIComponent(String(val).trim())
        .replace(/%20/g, '+')
        .replace(/[!'()*~]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase());
}

function buildSignedPayFastEntries(orderedEntries, passphrase = '') {
    const cleanEntries = orderedEntries.filter(
        ([k, v]) => k !== 'signature' && v !== undefined && v !== null && String(v).trim() !== ''
    );
    const queryString = cleanEntries
        .map(([k, v]) => k + '=' + pfEncode(v))
        .join('&');
    const sigBase = passphrase && String(passphrase).trim() !== ''
        ? queryString + '&passphrase=' + pfEncode(passphrase)
        : queryString;
    const signature = crypto.createHash('md5').update(sigBase).digest('hex');
    const signedEntries = [...cleanEntries, ['signature', signature]];
    const fields = Object.fromEntries(signedEntries);
    return { signature, queryString, signedEntries, fields };
}

function base64UrlEncode(input) {
    return Buffer.from(input)
        .toString('base64')
        .replace(/=/g, '')
        .replace(/\+/g, '-')
        .replace(/\//g, '_');
}

function signInviteToken(payloadObj, ttlSeconds = 7 * 24 * 3600) {
    const secretSeed = process.env.MCNC_AUTH_SECRET || process.env.API_KEY || 'MCNC_RHYTHM_SOVEREIGN_BASE1_KEY_2026';
    const signingKey = crypto.createHash('sha256').update(secretSeed).digest();
    const nowSec = Math.floor(Date.now() / 1000);
    const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
    const body = base64UrlEncode(JSON.stringify({ ...payloadObj, iat: nowSec, exp: nowSec + ttlSeconds }));
    const sig = base64UrlEncode(
        crypto.createHmac('sha256', signingKey).update(`${header}.${body}`).digest()
    );
    return `${header}.${body}.${sig}`;
}

function escapeHtml(str) {
    return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function getNextMonthlyBillingDate() {
    const d = new Date();
    d.setUTCMonth(d.getUTCMonth() + 1);
    return d.toISOString().slice(0, 10);
}

function buildCheckoutEntries(plan, email, tenantName, pf, apiBaseUrl, portalBaseUrl, refSlug = '') {
    const safeTenant = sanitizeTenantId(tenantName || email.split('@')[0] || 'member');
    const mPaymentId = `MCNC-${plan.id}-${Date.now()}`;

    const rawEntries = [
        ['merchant_id', pf.merchantId],
        ['merchant_key', pf.merchantKey],
        ['return_url', `${portalBaseUrl}/?checkout=success&provider=payfast&plan=${plan.id}`],
        ['cancel_url', `${portalBaseUrl}/?checkout=cancelled&provider=payfast`],
        ['notify_url', `${apiBaseUrl}/api/billing/payfast/itn`],
        ['name_first', safeTenant],
        ['email_address', email],
        ['m_payment_id', mPaymentId],
        ['amount', plan.amountZar],
        ['item_name', plan.name],
        ['item_description', plan.description],
        ['custom_int1', String(plan.quotaMb)],
        ['custom_str1', plan.id],
        ['custom_str2', safeTenant],
        ['custom_str3', 'SUBSCRIPTION'],
        ...(refSlug ? [['custom_str4', String(refSlug).trim().toLowerCase().slice(0, 24)]] : []),
        ['subscription_type', '1'],
        ['billing_date', getNextMonthlyBillingDate()],
        ['recurring_amount', plan.amountZar],
        ['frequency', '3'],
        ['cycles', '0']
    ];

    const signed = buildSignedPayFastEntries(rawEntries, pf.passphrase);
    return { mPaymentId, safeTenant, ...signed };
}

function buildAddonCheckoutEntries(addon, email, tenantName, pf, apiBaseUrl, portalBaseUrl) {
    const safeTenant = sanitizeTenantId(tenantName || email.split('@')[0] || 'member');
    const mPaymentId = `MCNC-ADDON-${addon.id}-${Date.now()}`;

    const rawEntries = [
        ['merchant_id', pf.merchantId],
        ['merchant_key', pf.merchantKey],
        ['return_url', `${portalBaseUrl}/?checkout=success&provider=payfast&addon=${addon.id}`],
        ['cancel_url', `${portalBaseUrl}/?checkout=cancelled&provider=payfast`],
        ['notify_url', `${apiBaseUrl}/api/billing/payfast/itn`],
        ['name_first', safeTenant],
        ['email_address', email],
        ['m_payment_id', mPaymentId],
        ['amount', addon.amountZar],
        ['item_name', addon.name],
        ['item_description', addon.description],
        ['custom_int1', String(addon.addQuotaMb || 0)],
        ['custom_int2', String(Math.round(Number(addon.addCreditUsd || 0) * 100))],
        ['custom_str1', addon.id],
        ['custom_str2', safeTenant],
        ['custom_str3', 'ADDON']
    ];

    const signed = buildSignedPayFastEntries(rawEntries, pf.passphrase);
    return { mPaymentId, safeTenant, ...signed };
}

async function sendInviteEmail({ toEmail, tenantName, planName, inviteLink }) {
    const host = process.env.SMTP_RHYTHM_HOST;
    const port = Number(process.env.SMTP_RHYTHM_PORT || 465);
    const user = process.env.SMTP_RHYTHM_USER;
    const pass = process.env.SMTP_RHYTHM_PASS;
    if (!host || !user || !pass) return { sent: false, reason: 'SMTP_RHYTHM_NOT_CONFIGURED' };

    const transporter = nodemailer.createTransport({
        host,
        port,
        secure: port === 465,
        auth: { user, pass }
    });

    await transporter.sendMail({
        from: `"RhythmTradingCo AI" <${user}>`,
        to: toEmail,
        subject: `Your RhythmTradingCo AI Workspace is Ready (${planName})`,
        text: `Welcome to RhythmTradingCo AI.\n\nYour PayFast subscription for ${planName} is active.\nAssigned Workspace: ${tenantName}\n\nActivate your workspace here:\n${inviteLink}\n\nThis activation link expires in 7 days.\n`,
        html: `<div style="font-family:Inter,Arial,sans-serif;background:#0a0a0f;color:#e5e7eb;padding:28px;border:1px solid #27272a;border-radius:10px;max-width:560px">
            <h2 style="color:#f59e0b;margin-top:0">WELCOME TO RHYTHMTRADINGCO AI</h2>
            <p>Your PayFast subscription for <strong>${escapeHtml(planName)}</strong> is active.</p>
            <p><strong>Assigned Workspace:</strong> ${escapeHtml(tenantName)}</p>
            <p style="margin:24px 0">
                <a href="${escapeHtml(inviteLink)}" style="background:#f59e0b;color:#09090b;padding:12px 22px;border-radius:6px;text-decoration:none;font-weight:700">
                    ACTIVATE YOUR WORKSPACE &rarr;
                </a>
            </p>
            <p style="font-size:12px;color:#9ca3af;word-break:break-all">Direct Link: ${escapeHtml(inviteLink)}</p>
            <p style="font-size:12px;color:#9ca3af">This activation link expires in 7 days.</p>
        </div>`
    });
    return { sent: true };
}

module.exports = function mountPayFastBilling(app, dataPath) {
    const dbFile = path.join(dataPath, 'MCNC_Auth.db');
    const db = new DatabaseSync(dbFile);

    db.exec(`
        CREATE TABLE IF NOT EXISTS payfast_orders (
            m_payment_id TEXT PRIMARY KEY,
            pf_payment_id TEXT,
            token TEXT,
            email TEXT NOT NULL,
            tenant_name TEXT NOT NULL,
            plan_id TEXT NOT NULL,
            amount_zar TEXT NOT NULL,
            quota_mb INTEGER NOT NULL,
            status TEXT NOT NULL DEFAULT 'PENDING',
            created_at TEXT NOT NULL,
            paid_at TEXT
        );
    `);

    app.get('/api/billing/payfast/plans', (req, res) => {
        const pf = getPayFastConfig();
        const plans = getPlanCatalog();
        const addons = getAddonCatalog();
        res.json({
            configured: pf.configured,
            env: pf.env,
            processUrl: pf.processUrl,
            plans: Object.values(plans),
            addons: Object.values(addons)
        });
    });

    app.get('/api/billing/payfast/redirect/:planId', (req, res) => {
        try {
            const pf = getPayFastConfig();
            if (!pf.configured) return res.status(503).send('PayFast merchant credentials not configured.');
            const plans = getPlanCatalog();
            const plan = plans[req.params.planId];
            if (!plan) return res.status(400).send('Invalid planId.');

            const email = String(req.query.email || 'member@rhythmtradingco.com').trim().toLowerCase();
            const tenantName = String(req.query.tenantName || email.split('@')[0] || 'member').trim();
            const apiBaseUrl = getApiPublicUrl();
            const portalBaseUrl = getFrontendPortalUrl();

            const refSlug = String(req.query.ref || '').trim();
            const { mPaymentId, safeTenant, signedEntries } = buildCheckoutEntries(plan, email, tenantName, pf, apiBaseUrl, portalBaseUrl, refSlug);

            db.prepare(`
                INSERT OR REPLACE INTO payfast_orders (m_payment_id, email, tenant_name, plan_id, amount_zar, quota_mb, status, created_at)
                VALUES (?, ?, ?, ?, ?, ?, 'PENDING', ?)
            `).run(mPaymentId, email, safeTenant, plan.id, plan.amountZar, plan.quotaMb, new Date().toISOString());

            const hiddenInputs = signedEntries
                .map(([k, v]) => `<input type="hidden" name="${escapeHtml(k)}" value="${escapeHtml(v)}" />`)
                .join('\n');

            res.setHeader('Content-Type', 'text/html; charset=utf-8');
            return res.send(`<!doctype html>
<html><head><meta charset="utf-8"><title>Redirecting to PayFast...</title></head>
<body style="background:#09090b;color:#f59e0b;font-family:monospace;display:flex;align-items:center;justify-content:center;height:100vh;margin:0">
<div style="text-align:center">
  <div>CONNECTING TO PAYFAST SECURE CHECKOUT...</div>
  <form id="pfForm" action="${escapeHtml(pf.processUrl)}" method="POST">
    ${hiddenInputs}
  </form>
</div>
<script>document.getElementById('pfForm').submit();</script>
</body></html>`);
        } catch (err) {
            return res.status(500).send(err.message);
        }
    });

    app.get('/api/billing/payfast/addon-redirect/:addonId', (req, res) => {
        try {
            const pf = getPayFastConfig();
            if (!pf.configured) return res.status(503).send('PayFast merchant credentials not configured.');
            const addons = getAddonCatalog();
            const addon = addons[req.params.addonId];
            if (!addon) return res.status(400).send('Invalid addonId.');

            const email = String(req.query.email || 'member@rhythmtradingco.com').trim().toLowerCase();
            const tenantName = String(req.query.tenantName || email.split('@')[0] || 'member').trim();
            const apiBaseUrl = getApiPublicUrl();
            const portalBaseUrl = getFrontendPortalUrl();

            const { mPaymentId, safeTenant, signedEntries } = buildAddonCheckoutEntries(addon, email, tenantName, pf, apiBaseUrl, portalBaseUrl);

            db.prepare(`
                INSERT OR REPLACE INTO payfast_orders (m_payment_id, email, tenant_name, plan_id, amount_zar, quota_mb, status, created_at)
                VALUES (?, ?, ?, ?, ?, ?, 'PENDING', ?)
            `).run(mPaymentId, email, safeTenant, addon.id, addon.amountZar, addon.addQuotaMb || 0, new Date().toISOString());

            const hiddenInputs = signedEntries
                .map(([k, v]) => `<input type="hidden" name="${escapeHtml(k)}" value="${escapeHtml(v)}" />`)
                .join('\n');

            res.setHeader('Content-Type', 'text/html; charset=utf-8');
            return res.send(`<!doctype html>
<html><head><meta charset="utf-8"><title>Redirecting to PayFast Add-On Checkout...</title></head>
<body style="background:#09090b;color:#f59e0b;font-family:monospace;display:flex;align-items:center;justify-content:center;height:100vh;margin:0">
<div style="text-align:center">
  <div>CONNECTING TO PAYFAST SECURE ADD-ON CHECKOUT...</div>
  <form id="pfForm" action="${escapeHtml(pf.processUrl)}" method="POST">
    ${hiddenInputs}
  </form>
</div>
<script>document.getElementById('pfForm').submit();</script>
</body></html>`);
        } catch (err) {
            return res.status(500).send(err.message);
        }
    });

    app.post('/api/billing/payfast/create-checkout', (req, res) => {
        try {
            const pf = getPayFastConfig();
            if (!pf.configured) {
                return res.status(503).json({
                    success: false,
                    error: 'PAYFAST_NOT_CONFIGURED: Add PAYFAST_MERCHANT_ID and PAYFAST_MERCHANT_KEY to MCNC/.env'
                });
            }

            const { planId, email, tenantName, ref: refSlug = '' } = req.body || {};
            const plans = getPlanCatalog();
            const plan = plans[planId];
            if (!plan) return res.status(400).json({ success: false, error: 'Invalid planId (use BYO_49, MANAGED_79, or TEAM_189).' });
            if (!email || !String(email).includes('@')) return res.status(400).json({ success: false, error: 'Valid buyer email is required.' });

            const cleanEmail = String(email).trim().toLowerCase();
            const apiBaseUrl = getApiPublicUrl();
            const portalBaseUrl = getFrontendPortalUrl();
            const { mPaymentId, safeTenant, fields, signedEntries } = buildCheckoutEntries(plan, cleanEmail, tenantName, pf, apiBaseUrl, portalBaseUrl, refSlug);

            db.prepare(`
                INSERT OR REPLACE INTO payfast_orders (m_payment_id, email, tenant_name, plan_id, amount_zar, quota_mb, status, created_at)
                VALUES (?, ?, ?, ?, ?, ?, 'PENDING', ?)
            `).run(mPaymentId, cleanEmail, safeTenant, plan.id, plan.amountZar, plan.quotaMb, new Date().toISOString());

            const origin = `${req.protocol}://${req.get('host')}`;
            const checkoutUrl = `${origin}/api/billing/payfast/redirect/${plan.id}?email=${encodeURIComponent(cleanEmail)}&tenantName=${encodeURIComponent(safeTenant)}`;

            return res.json({
                success: true,
                env: pf.env,
                processUrl: pf.processUrl,
                checkoutUrl,
                mPaymentId,
                fields,
                orderedPairs: signedEntries
            });
        } catch (err) {
            return res.status(500).json({ success: false, error: err.message });
        }
    });

    app.post('/api/billing/payfast/itn', async (req, res) => {
        try {
            const pf = getPayFastConfig();
            const body = req.body || {};
            const submittedSig = String(body.signature || '').trim();

            const incomingEntries = Object.entries(body);
            const { signature: expectedSig } = buildSignedPayFastEntries(incomingEntries, pf.passphrase);
            if (!submittedSig || submittedSig !== expectedSig) {
                console.error('[PAYFAST ITN] Signature mismatch:', { submittedSig, expectedSig });
                return res.status(400).send('Invalid signature');
            }

            if (String(body.merchant_id || '').trim() !== pf.merchantId) {
                return res.status(400).send('Merchant ID mismatch');
            }

            const verifyHost = pf.env === 'live' ? 'https://www.payfast.co.za/eng/query/validate' : 'https://sandbox.payfast.co.za/eng/query/validate';
            const verifyPairs = incomingEntries
                .filter(([k]) => k !== 'signature')
                .map(([k, v]) => `${k}=${pfEncode(v)}`)
                .join('&');

            const verifyRes = await fetch(verifyHost, {
                method: 'POST',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                body: verifyPairs
            });
            const verifyText = (await verifyRes.text()).trim();
            if (verifyText !== 'VALID') {
                console.error('[PAYFAST ITN] Server validation failed:', verifyText);
                return res.status(400).send('Invalid ITN');
            }

            const paymentStatus = String(body.payment_status || '').toUpperCase();
            const mPaymentId = String(body.m_payment_id || '').trim();
            const pfPaymentId = String(body.pf_payment_id || '').trim();
            const token = String(body.token || '').trim();
            const planId = String(body.custom_str1 || 'BYO_49').trim();
            const tenantName = String(body.custom_str2 || 'member').trim();
            const safeTenantId = sanitizeTenantId(tenantName);
            const orderKind = String(body.custom_str3 || 'SUBSCRIPTION').trim().toUpperCase();
            const refSlug = String(body.custom_str4 || '').trim().toLowerCase();
            const quotaMb = Number(body.custom_int1 || 0);
            const creditCents = Number(body.custom_int2 || 0);
            const buyerEmail = String(body.email_address || '').trim().toLowerCase();

            if (paymentStatus === 'COMPLETE') {
                if (app.locals && app.locals.affiliateEngine && orderKind !== 'ADDON') {
                    try {
                        const commRes = app.locals.affiliateEngine.recordCommission({
                            referredEmail: buyerEmail,
                            refSlug,
                            paymentRef: pfPaymentId || mPaymentId,
                            productCode: planId,
                            grossAmount: Number(body.amount_gross || 0),
                            currency: 'ZAR',
                            category: orderKind
                        });
                        console.log('[PAYFAST ITN] Affiliate commission hook:', commRes);
                    } catch (affErr) {
                        console.error('[PAYFAST ITN] Affiliate commission warning:', affErr.message);
                    }
                }
                db.prepare(`
                    UPDATE payfast_orders
                    SET status = 'COMPLETE', pf_payment_id = ?, token = ?, paid_at = ?
                    WHERE m_payment_id = ?
                `).run(pfPaymentId, token, new Date().toISOString(), mPaymentId);

                if (orderKind === 'ADDON') {
                    const addUsd = Number((creditCents / 100).toFixed(2));
                    if (quotaMb > 0) {
                        db.prepare('UPDATE Users SET Storage_Quota_MB = COALESCE(Storage_Quota_MB, 500) + ? WHERE LOWER(Tenant_ID) = LOWER(?)')
                            .run(quotaMb, safeTenantId);
                    }
                    if (addUsd > 0) {
                        db.prepare('UPDATE Users SET Credit_Balance_USD = COALESCE(Credit_Balance_USD, 0) + ? WHERE LOWER(Tenant_ID) = LOWER(?)')
                            .run(addUsd, safeTenantId);
                    }
                    try {
                        db.prepare('INSERT INTO Audit_Log (Actor_ID, Target_Tenant, Action, Target_Path, Timestamp) VALUES (?, ?, ?, ?, ?)')
                            .run('PAYFAST_ITN', safeTenantId, 'ADDON_CREDITED', `${planId} (+${quotaMb}MB / +$${addUsd})`, new Date().toISOString());
                    } catch (_) {}
                    console.log(`[PAYFAST ADDON COMPLETE] ${safeTenantId} -> ${planId} (+${quotaMb}MB, +$${addUsd})`);
                } else {
                    const existingUser = db.prepare('SELECT User_ID, Storage_Quota_MB FROM Users WHERE LOWER(Tenant_ID) = LOWER(?)').get(safeTenantId);
                    if (existingUser) {
                        const nextQuota = Math.max(Number(existingUser.Storage_Quota_MB || 500), quotaMb || 500);
                        const nextHost = (planId === 'MANAGED_79' || planId === 'TEAM_189') ? 'CONTABO-FR' : 'BYO-VPS';
                        db.prepare('UPDATE Users SET Plan_Tier = ?, Storage_Quota_MB = ?, Hosting_Mode = ? WHERE User_ID = ?')
                            .run(planId, nextQuota, nextHost, existingUser.User_ID);
                        console.log(`[PAYFAST PLAN UPGRADE COMPLETE] ${safeTenantId} -> ${planId} (${nextHost}, ${nextQuota}MB)`);
                    } else {
                        const portalBaseUrl = getFrontendPortalUrl();
                        const inviteToken = signInviteToken({
                            purpose: 'MCNC_INVITE',
                            email: buyerEmail,
                            tenantId: safeTenantId,
                            tenantName: safeTenantId,
                            role: 'TENANT_ADMIN',
                            quotaMb: quotaMb || 500,
                            planId,
                            billingProvider: 'payfast',
                            pfSubscriptionToken: token
                        });
                        const inviteLink = `${portalBaseUrl}/portal.html?invite=${encodeURIComponent(inviteToken)}`;
                        const plans = getPlanCatalog();
                        const planName = plans[planId] ? plans[planId].name : planId;
                        const mailRes = await sendInviteEmail({ toEmail: buyerEmail, tenantName: safeTenantId, planName, inviteLink });
                        console.log(`[PAYFAST ITN COMPLETE] ${buyerEmail} -> ${planId} (Tenant: ${safeTenantId}, EmailSent: ${mailRes.sent})`);
                    }
                }
            } else {
                db.prepare(`UPDATE payfast_orders SET status = ? WHERE m_payment_id = ?`).run(paymentStatus, mPaymentId);
            }

            return res.status(200).send('OK');
        } catch (err) {
            console.error('[PAYFAST ITN ERROR]', err.message);
            return res.status(500).send('Server Error');
        }
    });

    const pf = getPayFastConfig();
    console.log(`[PAYFAST BILLING ENGINE]  : R899 BYO / R1449 Managed + Storage/Credit Add-Ons MOUNTED (${pf.env.toUpperCase()})`);
};