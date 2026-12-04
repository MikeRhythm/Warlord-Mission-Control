'use strict';

const crypto = require('crypto');
const path = require('path');
const nodemailer = require('nodemailer');
const { DatabaseSync } = require('node:sqlite');

function getPlanCatalog() {
    const byoZar = Number(process.env.PAYFAST_PRICE_BYO_ZAR || 899).toFixed(2);
    const managedZar = Number(process.env.PAYFAST_PRICE_MANAGED_ZAR || 1449).toFixed(2);
    return {
        BYO_49: {
            id: 'BYO_49',
            name: 'RhythmTradingCo AI ? BYO-VPS License',
            amountZar: byoZar,
            usdRef: 49,
            quotaMb: 500,
            description: 'Full 14-Station MCNC Dashboard + Bring-Your-Own AI Keys + Self-Hosted VPS Node'
        },
        MANAGED_79: {
            id: 'MANAGED_79',
            name: 'RhythmTradingCo AI ? Managed Contabo Cloud',
            amountZar: managedZar,
            usdRef: 79,
            quotaMb: 2048,
            description: 'Full 14-Station MCNC Dashboard + Zero-Setup Managed Contabo Hosting (2 GB NVMe)'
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

function pfEncode(val) {
    return encodeURIComponent(String(val).trim())
        .replace(/%20/g, '+')
        .replace(/[!'()*~]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase());
}

function generatePayFastSignature(dataObj, passphrase = '', orderedKeys = null) {
    const keys = orderedKeys || Object.keys(dataObj);
    const pairs = [];
    for (const k of keys) {
        if (k === 'signature') continue;
        const v = dataObj[k];
        if (v !== undefined && v !== null && String(v).trim() !== '') {
            pairs.push(k + '=' + pfEncode(v));
        }
    }
    let paramString = pairs.join('&');
    if (passphrase && String(passphrase).trim() !== '') {
        paramString += '&passphrase=' + pfEncode(passphrase);
    }
    return {
        signature: crypto.createHash('md5').update(paramString).digest('hex'),
        queryString: pairs.join('&')
    };
}

function signInviteToken(payloadObj, ttlSeconds = 7 * 24 * 3600) {
    const seed = process.env.MCNC_AUTH_SECRET || process.env.API_KEY || 'MCNC_RHYTHM_SOVEREIGN_BASE1_KEY_2026';
    const signingKey = crypto.createHash('sha256').update(seed).digest();
    const b64u = (buf) => Buffer.from(buf).toString('base64').replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
    const header = b64u(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
    const nowSec = Math.floor(Date.now() / 1000);
    const body = b64u(JSON.stringify({ ...payloadObj, iat: nowSec, exp: nowSec + ttlSeconds }));
    const sig = b64u(crypto.createHmac('sha256', signingKey).update(header + '.' + body).digest());
    return header + '.' + body + '.' + sig;
}

async function dispatchWelcomeInvite({ toEmail, tenantName, plan, inviteUrl }) {
    const host = process.env.SMTP_RHYTHM_HOST;
    const port = Number(process.env.SMTP_RHYTHM_PORT || 465);
    const secure = String(process.env.SMTP_RHYTHM_SECURE || 'true').toLowerCase() !== 'false';
    const user = process.env.SMTP_RHYTHM_USER;
    const pass = process.env.SMTP_RHYTHM_PASS;
    const from = process.env.SMTP_RHYTHM_FROM || user;
    if (!host || !user || !pass) throw new Error('SMTP_RHYTHM credentials missing in .env');

    const transporter = nodemailer.createTransport({ host, port, secure, auth: { user, pass } });
    const subject = 'Welcome to RhythmTradingCo AI ? Activate Your MCNC Workspace';
    const text = [
        'Hi ' + tenantName + ',',
        '',
        'Your subscription (' + plan.name + ' ? R' + plan.amountZar + '/mo, ' + plan.quotaMb + ' MB workspace) is active.',
        'Click below to claim your private MCNC Director login:',
        inviteUrl,
        '',
        '? Mike Tanton // Rhythm Holdings'
    ].join('\n');

    await transporter.sendMail({ from, to: toEmail, subject, text });
}

module.exports = function registerPayFastBilling(app, DATA_PATH) {
    const DB_PATH = path.join(DATA_PATH, 'MCNC_Billing.db');
    const dbInit = new DatabaseSync(DB_PATH);
    dbInit.exec(`
        CREATE TABLE IF NOT EXISTS PayFast_Subscriptions (
            Payment_ID TEXT PRIMARY KEY,
            PF_Payment_ID TEXT,
            Subscription_Token TEXT,
            Customer_Email TEXT,
            Tenant_ID TEXT,
            Plan_Tier TEXT,
            Quota_MB INTEGER,
            Amount_ZAR TEXT,
            Invite_URL TEXT,
            Status TEXT DEFAULT 'ACTIVE',
            Created_At TEXT
        );
    `);
    dbInit.close();

    app.get('/api/billing/payfast/plans', (req, res) => {
        const pf = getPayFastConfig();
        const plans = Object.values(getPlanCatalog());
        return res.json({
            success: true,
            configured: pf.configured,
            env: pf.env,
            processUrl: pf.processUrl,
            plans
        });
    });

function buildSignedPayFastPayload({ planId = 'MANAGED_79', email, tenantName }) {
    const pf = getPayFastConfig();
    if (!pf.configured) {
        throw new Error('PAYFAST_MERCHANT_ID / KEY not configured in MCNC/.env');
    }
    const catalog = getPlanCatalog();
    const plan = catalog[String(planId).toUpperCase()] || catalog.MANAGED_79;
    const cleanEmail = String(email || '').trim();
    const cleanTenant = String(tenantName || (cleanEmail ? cleanEmail.split('@')[0] : 'Member'))
        .trim().replace(/[^a-zA-Z0-9 _-]/g, '').slice(0, 40) || 'Member';
    const mPaymentId = 'MCNC-' + plan.id + '-' + Date.now();
    const portalUrl = String(process.env.PUBLIC_PORTAL_URL || 'https://rhythmtradingco.com').replace(/\/+$/, '');
    const todayIso = new Date().toISOString().slice(0, 10);

    const payload = {
        merchant_id: pf.merchantId,
        merchant_key: pf.merchantKey,
        return_url: portalUrl + '/?checkout=success&rail=payfast&ref=' + encodeURIComponent(mPaymentId),
        cancel_url: portalUrl + '/?checkout=cancelled&rail=payfast',
        notify_url: portalUrl + '/api/billing/payfast/itn',
        name_first: cleanTenant,
        email_address: cleanEmail || 'client@rhythmtradingco.com',
        m_payment_id: mPaymentId,
        amount: plan.amountZar,
        item_name: plan.name,
        item_description: plan.description,
        custom_str1: plan.id,
        custom_str2: cleanTenant,
        custom_int1: String(plan.quotaMb),
        subscription_type: '1',
        billing_date: todayIso,
        recurring_amount: plan.amountZar,
        frequency: '3',
        cycles: '0'
    };

    const orderedKeys = [
        'merchant_id', 'merchant_key', 'return_url', 'cancel_url', 'notify_url',
        'name_first', 'email_address', 'm_payment_id', 'amount', 'item_name',
        'item_description', 'custom_str1', 'custom_str2', 'custom_int1',
        'subscription_type', 'billing_date', 'recurring_amount', 'frequency', 'cycles'
    ];

    const { signature, queryString } = generatePayFastSignature(payload, pf.passphrase, orderedKeys);
    const fields = {};
    for (const k of orderedKeys) fields[k] = payload[k];
    fields.signature = signature;

    return { pf, plan, mPaymentId, fields, queryString };
}

    app.get('/api/billing/payfast/redirect/:planId', (req, res) => {
        try {
            const { pf, fields } = buildSignedPayFastPayload({
                planId: req.params.planId,
                email: req.query.email,
                tenantName: req.query.tenantName
            });
            const esc = (v) => String(v).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
            const inputs = Object.entries(fields).map(([k, v]) => '<input type="hidden" name="' + esc(k) + '" value="' + esc(v) + '" />').join('\n');
            res.setHeader('Content-Type', 'text/html; charset=utf-8');
            return res.send('<!doctype html><html><body style="background:#080a0e;color:#DAA520;font-family:monospace;padding:24px;"><p>Redirecting to PayFast (' + esc(pf.env.toUpperCase()) + ')...</p><form id="pf" method="POST" action="' + esc(pf.processUrl) + '">' + inputs + '</form><script>document.getElementById("pf").submit();</script></body></html>');
        } catch (err) {
            return res.status(400).send(err.message);
        }
    });

    app.post('/api/billing/payfast/create-checkout', (req, res) => {
        try {
            const { planId = 'MANAGED_79', email, tenantName } = req.body || {};
            const { pf, plan, mPaymentId, fields } = buildSignedPayFastPayload({ planId, email, tenantName });
            const baseHost = req.protocol + '://' + req.get('host');
            const qs = new URLSearchParams();
            if (email) qs.set('email', String(email).trim());
            if (tenantName) qs.set('tenantName', String(tenantName).trim());
            const checkoutUrl = baseHost + '/api/billing/payfast/redirect/' + encodeURIComponent(plan.id) + (qs.toString() ? '?' + qs.toString() : '');

            return res.json({
                success: true,
                env: pf.env,
                processUrl: pf.processUrl,
                checkoutUrl,
                paymentId: mPaymentId,
                plan: plan.id,
                amountZar: plan.amountZar,
                fields
            });
        } catch (err) {
            return res.status(500).json({ success: false, error: err.message });
        }
    });

    app.post('/api/billing/payfast/itn', (req, res) => {
        try {
            const pf = getPayFastConfig();
            const body = req.body || {};
            const receivedSig = String(body.signature || '').trim().toLowerCase();
            const { signature: expectedSig } = generatePayFastSignature(body, pf.passphrase, Object.keys(body));

            if (!receivedSig || receivedSig !== expectedSig.toLowerCase()) {
                console.error('[PAYFAST ITN SIG MISMATCH]', { receivedSig, expectedSig });
                return res.status(400).send('Invalid PayFast signature');
            }

            const paymentStatus = String(body.payment_status || '').toUpperCase();
            const mPaymentId = String(body.m_payment_id || ('PF-' + Date.now()));
            const pfPaymentId = String(body.pf_payment_id || '');
            const subToken = String(body.token || '');
            const catalog = getPlanCatalog();
            const plan = catalog[String(body.custom_str1 || '').toUpperCase()] || catalog.MANAGED_79;
            const customerEmail = String(body.email_address || '').trim();
            const rawName = String(body.custom_str2 || body.name_first || (customerEmail ? customerEmail.split('@')[0] : 'Member')).trim();
            const tenantId = rawName.replace(/\s+/g, '_').replace(/[^a-zA-Z0-9_-]/g, '') || ('Client_' + Date.now());
            const quotaMb = Number(body.custom_int1 || plan.quotaMb);

            if (paymentStatus === 'COMPLETE') {
                const inviteToken = signInviteToken({
                    purpose: 'MCNC_INVITE',
                    tenantId,
                    email: customerEmail,
                    quotaMb
                }, 7 * 24 * 3600);

                const portalUrl = String(process.env.PUBLIC_PORTAL_URL || 'https://rhythmtradingco.com').replace(/\/+$/, '');
                const inviteUrl = portalUrl + '/?invite=' + encodeURIComponent(inviteToken);

                const db = new DatabaseSync(DB_PATH);
                try {
                    db.prepare(`
                        INSERT OR REPLACE INTO PayFast_Subscriptions
                        (Payment_ID, PF_Payment_ID, Subscription_Token, Customer_Email, Tenant_ID, Plan_Tier, Quota_MB, Amount_ZAR, Invite_URL, Status, Created_At)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'ACTIVE', ?)
                    `).run(
                        mPaymentId,
                        pfPaymentId,
                        subToken,
                        customerEmail,
                        tenantId,
                        plan.id,
                        quotaMb,
                        String(body.amount_gross || plan.amountZar),
                        inviteUrl,
                        new Date().toISOString()
                    );
                } finally {
                    db.close();
                }

                if (customerEmail && customerEmail !== 'client@rhythmtradingco.com') {
                    dispatchWelcomeInvite({ toEmail: customerEmail, tenantName: rawName, plan, inviteUrl })
                        .then(() => console.log('[PAYFAST ONBOARDING] Invite emailed to', customerEmail))
                        .catch((e) => console.error('[PAYFAST EMAIL ERROR]', e.message));
                }
            } else if (paymentStatus === 'CANCELLED') {
                const db = new DatabaseSync(DB_PATH);
                try {
                    db.prepare("UPDATE PayFast_Subscriptions SET Status = 'CANCELLED' WHERE Payment_ID = ? OR Subscription_Token = ?")
                        .run(mPaymentId, subToken);
                } finally {
                    db.close();
                }
            }

            return res.status(200).send('OK');
        } catch (err) {
            console.error('[PAYFAST ITN ERROR]', err.message);
            return res.status(500).send(err.message);
        }
    });

    app.get('/api/billing/payfast/ledger', (req, res) => {
        const db = new DatabaseSync(DB_PATH);
        try {
            const rows = db.prepare('SELECT * FROM PayFast_Subscriptions ORDER BY Created_At DESC LIMIT 100').all();
            return res.json({ success: true, subscriptions: rows });
        } finally {
            db.close();
        }
    });

    console.log('[PAYFAST BILLING ENGINE]  : R899 BYO / R1449 Managed Checkout + Auto-Invite ITN MOUNTED (' + getPayFastConfig().env.toUpperCase() + ')');
};
