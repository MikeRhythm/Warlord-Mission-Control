'use strict';

const crypto = require('crypto');
const path = require('path');
const nodemailer = require('nodemailer');
const { DatabaseSync } = require('node:sqlite');

const PLAN_CATALOG = {
    BYO_49: {
        id: 'BYO_49',
        name: 'RhythmTradingCo AI ? BYO-VPS License',
        priceUsd: 49,
        quotaMb: 500,
        envPriceKey: 'STRIPE_PRICE_BYO_49',
        description: 'Full 14-Station MCNC Dashboard + Bring-Your-Own AI Keys + Self-Hosted VPS Node'
    },
    MANAGED_79: {
        id: 'MANAGED_79',
        name: 'RhythmTradingCo AI ? Managed Contabo Cloud',
        priceUsd: 79,
        quotaMb: 2048,
        envPriceKey: 'STRIPE_PRICE_MANAGED_79',
        description: 'Full 14-Station MCNC Dashboard + Zero-Setup Managed Contabo Hosting (2 GB NVMe)'
    }
};

function getStripeClient() {
    const key = String(process.env.STRIPE_SECRET_KEY || '').trim();
    if (!key || key.includes('replace_me')) return null;
    const Stripe = require('stripe');
    return new Stripe(key);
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
        'Your subscription (' + plan.name + ' ? $' + plan.priceUsd + '/mo, ' + plan.quotaMb + ' MB workspace) is active.',
        'Click below to claim your private MCNC Director login:',
        inviteUrl,
        '',
        '? Mike Tanton // Rhythm Holdings'
    ].join('\n');

    await transporter.sendMail({ from, to: toEmail, subject, text });
}

module.exports = function registerStripeBilling(app, DATA_PATH) {
    const DB_PATH = path.join(DATA_PATH, 'MCNC_Billing.db');
    const dbInit = new DatabaseSync(DB_PATH);
    dbInit.exec(`
        CREATE TABLE IF NOT EXISTS Stripe_Subscriptions (
            Session_ID TEXT PRIMARY KEY,
            Customer_Email TEXT,
            Tenant_ID TEXT,
            Plan_Tier TEXT,
            Quota_MB INTEGER,
            Amount_USD INTEGER,
            Stripe_Customer_ID TEXT,
            Stripe_Sub_ID TEXT,
            Invite_URL TEXT,
            Status TEXT DEFAULT 'ACTIVE',
            Created_At TEXT
        );
    `);
    dbInit.close();

    app.get('/api/billing/plans', (req, res) => {
        const stripeReady = Boolean(getStripeClient());
        const plans = Object.values(PLAN_CATALOG).map((p) => {
            const priceId = String(process.env[p.envPriceKey] || '').trim();
            return {
                id: p.id,
                name: p.name,
                priceUsd: p.priceUsd,
                quotaMb: p.quotaMb,
                description: p.description,
                configured: stripeReady && Boolean(priceId) && !priceId.includes('replace_me')
            };
        });
        return res.json({ success: true, stripeReady, plans });
    });

    app.post('/api/billing/create-checkout-session', async (req, res) => {
        try {
            const stripe = getStripeClient();
            if (!stripe) {
                return res.status(503).json({ success: false, error: 'STRIPE_SECRET_KEY not configured in MCNC/.env' });
            }
            const { planId = 'MANAGED_79', email, tenantName } = req.body || {};
            const plan = PLAN_CATALOG[String(planId).toUpperCase()] || PLAN_CATALOG.MANAGED_79;
            const priceId = String(process.env[plan.envPriceKey] || '').trim();
            if (!priceId || priceId.includes('replace_me')) {
                return res.status(503).json({ success: false, error: plan.envPriceKey + ' not configured in MCNC/.env' });
            }

            const cleanTenant = String(tenantName || (email ? email.split('@')[0] : 'Client'))
                .trim().replace(/[^a-zA-Z0-9 _-]/g, '').slice(0, 40) || 'Client';
            const portalUrl = String(process.env.PUBLIC_PORTAL_URL || 'https://rhythmtradingco.com').replace(/\/+$/, '');

            const session = await stripe.checkout.sessions.create({
                mode: 'subscription',
                payment_method_types: ['card'],
                customer_email: email ? String(email).trim() : undefined,
                line_items: [{ price: priceId, quantity: 1 }],
                metadata: {
                    planId: plan.id,
                    tenantName: cleanTenant,
                    quotaMb: String(plan.quotaMb)
                },
                success_url: portalUrl + '/?checkout=success&session_id={CHECKOUT_SESSION_ID}',
                cancel_url: portalUrl + '/?checkout=cancelled'
            });

            return res.json({ success: true, checkoutUrl: session.url, sessionId: session.id, plan: plan.id });
        } catch (err) {
            return res.status(500).json({ success: false, error: err.message });
        }
    });

    app.post('/api/billing/stripe-webhook', async (req, res) => {
        const stripe = getStripeClient();
        const whSecret = String(process.env.STRIPE_WEBHOOK_SECRET || '').trim();
        if (!stripe || !whSecret || whSecret.includes('replace_me')) {
            return res.status(503).send('Stripe webhook not configured');
        }

        const sig = req.headers['stripe-signature'];
        let event;
        try {
            const rawPayload = req.rawBody || JSON.stringify(req.body);
            event = stripe.webhooks.constructEvent(rawPayload, sig, whSecret);
        } catch (err) {
            console.error('[STRIPE WEBHOOK SIG ERROR]', err.message);
            return res.status(400).send('Webhook Error: ' + err.message);
        }

        if (event.type === 'checkout.session.completed') {
            const session = event.data.object;
            const meta = session.metadata || {};
            const plan = PLAN_CATALOG[meta.planId] || PLAN_CATALOG.MANAGED_79;
            const customerEmail = String(session.customer_details?.email || session.customer_email || '').trim();
            const rawName = String(meta.tenantName || (customerEmail ? customerEmail.split('@')[0] : 'Member')).trim();
            const tenantId = rawName.replace(/\s+/g, '_').replace(/[^a-zA-Z0-9_-]/g, '') || ('Client_' + Date.now());
            const quotaMb = Number(meta.quotaMb || plan.quotaMb);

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
                    INSERT OR REPLACE INTO Stripe_Subscriptions
                    (Session_ID, Customer_Email, Tenant_ID, Plan_Tier, Quota_MB, Amount_USD, Stripe_Customer_ID, Stripe_Sub_ID, Invite_URL, Status, Created_At)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'ACTIVE', ?)
                `).run(
                    session.id,
                    customerEmail,
                    tenantId,
                    plan.id,
                    quotaMb,
                    plan.priceUsd,
                    String(session.customer || ''),
                    String(session.subscription || ''),
                    inviteUrl,
                    new Date().toISOString()
                );
            } finally {
                db.close();
            }

            if (customerEmail) {
                dispatchWelcomeInvite({ toEmail: customerEmail, tenantName: rawName, plan, inviteUrl })
                    .then(() => console.log('[STRIPE ONBOARDING] Invite emailed to', customerEmail))
                    .catch((e) => console.error('[STRIPE EMAIL ERROR]', e.message));
            }
        } else if (event.type === 'customer.subscription.deleted') {
            const sub = event.data.object;
            const db = new DatabaseSync(DB_PATH);
            try {
                db.prepare("UPDATE Stripe_Subscriptions SET Status = 'CANCELLED' WHERE Stripe_Sub_ID = ?").run(String(sub.id || ''));
            } finally {
                db.close();
            }
        }

        return res.json({ received: true });
    });

    app.get('/api/billing/ledger', (req, res) => {
        const db = new DatabaseSync(DB_PATH);
        try {
            const rows = db.prepare('SELECT * FROM Stripe_Subscriptions ORDER BY Created_At DESC LIMIT 100').all();
            return res.json({ success: true, subscriptions: rows });
        } finally {
            db.close();
        }
    });

    console.log('[STRIPE BILLING ENGINE]   : $49 BYO / $79 Managed Checkout + Auto-Invite Webhook MOUNTED');
};
