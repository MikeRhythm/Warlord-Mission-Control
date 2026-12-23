'use strict';

const express = require('express');
const fs = require('fs');
const path = require('path');
const nodemailer = require('nodemailer');

const router = express.Router();

const ROOT_DIR = path.resolve(__dirname, '..');
const LEADS_DIR = path.join(ROOT_DIR, 'Data', 'Projects', 'Rhythm_Trading_Portal', 'Leads');
const LOG_JSON = path.join(LEADS_DIR, 'vip_outbound_invites.json');
const LOG_CSV = path.join(LEADS_DIR, 'vip_outbound_invites.csv');

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function csvEscape(val) {
  const s = String(val || '');
  return (s.includes(',') || s.includes('"') || s.includes('\n'))
    ? '"' + s.replace(/"/g, '""') + '"'
    : s;
}

function appendVipLog(entry) {
  fs.mkdirSync(LEADS_DIR, { recursive: true });
  let logs = [];
  if (fs.existsSync(LOG_JSON)) {
    try { logs = JSON.parse(fs.readFileSync(LOG_JSON, 'utf8')); } catch (_) { logs = []; }
  }
  logs.push(entry);
  fs.writeFileSync(LOG_JSON, JSON.stringify(logs, null, 2), 'utf8');

  if (!fs.existsSync(LOG_CSV)) {
    fs.writeFileSync(LOG_CSV, 'Timestamp,Name,Email,URL,Note,Status,MessageId\n', 'utf8');
  }
  const row = [
    entry.timestamp, entry.name, entry.email, entry.url, entry.note, entry.status, entry.messageId || ''
  ].map(csvEscape).join(',') + '\n';
  fs.appendFileSync(LOG_CSV, row, 'utf8');
}

function getTransporter() {
  const host = process.env.SMTP_RHYTHM_HOST || process.env.SMTP_ADMIN_HOST;
  const port = Number(process.env.SMTP_RHYTHM_PORT || process.env.SMTP_ADMIN_PORT || 465);
  const secureRaw = String(process.env.SMTP_RHYTHM_SECURE || process.env.SMTP_ADMIN_SECURE || '').toLowerCase();
  const secure = secureRaw ? (secureRaw === 'true' || secureRaw === '1') : (port === 465);
  const user = process.env.SMTP_RHYTHM_USER || process.env.SMTP_ADMIN_USER;
  const pass = process.env.SMTP_RHYTHM_PASS || process.env.SMTP_ADMIN_PASS;
  const from = process.env.SMTP_RHYTHM_FROM || process.env.SMTP_ADMIN_FROM || user;

  if (!host || !user || !pass) {
    throw new Error('SMTP_RHYTHM_* credentials not loaded in server environment.');
  }

  return {
    from,
    transporter: nodemailer.createTransport({ host, port, secure, auth: { user, pass } })
  };
}

router.post('/send-vip', async (req, res) => {
  try {
    const name = String((req.body && req.body.name) || '').trim();
    const email = String((req.body && req.body.email) || '').trim();
    const note = String((req.body && req.body.note) || '').trim();

    if (!name || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ success: false, error: 'Please enter a valid client name and email address.' });
    }

    const refSlug = encodeURIComponent(name.toLowerCase().replace(/[^a-z0-9]/g, '') || 'vip');
    const siteUrl = `https://rhythmtradingco.com/?src=vip_invite&ref=${refSlug}`;
    const mcncUrl = `https://rhythmtradingco.com/mcnc.html?src=vip_invite&ref=${refSlug}`;
    const subject = `Personal Preview Invite for ${name} — Rhythm Trading Co. & MCNC (Launch Dec 22)`;

    const textParts = [
      `Hi ${name},`,
      ''
    ];
    if (note) {
      textParts.push(note, '');
    }
    textParts.push(
      'I am opening up early preview access to Rhythm Trading Co. ahead of our official Founder Launch on Tuesday, December 22.',
      '',
      'HOW TO ACCESS THE SITE (NO LOGIN REQUIRED):',
      `1. Open https://rhythmtradingco.com/?src=vip_invite&ref=${refSlug}`,
      '2. Explore the full lineup: Rhythm Trading Platform, Forex Forecaster, Rhythm Options, Roxy Algo (Equalizer), and our 14-Station MCNC Dashboard.',
      '',
      'HOW TO REQUEST YOUR FREE READ-ONLY MCNC TRIAL:',
      `1. Click "Rhythm AI -> The MCNC Dashboard" in the top menu (or go directly to ${mcncUrl}).`,
      '2. Click "Claim Free Read-Only Access", enter your name and email, and hit Submit.',
      '3. No payment is required — your request is logged straight to my desk and we will send your preview details right away.',
      '',
      'EARLY BIRD / FOUNDER LAUNCH:',
      'Official launch is Tuesday, December 22, with Early Bird / Founder discounts open through December 31. Fresh walkthrough videos and live updates are rolling out all week.',
      '',
      'If you have any questions, just hit reply directly to this email.',
      '',
      'Cheers,',
      'Mike',
      'Rhythm Trading Co.'
    );

    const noteHtml = note
      ? `<div style="margin:0 0 18px;padding:13px 16px;background:#161b29;border-left:3px solid #f5c542;border-radius:4px;color:#f8fafc;font-size:15px;">${escapeHtml(note)}</div>`
      : '';

    const html = `<!doctype html>
<html>
<body style="margin:0;padding:24px;background:#0a0c12;font-family:Segoe UI,Arial,sans-serif;color:#e2e8f0;line-height:1.6;">
  <div style="max-width:620px;margin:0 auto;background:#111521;border:1px solid #293042;border-top:3px solid #f5c542;border-radius:8px;padding:28px;">
    <div style="font-size:11px;letter-spacing:1.4px;color:#f5c542;text-transform:uppercase;margin-bottom:6px;">Rhythm Trading Co. // Personal Preview Invite</div>
    <h2 style="margin:0 0 16px;color:#ffffff;font-size:21px;font-weight:600;">Hi ${escapeHtml(name)},</h2>
    ${noteHtml}
    <p style="margin:0 0 16px;color:#cbd5e1;">I&rsquo;m opening up early preview access to <strong style="color:#ffffff;">rhythmtradingco.com</strong> ahead of our official <strong style="color:#f5c542;">Founder Launch on Tuesday, December 22</strong>.</p>

    <div style="margin:18px 0;padding:16px;background:#0d1018;border:1px solid rgba(245,197,66,0.28);border-radius:6px;">
      <div style="color:#f5c542;font-size:12px;font-weight:700;letter-spacing:1px;text-transform:uppercase;margin-bottom:8px;">How to Access &amp; Request Your Free Read-Only Trial</div>
      <ol style="margin:0;padding-left:20px;color:#cbd5e1;font-size:14px;">
        <li style="margin-bottom:6px;"><strong style="color:#ffffff;">Visit the website (no login needed):</strong> Open <a href="${siteUrl}" style="color:#f5c542;">rhythmtradingco.com</a> and click through the platform previews and full-resolution screenshots.</li>
        <li style="margin-bottom:6px;"><strong style="color:#ffffff;">Open the MCNC Dashboard page:</strong> Select <em>Rhythm AI &rarr; The MCNC Dashboard</em> in the top bar (or use the direct button below).</li>
        <li style="margin-bottom:0;"><strong style="color:#ffffff;">Claim Free Read-Only Access:</strong> Click the request button, enter your name and email, and submit. No payment required &mdash; we&rsquo;ll queue your read-only preview immediately.</li>
      </ol>
    </div>

    <div style="margin:22px 0;">
      <a href="${siteUrl}" style="display:inline-block;background:#f5c542;color:#0a0c12;text-decoration:none;font-weight:700;padding:12px 22px;border-radius:6px;font-size:14px;margin-right:10px;">Open rhythmtradingco.com &rarr;</a>
      <a href="${mcncUrl}" style="display:inline-block;background:#1a2030;color:#f5c542;border:1px solid #f5c542;text-decoration:none;font-weight:600;padding:11px 18px;border-radius:6px;font-size:14px;">Request MCNC Trial</a>
    </div>

    <p style="margin:0 0 12px;color:#cbd5e1;font-size:14px;"><strong>What&rsquo;s inside:</strong> Rhythm Trading Platform, Forex Forecaster, Rhythm Options, Roxy Algo (Equalizer), and the 14-station MCNC AI Command Dashboard.</p>
    <p style="margin:0 0 18px;color:#cbd5e1;font-size:14px;"><strong style="color:#f5c542;">Early Bird / Founder discounts</strong> run from <strong>December 22 through December 31</strong>, with fresh walkthrough videos dropping throughout the week. Just reply directly to this email if you have any questions.</p>
    <p style="margin:0;color:#94a3b8;font-size:14px;">Cheers,<br><strong style="color:#ffffff;">Mike</strong><br>Rhythm Trading Co.</p>
  </div>
</body>
</html>`;

    const { from, transporter } = getTransporter();
    const info = await transporter.sendMail({
      from,
      to: email,
      subject,
      text: textParts.join('\n'),
      html
    });

    let logWarning = '';
    try {
      appendVipLog({
        timestamp: new Date().toISOString(),
        name,
        email,
        url: siteUrl,
        note,
        status: 'SENT',
        messageId: info.messageId || ''
      });
    } catch (logErr) {
      logWarning = ' (sent, log skipped: ' + logErr.code + ')';
      console.warn('[VIP_INVITE_LOG_WARN]', logErr.message);
    }

    return res.json({ success: true, message: `Invite sent to ${name} (${email})${logWarning}`, messageId: info.messageId || '' });
  } catch (err) {
    console.error('[VIP_INVITE_ERROR]', err);
    return res.status(500).json({ success: false, error: err.message || 'Failed to send invite email.' });
  }
});

module.exports = router;