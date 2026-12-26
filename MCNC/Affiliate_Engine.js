// TARGET_FILE: C:\Warlord_Inc\Warlord_WASP\MCNC\Affiliate_Engine.js
'use strict';

const crypto = require('crypto');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');

module.exports = function registerAffiliateEngine(app, DATA_PATH, requireExecAdmin) {
    const AFF_DB_PATH = path.join(DATA_PATH, 'MCNC_Affiliates.db');
    const db = new DatabaseSync(AFF_DB_PATH);

    // Zero-state clean initialization
    db.exec('PRAGMA journal_mode = WAL;');
    db.exec('PRAGMA foreign_keys = ON;');

    db.exec(`
        CREATE TABLE IF NOT EXISTS affiliates (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            email TEXT NOT NULL UNIQUE,
            password_salt TEXT NOT NULL,
            password_hash TEXT NOT NULL,
            ref_slug TEXT NOT NULL UNIQUE,
            commission_rate REAL NOT NULL DEFAULT 0.10,
            payout_method TEXT NOT NULL DEFAULT 'EFT',
            payout_details TEXT NOT NULL DEFAULT '',
            status TEXT NOT NULL DEFAULT 'ACTIVE',
            created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS affiliate_clicks (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            ref_slug TEXT NOT NULL,
            landing_page TEXT NOT NULL DEFAULT '/Start_Here.html',
            src_tag TEXT NOT NULL DEFAULT 'aff',
            ip_hash TEXT NOT NULL DEFAULT '',
            user_agent TEXT NOT NULL DEFAULT '',
            created_at TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_aff_clicks_slug ON affiliate_clicks(ref_slug);

        CREATE TABLE IF NOT EXISTS affiliate_referrals (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            ref_slug TEXT NOT NULL,
            referred_email TEXT NOT NULL UNIQUE,
            referred_name TEXT NOT NULL DEFAULT '',
            plan_status TEXT NOT NULL DEFAULT 'SIGNED_UP',
            attributed_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_aff_refs_slug ON affiliate_referrals(ref_slug);

        CREATE TABLE IF NOT EXISTS affiliate_commissions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            ref_slug TEXT NOT NULL,
            referred_email TEXT NOT NULL,
            payment_ref TEXT NOT NULL UNIQUE,
            product_code TEXT NOT NULL,
            gross_amount REAL NOT NULL DEFAULT 0,
            commissionable_base REAL NOT NULL DEFAULT 0,
            currency TEXT NOT NULL DEFAULT 'ZAR',
            commission_rate REAL NOT NULL DEFAULT 0.10,
            commission_amount REAL NOT NULL DEFAULT 0,
            status TEXT NOT NULL DEFAULT 'PENDING',
            available_at TEXT NOT NULL,
            paid_at TEXT,
            created_at TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_aff_comm_slug ON affiliate_commissions(ref_slug);
    `);

    // Dedicated signing key for Affiliate Partner tokens (role: AFFILIATE_PARTNER)
    const SECRET_SEED = (process.env.MCNC_AUTH_SECRET || process.env.API_KEY || 'MCNC_RHYTHM_SOVEREIGN_BASE1_KEY_2026') + '::AFFILIATE_PORTAL_V1';
    const SIGNING_KEY = crypto.createHash('sha256').update(SECRET_SEED).digest();

    function base64UrlEncode(buf) {
        return Buffer.from(buf).toString('base64').replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
    }

    function base64UrlDecode(str) {
        const pad = 4 - (str.length % 4);
        const padded = str + (pad < 4 ? '='.repeat(pad) : '');
        return Buffer.from(padded.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8');
    }

    function signPartnerToken(payloadObj, ttlSeconds = 86400 * 7) {
        const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
        const nowSec = Math.floor(Date.now() / 1000);
        const body = base64UrlEncode(JSON.stringify({
            ...payloadObj,
            role: 'AFFILIATE_PARTNER',
            iat: nowSec,
            exp: nowSec + ttlSeconds
        }));
        const sig = base64UrlEncode(
            crypto.createHmac('sha256', SIGNING_KEY).update(`${header}.${body}`).digest()
        );
        return `${header}.${body}.${sig}`;
    }

    function verifyPartnerToken(token) {
        if (!token || typeof token !== 'string') return null;
        const parts = token.split('.');
        if (parts.length !== 3) return null;
        const [header, body, sig] = parts;
        const expectedSig = base64UrlEncode(
            crypto.createHmac('sha256', SIGNING_KEY).update(`${header}.${body}`).digest()
        );
        const sigBuf = Buffer.from(sig);
        const expBuf = Buffer.from(expectedSig);
        if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) return null;
        try {
            const parsed = JSON.parse(base64UrlDecode(body));
            const nowSec = Math.floor(Date.now() / 1000);
            if (!parsed.exp || parsed.exp < nowSec || parsed.role !== 'AFFILIATE_PARTNER') return null;
            return parsed;
        } catch (_) {
            return null;
        }
    }

    function hashPassword(plainText) {
        const salt = crypto.randomBytes(16).toString('hex');
        const hash = crypto.scryptSync(String(plainText), salt, 64).toString('hex');
        return { salt, hash };
    }

    function verifyPassword(plainText, saltHex, expectedHashHex) {
        const derived = crypto.scryptSync(String(plainText), saltHex, 64).toString('hex');
        const a = Buffer.from(derived, 'hex');
        const b = Buffer.from(expectedHashHex, 'hex');
        return a.length === b.length && crypto.timingSafeEqual(a, b);
    }

    function sanitizeSlug(raw) {
        return String(raw || '')
            .toLowerCase()
            .trim()
            .replace(/[^a-z0-9_-]/g, '')
            .slice(0, 24);
    }

    function generateUniqueSlug(desiredSlug, fallbackName) {
        let base = sanitizeSlug(desiredSlug) || sanitizeSlug(fallbackName) || 'partner';
        if (base.length < 3) base = base + crypto.randomBytes(2).toString('hex');
        let candidate = base;
        let attempt = 0;
        const checkStmt = db.prepare('SELECT id FROM affiliates WHERE ref_slug = ?');
        while (checkStmt.get(candidate)) {
            attempt += 1;
            candidate = `${base}${attempt === 1 ? crypto.randomInt(10, 99) : crypto.randomInt(100, 999)}`;
        }
        return candidate;
    }

    function maskEmail(email) {
        const str = String(email || '').trim();
        const atIdx = str.indexOf('@');
        if (atIdx <= 0) return '***';
        const local = str.slice(0, atIdx);
        const domain = str.slice(atIdx + 1);
        const prefix = local.slice(0, Math.min(2, local.length));
        return `${prefix}***@${domain}`;
    }

    function requirePartnerAuth(req, res, next) {
        const authHeader = String(req.headers.authorization || '');
        const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
        const decoded = verifyPartnerToken(token);
        if (!decoded || !decoded.affiliateId) {
            return res.status(401).json({ success: false, error: 'Partner authentication required.' });
        }
        const partner = db.prepare('SELECT * FROM affiliates WHERE id = ?').get(decoded.affiliateId);
        if (!partner || partner.status !== 'ACTIVE') {
            return res.status(403).json({ success: false, error: 'Partner account inactive or not found.' });
        }
        req.partner = partner;
        next();
    }

    /**
     * Option B Commission Eligibility Calculator:
     * - BYO_49: 10% on full software base (R899 ZAR / $49 USD)
     * - MANAGED_79 & TEAM_189: 10% capped strictly at BYO_49 software base; 0% on hosting portion
     * - STORAGE_* / CREDITS_* / HOSTING_*: 0% excluded
     * - Online Trading & AI Tools (TOOL_* or category === 'TRADING_TOOL'): 10% on gross purchase price
     */
    function calculateCommissionableBase(productCode, grossAmount, currency = 'ZAR', category = '') {
        const code = String(productCode || '').toUpperCase().trim();
        const cur = String(currency || 'ZAR').toUpperCase().trim();
        const gross = Number(grossAmount) || 0;
        if (gross <= 0) return 0;

        // Explicitly excluded pure hosting, storage, and compute credit add-ons
        if (
            code.startsWith('STORAGE_') ||
            code.startsWith('CREDITS_') ||
            code.startsWith('HOSTING_') ||
            category === 'HOSTING' ||
            category === 'ADDON'
        ) {
            return 0;
        }

        const softwareCapZar = Number(process.env.PAYFAST_PRICE_BYO_ZAR || 899);
        const softwareCapUsd = 49;
        const softwareCap = cur === 'USD' ? softwareCapUsd : softwareCapZar;

        if (code === 'BYO_49') {
            return gross;
        }
        if (code === 'MANAGED_79' || code === 'TEAM_189') {
            return Math.min(gross, softwareCap);
        }
        // Online Trading & AI Tools bought via website
        return gross;
    }

    // Auto-promote PENDING commissions past their 30-day hold window
    function promoteMaturedCommissions(refSlug = null) {
        const nowIso = new Date().toISOString();
        if (refSlug) {
            db.prepare(`
                UPDATE affiliate_commissions
                SET status = 'APPROVED'
                WHERE ref_slug = ? AND status = 'PENDING' AND available_at <= ?
            `).run(refSlug, nowIso);
        } else {
            db.prepare(`
                UPDATE affiliate_commissions
                SET status = 'APPROVED'
                WHERE status = 'PENDING' AND available_at <= ?
            `).run(nowIso);
        }
    }

    // Helper Hooks exposed on app.locals.affiliateEngine for Stage 3 Billing Integration
    const engineHooks = {
        calculateCommissionableBase,

        recordReferral({ refSlug, email, name = '', planStatus = 'SIGNED_UP' }) {
            const slug = sanitizeSlug(refSlug);
            const cleanEmail = String(email || '').toLowerCase().trim();
            if (!slug || !cleanEmail) return { recorded: false, reason: 'Missing slug or email' };

            const partner = db.prepare('SELECT email, status FROM affiliates WHERE ref_slug = ?').get(slug);
            if (!partner || partner.status !== 'ACTIVE') return { recorded: false, reason: 'Invalid or inactive partner' };
            if (partner.email.toLowerCase() === cleanEmail) return { recorded: false, reason: 'Self-referral blocked' };

            const nowIso = new Date().toISOString();
            const existing = db.prepare('SELECT id, ref_slug FROM affiliate_referrals WHERE referred_email = ?').get(cleanEmail);
            if (existing) {
                db.prepare('UPDATE affiliate_referrals SET plan_status = ?, updated_at = ? WHERE id = ?')
                    .run(planStatus, nowIso, existing.id);
                return { recorded: true, existing: true, refSlug: existing.ref_slug };
            }

            db.prepare(`
                INSERT INTO affiliate_referrals (ref_slug, referred_email, referred_name, plan_status, attributed_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?)
            `).run(slug, cleanEmail, String(name || '').trim(), planStatus, nowIso, nowIso);

            return { recorded: true, existing: false, refSlug: slug };
        },

        recordCommission({ referredEmail, refSlug = '', paymentRef, productCode, grossAmount, currency = 'ZAR', category = '' }) {
            const cleanEmail = String(referredEmail || '').toLowerCase().trim();
            const cleanPayRef = String(paymentRef || '').trim();
            if (!cleanEmail || !cleanPayRef) return { recorded: false, reason: 'Missing referredEmail or paymentRef' };

            // Idempotency guard against duplicate PayFast ITN retries
            const dup = db.prepare('SELECT id FROM affiliate_commissions WHERE payment_ref = ?').get(cleanPayRef);
            if (dup) return { recorded: false, reason: 'Duplicate paymentRef already processed' };

            // Look up locked attribution first, or attribute on first checkout if refSlug passed
            let attribution = db.prepare('SELECT ref_slug FROM affiliate_referrals WHERE referred_email = ?').get(cleanEmail);
            if (!attribution && refSlug) {
                const res = engineHooks.recordReferral({ refSlug, email: cleanEmail, planStatus: productCode || 'ACTIVE_PAID' });
                if (res.recorded) attribution = { ref_slug: res.refSlug };
            }
            if (!attribution) return { recorded: false, reason: 'User has no affiliate attribution' };

            const partner = db.prepare('SELECT * FROM affiliates WHERE ref_slug = ?').get(attribution.ref_slug);
            if (!partner || partner.status !== 'ACTIVE') return { recorded: false, reason: 'Partner inactive' };
            if (partner.email.toLowerCase() === cleanEmail) return { recorded: false, reason: 'Self-referral blocked' };

            const base = calculateCommissionableBase(productCode, grossAmount, currency, category);
            if (base <= 0) {
                return { recorded: false, reason: 'Product excluded from affiliate commission (hosting/addon)' };
            }

            const rate = Number(partner.commission_rate) || 0.10;
            const commissionAmt = Math.round(base * rate * 100) / 100;
            const now = new Date();
            const holdUntil = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000); // 30-day pending hold

            db.prepare(`
                INSERT INTO affiliate_commissions (
                    ref_slug, referred_email, payment_ref, product_code,
                    gross_amount, commissionable_base, currency,
                    commission_rate, commission_amount, status,
                    available_at, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING', ?, ?)
            `).run(
                partner.ref_slug,
                cleanEmail,
                cleanPayRef,
                String(productCode || 'UNKNOWN'),
                Number(grossAmount) || 0,
                base,
                String(currency || 'ZAR').toUpperCase(),
                rate,
                commissionAmt,
                holdUntil.toISOString(),
                now.toISOString()
            );

            db.prepare('UPDATE affiliate_referrals SET plan_status = ?, updated_at = ? WHERE referred_email = ?')
                .run(`PAID (${productCode})`, now.toISOString(), cleanEmail);

            return {
                recorded: true,
                refSlug: partner.ref_slug,
                commissionableBase: base,
                commissionRate: rate,
                commissionAmount: commissionAmt,
                currency: String(currency || 'ZAR').toUpperCase()
            };
        }
    };

    app.locals.affiliateEngine = engineHooks;

    // =========================================================================
    // PUBLIC & PARTNER API ROUTES (/api/affiliate/*)
    // =========================================================================

    // 1. Register as an Affiliate Partner (No tool subscription required)
    app.post('/api/affiliate/register', (req, res) => {
        try {
            const name = String(req.body.name || '').trim();
            const email = String(req.body.email || '').toLowerCase().trim();
            const password = String(req.body.password || '');
            const desiredSlug = String(req.body.refSlug || '').trim();
            const payoutMethod = String(req.body.payoutMethod || 'EFT').trim().slice(0, 32);
            const payoutDetails = String(req.body.payoutDetails || '').trim().slice(0, 500);

            if (!name || !email || !email.includes('@')) {
                return res.status(400).json({ success: false, error: 'Valid name and email address are required.' });
            }
            if (password.length < 8) {
                return res.status(400).json({ success: false, error: 'Password must be at least 8 characters.' });
            }

            const existing = db.prepare('SELECT id FROM affiliates WHERE email = ?').get(email);
            if (existing) {
                return res.status(409).json({ success: false, error: 'An affiliate account with this email already exists. Please sign in.' });
            }

            const refSlug = generateUniqueSlug(desiredSlug, name.split(' ')[0]);
            const { salt, hash } = hashPassword(password);
            const nowIso = new Date().toISOString();

            const info = db.prepare(`
                INSERT INTO affiliates (
                    name, email, password_salt, password_hash, ref_slug,
                    commission_rate, payout_method, payout_details, status, created_at
                ) VALUES (?, ?, ?, ?, ?, 0.10, ?, ?, 'ACTIVE', ?)
            `).run(name, email, salt, hash, refSlug, payoutMethod, payoutDetails, nowIso);

            const token = signPartnerToken({ affiliateId: Number(info.lastInsertRowid), refSlug, email });
            return res.json({
                success: true,
                token,
                partner: {
                    id: Number(info.lastInsertRowid),
                    name,
                    email,
                    refSlug,
                    commissionRate: 0.10,
                    referralUrl: `https://rhythmtradingco.com/Start_Here.html?src=aff&ref=${refSlug}`
                }
            });
        } catch (err) {
            return res.status(500).json({ success: false, error: 'Registration failed: ' + err.message });
        }
    });

    // 2. Partner Login
    app.post('/api/affiliate/login', (req, res) => {
        try {
            const email = String(req.body.email || '').toLowerCase().trim();
            const password = String(req.body.password || '');
            if (!email || !password) {
                return res.status(400).json({ success: false, error: 'Email and password are required.' });
            }

            const partner = db.prepare('SELECT * FROM affiliates WHERE email = ?').get(email);
            if (!partner || !verifyPassword(password, partner.password_salt, partner.password_hash)) {
                return res.status(401).json({ success: false, error: 'Invalid email or password.' });
            }
            if (partner.status !== 'ACTIVE') {
                return res.status(403).json({ success: false, error: 'Partner account is currently paused.' });
            }

            const token = signPartnerToken({ affiliateId: partner.id, refSlug: partner.ref_slug, email: partner.email });
            return res.json({
                success: true,
                token,
                partner: {
                    id: partner.id,
                    name: partner.name,
                    email: partner.email,
                    refSlug: partner.ref_slug,
                    commissionRate: partner.commission_rate,
                    referralUrl: `https://rhythmtradingco.com/Start_Here.html?src=aff&ref=${partner.ref_slug}`
                }
            });
        } catch (err) {
            return res.status(500).json({ success: false, error: 'Login failed: ' + err.message });
        }
    });

    // 3. Public Referral Click Beacon (Called from Start_Here.html / landing pages)
    app.post('/api/affiliate/click', (req, res) => {
        try {
            const slug = sanitizeSlug(req.body.ref || req.query.ref || '');
            if (!slug) return res.json({ success: false, ignored: true });

            const partner = db.prepare('SELECT id, status FROM affiliates WHERE ref_slug = ?').get(slug);
            if (!partner || partner.status !== 'ACTIVE') {
                return res.json({ success: false, ignored: true });
            }

            const landingPage = String(req.body.page || '/Start_Here.html').slice(0, 160);
            const srcTag = String(req.body.src || 'aff').slice(0, 40);
            const rawIp = String(req.headers['cf-connecting-ip'] || req.headers['x-forwarded-for'] || req.socket.remoteAddress || '');
            const ipHash = rawIp ? crypto.createHash('sha256').update(rawIp + SECRET_SEED).digest('hex').slice(0, 16) : '';
            const ua = String(req.headers['user-agent'] || '').slice(0, 200);

            db.prepare(`
                INSERT INTO affiliate_clicks (ref_slug, landing_page, src_tag, ip_hash, user_agent, created_at)
                VALUES (?, ?, ?, ?, ?, ?)
            `).run(slug, landingPage, srcTag, ipHash, ua, new Date().toISOString());

            return res.json({ success: true, ref: slug });
        } catch (_) {
            return res.json({ success: false });
        }
    });

    // 4. Authenticated Partner Dashboard Data
    app.get('/api/affiliate/me', requirePartnerAuth, (req, res) => {
        try {
            const p = req.partner;
            promoteMaturedCommissions(p.ref_slug);

            const clickStats = db.prepare(`
                SELECT COUNT(*) AS totalClicks, COUNT(DISTINCT ip_hash) AS uniqueVisitors
                FROM affiliate_clicks WHERE ref_slug = ?
            `).get(p.ref_slug) || { totalClicks: 0, uniqueVisitors: 0 };

            const referralsRaw = db.prepare(`
                SELECT referred_email, referred_name, plan_status, attributed_at, updated_at
                FROM affiliate_referrals
                WHERE ref_slug = ?
                ORDER BY attributed_at DESC
                LIMIT 100
            `).all(p.ref_slug);

            const referrals = referralsRaw.map(r => ({
                maskedEmail: maskEmail(r.referred_email),
                firstName: String(r.referred_name || '').split(' ')[0] || 'Trader',
                status: r.plan_status,
                joinedAt: r.attributed_at,
                updatedAt: r.updated_at
            }));

            const commissions = db.prepare(`
                SELECT id, product_code, gross_amount, commissionable_base, currency,
                       commission_rate, commission_amount, status, available_at, paid_at, created_at
                FROM affiliate_commissions
                WHERE ref_slug = ?
                ORDER BY created_at DESC
                LIMIT 100
            `).all(p.ref_slug);

            let pendingZar = 0, approvedZar = 0, paidZar = 0;
            for (const c of commissions) {
                const amt = Number(c.commission_amount) || 0;
                if (c.status === 'PENDING') pendingZar += amt;
                else if (c.status === 'APPROVED') approvedZar += amt;
                else if (c.status === 'PAID') paidZar += amt;
            }

            return res.json({
                success: true,
                partner: {
                    name: p.name,
                    email: p.email,
                    refSlug: p.ref_slug,
                    commissionRate: p.commission_rate,
                    payoutMethod: p.payout_method,
                    payoutDetails: p.payout_details,
                    createdAt: p.created_at,
                    referralUrl: `https://rhythmtradingco.com/Start_Here.html?src=aff&ref=${p.ref_slug}`
                },
                metrics: {
                    totalClicks: Number(clickStats.totalClicks) || 0,
                    uniqueVisitors: Number(clickStats.uniqueVisitors) || 0,
                    totalReferrals: referralsRaw.length,
                    pendingCommission: Math.round(pendingZar * 100) / 100,
                    approvedCommission: Math.round(approvedZar * 100) / 100,
                    paidCommission: Math.round(paidZar * 100) / 100,
                    currency: 'ZAR'
                },
                referrals,
                commissions
            });
        } catch (err) {
            return res.status(500).json({ success: false, error: 'Failed to load dashboard: ' + err.message });
        }
    });

    // 5. Update Partner Payout Details
    app.post('/api/affiliate/payout-settings', requirePartnerAuth, (req, res) => {
        try {
            const payoutMethod = String(req.body.payoutMethod || 'EFT').trim().slice(0, 32);
            const payoutDetails = String(req.body.payoutDetails || '').trim().slice(0, 500);
            db.prepare('UPDATE affiliates SET payout_method = ?, payout_details = ? WHERE id = ?')
                .run(payoutMethod, payoutDetails, req.partner.id);
            return res.json({ success: true, payoutMethod, payoutDetails });
        } catch (err) {
            return res.status(500).json({ success: false, error: 'Failed to update payout details: ' + err.message });
        }
    });

    // 6. EXEC ADMIN: Owner HQ Affiliate Overview & Mark Paid
    const adminGate = typeof requireExecAdmin === 'function'
        ? requireExecAdmin
        : (req, res) => res.status(403).json({ success: false, error: 'Exec Admin gate unavailable.' });

    app.get('/api/affiliate/admin/overview', adminGate, (req, res) => {
        promoteMaturedCommissions();
        const partners = db.prepare(`
            SELECT a.id, a.name, a.email, a.ref_slug, a.commission_rate, a.payout_method, a.payout_details, a.status, a.created_at,
                   (SELECT COUNT(*) FROM affiliate_clicks c WHERE c.ref_slug = a.ref_slug) AS clicks,
                   (SELECT COUNT(*) FROM affiliate_referrals r WHERE r.ref_slug = a.ref_slug) AS referrals,
                   COALESCE((SELECT SUM(commission_amount) FROM affiliate_commissions cm WHERE cm.ref_slug = a.ref_slug AND cm.status = 'PENDING'), 0) AS pending_amt,
                   COALESCE((SELECT SUM(commission_amount) FROM affiliate_commissions cm WHERE cm.ref_slug = a.ref_slug AND cm.status = 'APPROVED'), 0) AS approved_amt,
                   COALESCE((SELECT SUM(commission_amount) FROM affiliate_commissions cm WHERE cm.ref_slug = a.ref_slug AND cm.status = 'PAID'), 0) AS paid_amt
            FROM affiliates a
            ORDER BY approved_amt DESC, a.created_at DESC
        `).all();
        return res.json({ success: true, partners });
    });

    app.post('/api/affiliate/admin/mark-paid', adminGate, (req, res) => {
        const slug = sanitizeSlug(req.body.refSlug || '');
        if (!slug) return res.status(400).json({ success: false, error: 'refSlug required.' });
        const nowIso = new Date().toISOString();
        const info = db.prepare(`
            UPDATE affiliate_commissions
            SET status = 'PAID', paid_at = ?
            WHERE ref_slug = ? AND status = 'APPROVED'
        `).run(nowIso, slug);
        return res.json({ success: true, rowsMarkedPaid: Number(info.changes) || 0, paidAt: nowIso });
    });

    console.log('[AFFILIATE PARTNER ENGINE] : 10% Flat (Software & Tools Only / Hosting Excluded) MOUNTED');
};