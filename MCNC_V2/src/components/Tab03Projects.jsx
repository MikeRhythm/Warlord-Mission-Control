// ============================================================================
// WARLORD WASP // MCNC FRONTEND // TAB 03: PROJECTS + EXECUTIVE COMMS TRIAGE
// ============================================================================

import React, { useState, useEffect } from 'react';
import NewProjectModal from './NewProjectModal';
import NewCronModal from './NewCronModal';

const PIPELINE_API_BASE = 'http://localhost:8082/api';

const PROJECT_BUCKETS = [
  'ALL_BUCKETS',
  'RHYTHM_TRADING',
  'CHIEF_MYDOTY_FUND',
  'MCNC_ONBOARDING',
  'INFRA_BASE_NODES',
  'PERSONAL_EXEC'
];

const ARCHETYPES = [
  {
    id: 'COMMERCE',
    label: 'DIGITAL COMMERCE // INFO-PRODUCT',
    desc: 'Ebooks, digital goods, 1-page landing funnels, SEO & Leads.',
    icon: '🛒',
    dirs: ['01_PRD', '02_LANDING_PAGE', '03_SEO_METADATA', '04_EMAIL_SEQUENCES', '05_PAYMENT_PORTALS', 'Web_And_Social', 'Assets_And_Artwork', 'Leads'],
    prd: `# DIGITAL COMMERCE PRD\n\n## 1. Funnel Architecture\n- 1-page landing sales copy\n- Lead-gen capture hook\n- SEO metadata pack\n\n## 2. Email Sourcing & Sequences\n- Welcome, Pitch, Abandoned Cart\n\n## 3. Payment Portals\n- Stripe / Crypto / Fast-checkout`
  },
  {
    id: 'PHILANTHROPY',
    label: 'PHILANTHROPIC TRUST',
    desc: 'The Chief Madothi Model: Transparency, human-centric, zero-fee direct.',
    icon: '🌍',
    dirs: ['01_PRD', '02_GOVERNANCE', '03_DONATION_LEDGER', '04_DISBURSEMENT_REPORTS', '05_TRANSPARENCY_DOCS', 'Web_And_Social', 'Responses_And_Donations'],
    prd: `# PHILANTHROPIC TRUST PRD\n\n## 1. Transparency Ledger\n- Live donation tracking\n- Impact matrix (Human-centric)\n\n## 2. Disbursements\n- Zero-fee direct funding protocols\n- Direct nutrition & school fee routing`
  },
  {
    id: 'HIGHRISK',
    label: 'HIGH-RISK VENTURE',
    desc: 'Peptides & Research: Age-gated, Decoupled Funnels, RUO.',
    icon: '☣️',
    dirs: ['01_PRD', '02_COMPLIANCE_LEGAL', '03_AGE_GATE_MODALS', '04_LAB_COA_REPORTS', '05_HIGH_RISK_MERCHANT', 'Web_And_Social', 'Assets_And_Artwork'],
    prd: `# HIGH-RISK VENTURE PRD\n\n## 1. Decoupled Funnel\n- Educational Hub vs Commercial Storefront\n- Age-verification & RUO enforcement\n\n## 2. Compliance\n- CoA lookup frames\n- High-risk payment routing`
  },
  {
    id: 'QUANT',
    label: 'QUANT ALGORITHMIC',
    desc: 'Rhythm Trading: MQL5, Python, automated execution scripts.',
    icon: '📈',
    dirs: ['01_PRD', '02_STRATEGY_SCHEMAS', '03_BACKTEST_DATA', '04_MQL_SCRIPTS', '05_RISK_PARAMS', 'Source_Artifacts', 'Tick_Data'],
    prd: `# QUANT ALGORITHMIC PRD\n\n## 1. Strategy Specs\n- Entry/Exit triggers\n- Tick & Candle data intake pipes\n\n## 2. Risk Management\n- Max drawdown limits\n- Exposure thresholds\n\n## 3. Execution Bridge\n- MQL5 / Python bridge boilerplate`
  },
  {
    id: 'BLANK',
    label: 'CUSTOM / MANUAL',
    desc: 'Open the standard MCNC project intake form for manual configuration.',
    icon: '⚙️',
    dirs: [],
    prd: ''
  }
];

function GoldenrodHelp({ text }) {
  return (
    <span
      title={text}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: '15px',
        height: '15px',
        borderRadius: '50%',
        border: '1px solid #ffb800',
        backgroundColor: 'rgba(255, 184, 0, 0.14)',
        color: '#ffb800',
        fontSize: '10px',
        fontWeight: 'bold',
        cursor: 'help',
        marginLeft: '6px',
        verticalAlign: 'middle'
      }}
    >
      ?
    </span>
  );
}

export default function Tab03Projects({ onNavigateToWarRoom }) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [showArchetypeModal, setShowArchetypeModal] = useState(false);
  const [archeprojectName, setArcheprojectName] = useState('');
  const [selectedArchetypeId, setSelectedArchetypeId] = useState('COMMERCE');

  const [cronModalTarget, setCronModalTarget] = useState(null);
  const [filter, setFilter] = useState('ALL');
  const [activeView, setActiveView] = useState('PROJECTS'); // 'PROJECTS' | 'COMMS'
  const [selectedProjectId, setSelectedProjectId] = useState(null);
  const [expandedPillarProjectId, setExpandedPillarProjectId] = useState(null);
  const [serverOnline, setServerOnline] = useState(false);
  const [projects, setProjects] = useState([]);

  // Comms Triage State
  const [commsMessages, setCommsMessages] = useState([]);
  const [junkPurgedCount, setJunkPurgedCount] = useState(0);
  const [commsBucketFilter, setCommsBucketFilter] = useState('ALL_BUCKETS');
  const [commsCategoryFilter, setCommsCategoryFilter] = useState('ALL');
  const [draftEdits, setDraftEdits] = useState({});
  const [syncingComms, setSyncingComms] = useState(false);
  const [sendingMsgId, setSendingMsgId] = useState(null);
  const [commsBanner, setCommsBanner] = useState('');

  const fetchDiskProjects = async () => {
    try {
      const res = await fetch(`${PIPELINE_API_BASE}/projects`);
      const data = await res.json();
      if (data.success && Array.isArray(data.projects)) {
        setServerOnline(true);
        setProjects(data.projects);
      }
    } catch (err) {
      setServerOnline(false);
    }
  };

  const fetchCommsInbox = async () => {
    try {
      const res = await fetch(`${PIPELINE_API_BASE}/comms/inbox`);
      const data = await res.json();
      if (data.success) {
        setCommsMessages(Array.isArray(data.messages) ? data.messages : []);
        setJunkPurgedCount(Number(data.junkPurgedCount || 0));
      }
    } catch (err) {
      // Silent retry on next poll
    }
  };

  useEffect(() => {
    fetchDiskProjects();
    fetchCommsInbox();
    const interval = setInterval(() => {
      fetchDiskProjects();
      fetchCommsInbox();
    }, 5000);
    return () => clearInterval(interval);
  }, []);

  const handleManualCommsSync = async () => {
    setSyncingComms(true);
    setCommsBanner('');
    try {
      const res = await fetch(`${PIPELINE_API_BASE}/comms/sync`, { method: 'POST' });
      const data = await res.json();
      if (data.success) {
        setCommsBanner(
          `IMAP SYNC COMPLETE // +${data.ingested || 0} NEW | +${data.junkCount || 0} JUNK KICKED ASIDE` +
          (data.errors && data.errors.length ? ` | WARN: ${data.errors.join('; ')}` : '')
        );
        await fetchCommsInbox();
      } else {
        setCommsBanner(`SYNC ERROR: ${data.error || 'Unknown error'}`);
      }
    } catch (err) {
      setCommsBanner(`SYNC FAILED: ${err.message}`);
    } finally {
      setSyncingComms(false);
    }
  };

  const handleReassignCommsBucket = async (msgId, assignedProject) => {
    try {
      await fetch(`${PIPELINE_API_BASE}/comms/update`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ msgId, assignedProject })
      });
      setCommsMessages((prev) =>
        prev.map((m) => (m.Msg_ID === msgId ? { ...m, Assigned_Project: assignedProject } : m))
      );
    } catch (err) {
      console.error('[!] Failed to reassign comms project:', err);
    }
  };

  const handleMarkCommsJunk = async (msgId) => {
    try {
      await fetch(`${PIPELINE_API_BASE}/comms/update`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ msgId, category: 'JUNK', status: 'JUNK_AUTO' })
      });
      setCommsMessages((prev) => prev.filter((m) => m.Msg_ID !== msgId));
      setJunkPurgedCount((c) => c + 1);
    } catch (err) {
      console.error('[!] Failed to mark message as junk:', err);
    }
  };

  const handleDismissComms = async (msgId) => {
    try {
      await fetch(`${PIPELINE_API_BASE}/comms/update`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ msgId, status: 'DISMISSED' })
      });
      setCommsMessages((prev) => prev.filter((m) => m.Msg_ID !== msgId));
    } catch (err) {
      console.error('[!] Failed to dismiss message:', err);
    }
  };

  const handleApproveAndSendReply = async (msg) => {
    const replyText = (draftEdits[msg.Msg_ID] !== undefined ? draftEdits[msg.Msg_ID] : msg.Draft_Reply || '').trim();
    if (!replyText) {
      alert('Reply text cannot be empty.');
      return;
    }
    setSendingMsgId(msg.Msg_ID);
    setCommsBanner('');
    try {
      const res = await fetch(`${PIPELINE_API_BASE}/comms/reply`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ msgId: msg.Msg_ID, replyText })
      });
      const data = await res.json();
      if (data.success) {
        setCommsMessages((prev) =>
          prev.map((m) => (m.Msg_ID === msg.Msg_ID ? { ...m, Status: 'REPLIED', Draft_Reply: replyText } : m))
        );
        setCommsBanner(`DISPATCHED REPLY TO ${data.sentTo} VIA ${msg.Mailbox}`);
      } else {
        setCommsBanner(`SEND FAILED: ${data.error || 'Unknown SMTP error'}`);
      }
    } catch (err) {
      setCommsBanner(`SEND FAILED: ${err.message}`);
    } finally {
      setSendingMsgId(null);
    }
  };

  const updateProjectLocally = (updatedProject) => {
    setProjects(prev => prev.map(p => p.id === updatedProject.id ? updatedProject : p));
  };

  const handleToggleArchive = async (id, e) => {
    e.stopPropagation();
    const target = projects.find(p => p.id === id);
    if (!target) return;

    const confirmArchive = window.confirm(`ARCHIVE TO OBSIDIAN: Move [${target.name}] to Obsidian Vault Archive and purge active tab ledgers?`);
    if (!confirmArchive) return;

    try {
      await fetch(`${PIPELINE_API_BASE}/projects/archive-obsidian`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectName: target.name })
      });

      try {
        const stored = JSON.parse(localStorage.getItem('MCNC_PROJECT_LIST') || '[]');
        localStorage.setItem('MCNC_PROJECT_LIST', JSON.stringify(stored.filter(p => p !== target.name)));
      } catch (err) {}

      window.dispatchEvent(new CustomEvent('mcnc-project-purged', { detail: { projectName: target.name } }));
      window.dispatchEvent(new CustomEvent('MCNC_REVERT_CHAT'));

      setProjects(prev => prev.filter(p => p.id !== id));
      if (selectedProjectId === id) setSelectedProjectId(null);
      fetchDiskProjects();
    } catch (err) {
      console.error('[!] Failed to archive project:', err);
    }
  };

  const handlePermanentDelete = async (id, name, e) => {
    e.stopPropagation();
    const confirmDelete = window.confirm(`NUCLEAR PURGE: Obliterate [${name}] from disk, active ledgers, chats, and all tabs?`);
    if (!confirmDelete) return;

    try {
      await fetch(`${PIPELINE_API_BASE}/projects/purge`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectName: name })
      });

      try {
        const stored = JSON.parse(localStorage.getItem('MCNC_PROJECT_LIST') || '[]');
        localStorage.setItem('MCNC_PROJECT_LIST', JSON.stringify(stored.filter(p => p !== name)));
      } catch (err) {}

      window.dispatchEvent(new CustomEvent('mcnc-project-purged', { detail: { projectName: name } }));
      window.dispatchEvent(new CustomEvent('MCNC_REVERT_CHAT'));

      setProjects(prev => prev.filter((p) => p.id !== id));
      if (selectedProjectId === id) setSelectedProjectId(null);
      if (expandedPillarProjectId === id) setExpandedPillarProjectId(null);
      fetchDiskProjects();
    } catch (err) {
      console.error('[!] Failed to purge project:', err);
    }
  };

  const handleSaveProject = async (formData) => {
    const rawName = formData.name || `PROJECT_${Date.now()}`;
    const cleanId = rawName.trim().replace(/[^a-zA-Z0-9_\- ]/g, '_');

    const dynamicDirs = formData.required_directories && Array.isArray(formData.required_directories)
      ? formData.required_directories
      : ['Leads', 'Responses_And_Donations', 'Assets_And_Artwork', 'Web_And_Social', 'Source_Artifacts'];

    try {
      await fetch(`${PIPELINE_API_BASE}/projects/create`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectName: cleanId,
          subdirectories: dynamicDirs,
          prdPayload: formData
        })
      });

      window.dispatchEvent(new CustomEvent('mcnc-project-created', { detail: { projectName: rawName } }));
      window.dispatchEvent(new CustomEvent('MCNC_REVERT_CHAT'));

      try {
        const stored = JSON.parse(localStorage.getItem('MCNC_PROJECT_LIST') || '[]');
        if (!stored.includes(rawName)) {
          stored.push(rawName);
          localStorage.setItem('MCNC_PROJECT_LIST', JSON.stringify(stored));
        }
      } catch (e) {}
    } catch (err) {
      console.error('[!] Failed to provision project on disk:', err);
    }

    setIsModalOpen(false);
    setShowArchetypeModal(false);
    fetchDiskProjects();
  };

  const handleDeployArchetype = () => {
    const targetArch = ARCHETYPES.find(a => a.id === selectedArchetypeId);
    if (targetArch.id === 'BLANK') {
      setShowArchetypeModal(false);
      setIsModalOpen(true);
      return;
    }

    if (!archeprojectName.trim()) {
      alert('Please enter a Venture Codename.');
      return;
    }

    const formData = {
      name: archeprojectName,
      required_directories: targetArch.dirs,
      prdContent: targetArch.prd
    };

    handleSaveProject(formData);
    setArcheprojectName('');
  };

  const handlePushToWarRoom = (formData, warRoomPayload) => {
    handleSaveProject(formData);
    if (onNavigateToWarRoom) {
      onNavigateToWarRoom(warRoomPayload);
    }
  };

  const handleSaveCronJob = (cronData) => {
    const target = projects.find(p => p.id === cronModalTarget.id);
    if (target) {
      updateProjectLocally({ ...target, cronJobs: [...(target.cronJobs || []), cronData] });
    }
    setCronModalTarget(null);
  };

  const handleToggleCronStatus = (projectId, cronId) => {
    const target = projects.find(p => p.id === projectId);
    if (target) {
      updateProjectLocally({
        ...target,
        cronJobs: (target.cronJobs || []).map(c =>
          c.id === cronId ? { ...c, status: c.status === 'RUNNING' ? 'PAUSED' : 'RUNNING' } : c
        )
      });
    }
  };

  const handleDeleteCron = (projectId, cronId) => {
    const target = projects.find(p => p.id === projectId);
    if (target) {
      updateProjectLocally({ ...target, cronJobs: (target.cronJobs || []).filter(c => c.id !== cronId) });
    }
  };

  const totalIngested = projects.length;
  const activePipelines = projects.filter((p) => p.status === 'ACTIVE').length;
  const archivedCount = projects.filter((p) => p.status === 'ARCHIVED').length;
  const totalFiles = projects.reduce((acc, p) => acc + (p.fileCount || 0), 0);

  const needsReviewCount = commsMessages.filter((m) => m.Status === 'NEEDS_REVIEW').length;
  const vipCount = commsMessages.filter((m) => m.Category === 'VIP_PROSPECT').length;
  const infraAlertCount = commsMessages.filter((m) => m.Category === 'INFRA_ALERT').length;

  const filteredComms = commsMessages.filter((m) => {
    if (commsBucketFilter !== 'ALL_BUCKETS' && m.Assigned_Project !== commsBucketFilter) return false;
    if (commsCategoryFilter !== 'ALL' && m.Category !== commsCategoryFilter) return false;
    return true;
  });

  const displayedProjects = projects.filter((p) => {
    if (selectedProjectId) return p.id === selectedProjectId;
    if (filter === 'ACTIVE') return p.status === 'ACTIVE';
    if (filter === 'ARCHIVED') return p.status === 'ARCHIVED';
    return true;
  });

  return (
    <div style={{ display: 'flex', width: '100%', height: 'calc(100vh - 80px)', backgroundColor: '#080a0c', color: '#fff', fontFamily: 'monospace', overflow: 'hidden' }}>

      {/* LEFT SIDEBAR: ON-DISK DIRECTORY + COMMS DESK */}
      <div style={{ width: '265px', minWidth: '265px', backgroundColor: '#0a0d10', borderRight: '1px solid #1f242d', display: 'flex', flexDirection: 'column' }}>
        <div style={{ padding: '16px', borderBottom: '1px solid #1f242d', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ color: '#ffb800', fontWeight: 'bold', fontSize: '11px', letterSpacing: '0.05em' }}>
            📁 PROJECT DIRECTORY
            <GoldenrodHelp text="Disk-truth directory of all ventures on Base 1 plus your Executive Inbox & Comms Triage desk." />
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ fontSize: '8px', padding: '2px 4px', backgroundColor: serverOnline ? 'rgba(16, 185, 129, 0.2)' : 'rgba(239, 68, 68, 0.2)', color: serverOnline ? '#10b981' : '#ef4444', border: `1px solid ${serverOnline ? '#10b981' : '#ef4444'}` }}>
              {serverOnline ? 'DISK: 8082' : 'OFFLINE'}
            </span>
          </div>
        </div>

        <div style={{ padding: '12px', borderBottom: '1px solid #1f242d' }}>
          <button
            onClick={() => setShowArchetypeModal(true)}
            style={{ width: '100%', padding: '10px 8px', backgroundColor: 'rgba(255, 184, 0, 0.12)', border: '1px solid #ffb800', color: '#ffb800', fontWeight: 'bold', fontSize: '11px', fontFamily: 'monospace', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}>
            + NEW PROJECT INTAKE
          </button>
        </div>

        <div style={{ flex: 1, overflowY: 'auto', padding: '10px' }}>
          <div
            onClick={() => { setActiveView('PROJECTS'); setSelectedProjectId(null); }}
            style={{
              padding: '10px',
              border: activeView === 'PROJECTS' && selectedProjectId === null ? '1px solid #ffb800' : '1px solid #1f242d',
              backgroundColor: activeView === 'PROJECTS' && selectedProjectId === null ? '#14171c' : '#080a0c',
              color: activeView === 'PROJECTS' && selectedProjectId === null ? '#ffb800' : '#C5BD9F',
              fontSize: '11px',
              marginBottom: '8px',
              cursor: 'pointer',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center'
            }}
          >
            <span>[00] VIEW ALL PROJECTS</span><span>›</span>
          </div>

          <div
            onClick={() => { setActiveView('COMMS'); setSelectedProjectId(null); }}
            style={{
              padding: '10px',
              border: activeView === 'COMMS' ? '1px solid #ffb800' : '1px solid #1f242d',
              backgroundColor: activeView === 'COMMS' ? '#14171c' : '#080a0c',
              color: activeView === 'COMMS' ? '#ffb800' : '#38bdf8',
              fontSize: '11px',
              marginBottom: '12px',
              cursor: 'pointer',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center'
            }}
          >
            <span>[01] COMMS & INBOX</span>
            <span style={{ fontSize: '9px', padding: '2px 5px', border: '1px solid #ffb800', color: '#ffb800', backgroundColor: 'rgba(255, 184, 0, 0.12)' }}>
              {needsReviewCount} NEW
            </span>
          </div>

          <div style={{ fontSize: '9px', color: '#64748b', marginBottom: '6px', paddingLeft: '4px', letterSpacing: '0.06em' }}>
            VENTURE WORKSPACES ({projects.length})
          </div>

          {projects.map((proj) => (
            <div
              key={proj.id}
              onClick={() => { setActiveView('PROJECTS'); setSelectedProjectId(proj.id); }}
              style={{
                padding: '10px',
                border: activeView === 'PROJECTS' && selectedProjectId === proj.id ? '1px solid #ffb800' : '1px solid #1f242d',
                backgroundColor: activeView === 'PROJECTS' && selectedProjectId === proj.id ? '#14171c' : '#080a0c',
                marginBottom: '8px',
                cursor: 'pointer',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center'
              }}
            >
              <span style={{ color: activeView === 'PROJECTS' && selectedProjectId === proj.id ? '#ffb800' : '#fff', fontSize: '11px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '130px' }}>
                {proj.name}
              </span>
              <span style={{ fontSize: '9px', padding: '2px 5px', border: `1px solid ${proj.status === 'ARCHIVED' ? '#64748b' : '#38bdf8'}`, color: proj.status === 'ARCHIVED' ? '#64748b' : '#38bdf8' }}>
                {proj.fileCount || 0} FILES
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* RIGHT MAIN PANEL */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflowY: 'auto' }}>

        {activeView === 'COMMS' ? (
          <>
            {/* COMMS TOP BAR */}
            <div style={{ padding: '16px 24px', borderBottom: '1px solid #1f242d', backgroundColor: '#0a0d10', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
              <div style={{ color: '#ffb800', fontWeight: 'bold', fontSize: '12px' }}>
                ❖ 03 PROJECTS // EXECUTIVE COMMS & INBOX TRIAGE
                <GoldenrodHelp text="Polls your configured IMAP mailboxes every 5 minutes, kicks promo/renewal spam aside automatically, tags client & prospect emails to projects, and stages replies for one-click approval." />
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '9px', padding: '4px 8px', border: '1px solid #334155', color: '#94a3b8', backgroundColor: '#080a0c' }}>
                  UNIT COST: BYO-IMAP $0.00 | MANAGED BASE-1 RELAY METERED
                </span>
                <button
                  onClick={handleManualCommsSync}
                  disabled={syncingComms}
                  style={{ padding: '5px 12px', backgroundColor: '#ffb800', border: '1px solid #ffb800', color: '#080a0c', fontSize: '10px', fontWeight: 'bold', fontFamily: 'monospace', cursor: 'pointer' }}
                >
                  {syncingComms ? 'SYNCING IMAP...' : '↻ SYNC INBOX NOW'}
                </button>
              </div>
            </div>

            {commsBanner && (
              <div style={{ padding: '10px 24px', backgroundColor: 'rgba(16, 185, 129, 0.12)', borderBottom: '1px solid #10b981', color: '#10b981', fontSize: '11px' }}>
                {commsBanner}
              </div>
            )}

            {/* COMMS KPI STRIP */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '12px', padding: '20px 24px', borderBottom: '1px solid #1f242d' }}>
              {[
                { label: 'NEEDS REVIEW', val: needsReviewCount, col: '#ffb800' },
                { label: 'VIP & PROSPECTS', val: vipCount, col: '#38bdf8' },
                { label: 'INFRA & BILLING ALERTS', val: infraAlertCount, col: '#10b981' },
                { label: 'JUNK KICKED ASIDE', val: junkPurgedCount, col: '#ef4444' }
              ].map((stat, idx) => (
                <div key={idx} style={{ backgroundColor: '#0d0f12', border: '1px solid #1f242d', padding: '16px', textAlign: 'center' }}>
                  <div style={{ fontSize: '24px', fontWeight: 'bold', color: stat.col, marginBottom: '4px' }}>{stat.val}</div>
                  <div style={{ fontSize: '10px', color: '#94a3b8', letterSpacing: '0.05em' }}>{stat.label}</div>
                </div>
              ))}
            </div>

            {/* COMMS FILTER BAR */}
            <div style={{ padding: '12px 24px', borderBottom: '1px solid #1f242d', backgroundColor: '#0a0d10', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                {['ALL', 'VIP_PROSPECT', 'INFRA_ALERT'].map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setCommsCategoryFilter(cat)}
                    style={{
                      padding: '4px 10px',
                      backgroundColor: commsCategoryFilter === cat ? '#ffb800' : '#080a0c',
                      border: commsCategoryFilter === cat ? '1px solid #ffb800' : '1px solid #1f242d',
                      color: commsCategoryFilter === cat ? '#080a0c' : '#94a3b8',
                      fontSize: '10px',
                      fontWeight: 'bold',
                      fontFamily: 'monospace',
                      cursor: 'pointer'
                    }}
                  >
                    {cat === 'ALL' ? 'ALL PRIORITY' : cat}
                  </button>
                ))}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span style={{ fontSize: '10px', color: '#94a3b8' }}>
                  PROJECT BUCKET
                  <GoldenrodHelp text="Filter incoming emails by the venture they belong to, or reassign any email using its dropdown." />
                </span>
                <select
                  value={commsBucketFilter}
                  onChange={(e) => setCommsBucketFilter(e.target.value)}
                  style={{ backgroundColor: '#080a0c', border: '1px solid #38bdf8', color: '#fff', fontSize: '10px', padding: '4px 8px', fontFamily: 'monospace' }}
                >
                  {PROJECT_BUCKETS.map((b) => (
                    <option key={b} value={b}>{b}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* COMMS FEED LIST */}
            <div style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
              {filteredComms.length === 0 ? (
                <div style={{ padding: '40px', textAlign: 'center', color: '#94a3b8', border: '1px dashed #1f242d' }}>
                  NO PRIORITY MESSAGES IN THIS BUCKET. CLICK "↻ SYNC INBOX NOW" TO POLL YOUR MAILBOXES.
                </div>
              ) : (
                filteredComms.map((msg) => {
                  const isReplied = msg.Status === 'REPLIED';
                  const currentDraft = draftEdits[msg.Msg_ID] !== undefined ? draftEdits[msg.Msg_ID] : (msg.Draft_Reply || '');
                  return (
                    <div key={msg.Msg_ID} style={{ backgroundColor: '#0d0f12', border: '1px solid #1f242d', borderLeft: `3px solid ${msg.Category === 'INFRA_ALERT' ? '#10b981' : '#ffb800'}`, padding: '16px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px', flexWrap: 'wrap', marginBottom: '8px' }}>
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                            <span style={{ fontSize: '12px', fontWeight: 'bold', color: '#fff' }}>{msg.From_Name}</span>
                            <span style={{ fontSize: '10px', color: '#38bdf8' }}>&lt;{msg.From_Email}&gt;</span>
                            <span style={{ fontSize: '9px', padding: '2px 6px', border: '1px solid #334155', color: '#94a3b8' }}>TO: {msg.Mailbox}</span>
                            <span style={{ fontSize: '9px', padding: '2px 6px', border: `1px solid ${isReplied ? '#10b981' : '#ffb800'}`, color: isReplied ? '#10b981' : '#ffb800' }}>
                              {msg.Status}
                            </span>
                          </div>
                          <div style={{ fontSize: '13px', fontWeight: 'bold', color: '#ffb800', marginTop: '6px' }}>{msg.Subject}</div>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                          <select
                            value={msg.Assigned_Project || 'PERSONAL_EXEC'}
                            onChange={(e) => handleReassignCommsBucket(msg.Msg_ID, e.target.value)}
                            style={{ backgroundColor: '#080a0c', border: '1px solid #ffb800', color: '#ffb800', fontSize: '10px', padding: '4px 6px', fontFamily: 'monospace' }}
                          >
                            {PROJECT_BUCKETS.filter((b) => b !== 'ALL_BUCKETS').map((b) => (
                              <option key={b} value={b}>{b}</option>
                            ))}
                          </select>
                          <button
                            onClick={() => handleMarkCommsJunk(msg.Msg_ID)}
                            title="Kick to Junk & increment spam counter"
                            style={{ backgroundColor: '#14171c', border: '1px solid #ef4444', color: '#ef4444', fontSize: '10px', padding: '4px 8px', cursor: 'pointer', fontFamily: 'monospace' }}
                          >
                            JUNK
                          </button>
                          <button
                            onClick={() => handleDismissComms(msg.Msg_ID)}
                            title="Archive from Triage Board"
                            style={{ backgroundColor: '#14171c', border: '1px solid #334155', color: '#94a3b8', fontSize: '10px', padding: '4px 8px', cursor: 'pointer', fontFamily: 'monospace' }}
                          >
                            DONE
                          </button>
                        </div>
                      </div>

                      <div style={{ fontSize: '11px', color: '#cbd5e1', backgroundColor: '#080a0c', border: '1px solid #14171c', padding: '10px', marginBottom: '10px', whiteSpace: 'pre-wrap' }}>
                        {msg.Snippet || '(No text body preview)'}
                      </div>

                      {msg.Category === 'VIP_PROSPECT' && (
                        <div style={{ borderTop: '1px solid #1f242d', paddingTop: '10px' }}>
                          <div style={{ fontSize: '10px', color: '#38bdf8', marginBottom: '6px', fontWeight: 'bold' }}>
                            ✍️ MONTY SUGGESTED REPLY (EDIT & APPROVE TO SEND FROM {msg.Mailbox})
                            <GoldenrodHelp text="Review or tweak the drafted response below and click Approve & Send to reply directly via your verified Namecheap/cPanel SMTP pipe." />
                          </div>
                          <textarea
                            rows={4}
                            value={currentDraft}
                            onChange={(e) => setDraftEdits((prev) => ({ ...prev, [msg.Msg_ID]: e.target.value }))}
                            style={{ width: '100%', boxSizing: 'border-box', backgroundColor: '#080a0c', border: '1px solid #334155', color: '#fff', fontSize: '11px', padding: '8px', fontFamily: 'monospace', marginBottom: '8px' }}
                          />
                          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                            <button
                              onClick={() => handleApproveAndSendReply(msg)}
                              disabled={sendingMsgId === msg.Msg_ID}
                              style={{ backgroundColor: '#10b981', border: 'none', color: '#080a0c', fontWeight: 'bold', fontSize: '10px', padding: '6px 14px', cursor: 'pointer', fontFamily: 'monospace' }}
                            >
                              {sendingMsgId === msg.Msg_ID ? 'DISPATCHING...' : isReplied ? '✓ SEND FOLLOW-UP REPLY' : '⚡ APPROVE & SEND REPLY'}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </>
        ) : (
          <>
            <div style={{ padding: '16px 24px', borderBottom: '1px solid #1f242d', backgroundColor: '#0a0d10', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ color: '#ffb800', fontWeight: 'bold', fontSize: '12px' }}>
                ❖ 03 PROJECTS // DISK-TRUTH DIRECTORY BOARD
                <GoldenrodHelp text="Physical directory view of all active and archived ventures on Base 1, including attached cron daemons and routed project emails." />
              </div>
              <div style={{ display: 'flex', gap: '6px' }}>
                {['ALL', 'ACTIVE', 'ARCHIVED'].map((f) => (
                  <button key={f} onClick={() => { setFilter(f); setSelectedProjectId(null); }} style={{ padding: '4px 12px', backgroundColor: filter === f && !selectedProjectId ? '#ffb800' : '#080a0c', border: filter === f && !selectedProjectId ? '1px solid #ffb800' : '1px solid #1f242d', color: filter === f && !selectedProjectId ? '#080a0c' : '#94a3b8', fontSize: '10px', fontWeight: 'bold', fontFamily: 'monospace', cursor: 'pointer' }}>
                    {f}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '12px', padding: '20px 24px', borderBottom: '1px solid #1f242d' }}>
              {[ { label: 'PROJECTS ON DISK', val: totalIngested, col: '#fff' }, { label: 'ACTIVE PIPELINES', val: activePipelines, col: '#38bdf8' }, { label: 'TOTAL ARTIFACTS', val: totalFiles, col: '#10b981' }, { label: 'UNREAD COMMS', val: needsReviewCount, col: '#ffb800' } ].map((stat, idx) => (
                <div key={idx} style={{ backgroundColor: '#0d0f12', border: '1px solid #1f242d', padding: '16px', textAlign: 'center' }}>
                  <div style={{ fontSize: '24px', fontWeight: 'bold', color: stat.col, marginBottom: '4px' }}>{stat.val}</div>
                  <div style={{ fontSize: '10px', color: '#94a3b8', letterSpacing: '0.05em' }}>{stat.label}</div>
                </div>
              ))}
            </div>

            <div style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {displayedProjects.length === 0 ? (
                <div style={{ padding: '40px', textAlign: 'center', color: '#94a3b8', border: '1px dashed #1f242d' }}>NO ON-DISK PROJECTS FOUND IN DATA/PROJECTS/.</div>
              ) : (
                displayedProjects.map((proj) => {
                  const isArchived = proj.status === 'ARCHIVED';
                  const strokeColor = isArchived ? '#64748b' : '#38bdf8';

                  return (
                    <div key={proj.id} style={{ backgroundColor: '#0d0f12', border: '1px solid #1f242d', borderRadius: '2px', padding: '20px', opacity: isArchived ? 0.65 : 1 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '10px' }}>
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                            <span style={{ fontSize: '14px', fontWeight: 'bold', color: '#ffb800' }}>{proj.name}</span>
                            {proj.industry && <span style={{ fontSize: '9px', padding: '2px 6px', backgroundColor: '#14171c', color: '#C5BD9F', border: '1px solid #1f242d' }}>{proj.industry}</span>}
                            {proj.dominantMetric && <span style={{ fontSize: '9px', padding: '2px 6px', backgroundColor: 'rgba(255, 184, 0, 0.1)', color: '#ffb800', border: '1px solid rgba(255, 184, 0, 0.3)' }}>{proj.dominantMetric}</span>}
                            <span style={{ fontSize: '9px', padding: '2px 6px', backgroundColor: 'rgba(56, 189, 248, 0.1)', color: '#38bdf8', border: '1px solid rgba(56, 189, 248, 0.3)' }}>FILES: {proj.fileCount || 0}</span>
                          </div>
                          <div style={{ fontSize: '11px', color: '#94a3b8', marginTop: '6px' }}>{proj.description}</div>

                          {proj.directories && proj.directories.length > 0 && (
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '10px', flexWrap: 'wrap' }}>
                              <span style={{ fontSize: '9px', color: '#64748b' }}>ON DISK:</span>
                              {proj.directories.map((dir, i) => (
                                <span key={i} style={{ fontSize: '9px', padding: '2px 6px', backgroundColor: '#080a0c', color: '#cbd5e1', border: '1px solid #1f242d' }}>📁 /{dir}</span>
                              ))}
                            </div>
                          )}
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <span style={{ fontSize: '10px', padding: '3px 8px', fontWeight: 'bold', border: `1px solid ${strokeColor}`, color: strokeColor, backgroundColor: 'rgba(0,0,0,0.3)' }}>{proj.status}</span>
                          <button onClick={(e) => { e.stopPropagation(); setExpandedPillarProjectId(expandedPillarProjectId === proj.id ? null : proj.id); }} style={{ background: expandedPillarProjectId === proj.id ? '#ffb800' : 'rgba(255, 184, 0, 0.1)', border: '1px solid #ffb800', color: expandedPillarProjectId === proj.id ? '#080a0c' : '#ffb800', fontSize: '10px', fontWeight: 'bold', padding: '4px 10px', cursor: 'pointer', fontFamily: 'monospace', marginLeft: '8px' }}>{expandedPillarProjectId === proj.id ? '▲ CLOSE DETAILS' : '🏛️ VIEW PILLARS & DAEMONS'}</button>
                          <button onClick={(e) => handleToggleArchive(proj.id, e)} title={isArchived ? 'Restore to Active' : 'Archive Manifest'} style={{ background: isArchived ? 'rgba(56, 189, 248, 0.15)' : '#14171c', border: `1px solid ${isArchived ? '#38bdf8' : '#1f242d'}`, color: isArchived ? '#38bdf8' : '#94a3b8', cursor: 'pointer', padding: '3px 6px', fontSize: '11px', marginLeft: '8px' }}>📦</button>
                          <button onClick={(e) => handlePermanentDelete(proj.id, proj.name, e)} title="Permanent Delete Manifest" style={{ background: '#14171c', border: '1px solid #1f242d', color: '#ef4444', cursor: 'pointer', padding: '3px 6px', fontSize: '11px' }}>🗑</button>
                        </div>
                      </div>

                      <div style={{ fontSize: '10px', color: '#64748b', borderTop: '1px solid #14171c', paddingTop: '8px', marginTop: '8px' }}>PATH: {proj.path}</div>

                      {expandedPillarProjectId === proj.id && (
                        <div style={{ marginTop: '16px', backgroundColor: '#0a0d10', border: '1px solid #1f242d', borderTop: '2px solid #ffb800', padding: '16px', display: 'flex', flexDirection: 'column', gap: '18px' }}>
                          <div>
                            <div style={{ color: '#ffb800', fontWeight: 'bold', fontSize: '11px', marginBottom: '12px' }}>PHYSICAL ARTIFACTS ON DISK:</div>
                            {(!proj.files || proj.files.length === 0) ? (
                              <div style={{ padding: '12px', textAlign: 'center', color: '#64748b', fontSize: '10px', border: '1px dashed #1f242d' }}>NO FILES CREATED IN SUBDIRECTORIES YET.</div>
                            ) : (
                              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '8px' }}>
                                {proj.files.map((file, idx) => (
                                  <div key={idx} style={{ padding: '8px', backgroundColor: '#0d0f12', border: '1px solid #1f242d', fontSize: '10px', color: '#38bdf8' }}>📄 {file}</div>
                                ))}
                              </div>
                            )}
                          </div>

                          <div style={{ borderTop: '1px solid #1f242d', paddingTop: '14px' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                              <div>
                                <span style={{ color: '#38bdf8', fontWeight: 'bold', fontSize: '11px' }}>⏱️ SCHEDULED CRON DAEMONS</span>
                                <span style={{ color: '#94a3b8', fontSize: '10px', marginLeft: '8px' }}>Automated background processes attached to this venture</span>
                              </div>
                              <button onClick={() => setCronModalTarget({ id: proj.id, name: proj.name })} style={{ backgroundColor: 'rgba(56, 189, 248, 0.15)', border: '1px solid #38bdf8', color: '#38bdf8', fontSize: '10px', fontWeight: 'bold', padding: '3px 8px', cursor: 'pointer', fontFamily: 'monospace' }}>+ ATTACH CRON DAEMON</button>
                            </div>
                            {(!proj.cronJobs || proj.cronJobs.length === 0) ? (
                              <div style={{ padding: '12px', textAlign: 'center', color: '#64748b', fontSize: '10px', border: '1px dashed #1f242d' }}>NO SCHEDULED DAEMONS ATTACHED. CLICK '+ ATTACH CRON DAEMON' TO SCHEDULE ONE.</div>
                            ) : (
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                {proj.cronJobs.map((cron) => (
                                  <div key={cron.id} style={{ backgroundColor: '#0d0f12', border: '1px solid #1f242d', padding: '10px 14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px' }}>
                                    <div>
                                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '2px' }}>
                                        <span style={{ color: '#38bdf8', fontWeight: 'bold', fontSize: '11px' }}>[{cron.id}] {cron.title}</span>
                                        <span style={{ fontSize: '9px', padding: '1px 5px', border: `1px solid ${cron.status === 'RUNNING' ? '#10b981' : '#64748b'}`, color: cron.status === 'RUNNING' ? '#10b981' : '#64748b', backgroundColor: 'rgba(0,0,0,0.3)' }}>● {cron.status}</span>
                                        <span style={{ color: '#ffb800', fontSize: '10px' }}>⚡ {cron.director}</span>
                                      </div>
                                      <div style={{ fontSize: '10px', color: '#94a3b8' }}>
                                        <span>CADENCE: <strong style={{ color: '#fff' }}>{cron.cadence} ({cron.cronExpression})</strong></span>
                                        <span style={{ marginLeft: '12px' }}>CMD: <strong style={{ color: '#10b981' }}>{cron.targetCommand}</strong></span>
                                      </div>
                                    </div>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                      <button onClick={() => handleToggleCronStatus(proj.id, cron.id)} style={{ background: cron.status === 'RUNNING' ? '#1f242d' : 'rgba(16, 185, 129, 0.15)', border: `1px solid ${cron.status === 'RUNNING' ? '#333' : '#10b981'}`, color: cron.status === 'RUNNING' ? '#94a3b8' : '#10b981', fontSize: '9px', padding: '3px 8px', cursor: 'pointer', fontFamily: 'monospace' }}>{cron.status === 'RUNNING' ? 'PAUSE' : 'RESUME'}</button>
                                      <button onClick={() => handleDeleteCron(proj.id, cron.id)} style={{ background: 'transparent', border: 'none', color: '#ef4444', fontSize: '11px', cursor: 'pointer', padding: '2px 4px' }}>✕</button>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </>
        )}
      </div>

      {/* ARCHETYPES SELECTOR MODAL */}
      {showArchetypeModal && (
        <div style={{ position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh', backgroundColor: 'rgba(5,7,10,0.85)', backdropFilter: 'blur(6px)', zIndex: 99999, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div style={{ width: '880px', backgroundColor: '#0a0d14', border: '1px solid #ffb800', borderRadius: '4px', padding: '24px', display: 'flex', flexDirection: 'column', gap: '20px', boxShadow: '0 0 40px rgba(0,0,0,0.9)' }}>
            <div style={{ fontSize: '14px', color: '#ffb800', fontWeight: 'bold', letterSpacing: '1px' }}>❖ SELECT VENTURE ARCHETYPE</div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              {ARCHETYPES.map(arch => (
                <div key={arch.id} onClick={() => setSelectedArchetypeId(arch.id)} style={{ border: selectedArchetypeId === arch.id ? '2px solid #ffb800' : '1px solid #1f242d', backgroundColor: selectedArchetypeId === arch.id ? '#14171c' : '#080a0c', padding: '16px', cursor: 'pointer', borderRadius: '4px', transition: 'all 0.2s' }}>
                  <div style={{ fontSize: '13px', color: selectedArchetypeId === arch.id ? '#ffb800' : '#38bdf8', fontWeight: 'bold' }}>{arch.icon} {arch.label}</div>
                  <div style={{ fontSize: '10px', color: '#94a3b8', marginTop: '8px', minHeight: '24px' }}>{arch.desc}</div>
                  {arch.dirs.length > 0 && (
                    <div style={{ fontSize: '9px', color: '#64748b', marginTop: '12px', display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
                      {arch.dirs.slice(0, 4).map(d => <span key={d} style={{ border: '1px solid #1f242d', padding: '3px 6px', backgroundColor: '#05070a' }}>{d}</span>)}
                      {arch.dirs.length > 4 && <span style={{ padding: '3px 6px' }}>+{arch.dirs.length - 4} more</span>}
                    </div>
                  )}
                </div>
              ))}
            </div>

            <div style={{ display: 'flex', gap: '12px', marginTop: '16px' }}>
              <input
                value={archeprojectName}
                onChange={e => setArcheprojectName(e.target.value)}
                disabled={selectedArchetypeId === 'BLANK'}
                placeholder={selectedArchetypeId === 'BLANK' ? 'NAME ASSIGNED IN NEXT STEP...' : 'ENTER VENTURE CODENAME...'}
                style={{ flex: 1, backgroundColor: '#080a0c', border: '1px solid #38bdf8', color: '#fff', padding: '12px', fontSize: '13px', outline: 'none', fontFamily: 'monospace', opacity: selectedArchetypeId === 'BLANK' ? 0.5 : 1 }}
              />
              <button onClick={handleDeployArchetype} style={{ backgroundColor: '#ffb800', color: '#080a0c', fontWeight: 'bold', padding: '0 24px', cursor: 'pointer', border: 'none', fontSize: '11px', letterSpacing: '1px' }}>
                {selectedArchetypeId === 'BLANK' ? 'CONTINUE TO MANUAL SETUP ➔' : 'SCAFFOLD WORKSPACE ⚡'}
              </button>
              <button onClick={() => setShowArchetypeModal(false)} style={{ backgroundColor: '#1f242d', color: '#fff', padding: '0 20px', cursor: 'pointer', border: 'none', fontSize: '11px', fontWeight: 'bold' }}>CANCEL</button>
            </div>
          </div>
        </div>
      )}

      <NewProjectModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} onSaveProject={handleSaveProject} onPushToWarRoom={handlePushToWarRoom} />
      <NewCronModal isOpen={!!cronModalTarget} projectName={cronModalTarget?.name || ''} onClose={() => setCronModalTarget(null)} onSaveCron={handleSaveCronJob} />
    </div>
  );
}
