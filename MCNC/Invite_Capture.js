// ============================================================================
// WARLORD WASP // MCNC BACKEND // READ-ONLY INVITE & LEAD CAPTURE MODULE
// ============================================================================
const fs = require('fs');
const path = require('path');

module.exports = function registerInviteCapture(app, DATA_PATH) {
  const leadsDir = path.join(DATA_PATH, 'Projects', 'Rhythm_Trading_Portal', 'Leads');
  const jsonFile = path.join(leadsDir, 'readonly_invites.json');
  const csvFile = path.join(leadsDir, 'readonly_invites.csv');

  function ensureLeadsStorage() {
    if (!fs.existsSync(leadsDir)) {
      fs.mkdirSync(leadsDir, { recursive: true });
    }
    if (!fs.existsSync(jsonFile)) {
      fs.writeFileSync(jsonFile, '[]\r\n', 'utf8');
    }
    if (!fs.existsSync(csvFile)) {
      fs.writeFileSync(csvFile, 'Timestamp,Name,Email,UseCase,Status\r\n', 'utf8');
    }
  }

  function csvEscape(val) {
    const str = String(val || '').replace(/\r?\n/g, ' ').trim();
    return `"${str.replace(/"/g, '""')}"`;
  }

  app.post('/api/invites/request', (req, res) => {
    try {
      const name = String(req.body?.name || '').trim();
      const email = String(req.body?.email || '').trim().toLowerCase();
      const useCase = String(req.body?.useCase || '').trim();

      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return res.status(400).json({ success: false, error: 'Please enter a valid email address.' });
      }

      ensureLeadsStorage();

      let list = [];
      try {
        list = JSON.parse(fs.readFileSync(jsonFile, 'utf8'));
        if (!Array.isArray(list)) list = [];
      } catch (e) {
        list = [];
      }

      const existing = list.find((item) => item.email === email);
      if (existing) {
        return res.json({
          success: true,
          duplicate: true,
          message: 'Your read-only invite request is already queued. Mike will send your access link shortly.'
        });
      }

      const record = {
        id: `INV-${Date.now()}`,
        timestamp: new Date().toISOString(),
        name: name || 'Prospective Operator',
        email,
        useCase: useCase || 'MCNC 14-Station Walkthrough',
        status: 'PENDING_READONLY_INVITE'
      };

      list.unshift(record);
      fs.writeFileSync(jsonFile, JSON.stringify(list, null, 2) + '\r\n', 'utf8');

      const csvLine = [
        csvEscape(record.timestamp),
        csvEscape(record.name),
        csvEscape(record.email),
        csvEscape(record.useCase),
        csvEscape(record.status)
      ].join(',') + '\r\n';
      fs.appendFileSync(csvFile, csvLine, 'utf8');

      console.log(`[INVITE_CAPTURE] Queued read-only invite request: ${record.email} (${record.name})`);
      return res.json({
        success: true,
        message: 'Read-only invite request received! Check your inbox shortly for your private MCNC access link.'
      });
    } catch (err) {
      console.error('[INVITE_CAPTURE] Error:', err);
      return res.status(500).json({ success: false, error: 'Unable to log invite request right now.' });
    }
  });

  app.get('/api/invites/list', (req, res) => {
    try {
      ensureLeadsStorage();
      const list = JSON.parse(fs.readFileSync(jsonFile, 'utf8'));
      return res.json({ success: true, count: list.length, invites: list });
    } catch (err) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });
};