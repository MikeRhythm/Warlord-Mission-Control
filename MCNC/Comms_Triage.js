'use strict';

const path = require('path');
const crypto = require('crypto');
const { ImapFlow } = require('imapflow');
const { simpleParser } = require('mailparser');
const nodemailer = require('nodemailer');
const cron = require('node-cron');
const { DatabaseSync } = require('node:sqlite');
const { resolveTenantContext } = require('./Tenant_Scope_Resolver');

module.exports = function registerCommsTriage(app, DATA_PATH, requireExecAdmin) {
    const DB_PATH = path.join(DATA_PATH, 'MCNC_Comms.db');

    function guardExecAdmin(req, res) {
        if (typeof requireExecAdmin === 'function') {
            return requireExecAdmin(req, res);
        }
        const ctx = resolveTenantContext(req);
        if (!ctx || !ctx.authenticated) {
            res.status(401).json({ success: false, error: 'Unauthorized: authentication required.' });
            return false;
        }
        if (ctx.role !== 'EXEC_ADMIN' || ctx.effectiveTenant !== 'Mike') {
            res.status(403).json({
                success: false,
                error: 'FORBIDDEN: Master EXEC_ADMIN clearance required.'
            });
            return false;
        }
        return true;
    }

    const dbInit = new DatabaseSync(DB_PATH);
    dbInit.exec(`
        CREATE TABLE IF NOT EXISTS Comms_Messages (
            Msg_ID TEXT PRIMARY KEY,
            Mailbox TEXT,
            Message_UID INTEGER,
            From_Name TEXT,
            From_Email TEXT,
            Subject TEXT,
            Snippet TEXT,
            Body_Text TEXT,
            Category TEXT,
            Assigned_Project TEXT,
            Draft_Reply TEXT,
            Status TEXT DEFAULT 'NEEDS_REVIEW',
            Received_At TEXT,
            Created_At TEXT
        );
    `);
    dbInit.close();

    const JUNK_PATTERNS = [
        /2checkout/i, /iobit/i, /smart defrag/i, /driver booster/i, /advanced systemcare/i,
        /microsoft rewards/i, /unsubscribe/i, /special offer/i, /% off/i, /black friday/i,
        /cyber monday/i, /webinar/i, /newsletter/i, /marketing@/i, /promo@/i, /deals@/i
    ];

    const INFRA_PATTERNS = [
        /oracle cloud/i, /oci/i, /namecheap/i, /cloudflare/i, /deriv/i, /mql5/i,
        /metaquotes/i, /stripe/i, /paypal/i, /payfast/i, /invoice/i, /receipt/i, /ssl/i
    ];

    function classifyAndRoute(fromEmail, fromName, subject, textBody) {
        const hay = `${fromEmail} ${fromName} ${subject} ${(textBody || '').slice(0, 600)}`;

        if (JUNK_PATTERNS.some((rx) => rx.test(hay))) {
            return {
                category: 'JUNK',
                project: 'JUNK_PURGED',
                draft: ''
            };
        }

        let project = 'PERSONAL_EXEC';
        if (/mydoty|madothi|charity|foundation|donation|humanitarian/i.test(hay)) {
            project = 'CHIEF_MYDOTY_FUND';
        } else if (/deriv|mt5|mql5|mausbot|tess|option|martingale|rhythm trading|signal/i.test(hay)) {
            project = 'RHYTHM_TRADING';
        } else if (/mcnc|invite|guest|observer|egmond|tyrone|van e|onboarding|workspace/i.test(hay)) {
            project = 'MCNC_ONBOARDING';
        } else if (/oracle|cloud|namecheap|cloudflare|server|vps|ssl/i.test(hay)) {
            project = 'INFRA_BASE_NODES';
        }

        const isInfra = INFRA_PATTERNS.some((rx) => rx.test(hay));
        const category = isInfra ? 'INFRA_ALERT' : 'VIP_PROSPECT';

        const firstName = (fromName || fromEmail.split('@')[0] || 'there').split(/\s+/)[0];
        const draft = isInfra
            ? ''
            : `Hi ${firstName},\n\nThanks for reaching out regarding "${subject || 'your message'}". I've received your note and routed it into our ${project.replace(/_/g, ' ')} desk—I'll follow up with full details shortly.\n\nBest,\nMike Tanton\nRhythm Holdings`;

        return { category, project, draft };
    }

    function getConfiguredMailboxes() {
        const list = [
            ['RHYTHM', 'SMTP_RHYTHM'],
            ['ADMIN', 'SMTP_ADMIN'],
            ['CHIEF_FUND', 'SMTP_CHIEF'],
            ['ROBERT', 'SMTP_ROBERT'],
            ['WILLIAM', 'SMTP_WILLIAM']
        ];
        return list.map(([label, p]) => {
            const host = process.env[p + '_HOST'], user = process.env[p + '_USER'], pass = process.env[p + '_PASS'];
            if (!host || !user || !pass) return null;
            const port = Number(process.env[p + '_PORT'] || 465);
            const sec = String(process.env[p + '_SECURE'] || '').toLowerCase();
            const secure = sec ? (sec === 'true' || sec === '1') : (port === 465);
            return { label, host: host.trim(), port, secure, user: user.trim(), pass, from: (process.env[p + '_FROM'] || user).trim() };
        }).filter(Boolean);
    }

    let isSyncing = false;
    async function syncAllMailboxes(limitPerBox = 25) {
        if (isSyncing) return { skipped: true, reason: 'Sync already in progress' };
        isSyncing = true;
        const boxes = getConfiguredMailboxes();
        let ingested = 0;
        let junkCount = 0;
        const errors = [];

        const db = new DatabaseSync(DB_PATH);
        const insertStmt = db.prepare(`
            INSERT OR IGNORE INTO Comms_Messages
            (Msg_ID, Mailbox, Message_UID, From_Name, From_Email, Subject, Snippet, Body_Text, Category, Assigned_Project, Draft_Reply, Status, Received_At, Created_At)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `);

        try {
            for (const box of boxes) {
                const client = new ImapFlow({
                    host: box.host,
                    port: 993,
                    secure: true,
                    auth: { user: box.user, pass: box.pass },
                    logger: false
                });

                try {
                    await client.connect();
                    const lock = await client.getMailboxLock('INBOX');
                    try {
                        const status = await client.status('INBOX', { messages: true });
                        const total = status.messages || 0;
                        if (total > 0) {
                            const startSeq = Math.max(1, total - limitPerBox + 1);
                            for await (const msg of client.fetch(`${startSeq}:*`, { uid: true, source: true })) {
                                const parsed = await simpleParser(msg.source);
                                const fromObj = parsed.from?.value?.[0] || {};
                                const fromEmail = String(fromObj.address || 'unknown@sender.com').trim();
                                const fromName = String(fromObj.name || fromEmail).trim();
                                const subject = String(parsed.subject || '(No Subject)').trim();
                                const textBody = String(parsed.text || '').trim();
                                const snippet = textBody.replace(/\s+/g, ' ').slice(0, 180);
                                const receivedAt = parsed.date ? parsed.date.toISOString() : new Date().toISOString();

                                const msgId = crypto
                                    .createHash('sha256')
                                    .update(`${box.user}:${msg.uid}:${subject}:${receivedAt}`)
                                    .digest('hex')
                                    .slice(0, 24);

                                const { category, project, draft } = classifyAndRoute(fromEmail, fromName, subject, textBody);
                                const rowStatus = category === 'JUNK' ? 'JUNK_AUTO' : 'NEEDS_REVIEW';

                                const res = insertStmt.run(
                                    msgId,
                                    box.user,
                                    Number(msg.uid || 0),
                                    fromName,
                                    fromEmail,
                                    subject,
                                    snippet,
                                    textBody.slice(0, 6000),
                                    category,
                                    project,
                                    draft,
                                    rowStatus,
                                    receivedAt,
                                    new Date().toISOString()
                                );

                                if (res.changes > 0) {
                                    if (category === 'JUNK') junkCount++;
                                    else ingested++;
                                }
                            }
                        }
                    } finally {
                        lock.release();
                    }
                    await client.logout();
                } catch (boxErr) {
                    errors.push(`${box.user}: ${boxErr.message}`);
                }
            }
        } finally {
            db.close();
            isSyncing = false;
        }

        return { success: true, ingested, junkCount, errors };
    }

    // Background 5-minute cron daemon
    cron.schedule('*/5 * * * *', () => {
        syncAllMailboxes(20).catch((e) => console.error('[COMMS CRON ERROR]', e.message));
    });

    // API 1: Fetch triaged messages + counts (EXEC_ADMIN only)
    app.get('/api/comms/inbox', (req, res) => {
        if (!guardExecAdmin(req, res)) return;
        const db = new DatabaseSync(DB_PATH);
        try {
            const messages = db.prepare(`
                SELECT * FROM Comms_Messages
                WHERE Category != 'JUNK' AND Status != 'DISMISSED'
                ORDER BY Received_At DESC
                LIMIT 100
            `).all();
            const junkRow = db.prepare(`SELECT COUNT(*) AS cnt FROM Comms_Messages WHERE Category = 'JUNK'`).get();
            return res.json({
                success: true,
                messages,
                junkPurgedCount: junkRow ? junkRow.cnt : 0
            });
        } catch (err) {
            return res.status(500).json({ success: false, error: err.message });
        } finally {
            db.close();
        }
    });

    // API 2: Manual instant IMAP sync (EXEC_ADMIN only)
    app.post('/api/comms/sync', async (req, res) => {
        if (!guardExecAdmin(req, res)) return;
        try {
            const result = await syncAllMailboxes(30);
            return res.json(result);
        } catch (err) {
            return res.status(500).json({ success: false, error: err.message });
        }
    });

    // API 3: Re-assign project or mark junk/dismissed (EXEC_ADMIN only)
    app.post('/api/comms/update', (req, res) => {
        if (!guardExecAdmin(req, res)) return;
        const { msgId, assignedProject, status, category } = req.body || {};
        if (!msgId) return res.status(400).json({ success: false, error: 'msgId required' });
        const db = new DatabaseSync(DB_PATH);
        try {
            if (assignedProject) {
                db.prepare('UPDATE Comms_Messages SET Assigned_Project = ? WHERE Msg_ID = ?').run(String(assignedProject), msgId);
            }
            if (status) {
                db.prepare('UPDATE Comms_Messages SET Status = ? WHERE Msg_ID = ?').run(String(status), msgId);
            }
            if (category) {
                db.prepare('UPDATE Comms_Messages SET Category = ? WHERE Msg_ID = ?').run(String(category), msgId);
            }
            return res.json({ success: true });
        } catch (err) {
            return res.status(500).json({ success: false, error: err.message });
        } finally {
            db.close();
        }
    });

    // API 4: Approve & Send Drafted Reply via matching SMTP profile (EXEC_ADMIN only)
    app.post('/api/comms/reply', async (req, res) => {
        if (!guardExecAdmin(req, res)) return;
        const { msgId, replyText } = req.body || {};
        if (!msgId || !replyText) {
            return res.status(400).json({ success: false, error: 'msgId and replyText required' });
        }
        const db = new DatabaseSync(DB_PATH);
        try {
            const row = db.prepare('SELECT * FROM Comms_Messages WHERE Msg_ID = ?').get(msgId);
            if (!row) return res.status(404).json({ success: false, error: 'Message not found' });

            const boxes = getConfiguredMailboxes();
            const box = boxes.find((b) => b.user.toLowerCase() === String(row.Mailbox || '').toLowerCase()) || boxes[0];
            if (!box) return res.status(500).json({ success: false, error: 'No SMTP profile configured' });

            const transporter = nodemailer.createTransport({
                host: box.host,
                port: box.port, secure: box.secure,
                auth: { user: box.user, pass: box.pass }
            });

            const reSubject = /^re:/i.test(row.Subject) ? row.Subject : `Re: ${row.Subject}`;
            await transporter.sendMail({
                from: box.from,
                to: row.From_Email,
                subject: reSubject,
                text: String(replyText)
            });

            db.prepare('UPDATE Comms_Messages SET Draft_Reply = ?, Status = ? WHERE Msg_ID = ?')
              .run(String(replyText), 'REPLIED', msgId);

            return res.json({ success: true, sentTo: row.From_Email });
        } catch (err) {
            return res.status(500).json({ success: false, error: err.message });
        } finally {
            db.close();
        }
    });

    // Run initial non-blocking sync 5 seconds after boot
    setTimeout(() => {
        syncAllMailboxes(25).catch((e) => console.error('[COMMS BOOT SYNC ERROR]', e.message));
    }, 5000);

    console.log('[COMMS TRIAGE ENGINE]    : IMAP Inbox Monitor + Auto-Junk Filter + /api/comms/* MOUNTED (EXEC_ADMIN gated)');
};