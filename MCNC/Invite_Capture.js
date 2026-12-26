// TARGET_FILE: C:\Warlord_Inc\Warlord_WASP\MCNC\Invite_Capture.js
// ============================================================================
// WARLORD WASP // MCNC BACKEND // LEAD CAPTURE & AUTOMATED EMAIL FUNNEL
// ============================================================================
'use strict';

const fs = require('fs');
const path = require('path');
const nodemailer = require('nodemailer');
const { DatabaseSync } = require('node:sqlite');
const { resolveTenantContext } = require('./Tenant_Scope_Resolver');

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function classifyLead(useCase) {
  const lower = String(useCase || '').toLowerCase();
  if (lower.includes('waitlist') || lower.includes('rhythm') || lower.includes('roxy') || lower.includes('indicator')) {
    return { category: 'QUANT_WAITLIST', status: 'PENDING_QUANT_WAITLIST' };
  }
  if (lower.includes('demo') || lower.includes('forecaster')) {
    return { category: 'DEMO_REQUEST', status: 'PENDING_DEMO_REQUEST' };
  }
  return { category: 'MCNC_READONLY', status: 'PENDING_READONLY_INVITE' };
}

function getSmtpTransportConfig() {
  const host = process.env.SMTP_RHYTHM_HOST || process.env.SMTP_SUPPORT_HOST || 'server706.web-hosting.com';
  const port = Number(process.env.SMTP_RHYTHM_PORT || process.env.SMTP_SUPPORT_PORT || 465);
  const secure = String(process.env.SMTP_RHYTHM_SECURE || process.env.SMTP_SUPPORT_SECURE || 'true').toLowerCase() !== 'false';
  const user = process.env.SMTP_RHYTHM_USER || process.env.SMTP_SUPPORT_USER || '';
  const pass = process.env.SMTP_RHYTHM_PASS || process.env.SMTP_SUPPORT_PASS || '';
  const alertInbox = process.env.SUPPORT_INBOX_EMAIL || 'support@rhythmtradingco.com';
  return { host, port, secure, user, pass, alertInbox, configured: Boolean(host && user && pass) };
}

async function dispatchFunnelEmails(record) {
  const smtp = getSmtpTransportConfig();
  if (!smtp.configured) {
    return { prospectSent: false, alertSent: false, reason: 'SMTP_CREDENTIALS_NOT_CONFIGURED' };
  }

  const transporter = nodemailer.createTransport({
    host: smtp.host,
    port: smtp.port,
    secure: smtp.secure,
    auth: { user: smtp.user, pass: smtp.pass }
  });

  const isQuant = record.category === 'QUANT_WAITLIST' || record.category === 'DEMO_REQUEST';
  const subject = isQuant
    ? `Priority Queue Confirmed — ${record.useCase} | Rhythm Trading Co.`
    : 'Your Rhythm AI (MCNC V2) Read-Only Access Request is Queued';

  const bodyLead = isQuant
    ? `You are officially logged on the priority list for <strong>${escapeHtml(record.useCase)}</strong>. As soon as your evaluation slot opens, Mike&rsquo;s desk will send your private access brief directly to this address.`
    : `We have received your request for a private <strong>Read-Only MCNC V2 Sandbox Pass</strong> (${escapeHtml(record.useCase)}). Mike&rsquo;s desk will dispatch your personal login link shortly so you can explore all 14 stations firsthand.`;

  let prospectSent = false;
  let alertSent = false;

  try {
    await transporter.sendMail({
      from: `"Mike // Rhythm Trading Co." <${smtp.user}>`,
      to: record.email,
      replyTo: smtp.alertInbox,
      subject,
      text: `Hi ${record.name},\n\nThank you for connecting with Rhythm Trading Co.\nInterest: ${record.useCase}\nReference ID: ${record.id}\n\nMike's desk has logged your request and will follow up shortly.\n\nSupport: ${smtp.alertInbox}\nhttps://rhythmtradingco.com\n`,
      html: `
        <div style="background:#07090d;color:#f1f5f9;font-family:'Segoe UI',Inter,Arial,sans-serif;padding:28px;border:1px solid #daa520;border-radius:10px;max-width:580px;margin:0 auto;">
          <div style="font-family:monospace;font-size:11px;letter-spacing:1.6px;color:#f5c84c;text-transform:uppercase;margin-bottom:10px;">
            RHYTHM TRADING CO. // MISSION CONTROL NERVE CENTER
          </div>
          <h2 style="color:#ffffff;margin:0 0 14px 0;font-size:20px;">Welcome, ${escapeHtml(record.name)}</h2>
          <p style="color:#cbd5e1;font-size:14px;line-height:1.65;margin:0 0 16px 0;">
            ${bodyLead}
          </p>
          <div style="background:#0d1017;border:1px solid rgba(218,165,32,0.3);border-radius:8px;padding:14px 16px;margin-bottom:18px;font-size:13px;color:#94a3b8;">
            <strong style="color:#f5c84c;">Reference ID:</strong> ${escapeHtml(record.id)}<br/>
            <strong style="color:#f5c84c;">Selected Track:</strong> ${escapeHtml(record.useCase)}<br/>
            <strong style="color:#f5c84c;">Status:</strong> ${escapeHtml(record.status)}
          </div>
          <p style="color:#94a3b8;font-size:12px;line-height:1.6;margin:0;">
            Ready to deploy immediately? View live ZAR plans at <a href="https://rhythmtradingco.com/#pricing" style="color:#f5c84c;">rhythmtradingco.com</a> or reply directly to <a href="mailto:${escapeHtml(smtp.alertInbox)}" style="color:#f5c84c;">${escapeHtml(smtp.alertInbox)}</a>.
          </p>
        </div>
      `
    });
    prospectSent = true;
  } catch (err) {
    console.error('[INVITE_CAPTURE] Prospect email failed:', err.message);
  }

  try {
    await transporter.sendMail({
      from: `"MCNC Lead Engine" <${smtp.user}>`,
      to: smtp.alertInbox,
      replyTo: record.email,
      subject: `[NEW LEAD // ${record.category}] ${record.name} — ${record.useCase}`,
      text: `New lead captured on rhythmtradingco.com:\n\nID: ${record.id}\nName: ${record.name}\nEmail: ${record.email}\nCategory: ${record.category}\nInterest: ${record.useCase}\nTimestamp: ${record.timestamp}\nProspect Auto-Reply Sent: ${prospectSent}\n`
    });
    alertSent = true;
  } catch (err) {
    console.error('[INVITE_CAPTURE] Internal alert email failed:', err.message);
  }

  return { prospectSent, alertSent };
}

module.exports = function registerInviteCapture(app, DATA_PATH, requireExecAdmin) {
  // LAUNCH_DB_WIRED_V1
  const leadsDir = path.join(DATA_PATH, 'Projects', 'Rhythm_Trading_Portal', 'Leads');
  const jsonFile = path.join(leadsDir, 'readonly_invites.json');
  const csvFile = path.join(leadsDir, 'readonly_invites.csv');
  const authDbFile = path.join(DATA_PATH, 'MCNC_Auth.db');
  const launchDir = path.join(DATA_PATH, 'Launch');
  const launchLeadsFile = path.join(launchDir, 'leads_db.json');
  const kbQueriesFile = path.join(launchDir, 'kb_queries.json');

  function appendJsonRecord(filePath, entry) {
    if (!fs.existsSync(launchDir)) fs.mkdirSync(launchDir, { recursive: true });
    let arr = [];
    if (fs.existsSync(filePath)) {
      try { arr = JSON.parse(fs.readFileSync(filePath, 'utf8')); if (!Array.isArray(arr)) arr = []; } catch (_) { arr = []; }
    }
    arr.unshift(entry);
    fs.writeFileSync(filePath, JSON.stringify(arr, null, 2) + '\r\n', 'utf8');
  }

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

  function ensureLeadsStorage() {
    if (!fs.existsSync(leadsDir)) {
      fs.mkdirSync(leadsDir, { recursive: true });
    }
    if (!fs.existsSync(jsonFile)) {
      fs.writeFileSync(jsonFile, '[]\r\n', 'utf8');
    }
    if (!fs.existsSync(csvFile)) {
      fs.writeFileSync(csvFile, 'Timestamp,ID,Category,Name,Email,UseCase,Status,EmailSent\r\n', 'utf8');
    }
    try {
      const db = new DatabaseSync(authDbFile);
      try {
        db.exec(`
          CREATE TABLE IF NOT EXISTS Portal_Leads (
            Lead_ID TEXT PRIMARY KEY,
            Timestamp TEXT NOT NULL,
            Category TEXT NOT NULL DEFAULT 'MCNC_READONLY',
            Name TEXT NOT NULL,
            Email TEXT NOT NULL,
            Use_Case TEXT NOT NULL,
            Status TEXT NOT NULL,
            Email_Sent INTEGER NOT NULL DEFAULT 0
          );
        `);
      } finally {
        db.close();
      }
    } catch (dbErr) {
      console.error('[INVITE_CAPTURE] SQLite init warning:', dbErr.message);
    }
  }

  function csvEscape(val) {
    const str = String(val || '').replace(/\r?\n/g, ' ').trim();
    return `"${str.replace(/"/g, '""')}"`;
  }

  ensureLeadsStorage();

  app.post('/api/invites/request', async (req, res) => {
    try {
      const reqType = String(req.body?.type || '').trim().toUpperCase();
      const name = String(req.body?.name || '').trim();
      const email = String(req.body?.email || '').trim().toLowerCase();
      const source = String(req.body?.source || 'website').trim();
      const refSlug = String(req.body?.ref || req.body?.refSlug || '').trim();
      const question = String(req.body?.question || '').trim();
      const useCase = String(req.body?.useCase || req.body?.pack || '').trim() || 'MCNC 14-Station Walkthrough';

      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return res.status(400).json({ success: false, error: 'Please enter a valid email address.' });
      }

      // Handle Ask-Before-You-Join Q&A Knowledgebase submissions
      if (reqType === 'KB_QUESTION' && question) {
        const kbEntry = {
          id: `KB-${Date.now()}`,
          timestamp: new Date().toISOString(),
          email,
          question,
          source,
          draftReply: '',
          approvedReply: '',
          status: 'PENDING_APPROVAL'
        };
        appendJsonRecord(kbQueriesFile, kbEntry);
        console.log(`[INVITE_CAPTURE] Logged KB_QUESTION: ${email} | ID=${kbEntry.id}`);
        return res.json({
          success: true,
          queryId: kbEntry.id,
          message: 'Question logged! Our team will review and reply shortly.'
        });
      }

      ensureLeadsStorage();

      let list = [];
      try {
        list = JSON.parse(fs.readFileSync(jsonFile, 'utf8'));
        if (!Array.isArray(list)) list = [];
      } catch (e) {
        list = [];
      }

      const { category, status } = classifyLead(useCase);
      const existing = list.find((item) => item.email === email && (item.useCase || '') === useCase);
      if (existing) {
        return res.json({
          success: true,
          duplicate: true,
          message: 'Your request for this track is already queued. Check your inbox or email support@rhythmtradingco.com.'
        });
      }

      const record = {
        id: `LEAD-${Date.now()}`,
        timestamp: new Date().toISOString(),
        category,
        name: name || 'Prospective Operator',
        email,
        useCase,
        status,
        emailSent: false
      };

      const mailOutcome = await dispatchFunnelEmails(record);
      record.emailSent = Boolean(mailOutcome.prospectSent);

      list.unshift(record);
      fs.writeFileSync(jsonFile, JSON.stringify(list, null, 2) + '\r\n', 'utf8');

      appendJsonRecord(launchLeadsFile, {
        id: record.id,
        type: reqType || 'READ_ONLY',
        name: record.name,
        email: record.email,
        pack: record.useCase,
        source,
        status: 'PENDING_APPROVAL',
        timestamp: record.timestamp,
        lastActiveAt: null
      });

      const csvLine = [
        csvEscape(record.timestamp),
        csvEscape(record.id),
        csvEscape(record.category),
        csvEscape(record.name),
        csvEscape(record.email),
        csvEscape(record.useCase),
        csvEscape(record.status),
        csvEscape(record.emailSent ? 'YES' : 'NO')
      ].join(',') + '\r\n';
      fs.appendFileSync(csvFile, csvLine, 'utf8');

      try {
        const db = new DatabaseSync(authDbFile);
        try {
          db.prepare(`
            INSERT OR REPLACE INTO Portal_Leads
              (Lead_ID, Timestamp, Category, Name, Email, Use_Case, Status, Email_Sent)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
          `).run(
            record.id,
            record.timestamp,
            record.category,
            record.name,
            record.email,
            record.useCase,
            record.status,
            record.emailSent ? 1 : 0
          );
        } finally {
          db.close();
        }
      } catch (dbErr) {
        console.error('[INVITE_CAPTURE] SQLite insert warning:', dbErr.message);
      }

      console.log(`[INVITE_CAPTURE] Logged ${record.category}: ${record.email} (${record.name}) | EmailSent=${record.emailSent}`);
      if (refSlug && app.locals && app.locals.affiliateEngine) {
        try {
          const refRes = app.locals.affiliateEngine.recordReferral({
            refSlug,
            email: record.email,
            name: record.name,
            planStatus: record.category
          });
          console.log('[INVITE_CAPTURE] Affiliate attribution:', refRes);
        } catch (affErr) {
          console.error('[INVITE_CAPTURE] Affiliate attribution warning:', affErr.message);
        }
      }
      return res.json({
        success: true,
        leadId: record.id,
        category: record.category,
        emailDispatched: record.emailSent,
        message: record.emailSent
          ? 'Request received! Check your inbox now for your confirmation email from Rhythm Trading Co.'
          : 'Request received and logged! Mike will send your private access link shortly.'
      });
    } catch (err) {
      console.error('[INVITE_CAPTURE] Error:', err);
      return res.status(500).json({ success: false, error: 'Unable to log request right now.' });
    }
  });

  app.get('/api/invites/list', (req, res) => {
    if (!guardExecAdmin(req, res)) return;
    try {
      ensureLeadsStorage();
      const list = JSON.parse(fs.readFileSync(jsonFile, 'utf8'));
      return res.json({ success: true, count: list.length, invites: list });
    } catch (err) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });
};