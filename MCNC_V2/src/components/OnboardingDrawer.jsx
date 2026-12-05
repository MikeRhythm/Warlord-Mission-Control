import React, { useState, useEffect } from 'react';
import {
  CheckCircle2, Circle, Clock, ShieldCheck, ExternalLink,
  AlertTriangle, Server, Key, Cpu, Rocket, X, ArrowRight
} from 'lucide-react';

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

export function getActiveOperator() {
  try {
    const rawUser = localStorage.getItem('mcnc_auth_user');
    if (rawUser) {
      const parsed = JSON.parse(rawUser);
      if (parsed?.username) return { username: String(parsed.username).trim(), role: parsed.role || 'CLIENT', plan: parsed.plan || 'MANAGED_1449' };
    }
    const tenant = localStorage.getItem('mcnc_active_tenant');
    if (tenant) return { username: String(tenant).trim(), role: tenant === 'Mike' ? 'EXEC_ADMIN' : 'CLIENT', plan: 'MANAGED_1449' };
  } catch (e) {}
  return { username: 'Mike', role: 'EXEC_ADMIN', plan: 'MANAGED_1449' };
}

export function getTenantStorageKey(baseKey, username) {
  const safeOp = String(username || 'Mike').replace(/[^a-zA-Z0-9_-]/g, '_');
  return `${baseKey}__${safeOp}`;
}

export function getOnboardingTelemetry() {
  const op = getActiveOperator();
  const isMaster = op.username.toLowerCase() === 'mike';

  // 1. Check API Keys in Tab 14 scoped vault
  let pools = [];
  try {
    const raw = localStorage.getItem(getTenantStorageKey('MCNC_PROVIDER_KEY_POOLS_V9', op.username));
    pools = raw ? JSON.parse(raw) : [];
  } catch (e) {}

  const countValid = (id) => {
    const p = pools.find((item) => item.id === id);
    if (!p || !Array.isArray(p.keys)) return isMaster ? 1 : 0;
    return p.keys.filter((k) => k.status === 'VALID').length;
  };

  const nimKeys = countValid('nvidia_nim');
  const geminiKeys = countValid('gemini');
  const groqKeys = countValid('groq');
  const openrouterKeys = countValid('openrouter');
  const paidKeys = countValid('anthropic') + countValid('xai') + countValid('openai');
  const kaggleReady = countValid('kaggle') > 0;
  const totalCoreKeys = nimKeys + geminiKeys + groqKeys;

  // 2. Check 7-Day NVIDIA NIM Key Harvest Timer
  const lastNimRaw = localStorage.getItem(getTenantStorageKey('MCNC_LAST_NIM_KEY_AT', op.username));
  const lastNimAt = lastNimRaw ? Number(lastNimRaw) : 0;
  const elapsedMs = lastNimAt > 0 ? Date.now() - lastNimAt : SEVEN_DAYS_MS + 1;
  const nimHarvestDue = nimKeys === 0 || elapsedMs >= SEVEN_DAYS_MS;
  const daysUntilNextNim = nimHarvestDue ? 0 : Math.ceil((SEVEN_DAYS_MS - elapsedMs) / (24 * 60 * 60 * 1000));

  // 3. Check Manual Checklist Toggles (VPS / Payment Portal)
  let manualFlags = {};
  try {
    const rawFlags = localStorage.getItem(getTenantStorageKey('MCNC_ONBOARDING_FLAGS_V1', op.username));
    manualFlags = rawFlags ? JSON.parse(rawFlags) : {};
  } catch (e) {}

  const storedPlan = manualFlags.planType || op.plan || 'MANAGED_1449';
  const isManagedCloud = storedPlan === 'MANAGED_1449' || isMaster;
  const vpsReady = isManagedCloud ? true : Boolean(manualFlags.vpsReady);
  const paymentReady = isMaster ? true : Boolean(manualFlags.paymentReady);

  return {
    operator: op,
    isMaster,
    storedPlan,
    isManagedCloud,
    vpsReady,
    paymentReady,
    nimKeys,
    geminiKeys,
    groqKeys,
    openrouterKeys,
    paidKeys,
    kaggleReady,
    totalCoreKeys,
    nimHarvestDue,
    daysUntilNextNim,
    manualFlags
  };
}

// Determines whether the Metal Midnight header button should glow Goldenrod or stay dimmed
export function evaluateOnboardingUrgency(activeTabId) {
  const t = getOnboardingTelemetry();
  const tab = String(activeTabId || '').toUpperCase();

  if (tab.includes('14') || tab.includes('PIPE')) {
    return {
      urgent: t.totalCoreKeys === 0 || t.nimHarvestDue,
      badge: t.totalCoreKeys === 0 ? 'KEYS NEEDED' : t.nimHarvestDue ? 'NIM KEY DUE' : 'READY'
    };
  }
  if (tab.includes('10') || tab.includes('TOKEN')) {
    return {
      urgent: t.nimHarvestDue,
      badge: t.nimHarvestDue ? 'NIM ROTATION DUE' : 'OPTIMAL'
    };
  }
  if (tab.includes('06') || tab.includes('LAUNCH')) {
    return {
      urgent: !t.vpsReady || !t.paymentReady,
      badge: (!t.vpsReady || !t.paymentReady) ? 'SETUP DUE' : 'READY'
    };
  }

  // All other tabs require zero user setup — keep Metal Midnight button dimmed
  return { urgent: false, badge: 'CLEAR' };
}

export default function OnboardingDrawer({ isOpen, onClose, activeTabId, onNavigateTab }) {
  const [telemetry, setTelemetry] = useState(() => getOnboardingTelemetry());

  const refreshTelemetry = () => setTelemetry(getOnboardingTelemetry());

  useEffect(() => {
    if (isOpen) refreshTelemetry();
    window.addEventListener('mcnc-onboarding-updated', refreshTelemetry);
    window.addEventListener('storage', refreshTelemetry);
    return () => {
      window.removeEventListener('mcnc-onboarding-updated', refreshTelemetry);
      window.removeEventListener('storage', refreshTelemetry);
    };
  }, [isOpen, activeTabId]);

  if (!isOpen) return null;

  const toggleManualFlag = (key, value) => {
    const nextFlags = { ...telemetry.manualFlags, [key]: value };
    localStorage.setItem(
      getTenantStorageKey('MCNC_ONBOARDING_FLAGS_V1', telemetry.operator.username),
      JSON.stringify(nextFlags)
    );
    window.dispatchEvent(new Event('mcnc-onboarding-updated'));
    refreshTelemetry();
  };

  const markNimHarvestedNow = () => {
    localStorage.setItem(
      getTenantStorageKey('MCNC_LAST_NIM_KEY_AT', telemetry.operator.username),
      String(Date.now())
    );
    window.dispatchEvent(new Event('mcnc-onboarding-updated'));
    refreshTelemetry();
  };

  const tab = String(activeTabId || '').toUpperCase();
  const isTab06 = tab.includes('06') || tab.includes('LAUNCH');
  const isTab10 = tab.includes('10') || tab.includes('TOKEN');
  const isTab14 = tab.includes('14') || tab.includes('PIPE');

  const completedSteps = [
    telemetry.vpsReady,
    telemetry.paymentReady,
    telemetry.nimKeys > 0,
    telemetry.geminiKeys > 0 || telemetry.groqKeys > 0,
    !telemetry.nimHarvestDue
  ].filter(Boolean).length;

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex justify-end font-mono select-none">
      <div className="w-[540px] max-w-full h-full bg-[#090d16] border-l border-[#DAA520]/60 flex flex-col shadow-[0_0_30px_rgba(0,0,0,0.9)]">
        
        {/* Metal Midnight Header */}
        <div
          className="p-4 border-b border-[#1e293b] flex items-center justify-between"
          style={{ background: 'linear-gradient(135deg, #162238 0%, #0f172a 60%, #1e293b 100%)' }}
        >
          <div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#fbbf24]" />
              <span className="text-xs font-bold tracking-widest text-[#fbbf24] uppercase">
                CLIENT ONBOARDING & READINESS // {telemetry.operator.username.toUpperCase()}
              </span>
            </div>
            <span className="text-[9px] text-[#94a3b8] block mt-0.5">
              STATION: {tab || 'SYSTEM'} &bull; OVERALL READINESS: {completedSteps} / 5 VERIFIED
            </span>
          </div>
          <button
            onClick={onClose}
            className="px-2.5 py-1 rounded bg-[#080c14] border border-[#334155] text-[#fbbf24] hover:border-[#fbbf24] text-[10px] font-bold cursor-pointer flex items-center gap-1"
          >
            <X className="w-3 h-3" /> CLOSE
          </button>
        </div>

        {/* Plan Selector Switcher (BYO-VPS R899 vs Managed Cloud R1,449) */}
        <div className="px-4 py-2.5 bg-[#0b111e] border-b border-[#1e293b] flex items-center justify-between gap-2">
          <span className="text-[9px] text-[#94a3b8] uppercase font-bold">ACTIVE SUBSCRIPTION TIER:</span>
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => toggleManualFlag('planType', 'MANAGED_1449')}
              className={`px-2 py-1 rounded text-[9px] font-bold border cursor-pointer transition-all ${
                telemetry.isManagedCloud
                  ? 'bg-[#162238] border-[#fbbf24] text-[#fbbf24]'
                  : 'bg-[#080c14] border-[#1e293b] text-[#64748b] hover:text-gray-300'
              }`}
            >
              MANAGED CLOUD (R1,449/MO)
            </button>
            <button
              onClick={() => toggleManualFlag('planType', 'BYO_899')}
              className={`px-2 py-1 rounded text-[9px] font-bold border cursor-pointer transition-all ${
                !telemetry.isManagedCloud
                  ? 'bg-[#162238] border-[#fbbf24] text-[#fbbf24]'
                  : 'bg-[#080c14] border-[#1e293b] text-[#64748b] hover:text-gray-300'
              }`}
            >
              BYO-VPS (R899/MO)
            </button>
          </div>
        </div>

        {/* Scrollable Checklist Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4 custom-scrollbar text-[10px]">
          
          {/* THE 80/20 ENGINE RULE & $20 OPENROUTER ADVANTAGE */}
          <div className="bg-[#080c14] border border-[#38bdf8]/40 rounded p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-bold text-[#38bdf8] uppercase tracking-wider text-[9.5px]">
                THE 80/20 ENGINE RULE // MAXIMUM BANG FOR YOUR BUCK
              </span>
              <span className="text-[8px] font-bold px-2 py-0.5 rounded bg-[#38bdf8]/10 text-[#38bdf8] border border-[#38bdf8]/30">
                COST GUARDIAN
              </span>
            </div>

            <div className="space-y-1.5 text-[9px] text-[#cbd5e1] leading-relaxed">
              <p>
                <strong className="text-[#10b981]">1. Free Workhorses for the Grunt Work ($0):</strong> Use your free-tier pools (<strong>NVIDIA NIM</strong>, <strong>Google AI Studio</strong>, <strong>Groq</strong>, and <strong>Kaggle</strong>) for 80–90% of daily drafting, summaries, and routine tasks.
              </p>
              <p>
                <strong className="text-[#fbbf24]">2. Top-Tier Heavy Hitters Only for Heavy Lifting:</strong> Reserve frontier models (<strong>Claude</strong>, <strong>GPT</strong>, <strong>Grok</strong>, <strong>DeepSeek-R1</strong>) strictly for complex coding, deep reasoning, and final executive polish.
              </p>
              <p>
                <strong className="text-[#a855f7]">3. Cancel $20/Mo Single Subscriptions — Put $20 in OpenRouter:</strong> Standard $20/mo subscriptions for Claude, ChatGPT, and Grok ($60/mo total) are <strong>"use it or lose it"</strong> every 30 days. Load <strong>$20 into OpenRouter</strong> instead: you unlock <em>all</em> top-tier models through one key, and <strong>there is no "use it or lose it" expiry</strong>—your balance stays in your account until you use it.
              </p>
            </div>
          </div>

          {/* 7-DAY NVIDIA NIM HARVEST GUARDRAIL CARD (SHOWN ON TAB 10, TAB 14, OR WHEN DUE) */}
          {(isTab10 || isTab14 || telemetry.nimHarvestDue) && (
            <div className={`rounded border p-3 space-y-2 ${
              telemetry.nimHarvestDue
                ? 'bg-[#162238]/90 border-[#fbbf24]/70 shadow-[0_0_15px_rgba(251,191,36,0.15)]'
                : 'bg-[#080c14] border-[#1e293b]'
            }`}>
              <div className="flex items-center justify-between">
                <span className="font-bold text-[#fbbf24] flex items-center gap-1.5 uppercase">
                  <Clock className="w-3.5 h-3.5" />
                  7-DAY NVIDIA NIM KEY HARVEST CADENCE
                </span>
                <span className={`text-[8px] font-bold px-2 py-0.5 rounded border ${
                  telemetry.nimHarvestDue
                    ? 'bg-[#fbbf24]/15 text-[#fbbf24] border-[#fbbf24]/50'
                    : 'bg-[#10b981]/10 text-[#10b981] border-[#10b981]/40'
                }`}>
                  {telemetry.nimHarvestDue ? 'HARVEST WINDOW OPEN' : `NEXT HARVEST IN ${telemetry.daysUntilNextNim}D`}
                </span>
              </div>

              <p className="text-[#cbd5e1] text-[9px] leading-relaxed">
                {telemetry.nimHarvestDue
                  ? 'Your 7-day NVIDIA NIM key rotation window is open. Generate 1 fresh free-tier API key at build.nvidia.com and inject it into Tab 14 to keep your 1,000-call inference buffer topped up.'
                  : `Your NVIDIA NIM pool (${telemetry.nimKeys} active key${telemetry.nimKeys === 1 ? '' : 's'}) was refreshed recently. Wait ${telemetry.daysUntilNextNim} day(s) before harvesting another key.`}
              </p>

              <div className="bg-[#060911] border border-[#f59e0b]/40 rounded p-2 text-[8.5px] text-[#f59e0b] flex items-start gap-2">
                <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
                <span>
                  <strong>IMPORTANT GUARDRAIL:</strong> Do not over-harvest or generate multiple keys in a single day. Limit yourself to <strong>1 key per week (7 days)</strong> so your NVIDIA developer account stays in good standing.
                </span>
              </div>

              <div className="flex items-center justify-between pt-1">
                <a
                  href="https://build.nvidia.com"
                  target="_blank"
                  rel="noreferrer"
                  className="text-[#38bdf8] hover:underline text-[9px] font-bold flex items-center gap-1"
                >
                  OPEN BUILD.NVIDIA.COM <ExternalLink className="w-3 h-3" />
                </a>
                {telemetry.nimHarvestDue && (
                  <button
                    onClick={markNimHarvestedNow}
                    className="px-2.5 py-1 rounded bg-[#14171c] hover:bg-[#fbbf24] text-[#fbbf24] hover:text-black border border-[#fbbf24]/50 text-[8.5px] font-bold cursor-pointer transition-all"
                  >
                    RESET 7-DAY TIMER
                  </button>
                )}
              </div>
            </div>
          )}

          {/* TAB 14 SPECIFIC: API KEY PORTFOLIO ONBOARDING */}
          {isTab14 && (
            <div className="space-y-2.5">
              <div className="text-[#fbbf24] font-bold uppercase tracking-wider flex items-center gap-1.5">
                <Key className="w-3.5 h-3.5" />
                TAB 14 // YOUR PERSONAL API PORTFOLIO CHECKLIST
              </div>

              {[
                {
                  done: telemetry.nimKeys > 0,
                  title: '1. NVIDIA NIM Free Cluster Key (Required — $0)',
                  desc: 'Sign up at build.nvidia.com, click "Get API Key" (nvapi-...), and inject it into the NVIDIA NIM card on this screen.',
                  link: 'https://build.nvidia.com'
                },
                {
                  done: telemetry.geminiKeys > 0,
                  title: '2. Google AI Studio Gemini Key (Required — $0)',
                  desc: 'Open aistudio.google.com, create an API key (AIza...), and inject it into the Google Gemini card for 1M-context & vision tasks.',
                  link: 'https://aistudio.google.com/apikey'
                },
                {
                  done: telemetry.groqKeys > 0,
                  title: '3. Groq Cloud Ultra-Fast LPU Key (Recommended — $0)',
                  desc: 'Open console.groq.com, generate a gsk_... key, and inject it into Groq Cloud for sub-20ms failover.',
                  link: 'https://console.groq.com/keys'
                },
                {
                  done: telemetry.openrouterKeys > 0 || telemetry.paidKeys > 0,
                  title: '4. Optional Paid Frontier Keys (Claude / Grok / OpenAI / OpenRouter)',
                  desc: 'Want frontier coding or reasoning? Add your personal pay-as-you-go API key from Anthropic, xAI, OpenAI, or OpenRouter in the purple CLIENT PAID API cards below.',
                  link: 'https://openrouter.ai/keys'
                }
              ].map((step, i) => (
                <div key={i} className="bg-[#080c14] border border-[#1e293b] rounded p-3 flex items-start gap-2.5">
                  {step.done ? (
                    <CheckCircle2 className="w-4 h-4 text-[#10b981] flex-shrink-0 mt-0.5" />
                  ) : (
                    <Circle className="w-4 h-4 text-[#fbbf24] flex-shrink-0 mt-0.5" />
                  )}
                  <div className="flex-1 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className={`font-bold ${step.done ? 'text-[#10b981]' : 'text-white'}`}>{step.title}</span>
                      <span className={`text-[8px] px-1.5 py-0.2 rounded font-bold ${step.done ? 'bg-[#10b981]/10 text-[#10b981]' : 'bg-[#fbbf24]/10 text-[#fbbf24]'}`}>
                        {step.done ? 'DONE' : 'ACTION DUE'}
                      </span>
                    </div>
                    <p className="text-[9px] text-[#94a3b8] leading-relaxed">{step.desc}</p>
                    <a href={step.link} target="_blank" rel="noreferrer" className="text-[#38bdf8] hover:underline text-[8.5px] inline-flex items-center gap-1">
                      OPEN PROVIDER CONSOLE <ExternalLink className="w-2.5 h-2.5" />
                    </a>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* TAB 10 SPECIFIC: TOKENS & KAGGLE GPU */}
          {isTab10 && (
            <div className="space-y-2.5">
              <div className="text-[#fbbf24] font-bold uppercase tracking-wider flex items-center gap-1.5">
                <Cpu className="w-3.5 h-3.5" />
                TAB 10 // COMPUTE QUOTA & KAGGLE DUAL-T4 SETUP
              </div>

              <div className="bg-[#080c14] border border-[#1e293b] rounded p-3 flex items-start gap-2.5">
                {telemetry.kaggleReady ? (
                  <CheckCircle2 className="w-4 h-4 text-[#10b981] flex-shrink-0 mt-0.5" />
                ) : (
                  <Circle className="w-4 h-4 text-[#38bdf8] flex-shrink-0 mt-0.5" />
                )}
                <div className="flex-1 space-y-1">
                  <span className="font-bold text-white block">Optional Free Cloud GPU: Kaggle Dual-T4 (30 Hrs / Week)</span>
                  <p className="text-[9px] text-[#94a3b8] leading-relaxed">
                    Create a free Kaggle account, verify your phone number under Settings to unlock 30 hours/week of free Dual-T4 GPU compute, run the MCNC bridge notebook, and paste the live tunnel URL in Tab 14.
                  </p>
                  <a href="https://www.kaggle.com" target="_blank" rel="noreferrer" className="text-[#38bdf8] hover:underline text-[8.5px] inline-flex items-center gap-1">
                    OPEN KAGGLE.COM <ExternalLink className="w-2.5 h-2.5" />
                  </a>
                </div>
              </div>
            </div>
          )}

          {/* TAB 06 SPECIFIC: LAUNCH-PAD, VPS & PAYMENT PORTALS */}
          {isTab06 && (
            <div className="space-y-2.5">
              <div className="text-[#fbbf24] font-bold uppercase tracking-wider flex items-center gap-1.5">
                <Rocket className="w-3.5 h-3.5" />
                TAB 06 // INFRASTRUCTURE & PAYMENT GATEWAY CHECKLIST
              </div>

              <div className="bg-[#080c14] border border-[#1e293b] rounded p-3 flex items-start gap-2.5">
                {telemetry.vpsReady ? (
                  <CheckCircle2 className="w-4 h-4 text-[#10b981] flex-shrink-0 mt-0.5" />
                ) : (
                  <Circle className="w-4 h-4 text-[#fbbf24] flex-shrink-0 mt-0.5" />
                )}
                <div className="flex-1 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-white">
                      {telemetry.isManagedCloud ? '1. Managed Cloud Server (Included in R1,449/mo)' : '1. Oracle Cloud VPS & Tunnel (BYO-VPS R899/mo)'}
                    </span>
                    <span className={`text-[8px] px-1.5 py-0.2 rounded font-bold ${telemetry.vpsReady ? 'bg-[#10b981]/10 text-[#10b981]' : 'bg-[#fbbf24]/10 text-[#fbbf24]'}`}>
                      {telemetry.vpsReady ? 'VERIFIED' : 'REQUIRED'}
                    </span>
                  </div>
                  <p className="text-[9px] text-[#94a3b8] leading-relaxed">
                    {telemetry.isManagedCloud
                      ? 'Your isolated MCNC backend node is hosted and maintained by RhythmTradingCo. Zero server setup is required on your side.'
                      : 'Provision an Oracle Cloud Infrastructure (OCI) Ubuntu 24.04 instance (Always Free ARM or Pay-As-You-Go), install Node.js 22 + Cloudflare Tunnel, and point your domain.'}
                  </p>
                  {!telemetry.isManagedCloud && (
                    <button
                      onClick={() => toggleManualFlag('vpsReady', !telemetry.vpsReady)}
                      className="px-2.5 py-1 rounded bg-[#162238] border border-[#fbbf24]/50 text-[#fbbf24] text-[8.5px] font-bold cursor-pointer"
                    >
                      {telemetry.vpsReady ? 'UNMARK VPS COMPLETE' : 'MARK ORACLE VPS COMPLETE'}
                    </button>
                  )}
                </div>
              </div>

              <div className="bg-[#080c14] border border-[#1e293b] rounded p-3 flex items-start gap-2.5">
                {telemetry.paymentReady ? (
                  <CheckCircle2 className="w-4 h-4 text-[#10b981] flex-shrink-0 mt-0.5" />
                ) : (
                  <Circle className="w-4 h-4 text-[#fbbf24] flex-shrink-0 mt-0.5" />
                )}
                <div className="flex-1 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-white">2. Connect Your Merchant Checkout (PayFast / PayPal)</span>
                    <span className={`text-[8px] px-1.5 py-0.2 rounded font-bold ${telemetry.paymentReady ? 'bg-[#10b981]/10 text-[#10b981]' : 'bg-[#fbbf24]/10 text-[#fbbf24]'}`}>
                      {telemetry.paymentReady ? 'VERIFIED' : 'ACTION DUE'}
                    </span>
                  </div>
                  <p className="text-[9px] text-[#94a3b8] leading-relaxed">
                    Enter your PayFast Merchant ID & Key (for South African ZAR checkout) or PayPal credentials in Launch-Pad so your deployed landing pages accept payments directly into your account.
                  </p>
                  <button
                    onClick={() => toggleManualFlag('paymentReady', !telemetry.paymentReady)}
                    className="px-2.5 py-1 rounded bg-[#162238] border border-[#fbbf24]/50 text-[#fbbf24] text-[8.5px] font-bold cursor-pointer"
                  >
                    {telemetry.paymentReady ? 'UNMARK PAYMENT PORTAL' : 'MARK PAYMENT PORTAL CONNECTED'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ALL OTHER TABS: CLEAR RECEIPT + ACCOUNT SUMMARY */}
          {!isTab06 && !isTab10 && !isTab14 && (
            <div className="space-y-3">
              <div className="bg-[#080c14] border border-[#10b981]/40 rounded p-3 space-y-1">
                <div className="flex items-center gap-2 text-[#10b981] font-bold">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>NO SETUP REQUIRED ON THIS STATION</span>
                </div>
                <p className="text-[9px] text-[#94a3b8] leading-relaxed">
                  You are ready to operate here. Remember: whichever LLM you select in <strong>01 EXEC</strong> (or auto-select via the Discipline Mode buttons) stays active across all tabs until you change it.
                </p>
              </div>

              <div className="text-[#fbbf24] font-bold uppercase tracking-wider text-[9px]">
                FULL ACCOUNT ONBOARDING RECEIPT:
              </div>

              {[
                { label: 'Server Infrastructure', ok: telemetry.vpsReady, tab: '06 LAUNCH-PAD', detail: telemetry.isManagedCloud ? 'Managed Cloud Hosted' : 'BYO Oracle VPS' },
                { label: 'Payment Gateway', ok: telemetry.paymentReady, tab: '06 LAUNCH-PAD', detail: 'PayFast / PayPal' },
                { label: 'NVIDIA NIM Free Pool', ok: telemetry.nimKeys > 0 && !telemetry.nimHarvestDue, tab: '14 PIPE-LINE', detail: `${telemetry.nimKeys} active key(s)` },
                { label: 'Gemini / Groq Backup Pool', ok: (telemetry.geminiKeys + telemetry.groqKeys) > 0, tab: '14 PIPE-LINE', detail: `${telemetry.geminiKeys} Gemini / ${telemetry.groqKeys} Groq` }
              ].map((row, idx) => (
                <div key={idx} className="bg-[#080c14] border border-[#1e293b] rounded p-2.5 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    {row.ok ? <CheckCircle2 className="w-3.5 h-3.5 text-[#10b981]" /> : <AlertTriangle className="w-3.5 h-3.5 text-[#fbbf24]" />}
                    <div>
                      <span className="text-white font-bold block">{row.label}</span>
                      <span className="text-[8px] text-[#64748b]">{row.detail}</span>
                    </div>
                  </div>
                  {onNavigateTab && (
                    <button
                      onClick={() => { onNavigateTab(row.tab); onClose(); }}
                      className="px-2 py-1 rounded bg-[#162238] border border-[#334155] hover:border-[#fbbf24] text-[#fbbf24] text-[8px] font-bold cursor-pointer flex items-center gap-1"
                    >
                      {row.tab} <ArrowRight className="w-2.5 h-2.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}