'use strict';

const fs = require('fs');
const path = require('path');

let nodemailer;
try {
  nodemailer = require('nodemailer');
} catch (err) {
  console.error('ERROR: nodemailer is not installed in MCNC/node_modules. Run: npm install nodemailer');
  process.exit(1);
}

const ROOT_DIR = path.resolve(__dirname, '..');
const ENV_PATH = path.join(ROOT_DIR, '.env');
const LEADS_DIR = path.join(ROOT_DIR, 'Data', 'Projects', 'Rhythm_Trading_Portal', 'Leads');
const LOG_JSON = path.join(LEADS_DIR, 'vip_outbound_invites.json');
const LOG_CSV = path.join(LEADS_DIR, 'vip_outbound_invites.csv');

function loadEnv(filePath) {
  const env = {};
  if (!fs.existsSync(filePath)) return env;
  const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);
  for (const raw of lines) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIdx = line.indexOf('=');
    if (eqIdx === -1) continue;
    const key = line.slice(0, eqIdx).trim();
    let val = line.slice(eqIdx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    env[key] = val;
  }
  return env;
}

function parseArgs(argv) {
  const args = { profile: 'RHYTHM', page: 'home', dryRun: false, force: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--to') args.to = argv[++i];
    else if (a === '--name') args.name = argv[++i];
    else if (a === '--note') args.note = argv[++i];
    else if (a === '--page') args.page = (argv[++i] || 'home').toLowerCase();
    else if (a === '--profile') args.profile = (argv[++i] || 'RHYTHM').toUpperCase();
    else if (a === '--csv') args.csv = argv[++i];
    else if (a === '--subject') args.subject = argv[++i];
    else if (a === '--dry-run') args.dryRun = true;
    else if (a === '--force') args.force = true;
  }
  return args;
}

function parseCsvLine(line) {
  const cols = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cur += ch;
      }
    } else {
      if (ch === '"') inQuotes = true;
      else if (ch === ',') {
        cols.push(cur.trim());
        cur = '';
      } else {
        cur += ch;
      }
    }
  }
  cols.push(cur.trim());
  return cols;
}

function readBatchCsv(csvPath) {
  const fullPath = path.isAbsolute(csvPath) ? csvPath : path.join(ROOT_DIR, csvPath);
  if (!fs.existsSync(fullPath)) {
    throw new Error('CSV file not found: ' + fullPath);
  }
  const lines = fs.readFileSync(fullPath, 'utf8').split(/\r?\n/).filter(l => l.trim().length > 0);
  if (lines.length < 2) return [];
  const headers = parseCsvLine(lines[0]).map(h => h.toLowerCase());
  const rows = [];
  for (let i = 1; i < lines.length; i++) {
    const vals = parseCsvLine(lines[i]);
    const obj = {};
    headers.forEach((h, idx) => { obj[h] = (vals[idx] || '').trim(); });
    if (obj.email && obj.email.includes('@')) {
      rows.push({
        name: obj.name || 'there',
        email: obj.email,
        note: obj.note || '',
        page: (obj.page || 'home').toLowerCase()
      });
    }
  }
  return rows;
}

function getTargetUrl(pageKey, firstName) {
  const map = {
    home: 'https://rhythmtradingco.com/',
    mcnc: 'https://rhythmtradingco.com/mcnc.html',
    platform: 'https://rhythmtradingco.com/Rhythm_Trading_Platform.html',
    options: 'https://rhythmtradingco.com/Rhythm_Options.html',
    roxy: 'https://rhythmtradingco.com/Roxy_Algo.html',
    forecaster: 'https://rhythmtradingco.com/Forex_Forecaster.html'
  };
  const base = map[pageKey] || map.home;
  const ref = encodeURIComponent((firstName || 'vip').toLowerCase().replace(/[^a-z0-9]/g, ''));
  return `${base}?src=vip_invite&ref=${ref}`;
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildInviteEmail(recipient, customSubject) {
  const firstName = (recipient.name || 'there').trim();
  const note = (recipient.note || '').trim();
  const url = getTargetUrl(recipient.page, firstName);
  const subject = customSubject || `Early Preview for ${firstName}: Rhythm Trading Co. & MCNC (Founder Launch Dec 22)`;

  const textLines = [
    `Hi ${firstName},`,
    ''
  ];
  if (note) {
    textLines.push(note, '');
  }
  textLines.push(
    'I am opening up an early preview of Rhythm Trading Co. ahead of our official Founder Launch on Tuesday, December 22.',
    '',
    'Here is what you can explore right now:',
    '- Rhythm Trading Platform: All-in-one manual, auto, and scalping trade management workspace',
    '- Forex Forecaster: Trade tracking, lot-size/risk calculator, and goal dashboard',
    '- Rhythm Options: Totally automated options trading system',
    '- Roxy Algo (Equalizer): Independent trade-balancing algorithm',
    '- MCNC (Mission Control Nerve Center): 14-station AI command dashboard (free read-only preview open now)',
    '',
    `Take a look here: ${url}`,
    '',
    'We are rolling out fresh walkthrough videos and live updates throughout the week, and Early Bird / Founder discounts run from December 22 through December 31.',
    '',
    'If you want free read-only access to test-drive MCNC before launch, just request it on the MCNC page or reply directly to this email.',
    '',
    'Cheers,',
    'Mike',
    'Rhythm Trading Co.'
  );

  const noteHtml = note
    ? `<p style="margin:0 0 16px;padding:12px 14px;background:#141824;border-left:3px solid #f5c542;color:#f8fafc;border-radius:4px;">${escapeHtml(note)}</p>`
    : '';

  const html = `<!doctype html>
<html>
<body style="margin:0;padding:24px;background:#0b0d12;font-family:Segoe UI,Arial,sans-serif;color:#e2e8f0;line-height:1.6;">
  <div style="max-width:620px;margin:0 auto;background:#111520;border:1px solid #2b2f3d;border-top:3px solid #f5c542;border-radius:8px;padding:28px;">
    <div style="font-size:12px;letter-spacing:1.2px;color:#f5c542;text-transform:uppercase;margin-bottom:6px;">Rhythm Trading Co. // VIP Early Preview</div>
    <h2 style="margin:0 0 18px;color:#ffffff;font-size:21px;font-weight:600;">Hi ${escapeHtml(firstName)},</h2>
    ${noteHtml}
    <p style="margin:0 0 16px;color:#cbd5e1;">I&rsquo;m opening up an early preview of <strong style="color:#ffffff;">rhythmtradingco.com</strong> ahead of our official <strong style="color:#f5c542;">Founder Launch on Tuesday, December 22</strong>.</p>
    <p style="margin:0 0 10px;color:#cbd5e1;">You can explore the core lineup right now:</p>
    <ul style="margin:0 0 20px;padding-left:20px;color:#cbd5e1;">
      <li style="margin-bottom:6px;"><strong style="color:#ffffff;">Rhythm Trading Platform</strong> &mdash; all-in-one manual, auto, and scalping workspace</li>
      <li style="margin-bottom:6px;"><strong style="color:#ffffff;">Forex Forecaster</strong> &mdash; trade tracking, lot-size/risk calculator, and goal dashboard</li>
      <li style="margin-bottom:6px;"><strong style="color:#ffffff;">Rhythm Options</strong> &mdash; totally automated options trading system</li>
      <li style="margin-bottom:6px;"><strong style="color:#ffffff;">Roxy Algo (Equalizer)</strong> &mdash; independent trade-balancing algorithm</li>
      <li style="margin-bottom:6px;"><strong style="color:#ffffff;">MCNC (Mission Control Nerve Center)</strong> &mdash; 14-station AI command dashboard (free read-only preview open now)</li>
    </ul>
    <div style="margin:24px 0;">
      <a href="${url}" style="display:inline-block;background:#f5c542;color:#0b0d12;text-decoration:none;font-weight:700;padding:12px 24px;border-radius:6px;font-size:15px;">Open Early Preview &rarr;</a>
    </div>
    <p style="margin:0 0 14px;color:#cbd5e1;font-size:14px;">We&rsquo;ll be dropping fresh screen-capture walkthroughs and live updates across the week, and <strong style="color:#f5c542;">Early Bird / Founder discounts</strong> run from <strong>December 22 through December 31</strong>.</p>
    <p style="margin:0 0 20px;color:#cbd5e1;font-size:14px;">If you want free read-only access to check out MCNC before launch, just request it on the MCNC page or reply directly to this email.</p>
    <p style="margin:0;color:#94a3b8;font-size:14px;">Cheers,<br><strong style="color:#ffffff;">Mike</strong><br>Rhythm Trading Co.</p>
  </div>
</body>
</html>`;

  return { subject, text: textLines.join('\n'), html, url };
}

function loadLog() {
  if (!fs.existsSync(LOG_JSON)) return [];
  try {
    return JSON.parse(fs.readFileSync(LOG_JSON, 'utf8'));
  } catch (_) {
    return [];
  }
}

function csvEscape(val) {
  const s = String(val || '');
  return (s.includes(',') || s.includes('"') || s.includes('\n')) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

function appendLog(entry) {
  fs.mkdirSync(LEADS_DIR, { recursive: true });
  const logs = loadLog();
  logs.push(entry);
  fs.writeFileSync(LOG_JSON, JSON.stringify(logs, null, 2), 'utf8');

  const header = 'Timestamp,Name,Email,Profile,Page,Source,URL,Note,Status,MessageId\n';
  if (!fs.existsSync(LOG_CSV)) {
    fs.writeFileSync(LOG_CSV, header, 'utf8');
  }
  const row = [
    entry.timestamp, entry.name, entry.email, entry.profile, entry.page,
    entry.source, entry.url, entry.note, entry.status, entry.messageId || ''
  ].map(csvEscape).join(',') + '\n';
  fs.appendFileSync(LOG_CSV, row, 'utf8');
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const env = loadEnv(ENV_PATH);
  const p = args.profile;

  const host = env[`SMTP_${p}_HOST`];
  const port = Number(env[`SMTP_${p}_PORT`] || 465);
  const secureRaw = String(env[`SMTP_${p}_SECURE`] || '').toLowerCase();
  const secure = secureRaw ? (secureRaw === 'true' || secureRaw === '1') : (port === 465);
  const user = env[`SMTP_${p}_USER`];
  const pass = env[`SMTP_${p}_PASS`];
  const from = env[`SMTP_${p}_FROM`] || user;

  let recipients = [];
  if (args.csv) {
    recipients = readBatchCsv(args.csv);
  } else if (args.to) {
    recipients = [{ name: args.name || 'there', email: args.to, note: args.note || '', page: args.page || 'home' }];
  } else {
    console.error('Usage: node scripts/vip_invite_sender.cjs --to "email@domain.com" --name "Name" [--note "Personal line"] [--dry-run]');
    process.exit(1);
  }

  if (!recipients.length) {
    console.log('No valid recipients found.');
    return;
  }

  const existingLogs = loadLog();
  const sentSet = new Set(existingLogs.filter(x => x.status === 'SENT').map(x => String(x.email).toLowerCase()));

  let transporter = null;
  if (!args.dryRun) {
    if (!host || !user || !pass) {
      console.error(`ERROR: Missing SMTP_${p}_HOST/USER/PASS in ${ENV_PATH}`);
      process.exit(1);
    }
    transporter = nodemailer.createTransport({
      host,
      port,
      secure,
      auth: { user, pass }
    });
  }

  for (let i = 0; i < recipients.length; i++) {
    const r = recipients[i];
    const emailKey = r.email.toLowerCase();

    if (!args.force && sentSet.has(emailKey)) {
      console.log(`SKIPPED (already invited): ${r.name} <${r.email}> (use -Force to resend)`);
      continue;
    }

    const built = buildInviteEmail(r, args.subject);

    if (args.dryRun) {
      console.log('------------------------------------------------------------');
      console.log(`[DRY RUN] From:    ${from || '(SMTP_' + p + '_FROM)'}`);
      console.log(`[DRY RUN] To:      ${r.name} <${r.email}>`);
      console.log(`[DRY RUN] Subject: ${built.subject}`);
      console.log(`[DRY RUN] URL:     ${built.url}`);
      console.log('--- BODY ---');
      console.log(built.text);
      continue;
    }

    try {
      const info = await transporter.sendMail({
        from,
        to: r.email,
        subject: built.subject,
        text: built.text,
        html: built.html
      });
      console.log(`SENT -> ${r.name} <${r.email}> | ID: ${info.messageId}`);
      appendLog({
        timestamp: new Date().toISOString(),
        name: r.name,
        email: r.email,
        profile: p,
        page: r.page,
        source: 'vip_invite',
        url: built.url,
        note: r.note,
        status: 'SENT',
        messageId: info.messageId
      });
      sentSet.add(emailKey);
    } catch (err) {
      console.error(`FAILED -> ${r.name} <${r.email}> | ${err.message}`);
      appendLog({
        timestamp: new Date().toISOString(),
        name: r.name,
        email: r.email,
        profile: p,
        page: r.page,
        source: 'vip_invite',
        url: built.url,
        note: r.note,
        status: 'FAILED: ' + err.message,
        messageId: ''
      });
    }

    if (i < recipients.length - 1) {
      await sleep(2500);
    }
  }
}

main().catch(err => {
  console.error('FATAL:', err.message);
  process.exit(1);
});