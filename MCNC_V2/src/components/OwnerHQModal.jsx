// TARGET_FILE: C:\Warlord_Inc\Warlord_WASP\MCNC_V2\src\components\OwnerHQModal.jsx
import React, { useState, useEffect, useCallback } from 'react';

function getAuthHeaders() {
  let masterTenant = 'Mike';
  try {
    const rawUser = sessionStorage.getItem('mcnc_user_profile');
    const user = rawUser ? JSON.parse(rawUser) : null;
    if (user && user.tenantId) masterTenant = user.tenantId;
  } catch (_) {}

  const token =
    localStorage.getItem('mcnc_auth_token') ||
    localStorage.getItem('mcnc_token') ||
    sessionStorage.getItem('mcnc_auth_token') ||
    '';

  const headers = {
    'Content-Type': 'application/json',
    'x-mcnc-target-tenant': masterTenant
  };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  return headers;
}

function getActiveTargetTenant() {
  try {
    const rawUser = sessionStorage.getItem('mcnc_user_profile');
    const user = rawUser ? JSON.parse(rawUser) : null;
    const target = sessionStorage.getItem('mcnc_target_tenant') || '';
    if (user && target && target.toLowerCase() !== (user.tenantId || '').toLowerCase()) {
      return target;
    }
  } catch (_) {}
  return '';
}

export default function OwnerHQModal({ isOpen, onClose, onAlertCountChange }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [busyUserId, setBusyUserId] = useState('');
  const [busyTicketId, setBusyTicketId] = useState('');
  const [sentinelRunning, setSentinelRunning] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [filterMode, setFilterMode] = useState('ALL');
  const [showProbeGuide, setShowProbeGuide] = useState(false);
  const [focusedTenant, setFocusedTenant] = useState('');

  const fetchOverview = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await fetch('/api/owner-hq/overview', { headers: getAuthHeaders() });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setErrorMsg(json.error || `HTTP ${res.status}`);
      } else {
        setData(json);
        if (typeof onAlertCountChange === 'function') {
          const crit = (json.alerts || []).filter((a) => a.severity === 'CRITICAL').length;
          onAlertCountChange(crit);
        }
      }
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setLoading(false);
    }
  }, [onAlertCountChange]);

  useEffect(() => {
    if (isOpen) {
      setFocusedTenant(getActiveTargetTenant());
      fetchOverview();
    }
  }, [isOpen, fetchOverview]);

  const handleToggleStatus = async (client) => {
    const nextStatus = client.accountStatus === 'SUSPENDED' ? 'ACTIVE' : 'SUSPENDED';
    let reason = '';
    if (nextStatus === 'SUSPENDED') {
      const input = window.prompt(
        `Suspend ${client.username} (${client.tenantId})?\nEnter reason (leave blank for default billing arrears notice):`,
        'Billing arrears — PayFast subscription overdue'
      );
      if (input === null) return;
      reason = input.trim();
    }

    setBusyUserId(client.userId);
    try {
      const res = await fetch('/api/owner-hq/client/status', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ userId: client.userId, status: nextStatus, reason })
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setErrorMsg(json.error || 'Failed to update client status');
      } else {
        await fetchOverview();
      }
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setBusyUserId('');
    }
  };

  const handleToggleHosting = async (client) => {
    const nextMode = client.hostingMode === 'CONTABO-FR' ? 'BYO-VPS' : 'CONTABO-FR';
    setBusyUserId(client.userId);
    try {
      const res = await fetch('/api/owner-hq/client/hosting', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ userId: client.userId, hostingMode: nextMode })
      });
      const json = await res.json();
      if (res.ok && json.success) {
        await fetchOverview();
      }
    } catch (_) {
    } finally {
      setBusyUserId('');
    }
  };

  const handleTicketStatus = async (ticketId, status) => {
    setBusyTicketId(ticketId);
    try {
      const res = await fetch('/api/owner-hq/tickets/status', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ ticketId, status })
      });
      const json = await res.json();
      if (res.ok && json.success) {
        await fetchOverview();
      } else {
        setErrorMsg(json.error || 'Failed to update ticket status');
      }
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setBusyTicketId('');
    }
  };

  const handleRunSentinel = async () => {
    setSentinelRunning(true);
    try {
      const res = await fetch('/api/owner-hq/sentinel/run', {
        method: 'POST',
        headers: getAuthHeaders()
      });
      const json = await res.json();
      if (res.ok && json.success) {
        await fetchOverview();
      }
    } catch (_) {
    } finally {
      setSentinelRunning(false);
    }
  };

  const handleToggleAutoCutoff = async () => {
    if (!data?.sentinel) return;
    const nextAuto = !data.sentinel.autoSuspendEnabled;
    if (
      nextAuto &&
      !window.confirm(
        `Enable Autonomous Sentinel Auto-Cutoff?\nClients overdue by ${data.sentinel.autoSuspendAfterDays || 38}+ days will be suspended automatically every 15 minutes.`
      )
    ) {
      return;
    }
    try {
      await fetch('/api/owner-hq/sentinel/config', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ autoSuspendEnabled: nextAuto })
      });
      await fetchOverview();
    } catch (_) {}
  };

  if (!isOpen) return null;

  const summary = data?.summary || {
    totalRegistered: 0,
    activePayingCount: 0,
    overdueOrUnpaidCount: 0,
    suspendedCount: 0,
    contaboHostedCount: 0,
    byoVpsCount: 0,
    mrrZar: 0,
    atRiskZar: 0,
    abandonedCheckoutsCount: 0,
    openTicketsCount: 0
  };
  const contabo = data?.contabo || { configured: false, online: false, maxTenants: 10 };
  const alerts = data?.alerts || [];
  const sentinel = data?.sentinel || {};
  const allClients = data?.clients || [];
  const allTickets = data?.supportTickets || [];

  const focusedClient = focusedTenant
    ? allClients.find(
        (c) =>
          (c.tenantId || '').toLowerCase() === focusedTenant.toLowerCase() ||
          (c.username || '').toLowerCase() === focusedTenant.toLowerCase()
      )
    : null;

  const focusedClientTickets = focusedClient
    ? allTickets.filter(
        (t) => String(t.Tenant_ID || '').toLowerCase() === String(focusedClient.tenantId || '').toLowerCase()
      )
    : [];

  const clients = allClients.filter((c) => {
    if (filterMode === 'ALL') return true;
    if (filterMode === 'PAYING') return c.billingStatus === 'PAID' || c.billingStatus === 'GRACE_PERIOD';
    if (filterMode === 'OVERDUE') return ['OVERDUE', 'UNPAID_PENDING'].includes(c.billingStatus);
    if (filterMode === 'CONTABO') return c.hostingMode === 'CONTABO-FR';
    if (filterMode === 'BYO') return c.hostingMode === 'BYO-VPS';
    if (filterMode === 'SUSPENDED') return c.accountStatus === 'SUSPENDED';
    return true;
  });

  const slotPct = Math.min(
    100,
    Math.round((summary.contaboHostedCount / Math.max(1, contabo.maxTenants || 10)) * 100)
  );

  const badgeStyle = (status) => {
    switch (status) {
      case 'OWNER':
        return { bg: 'rgba(218,165,32,0.18)', border: '#DAA520', color: '#FFE082' };
      case 'PAID':
        return { bg: 'rgba(16,185,129,0.18)', border: '#10b981', color: '#6ee7b7' };
      case 'GRACE_PERIOD':
        return { bg: 'rgba(245,158,11,0.18)', border: '#f59e0b', color: '#fcd34d' };
      case 'OVERDUE':
      case 'UNPAID_PENDING':
      case 'SUSPENDED':
        return { bg: 'rgba(239,68,68,0.20)', border: '#ef4444', color: '#fca5a5' };
      default:
        return { bg: 'rgba(148,163,184,0.14)', border: '#475569', color: '#cbd5e1' };
    }
  };

  const renderTicketList = (ticketsList, emptyText) => {
    if (!ticketsList || ticketsList.length === 0) {
      return (
        <div style={{ color: '#64748b', fontSize: '10px', padding: '10px', backgroundColor: '#0b1019', border: '1px solid #182232', borderRadius: '4px' }}>
          {emptyText}
        </div>
      );
    }
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '7px', maxHeight: '230px', overflowY: 'auto' }}>
        {ticketsList.map((t) => {
          const st = String(t.Status || 'OPEN').toUpperCase();
          const stColor = st === 'RESOLVED' ? '#10b981' : st === 'IN_PROGRESS' ? '#38bdf8' : '#ffb800';
          return (
            <div
              key={t.Ticket_ID}
              style={{
                backgroundColor: '#0b1019',
                border: `1px solid ${stColor}55`,
                borderRadius: '4px',
                padding: '9px 11px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-start',
                gap: '12px',
                flexWrap: 'wrap'
              }}
            >
              <div style={{ flex: 1, minWidth: '240px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <span style={{ color: stColor, fontSize: '10px', fontWeight: 800 }}>[{st}]</span>
                  <span style={{ color: '#FFE082', fontSize: '10.5px', fontWeight: 800 }}>{t.Ticket_ID}</span>
                  <span style={{ color: '#F8FAFC', fontSize: '10.5px', fontWeight: 700 }}>{t.Subject}</span>
                </div>
                <div style={{ color: '#94a3b8', fontSize: '9.5px', marginTop: '3px' }}>
                  Tenant: <strong style={{ color: '#cbd5e1' }}>{t.Tenant_ID}</strong> ({t.Username}) • Category: {t.Category} •{' '}
                  {t.Email ? `Reply: ${t.Email} • ` : ''}
                  {t.Email_Dispatched ? 'SMTP Dispatched' : 'Local Only'} • {t.Created_At ? new Date(t.Created_At).toLocaleString() : ''}
                </div>
                <div style={{ color: '#cbd5e1', fontSize: '10px', marginTop: '5px', whiteSpace: 'pre-wrap', lineHeight: 1.45 }}>
                  {t.Message}
                </div>
              </div>

              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                {st !== 'IN_PROGRESS' && st !== 'RESOLVED' && (
                  <button
                    type="button"
                    disabled={busyTicketId === t.Ticket_ID}
                    onClick={() => handleTicketStatus(t.Ticket_ID, 'IN_PROGRESS')}
                    style={{
                      padding: '4px 8px',
                      borderRadius: '3px',
                      border: '1px solid #38bdf8',
                      backgroundColor: 'rgba(56,189,248,0.16)',
                      color: '#7dd3fc',
                      fontSize: '9px',
                      fontWeight: 800,
                      cursor: 'pointer'
                    }}
                  >
                    IN PROGRESS
                  </button>
                )}
                {st !== 'RESOLVED' ? (
                  <button
                    type="button"
                    disabled={busyTicketId === t.Ticket_ID}
                    onClick={() => handleTicketStatus(t.Ticket_ID, 'RESOLVED')}
                    style={{
                      padding: '4px 8px',
                      borderRadius: '3px',
                      border: '1px solid #10b981',
                      backgroundColor: 'rgba(16,185,129,0.20)',
                      color: '#6ee7b7',
                      fontSize: '9px',
                      fontWeight: 800,
                      cursor: 'pointer'
                    }}
                  >
                    RESOLVE
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={busyTicketId === t.Ticket_ID}
                    onClick={() => handleTicketStatus(t.Ticket_ID, 'OPEN')}
                    style={{
                      padding: '4px 8px',
                      borderRadius: '3px',
                      border: '1px solid #f59e0b',
                      backgroundColor: 'rgba(245,158,11,0.16)',
                      color: '#fcd34d',
                      fontSize: '9px',
                      fontWeight: 800,
                      cursor: 'pointer'
                    }}
                  >
                    REOPEN
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(3, 5, 9, 0.92)',
        backdropFilter: 'blur(7px)',
        zIndex: 100005,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '18px',
        fontFamily: "'JetBrains Mono', monospace"
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: focusedClient ? '940px' : '1380px',
          maxHeight: '93vh',
          overflowY: 'auto',
          backgroundColor: '#090d14',
          border: '1px solid #DAA520',
          borderRadius: '6px',
          padding: '20px',
          boxShadow: '0 26px 70px rgba(0,0,0,0.95), 0 0 30px rgba(218,165,32,0.18)',
          display: 'flex',
          flexDirection: 'column',
          gap: '16px'
        }}
      >
        {/* TOP HEADER */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            borderBottom: '1px solid #1e2636',
            paddingBottom: '12px',
            gap: '12px',
            flexWrap: 'wrap'
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <span
                style={{
                  padding: '3px 9px',
                  borderRadius: '3px',
                  background: 'linear-gradient(135deg, #3a2810 0%, #1a1206 100%)',
                  border: '1px solid #DAA520',
                  color: '#FFE082',
                  fontSize: '10px',
                  fontWeight: 800,
                  letterSpacing: '1.2px'
                }}
              >
                {focusedClient ? `CLIENT DOSSIER // ${(focusedClient.displayName || focusedClient.username).toUpperCase()}` : 'EXEC_ADMIN // SOVEREIGN COMMAND'}
              </span>
              <span style={{ color: '#64748b', fontSize: '10.5px' }}>
                {data?.generatedAt ? `SYNCED: ${new Date(data.generatedAt).toLocaleTimeString()}` : 'CONNECTING...'}
              </span>
            </div>
            <div style={{ color: '#F8FAFC', fontSize: '1.15rem', fontWeight: 800, marginTop: '4px', letterSpacing: '0.6px' }}>
              {focusedClient
                ? `HQ // ${(focusedClient.displayName || focusedClient.username).toUpperCase()} — Focused Client Account & Support View`
                : 'HQ // MIKE — Client Billing, Kill-Switch & Contabo France Cockpit'}
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            {focusedClient && (
              <button
                type="button"
                onClick={() => setFocusedTenant('')}
                title="Return to the full HQ // MIKE master overview across all clients and servers"
                style={{
                  padding: '7px 13px',
                  background: 'linear-gradient(135deg, #3a2810 0%, #1c1306 100%)',
                  border: '1px solid #DAA520',
                  borderRadius: '4px',
                  color: '#FFE082',
                  fontSize: '10.5px',
                  fontWeight: 800,
                  cursor: 'pointer'
                }}
              >
                &larr; FULL HQ // MIKE
              </button>
            )}
            {!focusedClient && (
              <button
                type="button"
                onClick={handleRunSentinel}
                disabled={sentinelRunning}
                title="Audit all client PayFast billing cycles, flag overdue accounts, and check Contabo France VPS capacity"
                style={{
                  padding: '7px 13px',
                  background: 'linear-gradient(135deg, #064e3b 0%, #042f2e 100%)',
                  border: '1px solid #34d399',
                  borderRadius: '4px',
                  color: '#6ee7b7',
                  fontSize: '10.5px',
                  fontWeight: 800,
                  cursor: 'pointer',
                  letterSpacing: '0.8px'
                }}
              >
                {sentinelRunning ? 'SCANNING...' : 'RUN SENTINEL SCAN'}
              </button>
            )}
            <button
              type="button"
              onClick={fetchOverview}
              disabled={loading}
              title="Pull the latest client roster, PayFast billing status, disk usage, and Contabo France metrics"
              style={{
                padding: '7px 13px',
                backgroundColor: '#131924',
                border: '1px solid #DAA520',
                borderRadius: '4px',
                color: '#FFE082',
                fontSize: '10.5px',
                fontWeight: 800,
                cursor: 'pointer',
                letterSpacing: '0.8px'
              }}
            >
              {loading ? 'REFRESHING...' : 'REFRESH TELEMETRY'}
            </button>
            <button
              type="button"
              onClick={onClose}
              title="Close HQ Cockpit (Esc)"
              style={{
                padding: '7px 12px',
                backgroundColor: '#141923',
                border: '1px solid #334155',
                borderRadius: '4px',
                color: '#cbd5e1',
                fontSize: '11px',
                fontWeight: 800,
                cursor: 'pointer'
              }}
            >
              [ ESC ]
            </button>
          </div>
        </div>

        {errorMsg && (
          <div
            style={{
              padding: '10px 14px',
              backgroundColor: 'rgba(239,68,68,0.16)',
              border: '1px solid #ef4444',
              borderRadius: '4px',
              color: '#fca5a5',
              fontSize: '11px'
            }}
          >
            [HQ // MIKE ERROR]: {errorMsg}
          </div>
        )}

        {/* FOCUSED CLIENT VIEW (WHEN VIEWING A SPECIFIC CLIENT LIKE ADINE) */}
        {focusedClient ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '10px' }}>
              {[
                { label: 'PLAN TIER', value: focusedClient.planTier, sub: `R ${focusedClient.monthlyZar}/mo`, color: '#DAA520' },
                {
                  label: 'BILLING STATUS',
                  value: focusedClient.billingStatus,
                  sub: focusedClient.nextBillingDate
                    ? `Next cycle: ${focusedClient.nextBillingDate}`
                    : focusedClient.daysSincePayment !== null
                    ? `Paid ${focusedClient.daysSincePayment}d ago`
                    : 'No PayFast cycle yet',
                  color: badgeStyle(focusedClient.billingStatus).color
                },
                {
                  label: 'HOSTING NODE',
                  value: focusedClient.hostingMode,
                  sub: focusedClient.proxyUrl ? focusedClient.proxyUrl : 'Toggle below to reassign',
                  color: '#38bdf8'
                },
                {
                  label: 'DISK & CREDITS',
                  value: `${focusedClient.diskUsedMb} / ${focusedClient.storageQuotaMb} MB`,
                  sub: `AI Credits: $${Number(focusedClient.creditBalanceUsd || 0).toFixed(2)}`,
                  color: '#10b981'
                }
              ].map((card, i) => (
                <div key={i} style={{ backgroundColor: '#06090f', border: `1px solid ${card.color}55`, borderRadius: '5px', padding: '12px' }}>
                  <div style={{ fontSize: '9.5px', color: '#94a3b8', fontWeight: 700 }}>{card.label}</div>
                  <div style={{ fontSize: '1.08rem', color: card.color, fontWeight: 900, marginTop: '4px' }}>{card.value}</div>
                  <div style={{ fontSize: '9.5px', color: '#64748b', marginTop: '3px', wordBreak: 'break-all' }}>{card.sub}</div>
                </div>
              ))}
            </div>

            <div style={{ backgroundColor: '#06090f', border: '1px solid #1e293b', borderRadius: '5px', padding: '14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
              <div>
                <div style={{ color: '#F8FAFC', fontSize: '11.5px', fontWeight: 800 }}>
                  ACCOUNT DETAILS // {focusedClient.displayName || focusedClient.username} ({focusedClient.tenantId})
                  {focusedClient.businessName ? ` • ${focusedClient.businessName}` : ''}
                </div>
                <div style={{ color: '#94a3b8', fontSize: '10.5px', marginTop: '4px' }}>
                  Email: {focusedClient.customerEmail || 'Not recorded'}
                  {focusedClient.phoneNumber ? ` • Phone: ${focusedClient.phoneNumber}` : ''}
                  {focusedClient.timezone ? ` • TZ: ${focusedClient.timezone}` : ''}
                  {' '}• Last Seen: {focusedClient.lastLogin ? new Date(focusedClient.lastLogin).toLocaleString() : 'Never'}
                </div>
              </div>

              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                {focusedClient.customerEmail && (
                  <a
                    href={`mailto:${focusedClient.customerEmail}?subject=MCNC%20Account%20Support%20—%20${encodeURIComponent(focusedClient.username)}`}
                    style={{
                      padding: '7px 12px',
                      borderRadius: '4px',
                      border: '1px solid #38bdf8',
                      backgroundColor: 'rgba(56,189,248,0.16)',
                      color: '#7dd3fc',
                      fontSize: '10px',
                      fontWeight: 800,
                      textDecoration: 'none'
                    }}
                  >
                    EMAIL CLIENT
                  </a>
                )}
                <button
                  type="button"
                  disabled={busyUserId === focusedClient.userId}
                  onClick={() => handleToggleHosting(focusedClient)}
                  title="Reassign this client between Contabo France managed hosting and their own BYO-VPS"
                  style={{
                    padding: '7px 12px',
                    borderRadius: '4px',
                    border: '1px solid #a78bfa',
                    backgroundColor: 'rgba(167,139,250,0.16)',
                    color: '#c4b5fd',
                    fontSize: '10px',
                    fontWeight: 800,
                    cursor: 'pointer'
                  }}
                >
                  SWITCH TO {focusedClient.hostingMode === 'CONTABO-FR' ? 'BYO-VPS' : 'CONTABO-FR'}
                </button>
                <button
                  type="button"
                  disabled={busyUserId === focusedClient.userId}
                  onClick={() => handleToggleStatus(focusedClient)}
                  title="Immediately suspend or reactivate this client seat"
                  style={{
                    padding: '7px 12px',
                    borderRadius: '4px',
                    border: focusedClient.accountStatus === 'SUSPENDED' ? '1px solid #10b981' : '1px solid #ef4444',
                    backgroundColor: focusedClient.accountStatus === 'SUSPENDED' ? 'rgba(16,185,129,0.22)' : 'rgba(239,68,68,0.22)',
                    color: focusedClient.accountStatus === 'SUSPENDED' ? '#6ee7b7' : '#fca5a5',
                    fontSize: '10px',
                    fontWeight: 900,
                    cursor: 'pointer'
                  }}
                >
                  {focusedClient.accountStatus === 'SUSPENDED' ? 'REACTIVATE SEAT' : 'SUSPEND / CUT OFF'}
                </button>
              </div>
            </div>

            <div style={{ backgroundColor: '#06090f', border: '1px solid #1e293b', borderRadius: '5px', padding: '13px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div style={{ color: '#FFE082', fontSize: '11px', fontWeight: 800, letterSpacing: '0.8px' }}>
                CLIENT SUPPORT TICKETS ({focusedClientTickets.length})
              </div>
              {renderTicketList(focusedClientTickets, 'No support tickets logged for this client.')}
            </div>
          </div>
        ) : (
          <>
            {/* KPI SUMMARY STRIP */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '10px' }}>
              {[
                {
                  label: 'REGISTERED CLIENTS',
                  value: summary.totalRegistered,
                  sub: `${summary.suspendedCount} suspended seat(s)`,
                  color: '#38bdf8'
                },
                {
                  label: 'ACTIVE PAYING',
                  value: summary.activePayingCount,
                  sub: `${summary.abandonedCheckoutsCount} pending checkout(s)`,
                  color: '#10b981'
                },
                {
                  label: 'MONTHLY RECURRING (MRR)',
                  value: `R ${summary.mrrZar.toLocaleString()}`,
                  sub: 'PayFast confirmed cycles',
                  color: '#DAA520'
                },
                {
                  label: 'OVERDUE / AT RISK',
                  value: `${summary.overdueOrUnpaidCount} (R ${summary.atRiskZar.toLocaleString()})`,
                  sub: 'Cutoff candidates flagged',
                  color: summary.overdueOrUnpaidCount > 0 ? '#ef4444' : '#94a3b8'
                },
                {
                  label: 'HOSTING / TICKETS',
                  value: `${summary.contaboHostedCount} FR / ${summary.byoVpsCount} BYO`,
                  sub: `${summary.openTicketsCount || 0} open support ticket(s)`,
                  color: '#C5BD9F'
                }
              ].map((kpi, idx) => (
                <div
                  key={idx}
                  style={{
                    backgroundColor: '#06090f',
                    border: `1px solid ${kpi.color}55`,
                    borderRadius: '5px',
                    padding: '11px 13px'
                  }}
                >
                  <div style={{ fontSize: '9.5px', color: '#94a3b8', fontWeight: 700, letterSpacing: '0.8px' }}>
                    {kpi.label}
                  </div>
                  <div style={{ fontSize: '1.15rem', color: kpi.color, fontWeight: 900, marginTop: '4px' }}>
                    {kpi.value}
                  </div>
                  <div style={{ fontSize: '9.5px', color: '#64748b', marginTop: '3px' }}>{kpi.sub}</div>
                </div>
              ))}
            </div>

            {/* MIDDLE ROW: CONTABO FRANCE VPS GAUGE + AUTONOMOUS HQ SENTINEL */}
            <div style={{ display: 'grid', gridTemplateColumns: '1.1fr 1fr', gap: '12px' }}>
              {/* CONTABO FRANCE CAPACITY PANEL */}
              <div
                style={{
                  backgroundColor: '#06090f',
                  border: '1px solid #1e293b',
                  borderRadius: '5px',
                  padding: '13px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <div style={{ color: '#FFE082', fontSize: '11px', fontWeight: 800, letterSpacing: '0.8px' }}>
                      CONTABO FRANCE VPS // CAPACITY &amp; UPGRADE RADAR
                    </div>
                    <div style={{ color: '#64748b', fontSize: '9.5px', marginTop: '2px' }}>
                      Node: {contabo.nodeLabel} • Status:{' '}
                      <span style={{ color: contabo.online ? '#10b981' : '#f59e0b', fontWeight: 700 }}>
                        {contabo.online ? 'ONLINE (TAILSCALE)' : contabo.configured ? 'OFFLINE / TIMEOUT' : 'UNLINKED'}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowProbeGuide((prev) => !prev)}
                    title="Show instructions to connect your Contabo France VPS Tailscale telemetry probe"
                    style={{
                      padding: '4px 9px',
                      backgroundColor: '#111827',
                      border: '1px solid #334155',
                      borderRadius: '4px',
                      color: '#93c5fd',
                      fontSize: '9.5px',
                      fontWeight: 700,
                      cursor: 'pointer'
                    }}
                  >
                    {showProbeGuide ? 'HIDE PROBE SCRIPT' : 'CONTABO PROBE SETUP'}
                  </button>
                </div>

                {/* CAPACITY BARS */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '8px' }}>
                  {[
                    {
                      label: 'MANAGED TENANT SLOTS',
                      pct: slotPct,
                      detail: `${summary.contaboHostedCount} / ${contabo.maxTenants || 10} seats`
                    },
                    {
                      label: 'CPU LOAD',
                      pct: contabo.cpuPercent ?? 0,
                      detail: contabo.online ? `${contabo.cpuPercent}%` : 'Awaiting probe'
                    },
                    {
                      label: 'RAM UTILIZATION',
                      pct: contabo.ramPercent ?? 0,
                      detail: contabo.online ? `${contabo.ramUsedGb} / ${contabo.ramTotalGb} GB (${contabo.ramPercent}%)` : 'Awaiting probe'
                    },
                    {
                      label: 'NVME DISK',
                      pct: contabo.diskPercent ?? 0,
                      detail: contabo.online ? `${contabo.diskUsedGb} / ${contabo.diskTotalGb} GB (${contabo.diskPercent}%)` : 'Awaiting probe'
                    }
                  ].map((bar, bIdx) => {
                    const barColor = bar.pct >= 80 ? '#ef4444' : bar.pct >= 65 ? '#f59e0b' : '#10b981';
                    return (
                      <div
                        key={bIdx}
                        style={{
                          backgroundColor: '#0b1019',
                          border: '1px solid #182232',
                          borderRadius: '4px',
                          padding: '8px 10px'
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '9.5px', marginBottom: '4px' }}>
                          <span style={{ color: '#cbd5e1', fontWeight: 700 }}>{bar.label}</span>
                          <span style={{ color: barColor, fontWeight: 800 }}>{bar.detail}</span>
                        </div>
                        <div style={{ height: '6px', backgroundColor: '#161e2e', borderRadius: '3px', overflow: 'hidden' }}>
                          <div
                            style={{
                              width: `${Math.min(100, Math.max(2, bar.pct))}%`,
                              height: '100%',
                              backgroundColor: barColor,
                              transition: 'width 0.3s ease'
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>

                {showProbeGuide && (
                  <div
                    style={{
                      backgroundColor: '#05070c',
                      border: '1px solid #2b3545',
                      borderRadius: '4px',
                      padding: '9px',
                      fontSize: '9.5px',
                      color: '#cbd5e1',
                      lineHeight: 1.45
                    }}
                  >
                    <div style={{ color: '#DAA520', fontWeight: 800, marginBottom: '4px' }}>
                      30-Line Contabo France Tailscale Telemetry Agent (Port 9105):
                    </div>
                    <div>
                      1. Add <code style={{ color: '#6ee7b7' }}>CONTABO_TELEMETRY_URL=http://&lt;CONTABO_TAILSCALE_IP&gt;:9105</code> and{' '}
                      <code style={{ color: '#6ee7b7' }}>CONTABO_MAX_TENANTS=10</code> to <code style={{ color: '#FFE082' }}>MCNC/.env</code>.
                    </div>
                    <div style={{ marginTop: '3px' }}>
                      2. Run a tiny Node/Python HTTP server on Contabo bound to its Tailscale IP returning JSON:{' '}
                      <code style={{ color: '#93c5fd' }}>{'{ cpuPercent, ramPercent, ramUsedGb, ramTotalGb, diskPercent, diskUsedGb, diskTotalGb, uptimeHours }'}</code>.
                    </div>
                  </div>
                )}
              </div>

              {/* AUTONOMOUS HQ SENTINEL PANEL */}
              <div
                style={{
                  backgroundColor: '#06090f',
                  border: '1px solid #1e293b',
                  borderRadius: '5px',
                  padding: '13px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '8px'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <div style={{ color: '#34d399', fontSize: '11px', fontWeight: 800, letterSpacing: '0.8px' }}>
                      AUTONOMOUS HQ SENTINEL // EXCEPTION RADAR
                    </div>
                    <div style={{ color: '#64748b', fontSize: '9.5px', marginTop: '2px' }}>
                      15-Min Background Sweep • Last Run:{' '}
                      {sentinel.lastRunAt ? new Date(sentinel.lastRunAt).toLocaleTimeString() : 'Armed on boot'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleToggleAutoCutoff}
                    title="Toggle between automatic cutoff after 38 overdue days or manual owner approval"
                    style={{
                      padding: '4px 9px',
                      backgroundColor: sentinel.autoSuspendEnabled ? 'rgba(239,68,68,0.2)' : '#111827',
                      border: sentinel.autoSuspendEnabled ? '1px solid #ef4444' : '1px solid #334155',
                      borderRadius: '4px',
                      color: sentinel.autoSuspendEnabled ? '#fca5a5' : '#94a3b8',
                      fontSize: '9.5px',
                      fontWeight: 800,
                      cursor: 'pointer'
                    }}
                  >
                    {sentinel.autoSuspendEnabled
                      ? `AUTO-CUTOFF: ON (${sentinel.autoSuspendAfterDays || 38}D)`
                      : 'AUTO-CUTOFF: MANUAL APPROVAL'}
                  </button>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '155px', overflowY: 'auto' }}>
                  {alerts.map((al) => {
                    const sevColor =
                      al.severity === 'CRITICAL'
                        ? '#ef4444'
                        : al.severity === 'WARN'
                        ? '#f59e0b'
                        : al.severity === 'OK'
                        ? '#10b981'
                        : '#38bdf8';
                    return (
                      <div
                        key={al.id}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: '10px',
                          padding: '7px 10px',
                          backgroundColor: '#0b1019',
                          border: `1px solid ${sevColor}55`,
                          borderRadius: '4px'
                        }}
                      >
                        <div>
                          <div style={{ color: sevColor, fontSize: '10px', fontWeight: 800 }}>
                            [{al.severity}] {al.title}
                          </div>
                          <div style={{ color: '#94a3b8', fontSize: '9.5px', marginTop: '2px' }}>{al.detail}</div>
                        </div>
                        {al.userId && (
                          <button
                            type="button"
                            onClick={() =>
                              handleToggleStatus({
                                userId: al.userId,
                                username: al.username,
                                tenantId: al.tenantId,
                                accountStatus: 'ACTIVE'
                              })
                            }
                            style={{
                              padding: '4px 8px',
                              backgroundColor: 'rgba(239,68,68,0.2)',
                              border: '1px solid #ef4444',
                              borderRadius: '3px',
                              color: '#fca5a5',
                              fontSize: '9px',
                              fontWeight: 800,
                              cursor: 'pointer',
                              whiteSpace: 'nowrap'
                            }}
                          >
                            CUT OFF
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* CLIENT ROSTER & 1-CLICK KILL SWITCH TABLE */}
            <div
              style={{
                backgroundColor: '#06090f',
                border: '1px solid #1e293b',
                borderRadius: '5px',
                padding: '13px',
                display: 'flex',
                flexDirection: 'column',
                gap: '10px'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                <div style={{ color: '#F8FAFC', fontSize: '11px', fontWeight: 800, letterSpacing: '0.8px' }}>
                  CLIENT ROSTER, HOSTING ALLOCATION &amp; INSTANT KILL-SWITCH ({clients.length})
                </div>
                <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap' }}>
                  {[
                    { id: 'ALL', label: 'ALL' },
                    { id: 'PAYING', label: 'PAYING' },
                    { id: 'OVERDUE', label: 'OVERDUE / UNPAID' },
                    { id: 'CONTABO', label: 'CONTABO-FR' },
                    { id: 'BYO', label: 'BYO-VPS' },
                    { id: 'SUSPENDED', label: 'SUSPENDED' }
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setFilterMode(tab.id)}
                      style={{
                        padding: '4px 9px',
                        borderRadius: '3px',
                        border: filterMode === tab.id ? '1px solid #DAA520' : '1px solid #263042',
                        backgroundColor: filterMode === tab.id ? 'rgba(218,165,32,0.18)' : '#0d121b',
                        color: filterMode === tab.id ? '#FFE082' : '#94a3b8',
                        fontSize: '9.5px',
                        fontWeight: 800,
                        cursor: 'pointer'
                      }}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '10.5px', textAlign: 'left' }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid #1e293b', color: '#94a3b8', fontSize: '9.5px' }}>
                      <th style={{ padding: '8px' }}>CLIENT / CONTACT</th>
                      <th style={{ padding: '8px' }}>PLAN &amp; MRR</th>
                      <th style={{ padding: '8px' }}>HOSTING NODE</th>
                      <th style={{ padding: '8px' }}>BILLING STATUS</th>
                      <th style={{ padding: '8px' }}>DISK / CREDITS</th>
                      <th style={{ padding: '8px' }}>LAST SEEN</th>
                      <th style={{ padding: '8px', textAlign: 'right' }}>ACCESS CONTROL</th>
                    </tr>
                  </thead>
                  <tbody>
                    {clients.map((c) => {
                      const st = badgeStyle(c.billingStatus);
                      const isExec = c.role === 'EXEC_ADMIN';
                      const isSuspended = c.accountStatus === 'SUSPENDED';
                      return (
                        <tr
                          key={c.userId}
                          style={{
                            borderBottom: '1px solid #111827',
                            backgroundColor: isSuspended ? 'rgba(239,68,68,0.06)' : 'transparent'
                          }}
                        >
                          <td style={{ padding: '8px' }}>
                            <div
                              onClick={() => !isExec && setFocusedTenant(c.tenantId)}
                              style={{ color: '#F8FAFC', fontWeight: 800, cursor: isExec ? 'default' : 'pointer', textDecoration: isExec ? 'none' : 'underline dotted #475569' }}
                              title={isExec ? '' : 'Click to open focused client dossier'}
                            >
                              {c.displayName || c.username}{' '}
                              <span style={{ color: '#64748b', fontWeight: 400 }}>({c.tenantId})</span>
                            </div>
                            {c.businessName && (
                              <div style={{ color: '#DAA520', fontSize: '9.5px', fontWeight: 700 }}>{c.businessName}</div>
                            )}
                            {(c.customerEmail || c.phoneNumber) && (
                              <div style={{ color: '#64748b', fontSize: '9.5px' }}>
                                {[c.customerEmail, c.phoneNumber].filter(Boolean).join(' • ')}
                              </div>
                            )}
                          </td>

                          <td style={{ padding: '8px' }}>
                            <div style={{ color: '#FFE082', fontWeight: 700 }}>{c.planTier}</div>
                            <div style={{ color: '#94a3b8', fontSize: '9.5px' }}>
                              {isExec ? 'OWNER SEAT' : `R ${c.monthlyZar}/mo`}
                            </div>
                          </td>

                          <td style={{ padding: '8px' }}>
                            {isExec ? (
                              <span style={{ color: '#DAA520', fontWeight: 700 }}>BASE-1-MASTER</span>
                            ) : (
                              <div>
                                <button
                                  type="button"
                                  disabled={busyUserId === c.userId}
                                  onClick={() => handleToggleHosting(c)}
                                  title="Click to switch hosting classification between CONTABO-FR and BYO-VPS"
                                  style={{
                                    padding: '3px 8px',
                                    borderRadius: '3px',
                                    border:
                                      c.hostingMode === 'CONTABO-FR'
                                        ? '1px solid #38bdf8'
                                        : '1px solid #a78bfa',
                                    backgroundColor:
                                      c.hostingMode === 'CONTABO-FR'
                                        ? 'rgba(56,189,248,0.14)'
                                        : 'rgba(167,139,250,0.14)',
                                    color: c.hostingMode === 'CONTABO-FR' ? '#7dd3fc' : '#c4b5fd',
                                    fontSize: '9.5px',
                                    fontWeight: 800,
                                    cursor: 'pointer'
                                  }}
                                >
                                  {c.hostingMode}
                                </button>
                                {c.hostingMode === 'BYO-VPS' && c.proxyUrl && (
                                  <div style={{ color: '#94a3b8', fontSize: '9px', marginTop: '2px', maxWidth: '175px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={c.proxyUrl}>
                                    {c.proxyUrl}
                                  </div>
                                )}
                              </div>
                            )}
                          </td>

                          <td style={{ padding: '8px' }}>
                            <span
                              style={{
                                padding: '3px 8px',
                                borderRadius: '3px',
                                backgroundColor: st.bg,
                                border: `1px solid ${st.border}`,
                                color: st.color,
                                fontSize: '9.5px',
                                fontWeight: 800
                              }}
                            >
                              {c.billingStatus}
                            </span>
                            {c.daysSincePayment !== null && !isExec && (
                              <div style={{ color: '#64748b', fontSize: '9px', marginTop: '2px' }}>
                                Paid {c.daysSincePayment}d ago{c.nextBillingDate ? ` • Next ${c.nextBillingDate}` : ''}
                              </div>
                            )}
                          </td>

                          <td style={{ padding: '8px', color: '#cbd5e1' }}>
                            <div>{c.diskUsedMb} / {c.storageQuotaMb} MB</div>
                            {!isExec && (
                              <div style={{ color: '#10b981', fontSize: '9px' }}>
                                Credits: ${Number(c.creditBalanceUsd || 0).toFixed(2)}
                              </div>
                            )}
                          </td>

                          <td style={{ padding: '8px', color: '#94a3b8', fontSize: '9.5px' }}>
                            {c.lastLogin ? new Date(c.lastLogin).toLocaleDateString() : 'Never'}
                          </td>

                          <td style={{ padding: '8px', textAlign: 'right' }}>
                            {isExec ? (
                              <span style={{ color: '#DAA520', fontSize: '9.5px', fontWeight: 800 }}>
                                PROTECTED
                              </span>
                            ) : (
                              <button
                                type="button"
                                disabled={busyUserId === c.userId}
                                onClick={() => handleToggleStatus(c)}
                                style={{
                                  padding: '5px 11px',
                                  borderRadius: '4px',
                                  border: isSuspended ? '1px solid #10b981' : '1px solid #ef4444',
                                  backgroundColor: isSuspended
                                    ? 'rgba(16,185,129,0.22)'
                                    : 'rgba(239,68,68,0.22)',
                                  color: isSuspended ? '#6ee7b7' : '#fca5a5',
                                  fontSize: '9.5px',
                                  fontWeight: 900,
                                  cursor: 'pointer',
                                  letterSpacing: '0.6px'
                                }}
                              >
                                {busyUserId === c.userId
                                  ? 'WORKING...'
                                  : isSuspended
                                  ? 'REACTIVATE'
                                  : 'SUSPEND / CUT OFF'}
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* CLIENT SUPPORT TICKETS LEDGER */}
            <div
              style={{
                backgroundColor: '#06090f',
                border: '1px solid #1e293b',
                borderRadius: '5px',
                padding: '13px',
                display: 'flex',
                flexDirection: 'column',
                gap: '8px'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ color: '#FFE082', fontSize: '11px', fontWeight: 800, letterSpacing: '0.8px' }}>
                  CLIENT SUPPORT TICKETS // support@rhythmtradingco.com ({summary.openTicketsCount || 0} OPEN / {allTickets.length} TOTAL)
                </div>
              </div>
              {renderTicketList(allTickets, 'No client support tickets logged yet.')}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
