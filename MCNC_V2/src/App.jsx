// TARGET_FILE: C:\Warlord_Inc\Warlord_WASP\MCNC_V2\src\App.jsx
import React, { useState, useEffect } from 'react';
import './index.css';
import './high_finance_master.css';
import { initGlobalInterceptor } from './utils/execBus';

import Tab01Exec from './components/Tab01Exec';
import Tab02WarRoom from './components/Tab02WarRoom';
import Tab03Projects from './components/Tab03Projects';
import Tab04TaskBoard from './components/Tab04TaskBoard';
import Tab05Calendar from './components/Tab05Calendar';
import Tab06LaunchPad from './components/Tab06LaunchPad';
import Tab07Paperclip from './components/Tab07Paperclip';
import Tab08Palettes from './components/Tab08Palettes';
import Tab09Previews from './components/Tab09Previews';
import Tab10Tokens from './components/Tab10Tokens';
import Tab11Campaigns from './components/Tab11Campaigns';
import Tab12Review from './components/Tab12Review';
import Tab13Docs from './components/Tab13Docs';
import Tab14PipeLine from './components/Tab14PipeLine';
import TabBriefModal from './components/TabBriefModal';
import OnboardingDrawer, { evaluateOnboardingUrgency } from './components/OnboardingDrawer';
import QuickTodoDrawer from './components/QuickTodoDrawer';
import OwnerHQModal from './components/OwnerHQModal';

// Initialize global network listener once across entire runtime
initGlobalInterceptor();

const TABS = [
  '01 EXEC', '02 WAR ROOM', '03 PROJECTS', '04 TASK BOARD',
  '05 CALENDAR', '06 LAUNCH-PAD', '07 CEO ENGINE', '08 PALETTES',
  '09 PREVIEWS', '10 TOKENS', '11 CAMPAIGNS', '12 REVIEW',
  '13 DOCS', '14 PIPE-LINE'
];

export default function App() {
  const [activeTab, setActiveTab] = useState('01 EXEC');
  const [mcncSocket, setMcncSocket] = useState(null);
  const [wsStatus, setWsStatus] = useState('DISCONNECTED');
  const [heartbeatActive, setHeartbeatActive] = useState(false);

  // INITIALIZED TO FALSE: NEVER AUTO-POPS ON REFRESH
  const [showHeartbeatModal, setShowHeartbeatModal] = useState(false);
  const [showTabBriefModal, setShowTabBriefModal] = useState(false);
  const [showOnboardingDrawer, setShowOnboardingDrawer] = useState(false);
  const [showQuickTodoDrawer, setShowQuickTodoDrawer] = useState(false);
  const [quickTodoCount, setQuickTodoCount] = useState(0);
  const [onboardingState, setOnboardingState] = useState(() => evaluateOnboardingUrgency('01 EXEC'));
  const [showOverviewModal, setShowOverviewModal] = useState(false);
  const [overviewChapterIdx, setOverviewChapterIdx] = useState(0);
  const [showOwnerHQModal, setShowOwnerHQModal] = useState(false);
  const [hqAlertCount, setHqAlertCount] = useState(0);

  // Universal Busy State
  const [isSystemBusy, setIsSystemBusy] = useState(false);
  const [activeModel, setActiveModel] = useState('');

  // Shared state for War Room payload transfers from Tab 01
  const [warRoomPayload, setWarRoomPayload] = useState(null);

  const triggerHeartbeat = () => {
    setHeartbeatActive(true);
    setShowHeartbeatModal(prev => !prev);
    setTimeout(() => setHeartbeatActive(false), 800);
  };

  // Listen for Auth_Gate.js HQ // MIKE badge click
  useEffect(() => {
    const handleOpenOwnerHQ = () => setShowOwnerHQModal(true);
    window.addEventListener('mcnc-open-owner-hq', handleOpenOwnerHQ);
    return () => window.removeEventListener('mcnc-open-owner-hq', handleOpenOwnerHQ);
  }, []);

  // Sync critical Sentinel alert badge directly onto Auth_Gate.js HQ // MIKE pill
  useEffect(() => {
    const triggerEl = document.getElementById('mcnc-owner-hq-trigger');
    if (!triggerEl) return;
    const baseText = triggerEl.textContent.replace(/\s*\[\d+\]$/, '');
    triggerEl.textContent = hqAlertCount > 0 ? `${baseText} [${hqAlertCount}]` : baseText;
  }, [hqAlertCount]);

  // Keyboard shortcuts: Shift+? (Brief), Alt+T (To-Do), Alt+H (HQ // MIKE), Esc (Close)
  useEffect(() => {
    const handleShortcut = (e) => {
      const tag = (e.target && e.target.tagName) ? e.target.tagName.toUpperCase() : '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || (e.target && e.target.isContentEditable)) return;
      if (e.key === '?' && e.shiftKey) {
        e.preventDefault();
        setShowTabBriefModal(prev => !prev);
      }
      if (e.altKey && e.key.toLowerCase() === 't') {
        e.preventDefault();
        setShowQuickTodoDrawer((prev) => !prev);
      }
      if (e.altKey && e.key.toLowerCase() === 'h') {
        if (document.getElementById('mcnc-owner-hq-trigger')) {
          e.preventDefault();
          setShowOwnerHQModal((prev) => !prev);
        }
      }
      if (e.key === 'Escape') {
        setShowOverviewModal(false);
        setShowOnboardingDrawer(false);
        setShowQuickTodoDrawer(false);
        setShowOwnerHQModal(false);
      }
    };
    window.addEventListener('keydown', handleShortcut);
    return () => window.removeEventListener('keydown', handleShortcut);
  }, []);

  // Sync selected brain across tabs to guard the telemetry dot
  useEffect(() => {
    const syncModel = () => {
      const stored = localStorage.getItem('mcnc_selected_brain') || '';
      setActiveModel(stored);
    };
    syncModel();
    window.addEventListener('storage', syncModel);
    window.addEventListener('mcnc-model-selected', (e) => {
      if (e.detail?.model) setActiveModel(e.detail.model);
    });

    const handleBusy = (e) => {
      setIsSystemBusy(Boolean(e.detail?.isBusy));
    };

    window.addEventListener('mcnc-busy-state', handleBusy);
    return () => {
      window.removeEventListener('storage', syncModel);
      window.removeEventListener('mcnc-busy-state', handleBusy);
    };
  }, []);

  // Recalculate Metal Midnight + Goldenrod Onboarding button state on tab change or key update
  useEffect(() => {
    const updateOnboardingStatus = () => {
      setOnboardingState(evaluateOnboardingUrgency(activeTab));
    };
    updateOnboardingStatus();
    window.addEventListener('mcnc-onboarding-updated', updateOnboardingStatus);
    window.addEventListener('mcnc-tenant-changed', updateOnboardingStatus);
    window.addEventListener('storage', updateOnboardingStatus);
    return () => {
      window.removeEventListener('mcnc-onboarding-updated', updateOnboardingStatus);
      window.removeEventListener('mcnc-tenant-changed', updateOnboardingStatus);
      window.removeEventListener('storage', updateOnboardingStatus);
    };
  }, [activeTab]);

  // WebSocket Connection Lifecycle + HQ Sentinel Live Alerts
  useEffect(() => {
    let ws;
    const connectWS = () => {
      ws = new WebSocket('ws://[::1]:8081');

      ws.onopen = () => {
        setWsStatus('ACTIVE');
        setMcncSocket(ws);
        window.mcncSocket = ws;
      };

      ws.onmessage = (evt) => {
        try {
          const msg = JSON.parse(evt.data);
          if (msg && msg.type === 'HQ_SENTINEL_ALERT' && msg.msg) {
            setHqAlertCount(Number(msg.msg.criticalCount || 0));
          }
        } catch (_) {}
      };

      ws.onclose = () => {
        setWsStatus('DISCONNECTED');
        setMcncSocket(null);
        window.mcncSocket = null;
        setTimeout(connectWS, 3000);
      };

      ws.onerror = () => {
        ws.close();
      };
    };

    connectWS();

    return () => {
      if (ws) ws.close();
    };
  }, []);

  // Global listener for the "Push to War Room" event dispatched from Tab 01
  useEffect(() => {
    const handleWarRoomPush = (e) => {
      if (e.detail) {
        setWarRoomPayload(e.detail);
        setActiveTab('02 WAR ROOM');
      }
    };

    window.addEventListener('push-to-warroom', handleWarRoomPush);
    return () => {
      window.removeEventListener('push-to-warroom', handleWarRoomPush);
    };
  }, []);

  const isKaggleSelected = Boolean(activeModel && activeModel.toUpperCase().includes('KAGGLE'));

  return (
    <div className="mcnc-glass-app" style={{ display: 'flex', flexDirection: 'column', height: '100vh', width: '100vw', overflow: 'hidden' }}>

      {/* GLOBAL MASTER HEADER */}
      <header className="mcnc-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: 'clamp(6px, 0.6vw, 10px) clamp(10px, 1vw, 16px)', borderBottom: '1px solid var(--wire-border)', backgroundColor: 'rgba(10, 12, 16, 0.95)', flexShrink: 0 }}>
        <div className="brand-title" style={{ display: 'flex', alignItems: 'center', gap: '10px', color: 'var(--gold-core)', fontFamily: "'JetBrains Mono', monospace", fontWeight: 'bold', letterSpacing: '1px', fontSize: 'var(--fs-title)' }}>
          <span>MISSION CONTROL // MCNC MASTER</span>

          {/* 1. PRIMARY GOLDENROD OVERVIEW TRIGGER */}
          <button
            onClick={() => setShowOverviewModal(true)}
            style={{
              background: showOverviewModal
                ? 'linear-gradient(180deg, rgba(155, 181, 162, 0.28) 0%, rgba(15, 22, 18, 0.95) 100%)'
                : 'linear-gradient(180deg, #16201a 0%, #0b100d 100%)',
              border: '1px solid #9BB5A2',
              color: '#9BB5A2',
              fontFamily: "'JetBrains Mono', monospace",
              fontSize: '11px',
              fontWeight: '700',
              padding: '4px 12px',
              borderRadius: '4px',
              cursor: 'pointer',
              letterSpacing: '1px',
              boxShadow: '0 2px 8px rgba(0, 0, 0, 0.65), inset 0 1px 0 rgba(255, 255, 255, 0.14)',
              transition: 'all 0.18s cubic-bezier(0.4, 0, 0.2, 1)',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px'
            }}
            onMouseOver={(e) => {
              e.currentTarget.style.borderColor = '#C5E1CD';
              e.currentTarget.style.color = '#E2F2E7';
              e.currentTarget.style.boxShadow = '0 0 12px rgba(155, 181, 162, 0.35)';
            }}
            onMouseOut={(e) => {
              e.currentTarget.style.borderColor = '#9BB5A2';
              e.currentTarget.style.color = '#9BB5A2';
              e.currentTarget.style.boxShadow = '0 2px 8px rgba(0, 0, 0, 0.65), inset 0 1px 0 rgba(255, 255, 255, 0.14)';
            }}
            title="Full MCNC Architecture Overview & Guest Orientation Guide"
          >
            <span>OVERVIEW</span>
          </button>

          {/* 2. SECONDARY METAL CHAMPAGNE STATION BRIEFING TRIGGER */}
          <button
            onClick={() => setShowTabBriefModal(true)}
            style={{
              background: showTabBriefModal
                ? 'linear-gradient(180deg, rgba(197, 189, 159, 0.24) 0%, rgba(15, 18, 24, 0.95) 100%)'
                : 'linear-gradient(180deg, #171c26 0%, #0c0f15 100%)',
              border: '1px solid #C5BD9F',
              color: '#C5BD9F',
              fontFamily: "'JetBrains Mono', monospace",
              fontSize: '11px',
              fontWeight: '700',
              padding: '4px 12px',
              borderRadius: '4px',
              cursor: 'pointer',
              letterSpacing: '1px',
              boxShadow: '0 2px 8px rgba(0, 0, 0, 0.65), inset 0 1px 0 rgba(255, 255, 255, 0.12)',
              transition: 'all 0.18s cubic-bezier(0.4, 0, 0.2, 1)',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px'
            }}
            onMouseOver={(e) => {
              e.currentTarget.style.borderColor = '#DAA520';
              e.currentTarget.style.color = '#FFE082';
              e.currentTarget.style.boxShadow = '0 0 12px rgba(218, 165, 32, 0.35)';
            }}
            onMouseOut={(e) => {
              e.currentTarget.style.borderColor = '#C5BD9F';
              e.currentTarget.style.color = '#C5BD9F';
              e.currentTarget.style.boxShadow = '0 2px 8px rgba(0, 0, 0, 0.65), inset 0 1px 0 rgba(255, 255, 255, 0.12)';
            }}
            title="Executive Briefing: What This Tab Does (Shift + ?)"
          >
            <span>TAB BRIEF</span>
          </button>

          {/* 3. METAL MIDNIGHT + GOLDENROD CONTEXTUAL ONBOARDING TRIGGER */}
          <button
            onClick={() => setShowOnboardingDrawer(true)}
            style={{
              background: onboardingState.urgent
                ? 'linear-gradient(135deg, #162238 0%, #0f172a 55%, #1e293b 100%)'
                : '#080c14',
              border: onboardingState.urgent
                ? '1px solid rgba(251, 191, 36, 0.7)'
                : '1px solid rgba(30, 41, 59, 0.75)',
              color: onboardingState.urgent
                ? '#fbbf24'
                : 'rgba(251, 191, 36, 0.35)',
              fontFamily: "'JetBrains Mono', monospace",
              fontSize: '11px',
              fontWeight: '700',
              padding: '4px 12px',
              borderRadius: '4px',
              cursor: 'pointer',
              letterSpacing: '1px',
              boxShadow: onboardingState.urgent
                ? '0 0 12px rgba(251, 191, 36, 0.28), inset 0 1px 0 rgba(148, 163, 184, 0.25)'
                : 'none',
              transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px'
            }}
            onMouseOver={(e) => {
              e.currentTarget.style.background = 'linear-gradient(135deg, #162238 0%, #0f172a 55%, #1e293b 100%)';
              e.currentTarget.style.borderColor = '#fbbf24';
              e.currentTarget.style.color = '#fbbf24';
              e.currentTarget.style.boxShadow = '0 0 12px rgba(251, 191, 36, 0.28), inset 0 1px 0 rgba(148, 163, 184, 0.25)';
            }}
            onMouseOut={(e) => {
              e.currentTarget.style.background = onboardingState.urgent
                ? 'linear-gradient(135deg, #162238 0%, #0f172a 55%, #1e293b 100%)'
                : '#080c14';
              e.currentTarget.style.borderColor = onboardingState.urgent
                ? 'rgba(251, 191, 36, 0.7)'
                : 'rgba(30, 41, 59, 0.75)';
              e.currentTarget.style.color = onboardingState.urgent
                ? '#fbbf24'
                : 'rgba(251, 191, 36, 0.35)';
              e.currentTarget.style.boxShadow = onboardingState.urgent
                ? '0 0 12px rgba(251, 191, 36, 0.28), inset 0 1px 0 rgba(148, 163, 184, 0.25)'
                : 'none';
            }}
            title={onboardingState.urgent ? `Action Due (${onboardingState.badge}) — Click to view Onboarding Checklist` : 'Station Ready — Click to view Onboarding Receipt'}
          >
            {onboardingState.urgent && (
              <span
                style={{
                  display: 'inline-block',
                  width: '6px',
                  height: '6px',
                  borderRadius: '50%',
                  backgroundColor: '#fbbf24',
                  boxShadow: '0 0 8px #fbbf24',
                  animation: 'pulse 1.5s infinite'
                }}
              />
            )}
            <span>ONBOARDING</span>
          </button>

          {/* 4. HIGH-FINANCE METALLIC EMERALD QUICK CAPTURE TODO TRIGGER (ALT+T) */}
          <button
            onClick={() => setShowQuickTodoDrawer(true)}
            style={{
              background: 'linear-gradient(135deg, #064e3b 0%, #042f2e 48%, #065f46 100%)',
              border: '1px solid rgba(52, 211, 153, 0.78)',
              color: '#34d399',
              fontFamily: "'JetBrains Mono', monospace",
              fontSize: '11px',
              fontWeight: 800,
              padding: '5px 11px',
              borderRadius: '4px',
              cursor: 'pointer',
              letterSpacing: '1.1px',
              boxShadow: '0 0 14px rgba(16, 185, 129, 0.30), inset 0 1px 0 rgba(167, 243, 208, 0.32)',
              transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px'
            }}
            onMouseOver={(e) => {
              e.currentTarget.style.background = 'linear-gradient(135deg, #047857 0%, #064e3b 50%, #059669 100%)';
              e.currentTarget.style.borderColor = '#6ee7b7';
              e.currentTarget.style.color = '#ecfdf5';
              e.currentTarget.style.boxShadow = '0 0 18px rgba(52, 211, 153, 0.48), inset 0 1px 0 rgba(209, 250, 229, 0.45)';
            }}
            onMouseOut={(e) => {
              e.currentTarget.style.background = 'linear-gradient(135deg, #064e3b 0%, #042f2e 48%, #065f46 100%)';
              e.currentTarget.style.borderColor = 'rgba(52, 211, 153, 0.78)';
              e.currentTarget.style.color = '#34d399';
              e.currentTarget.style.boxShadow = '0 0 14px rgba(16, 185, 129, 0.30), inset 0 1px 0 rgba(167, 243, 208, 0.32)';
            }}
            title="Quick Capture To-Do Ledger (Shortcut: Alt + T)"
          >
            <span>✓ TODO</span>
            {quickTodoCount > 0 && (
              <span
                style={{
                  background: 'rgba(16, 185, 129, 0.25)',
                  border: '1px solid rgba(110, 231, 183, 0.65)',
                  color: '#a7f3d0',
                  fontSize: '9.5px',
                  fontWeight: 800,
                  padding: '0 5px',
                  borderRadius: '3px',
                  lineHeight: '15px'
                }}
              >
                {quickTodoCount}
              </span>
            )}
          </button>
        </div>

        <div className="system-status" style={{ display: 'flex', alignItems: 'center', gap: '14px', fontFamily: "'JetBrains Mono', monospace", fontSize: 'var(--fs-meta)', color: 'var(--text-mist)' }}>

          {/* SINGLE PINHEAD DOT: ONLY VISIBLE & BLIPPING IF A KAGGLE MODEL IS ACTIVELY RUNNING */}
          {isKaggleSelected && isSystemBusy && (
            <span
              title="Kaggle Inference Active"
              style={{
                display: 'inline-block',
                width: '5px',
                height: '5px',
                borderRadius: '50%',
                backgroundColor: '#8C3A27',
                boxShadow: '0 0 5px #8C3A27',
                animation: 'pulse 1s infinite'
              }}
            />
          )}

          {/* OBSIDIAN PULSE: WASP HEARTBEAT MASTER TRIGGER */}
          <button
            onClick={triggerHeartbeat}
            style={{
              background: heartbeatActive
                ? 'radial-gradient(ellipse at center, rgba(16, 185, 129, 0.25) 0%, rgba(6, 9, 13, 0.95) 100%)'
                : 'linear-gradient(180deg, #12161F 0%, #080A0E 100%)',
              border: heartbeatActive ? '1px solid #10B981' : '1px solid #2B3545',
              color: heartbeatActive ? '#34D399' : '#D4AF37',
              fontFamily: "'JetBrains Mono', monospace",
              fontSize: '11px',
              fontWeight: '700',
              padding: '4px 14px',
              borderRadius: '4px',
              cursor: 'pointer',
              letterSpacing: '1.2px',
              boxShadow: heartbeatActive
                ? '0 0 14px rgba(16, 185, 129, 0.4), inset 0 1px 0 rgba(255, 255, 255, 0.15)'
                : '0 2px 6px rgba(0, 0, 0, 0.7), inset 0 1px 0 rgba(255, 255, 255, 0.06)',
              transition: 'all 0.18s cubic-bezier(0.4, 0, 0.2, 1)',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '7px'
            }}
            onMouseOver={(e) => {
              e.currentTarget.style.background = 'linear-gradient(180deg, #1C222F 0%, #0E121A 100%)';
              e.currentTarget.style.borderColor = '#DAA520';
              e.currentTarget.style.color = '#F5D77F';
              e.currentTarget.style.boxShadow = '0 0 10px rgba(218, 165, 32, 0.35), inset 0 1px 0 rgba(255, 255, 255, 0.15)';
            }}
            onMouseOut={(e) => {
              e.currentTarget.style.background = 'linear-gradient(180deg, #12161F 0%, #080A0E 100%)';
              e.currentTarget.style.borderColor = '#2B3545';
              e.currentTarget.style.color = '#D4AF37';
              e.currentTarget.style.boxShadow = '0 2px 6px rgba(0, 0, 0, 0.7), inset 0 1px 0 rgba(255, 255, 255, 0.06)';
            }}
            title="Launch WASP Heartbeat Conduits HUD"
          >
            <span style={{
              display: 'inline-block',
              width: '6px',
              height: '6px',
              borderRadius: '50%',
              backgroundColor: heartbeatActive ? '#10B981' : '#059669',
              boxShadow: heartbeatActive ? '0 0 8px #10B981' : '0 0 4px #059669'
            }} />
            <span>[ HEARTBEAT ]</span>
          </button>

          <div>
            BRIDGE: <span style={{ color: wsStatus === 'ACTIVE' ? 'var(--emerald-core)' : 'var(--ruby-core)', fontWeight: 'bold' }}>{wsStatus}</span> | FRAMEWORK: REACT VITE
          </div>
        </div>
      </header>

      {/* AUTO-FITTING 14-TAB NAVIGATION BAR */}
      <nav className="tab-navigation" style={{
        display: 'flex',
        alignItems: 'stretch',
        gap: '1.5px',
        padding: '3px 4px',
        background: 'rgba(0, 0, 0, 0.85)',
        borderBottom: '1px solid var(--wire-border)',
        flexShrink: 0,
        boxSizing: 'border-box',
        width: '100%',
        overflow: 'hidden'
      }}>
        {TABS.map(tab => {
          const isSelected = activeTab === tab;

          return (
            <button
              key={tab}
              className={`btn-glass-nav ${isSelected ? 'active' : ''}`}
              onClick={() => setActiveTab(tab)}
              style={{
                flex: '1 1 0px',
                minWidth: 0,
                height: 'var(--nav-btn-h)',
                color: isSelected ? 'var(--gold-core)' : '#C5BD9F',
                padding: '0 1px',
                fontFamily: "'JetBrains Mono', monospace",
                fontSize: 'clamp(0.74rem, 0.82vw, 0.94rem)',
                letterSpacing: '0.01em',
                cursor: 'pointer',
                whiteSpace: 'nowrap',
                textOverflow: 'clip',
                overflow: 'hidden',
                textTransform: 'uppercase',
                fontWeight: isSelected ? '700' : '600',
                textAlign: 'center',
                boxSizing: 'border-box',
                position: 'relative',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '4px',
                transition: 'color 0.15s ease, border-color 0.15s ease'
              }}
            >
              <span>{tab}</span>
            </button>
          );
        })}
      </nav>

      {/* MAIN CONTENT AREA */}
      <main className="tab-content-area" style={{ flex: 1, minHeight: 0, overflow: 'hidden', position: 'relative', display: 'flex', flexDirection: 'column' }}>
        <div style={{ display: activeTab === '01 EXEC' ? 'flex' : 'none', flex: 1, minHeight: 0, height: '100%' }}>
          <Tab01Exec ws={mcncSocket} />
        </div>

        <div style={{ display: activeTab === '02 WAR ROOM' ? 'flex' : 'none', flex: 1, minHeight: 0, height: '100%' }}>
          <Tab02WarRoom ws={mcncSocket} initialPayload={warRoomPayload} />
        </div>

        <div style={{ display: activeTab === '03 PROJECTS' ? 'flex' : 'none', flex: 1, minHeight: 0, height: '100%' }}>
          <Tab03Projects />
        </div>

        <div style={{ display: activeTab === '04 TASK BOARD' ? 'flex' : 'none', flex: 1, minHeight: 0, height: '100%' }}>
          <Tab04TaskBoard ws={mcncSocket} />
        </div>

        <div style={{ display: activeTab === '05 CALENDAR' ? 'flex' : 'none', flex: 1, minHeight: 0, height: '100%' }}>
          <Tab05Calendar ws={mcncSocket} />
        </div>

        <div style={{ display: activeTab === '06 LAUNCH-PAD' ? 'flex' : 'none', flex: 1, minHeight: 0, height: '100%' }}>
          <Tab06LaunchPad ws={mcncSocket} />
        </div>

        <div style={{ display: activeTab === '07 CEO ENGINE' ? 'flex' : 'none', flex: 1, minHeight: 0, height: '100%' }}>
          <Tab07Paperclip ws={mcncSocket} />
        </div>

        <div style={{ display: activeTab === '08 PALETTES' ? 'flex' : 'none', flex: 1, minHeight: 0, height: '100%' }}>
          <Tab08Palettes ws={mcncSocket} />
        </div>

        <div style={{ display: activeTab === '09 PREVIEWS' ? 'flex' : 'none', flex: 1, minHeight: 0, height: '100%' }}>
          <Tab09Previews ws={mcncSocket} />
        </div>

        <div style={{ display: activeTab === '10 TOKENS' ? 'flex' : 'none', flex: 1, minHeight: 0, height: '100%' }}>
          <Tab10Tokens ws={mcncSocket} />
        </div>

        <div style={{ display: activeTab === '11 CAMPAIGNS' ? 'flex' : 'none', flex: 1, minHeight: 0, height: '100%' }}>
          <Tab11Campaigns ws={mcncSocket} />
        </div>

        <div style={{ display: activeTab === '12 REVIEW' ? 'flex' : 'none', flex: 1, minHeight: 0, height: '100%' }}>
          <Tab12Review ws={mcncSocket} />
        </div>

        <div style={{ display: activeTab === '13 DOCS' ? 'flex' : 'none', flex: 1, minHeight: 0, height: '100%' }}>
          <Tab13Docs ws={mcncSocket} />
        </div>

        <div style={{ display: activeTab === '14 PIPE-LINE' ? 'flex' : 'none', flex: 1, minHeight: 0, height: '100%' }}>
          <Tab14PipeLine ws={mcncSocket} />
        </div>
      </main>

      {/* SCREENSHOT-READY EXECUTIVE TAB BRIEFING OVERLAY */}
      <TabBriefModal
        isOpen={showTabBriefModal}
        onClose={() => setShowTabBriefModal(false)}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        allTabs={TABS}
      />

      <OnboardingDrawer
        isOpen={showOnboardingDrawer}
        onClose={() => setShowOnboardingDrawer(false)}
        activeTabId={activeTab}
        onNavigateTab={setActiveTab}
      />

      <QuickTodoDrawer
        isOpen={showQuickTodoDrawer}
        onClose={() => setShowQuickTodoDrawer(false)}
        activeTabId={activeTab}
        onCountChange={setQuickTodoCount}
      />

      <OwnerHQModal
        isOpen={showOwnerHQModal}
        onClose={() => setShowOwnerHQModal(false)}
        onAlertCountChange={setHqAlertCount}
      />

      {/* FULL MCNC MASTER ARCHITECTURE OVERVIEW & GUEST ORIENTATION MODAL */}
      {showOverviewModal && (() => {
        const CLIENT_MANUAL_CHAPTERS = [
          {
            tab: '01 EXEC',
            title: '01 EXEC // Executive Command & Chief of Staff Chat',
            img: '/docs/tabs/Tab_01_Exec.png',
            role: 'Your daily command desk to brainstorm, plan, and give instructions in plain English.',
            steps: [
              'Select an existing project sub-chat on the left ledger or click [+ NEW] to start a clean thread.',
              'Type or dictate your goal in the bottom console and choose a mode (GENERAL, CODE, MQL, GRAPHICS, CONTENT, or QUANT).',
              'Click [PUSH TO WAR ROOM] whenever a raw idea is ready to become a formal project specification.'
            ]
          },
          {
            tab: '02 WAR ROOM',
            title: '02 WAR ROOM // Multi-AI Strategy & Code Synthesis',
            img: '/docs/tabs/Tab_02_WarRoom.png',
            role: 'Turns your approved idea into a full architectural blueprint (Stage 1 PRD) and working code (Stage 2 HTML/App).',
            steps: [
              'Confirm your active project in the top-left [PROJECT CONTAINER] dropdown.',
              'Run Stage 1 (PRD) to lock the specification, then switch to Stage 2 (HTML) to synthesize the build.',
              'Use the 4-Turn Elite cascade or click [RUN SOLO] on an individual model, then click [RUN ARTIFACT BUILD (STAGE 2)].'
            ]
          },
          {
            tab: '03 PROJECTS',
            title: '03 PROJECTS // Disk-Truth Project Directory',
            img: '/docs/tabs/Tab_03_Projects.png',
            role: 'Shows every active venture workspace stored on Base 1 along with its live folder tree and file count.',
            steps: [
              'Click [+ NEW PROJECT INTAKE] to spin up a clean folder structure for a new client or business line.',
              'Inspect folder badges (/01_PRD, /Web_And_Social, /clips) to verify where build artifacts live.',
              'Click [VIEW PILLARS & DAEMONS] on any project card to inspect its assigned automation rules.'
            ]
          },
          {
            tab: '04 TASK BOARD',
            title: '04 TASK BOARD // 5-Floor Kanban & Human Approval Gate',
            img: '/docs/tabs/Tab_04_TaskBoard.png',
            role: 'Tracks work from initial idea intake through mandatory human sign-off before anything ships.',
            steps: [
              'Drop a new task into the [FLOOR 1 CAPTURE] bar and assign it to Monty or a specialist director.',
              'Review pending items in [FLOOR 03 // HUMAN GATE]—nothing deploys without explicit sign-off.',
              'Monitor active builds in Floor 04 and verify completed deliveries archived in Floor 05.'
            ]
          },
          {
            tab: '05 CALENDAR',
            title: '05 CALENDAR // Automated Cron Daemons & Schedules',
            img: '/docs/tabs/Tab_05_Calendar.png',
            role: 'Displays all recurring background routines, model registry syncs, and timed campaign dispatches (SAST).',
            steps: [
              'Check the top [Active Cron Daemons] strip to confirm scheduled background workers are armed.',
              'Review daily SAST execution blocks across Sunday–Saturday to verify when automated audits run.'
            ]
          },
          {
            tab: '06 LAUNCH-PAD',
            title: '06 LAUNCH-PAD // Go-Live, Payments, Member Gate & Edge SEO',
            img: '/docs/tabs/Tab_06_LaunchPad.png',
            role: 'Your commercial launch playbook—connects your domain, payment rails, member access gate, and Cloudflare Edge SEO.',
            steps: [
              'Sub-tab 01: Verify your production domain, Cloudflare Tunnel status, and 4 pre-flight release gates.',
              'Sub-tabs 02–05: Configure PayPal/Stripe/PayFast links, VPS health, member pricing, and break-even ROI.',
              'Sub-tab 06: Run a Dry Run or Live Deploy to inject SEO meta tags, OpenGraph cards, and JSON-LD schema directly at the Cloudflare edge.'
            ]
          },
          {
            tab: '07 CEO ENGINE',
            title: '07 CEO ENGINE // Autonomous Project CEOs & Founder Override',
            img: '/docs/tabs/Tab_07_CEOEngine.png',
            role: 'Assigns a dedicated AI Project CEO (such as Charlie) to manage deliverables and accept direct Founder overrides.',
            steps: [
              'Select your target enterprise project from the top-left dropdown.',
              'Issue a high-priority instruction via [FOUNDER DIRECT OVERRIDE] and click [DISPATCH DIRECTIVE].',
              'Approve or reject completed deliverables in the right-hand sign-off ledger.'
            ]
          },
          {
            tab: '08 PALETTES',
            title: '08 PALETTES // High-Finance Visual & Material Studio',
            img: '/docs/tabs/Tab_08_Palettes.png',
            role: 'Standardizes brand colors, metallic gradients, and woven textures across dashboards and client websites.',
            steps: [
              'Pick a metallic swatch (such as Metal Sage, Metal Champagne, or Obsidian) or blend a custom weave in the sandbox.',
              'Use the right-hand [UI DROP SHELF] to map colors directly to headers, cards, borders, and CTA buttons.'
            ]
          },
          {
            tab: '09 PREVIEWS',
            title: '09 PREVIEWS // Live Multi-Device Artifact Approval Cockpit',
            img: '/docs/tabs/Tab_09_Previews.png',
            role: 'Lets you visually inspect rendered web pages across Desktop, Tablet, and Mobile before publishing.',
            steps: [
              'Select a staged file (such as index.html) from the left [STAGED ARTIFACTS] list.',
              'Toggle between [DESKTOP 1920], [TABLET 768], and [MOBILE 375], or switch between [RENDER], [SPLIT], and [CODE].',
              'Click [ACCEPT & STAGE] to lock the build for launch, or [RED-LINE / REVISE] to request changes.'
            ]
          },
          {
            tab: '10 TOKENS',
            title: '10 TOKENS // AI Compute Telemetry & Cost Guardian',
            img: '/docs/tabs/Tab_10_Tokens.png',
            role: 'Tracks real-time AI usage, free tier credits, and routing guardrails so compute costs stay predictable.',
            steps: [
              'Monitor remaining credits across NVIDIA NIM, Google Gemini, Groq LPU, Kaggle GPU, and OpenRouter.',
              'Verify [ENGINE ROUTING GUARDRAILS] on the bottom right to ensure heavy tasks offload to free/local tiers first.'
            ]
          },
          {
            tab: '11 CAMPAIGNS',
            title: '11 CAMPAIGNS // Universal Automated Campaign Action Station',
            img: '/docs/tabs/Tab_11_Campaigns.png',
            role: 'Runs multi-channel automated campaigns, creator bounties, and fund outreach from one central desk.',
            steps: [
              'Switch campaign modes across the top bar (Creator Bounties, Chief Madothi Fund, Automated Campaigns, Becks Soccer Academy).',
              'Configure campaign rules on the left, monitor live daemon logs in the center, and manage output files on the right.'
            ]
          },
          {
            tab: '12 REVIEW',
            title: '12 REVIEW // Research & Intelligence Refinery',
            img: '/docs/tabs/Tab_12_Review.png',
            role: 'Distills long videos, transcripts, or raw notes into clean, duplicate-free knowledge dossiers.',
            steps: [
              'Paste a video URL or raw transcript on the left and select the target Topic Domain and Sub-Niche.',
              'Click [HARVEST PURE NUGGET] to strip fluff, review the extracted summary on the right, and click [PUSH TO 13 DOCS LIBRARY].'
            ]
          },
          {
            tab: '13 DOCS',
            title: '13 DOCS // Knowledge Vault & Standard Operating Procedures',
            img: '/docs/tabs/Tab_13_Docs.png',
            role: 'Your searchable library of system manuals, agent protocols, and business playbooks.',
            steps: [
              'Filter by Knowledge Domain or Subject, or type any keyword into [QUICK SEARCH ACROSS VAULT].',
              'Click any dossier on the left to read, copy, or edit its Markdown source directly.'
            ]
          },
          {
            tab: '14 PIPE-LINE',
            title: '14 PIPE-LINE // Provider Key Pools & Failover Control',
            img: '/docs/tabs/Tab_14_PipeLine.png',
            role: 'Manages multi-key API pools, latency health checks, and automatic failover across AI and voice providers.',
            steps: [
              'Check the left summary cards for active key counts, RPM capacity, and remaining voice synthesis hours.',
              'Click [AUDIT POOL] on any provider card to verify live endpoint health and automatic rollover readiness.'
            ]
          }
        ];

        const activeChapter = CLIENT_MANUAL_CHAPTERS[overviewChapterIdx] || CLIENT_MANUAL_CHAPTERS[0];

        return (
          <div
            onClick={() => setShowOverviewModal(false)}
            style={{
              position: 'fixed',
              inset: 0,
              backgroundColor: 'rgba(4, 6, 10, 0.90)',
              backdropFilter: 'blur(6px)',
              zIndex: 99999,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '20px',
              fontFamily: "'JetBrains Mono', monospace"
            }}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              style={{
                width: '100%',
                maxWidth: '1220px',
                maxHeight: '92vh',
                overflowY: 'auto',
                backgroundColor: '#0c1017',
                border: '1px solid #9BB5A2',
                borderRadius: '6px',
                padding: '22px',
                boxShadow: '0 24px 60px rgba(0,0,0,0.95), inset 0 1px 0 rgba(155,181,162,0.22)',
                display: 'flex',
                flexDirection: 'column',
                gap: '16px'
              }}
            >
              {/* MODAL TOP BAR */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '1px solid #1f2736', paddingBottom: '12px' }}>
                <div>
                  <div style={{ display: 'inline-block', padding: '3px 9px', borderRadius: '3px', border: '1px solid #9BB5A2', backgroundColor: 'rgba(155,181,162,0.14)', color: '#C5E1CD', fontSize: '10px', fontWeight: 'bold', letterSpacing: '1px', marginBottom: '6px' }}>
                    MCNC CLIENT ORIENTATION &amp; ILLUSTRATED 14-TAB FIELD MANUAL
                  </div>
                  <div style={{ fontSize: '1.12rem', fontWeight: 'bold', color: '#F8FAFC' }}>
                    How Mission Control Works: From Idea to Live Commercial Deployment
                  </div>
                  <div style={{ fontSize: '0.73rem', color: '#94A3B8', marginTop: '3px' }}>
                    Select any station below to preview its live interface, understand its role, and follow step-by-step operator instructions.
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowOverviewModal(false)}
                  style={{ padding: '6px 12px', backgroundColor: '#141923', border: '1px solid #2b3545', borderRadius: '4px', color: '#C5BD9F', fontSize: '11px', fontWeight: 'bold', cursor: 'pointer' }}
                >
                  [ ESC ]
                </button>
              </div>

              {/* 4-STEP CLIENT JOURNEY STRIP */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px' }}>
                {[
                  { step: 'STEP 1 // SCOPE', title: 'Chat & Blueprint', desc: 'Discuss your project in 01 EXEC, then generate a verified plan & code in 02 WAR ROOM.', color: '#DAA520' },
                  { step: 'STEP 2 // VERIFY', title: 'Preview & Approve', desc: 'Inspect desktop/mobile layouts in 09 PREVIEWS and approve builds at the 04 TASK BOARD gate.', color: '#38bdf8' },
                  { step: 'STEP 3 // LAUNCH', title: 'Payments & Edge SEO', desc: 'Connect checkout links, member access, and Cloudflare Edge SEO inside 06 LAUNCH-PAD.', color: '#10b981' },
                  { step: 'STEP 4 // SCALE', title: 'Campaigns & Knowledge', desc: 'Automate outreach in 11 CAMPAIGNS and store playbooks in 13 DOCS.', color: '#C5BD9F' }
                ].map((node, i) => (
                  <div key={i} style={{ padding: '10px', backgroundColor: '#080b10', border: `1px solid ${node.color}55`, borderRadius: '4px' }}>
                    <div style={{ fontSize: '9px', fontWeight: 'bold', color: node.color }}>{node.step}</div>
                    <div style={{ fontSize: '11px', fontWeight: 'bold', color: '#F8FAFC', marginTop: '2px' }}>{node.title}</div>
                    <div style={{ fontSize: '10px', color: '#94A3B8', marginTop: '3px', lineHeight: 1.4 }}>{node.desc}</div>
                  </div>
                ))}
              </div>

              {/* INTERACTIVE 14-CHAPTER VISUAL WALKTHROUGH */}
              <div style={{ display: 'grid', gridTemplateColumns: '230px 1fr', gap: '14px', minHeight: '420px' }}>
                {/* LEFT CHAPTER SELECTOR */}
                <div style={{ backgroundColor: '#080b10', border: '1px solid #1e2636', borderRadius: '5px', padding: '8px', display: 'flex', flexDirection: 'column', gap: '4px', overflowY: 'auto', maxHeight: '460px' }}>
                  <div style={{ fontSize: '9px', fontWeight: 'bold', color: '#9BB5A2', padding: '4px 6px', letterSpacing: '1px' }}>
                    14 STATION GUIDES
                  </div>
                  {CLIENT_MANUAL_CHAPTERS.map((ch, idx) => {
                    const isSelected = idx === overviewChapterIdx;
                    return (
                      <button
                        key={ch.tab}
                        type="button"
                        onClick={() => setOverviewChapterIdx(idx)}
                        style={{
                          textAlign: 'left',
                          padding: '7px 9px',
                          borderRadius: '4px',
                          border: isSelected ? '1px solid #DAA520' : '1px solid transparent',
                          backgroundColor: isSelected ? 'rgba(218,165,32,0.16)' : 'transparent',
                          color: isSelected ? '#FFE082' : '#CBD5E1',
                          fontSize: '10.5px',
                          fontWeight: isSelected ? 'bold' : 'normal',
                          cursor: 'pointer',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center'
                        }}
                      >
                        <span>{ch.tab}</span>
                        {isSelected && <span style={{ color: '#DAA520', fontSize: '10px' }}>&rarr;</span>}
                      </button>
                    );
                  })}
                </div>

                {/* RIGHT SCREENSHOT & OPERATOR INSTRUCTIONS */}
                <div style={{ backgroundColor: '#080b10', border: '1px solid #1e2636', borderRadius: '5px', padding: '14px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px' }}>
                    <div>
                      <div style={{ color: '#FFE082', fontSize: '12px', fontWeight: 'bold' }}>{activeChapter.title}</div>
                      <div style={{ color: '#CBD5E1', fontSize: '11px', marginTop: '3px' }}>{activeChapter.role}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab(activeChapter.tab);
                        setShowOverviewModal(false);
                      }}
                      style={{
                        padding: '6px 12px',
                        backgroundColor: 'rgba(155,181,162,0.16)',
                        border: '1px solid #9BB5A2',
                        borderRadius: '4px',
                        color: '#E2F2E7',
                        fontSize: '10px',
                        fontWeight: 'bold',
                        cursor: 'pointer',
                        whiteSpace: 'nowrap'
                      }}
                    >
                      OPEN {activeChapter.tab} &rarr;
                    </button>
                  </div>

                  {/* LIVE SCREENSHOT CAPTURE */}
                  <div style={{ border: '1px solid #263042', borderRadius: '4px', overflow: 'hidden', backgroundColor: '#05070a' }}>
                    <img
                      src={activeChapter.img}
                      alt={activeChapter.title}
                      style={{ width: '100%', maxHeight: '265px', objectFit: 'contain', display: 'block', margin: '0 auto' }}
                    />
                  </div>

                  {/* STEP-BY-STEP HOW-TO */}
                  <div style={{ backgroundColor: '#0d121b', border: '1px solid #1e2636', borderRadius: '4px', padding: '10px 14px' }}>
                    <div style={{ color: '#9BB5A2', fontSize: '10px', fontWeight: 'bold', letterSpacing: '0.8px', marginBottom: '6px' }}>
                      WHAT YOU DO ON THIS SCREEN:
                    </div>
                    <ol style={{ margin: 0, paddingLeft: '18px', color: '#E2E8F0', fontSize: '11px', lineHeight: 1.55 }}>
                      {activeChapter.steps.map((s, sIdx) => (
                        <li key={sIdx}>{s}</li>
                      ))}
                    </ol>
                  </div>
                </div>
              </div>

              {/* FOOTER ACTIONS */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '4px' }}>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button
                    type="button"
                    onClick={() => setOverviewChapterIdx((prev) => (prev > 0 ? prev - 1 : CLIENT_MANUAL_CHAPTERS.length - 1))}
                    style={{ padding: '8px 12px', backgroundColor: '#141923', border: '1px solid #2b3545', borderRadius: '4px', color: '#CBD5E1', fontSize: '10.5px', fontWeight: 'bold', cursor: 'pointer' }}
                  >
                    &larr; PREV STATION
                  </button>
                  <button
                    type="button"
                    onClick={() => setOverviewChapterIdx((prev) => (prev < CLIENT_MANUAL_CHAPTERS.length - 1 ? prev + 1 : 0))}
                    style={{ padding: '8px 12px', backgroundColor: '#141923', border: '1px solid #2b3545', borderRadius: '4px', color: '#CBD5E1', fontSize: '10.5px', fontWeight: 'bold', cursor: 'pointer' }}
                  >
                    NEXT STATION &rarr;
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowOverviewModal(false);
                      setShowTabBriefModal(true);
                    }}
                    style={{
                      padding: '8px 14px',
                      backgroundColor: '#141923',
                      border: '1px solid #C5BD9F',
                      borderRadius: '4px',
                      color: '#C5BD9F',
                      fontSize: '10.5px',
                      fontWeight: 'bold',
                      cursor: 'pointer'
                    }}
                  >
                    OPEN CURRENT TAB BRIEF
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setShowOverviewModal(false)}
                  style={{
                    padding: '9px 22px',
                    background: 'linear-gradient(180deg, #F7D154 0%, #DAA520 100%)',
                    border: 'none',
                    borderRadius: '4px',
                    color: '#080a0c',
                    fontSize: '11px',
                    fontWeight: '900',
                    cursor: 'pointer',
                    letterSpacing: '1px'
                  }}
                >
                  START EXPLORING MCNC
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* WARLORD WASP // HEARTBEAT MODAL */}
      {showHeartbeatModal && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          width: '100vw',
          height: '100vh',
          backgroundColor: 'rgba(5, 7, 10, 0.88)',
          backdropFilter: 'blur(6px)',
          zIndex: 100000,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontFamily: "'JetBrains Mono', monospace"
        }}>
          <div style={{
            width: '480px',
            backgroundColor: '#0a0d14',
            border: '1px solid #1c2638',
            borderRadius: '6px',
            padding: '24px',
            boxShadow: '0 0 35px rgba(0, 0, 0, 0.95)',
            display: 'flex',
            flexDirection: 'column',
            gap: '16px'
          }}>
            <div>
              <div style={{ color: '#DAA520', fontSize: '13px', fontWeight: 'bold', letterSpacing: '1.5px', textTransform: 'uppercase' }}>
                WARLORD WASP // HEARTBEAT
              </div>
              <div style={{ color: '#64748b', fontSize: '10px', letterSpacing: '1px', marginTop: '2px', textTransform: 'uppercase' }}>
                BASE 1 INFRASTRUCTURE &amp; CONDUIT PULSE
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {[
                { name: 'OPENCLAW DAEMON BRIDGE', port: 'PORT 8081', desc: 'WebSocket Inter-Agent Conduit' },
                { name: 'BACKEND PIPELINE SERVER', port: 'PORT 8082', desc: 'Express Pipeline & JSON Ledgers' },
                { name: 'VITE COCKPIT FRONTEND', port: 'PORT 5173', desc: 'React HMR Live Presentation' },
                { name: 'CEO ENGINE INGESTION PIPE', port: 'LOCAL BUFFER', desc: 'Raw Intake & Cascade Staging' },
                { name: 'HERMES 3 / OLLAMA RUNTIME', port: 'PORT 11434', desc: 'Local Neural Sovereign Engine' },
                { name: 'WARLORD MAIL GATEWAY', port: 'PORT 8085', desc: 'IMAP Triage & Whitelist Protection' }
              ].map((svc, idx) => (
                <div key={idx} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 14px', backgroundColor: '#06080d', border: '1px solid #141c28', borderRadius: '4px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <div style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#00ffc4', boxShadow: '0 0 8px #00ffc4' }} />
                    <div>
                      <div style={{ color: '#fff', fontSize: '11px', fontWeight: 'bold' }}>
                        {svc.name} <span style={{ color: '#f59e0b', fontSize: '10px', marginLeft: '6px' }}>// {svc.port}</span>
                      </div>
                      <div style={{ color: '#64748b', fontSize: '10px' }}>{svc.desc}</div>
                    </div>
                  </div>
                  <div style={{ color: '#00ffc4', fontSize: '11px', fontWeight: 'bold' }}>[OPEN]</div>
                </div>
              ))}
            </div>

            <button
              onClick={() => setShowHeartbeatModal(false)}
              style={{
                width: '100%',
                backgroundColor: '#DAA520',
                border: 'none',
                color: '#080a0c',
                fontWeight: 'bold',
                padding: '12px 0',
                borderRadius: '4px',
                cursor: 'pointer',
                letterSpacing: '1.5px',
                fontSize: '11px',
                textTransform: 'uppercase',
                boxShadow: '0 2px 10px rgba(218, 165, 32, 0.3)'
              }}
            >
              ACKNOWLEDGE
            </button>
          </div>
        </div>
      )}

    </div>
  );
}