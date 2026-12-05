import React, { useState } from 'react';
import { Sparkles, Loader2, Database, AlertOctagon, CheckCircle, Trash2, Copy, Check, ShieldCheck, Cpu, Headphones } from 'lucide-react';
import SpeakerBtn from './SpeakerBtn';

const INITIAL_DOMAINS = [
  'Agent Protocols & System SOPs',
  'Client Onboarding & Operations',
  'Cutting-Edge AI & Models',
  'SEO & Search Domination',
  'Email Marketing & Funnels',
  'Social Media & Viral Distribution',
  'Graphics, Branding & UI/UX',
  'AI Side Hustles & Ventures',
  'Quantitative Trading & MQL5',
  'Engineering & Server Infrastructure'
];

const INITIAL_SPECIALIZATIONS = {
  'Agent Protocols & System SOPs': ['16-Director Charters & Roles', 'System SOPs & Rules of Engagement', 'Multi-Model Routing & Escalation'],
  'Client Onboarding & Operations': ['Client Onboarding & Setup', '80/20 OpenRouter Cost Playbook', 'Billing & Subscription Tiers'],
  'Cutting-Edge AI & Models': ['Frontier LLMs (Claude / GPT / Grok)', 'Local & Open-Weights (Hermes / Ollama / Qwen)', 'Free-Tier Pools (NIM / Gemini / Groq)', 'AI Agents, MCP & Automation Workflows'],
  'SEO & Search Domination': ['Cloudflare Edge SEO & Schema', 'Keyword & Search Intent Strategy', 'Technical Site Audits & Speed'],
  'Email Marketing & Funnels': ['Automated Email Sequences', 'Landing Pages & Conversion Copy', 'Deliverability & List Segmentation'],
  'Social Media & Viral Distribution': ['Short-Form Video & Clipping Engines', 'YouTube, TikTok & Instagram Growth', 'Pinterest & Visual Traffic Automation'],
  'Graphics, Branding & UI/UX': ['High-Finance UI & Palette Systems', 'AI Image & Visual Prompting', 'Brand Identity & Marketing Assets'],
  'AI Side Hustles & Ventures': ['Creator Bounties & Content Arbitrage', 'Micro-SaaS & Digital Products', 'AI Agency & Client Fulfillment'],
  'Quantitative Trading & MQL5': ['MQL5 & Deriv Options Systems', 'Volatility & Trigger Analytics', 'Risk & Capital Guardrails'],
  'Engineering & Server Infrastructure': ['Node.js & React Dashboards', 'Base 1 & Server Hardware', 'Oracle VPS & Cloudflare Tunnels']
};

function isExecAdminOperator() {
  try {
    const rawUser = localStorage.getItem('mcnc_auth_user');
    if (rawUser) {
      const parsed = JSON.parse(rawUser);
      if (parsed?.role === 'EXEC_ADMIN') return true;
      if (parsed?.username) return String(parsed.username).trim().toLowerCase() === 'mike';
    }
    const tenant = localStorage.getItem('mcnc_active_tenant');
    if (tenant) return String(tenant).trim().toLowerCase() === 'mike';
  } catch (e) {}
  return true;
}

export default function Tab12Review() {
  const [isAdmin, setIsAdmin] = useState(() => isExecAdminOperator());

  React.useEffect(() => {
    const syncRole = () => setIsAdmin(isExecAdminOperator());
    window.addEventListener('storage', syncRole);
    window.addEventListener('mcnc-tenant-changed', syncRole);
    return () => {
      window.removeEventListener('storage', syncRole);
      window.removeEventListener('mcnc-tenant-changed', syncRole);
    };
  }, []);
  const [topicDomains, setTopicDomains] = useState(INITIAL_DOMAINS);
  const [specializationsMap, setSpecializationsMap] = useState(INITIAL_SPECIALIZATIONS);

  const [url, setUrl] = useState('');
  const [contentDump, setContentDump] = useState('');
  const [topicDomain, setTopicDomain] = useState('Cutting-Edge AI & Models');
  const [specialization, setSpecialization] = useState('Frontier LLMs (Claude / GPT / Grok)');
  const [pruneAndMerge, setPruneAndMerge] = useState(true);

  const [harvestedNugget, setHarvestedNugget] = useState(
    '// Paste videos, notes, or raw discussions on the left, then click \'HARVEST PURE NUGGET\'.\n// The gauge above will calculate the exact signal-to-noise ratio and time saved.\n// Click \'PUSH TO 13 DOCS LIBRARY\' to merge and synthesize the payload into the canonical master dossier.'
  );
  const [isHarvesting, setIsHarvesting] = useState(false);
  const [isSuggesting, setIsSuggesting] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [copied, setCopied] = useState(false);
  const [signalRatio, setSignalRatio] = useState({ nuggetInt: 28, fluffInt: 72 });

  const handleDomainChange = (e) => {
    const newDomain = e.target.value;
    setTopicDomain(newDomain);
    const specs = specializationsMap[newDomain] || ['General'];
    setSpecialization(specs[0]);
  };

  const handleAddDomain = () => {
    const newDomain = window.prompt("ENTER NEW TOPIC DOMAIN:");
    if (newDomain && newDomain.trim() !== '') {
      const cleanDomain = newDomain.trim();
      if (!topicDomains.includes(cleanDomain)) {
        setTopicDomains([...topicDomains, cleanDomain]);
        setSpecializationsMap({ ...specializationsMap, [cleanDomain]: ['General'] });
      }
      setTopicDomain(cleanDomain);
      setSpecialization('General');
    }
  };

  const handleAddSpecialization = () => {
    const newSpec = window.prompt(`ENTER NEW SPECIALIZATION FOR [${topicDomain}]:`);
    if (newSpec && newSpec.trim() !== '') {
      const cleanSpec = newSpec.trim();
      const currentSpecs = specializationsMap[topicDomain] || [];
      if (!currentSpecs.includes(cleanSpec)) {
        setSpecializationsMap({
          ...specializationsMap,
          [topicDomain]: [...currentSpecs, cleanSpec]
        });
      }
      setSpecialization(cleanSpec);
    }
  };

  const handleCopyNugget = async () => {
    if (!harvestedNugget) return;
    try {
      await navigator.clipboard.writeText(harvestedNugget);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      const textArea = document.createElement('textarea');
      textArea.value = harvestedNugget;
      document.body.appendChild(textArea);
      textArea.select();
      document.execCommand('copy');
      document.body.removeChild(textArea);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleCls = () => {
    setUrl('');
    setContentDump('');
    setHarvestedNugget('// Paste videos, notes, or raw discussions on the left, then click \'HARVEST PURE NUGGET\'.\n// The gauge above will calculate the exact signal-to-noise ratio and time saved.\n// Click \'PUSH TO 13 DOCS LIBRARY\' to merge and synthesize the payload into the canonical master dossier.');
    setHasError(false);
    setSaveSuccess(false);
    setCopied(false);
    setSignalRatio({ nuggetInt: 28, fluffInt: 72 });
  };

  const handleHarvest = async () => {
    if (!url.trim() && !contentDump.trim()) return;

    setIsHarvesting(true);
    setHasError(false);
    setSaveSuccess(false);
    setCopied(false);
    setHarvestedNugget('// Executing SOP 17 extraction pipeline via Gemini Cloud...\n// Scraping source vectors and verifying transcript payload...');

    try {
      const inputLength = contentDump.trim().length || 15000;

      const response = await fetch('http://127.0.0.1:8081/api/harvest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: url.trim(),
          contentDump: contentDump.trim(),
          topicDomain,
          specialization
        })
      });

      const data = await response.json();
      
      if (!response.ok || data.error) {
        setHasError(true);
        setHarvestedNugget(`[HARVEST FAILED - SOP 11 BRAKE ENGAGED]: ${data.error || 'Unknown extraction failure'}`);
        setSignalRatio({ nuggetInt: 0, fluffInt: 100 });
      } else {
        const outputLength = (data.nugget || '').length;
        let retainedPct = Math.round((outputLength / inputLength) * 100);
        if (retainedPct < 1) retainedPct = 1;
        if (retainedPct > 99) retainedPct = 99;

        setHarvestedNugget(data.nugget || 'Extraction complete. No payload returned.');
        setSignalRatio({ nuggetInt: retainedPct, fluffInt: 100 - retainedPct });
      }
    } catch (err) {
      setHasError(true);
      setHarvestedNugget(`[DAEMON CONNECTION FAILURE]: ${err.message}`);
      setSignalRatio({ nuggetInt: 0, fluffInt: 100 });
    } finally {
      setIsHarvesting(false);
    }
  };

  const handleSuggestTaxonomy = async () => {
    // BUG FIX: Combine all fields so no context is ever missed or overridden by stale right-pane text.
    const payloadText = `${url} ${contentDump} ${harvestedNugget}`.trim();
    
    // Check if the only thing in the payload is the default boilerplate
    if (contentDump.trim() === '' && url.trim() === '' && harvestedNugget.includes('// Paste videos')) {
      alert("Please paste text into the dump box on the left, or harvest a nugget first.");
      return;
    }

    setIsSuggesting(true);
    try {
      const response = await fetch('http://localhost:8082/api/review/suggest-taxonomy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          content: payloadText,
          existingTaxonomy: specializationsMap
        })
      });

      const data = await response.json();

      const suggestedDomain = (data.domain || data.topic || '').trim();
      const suggestedSubNiche = (data.subNiche || data.specialization || '').trim();

      if (suggestedDomain && suggestedSubNiche) {
        setTopicDomains(prev => prev.includes(suggestedDomain) ? prev : [...prev, suggestedDomain]);

        setSpecializationsMap(prev => {
          const currentSpecs = prev[suggestedDomain] || [];
          return {
            ...prev,
            [suggestedDomain]: currentSpecs.includes(suggestedSubNiche) ? currentSpecs : [...currentSpecs, suggestedSubNiche]
          };
        });

        setTopicDomain(suggestedDomain);
        setSpecialization(suggestedSubNiche);
      }
    } catch (err) {
      console.error("Auto taxonomy suggestion network error:", err);
      // BUG FIX: Bulletproof local fallback routing
      const low = payloadText.toLowerCase();
      let d = 'Cutting Edge AI';
      let s = 'Hermes';

      if (low.includes('mql') && low.includes('node')) {
        d = 'System Architecture & Code';
        s = 'MQL5 / Node.js Bridges';
      } else if (low.includes('mql') || low.includes('trading') || low.includes('forex') || low.includes('arbitrage')) {
        d = 'Market & Currency Pairs';
        s = 'Cross-Asset Momentum';
      } else if (low.includes('react') || low.includes('vite') || low.includes('dashboard')) {
        d = 'System Architecture & Code';
        s = 'React Vite Interfaces';
      } else if (low.includes('dell') || low.includes('poweredge') || low.includes('server')) {
        d = 'Hardware & Infrastructure';
        s = 'Base 1 Server Setup';
      }

      setTopicDomain(d);
      setSpecialization(s);
    } finally {
      setIsSuggesting(false);
    }
  };

  const handlePushToDocs = async () => {
    if (hasError || isHarvesting || isSaving || saveSuccess) return;
    
    setIsSaving(true);
    
    try {
      const fetchPromise = fetch('http://127.0.0.1:8081/api/docs/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          domain: topicDomain,
          specialization: specialization,
          content: harvestedNugget,
          pruneAndMerge: pruneAndMerge
        })
      });

      const [response] = await Promise.all([
        fetchPromise,
        new Promise(resolve => setTimeout(resolve, 800))
      ]);
      
      const data = await response.json();
      
      if (data.error) {
        setHasError(true);
        setHarvestedNugget((prev) => `[VAULT WRITE ERROR]: ${data.error}\n\n${prev}`);
      } else {
        setSaveSuccess(true);
        setHarvestedNugget(`// [VAULT SYNTHESIS SUCCESS]: ${data.message}\n// Payload securely routed to 13 DOCS LIBRARY.\n\n// Base 1 standing by for next extraction.`);
        
        window.dispatchEvent(new CustomEvent('MCNC_PUSH_TO_DOCS'));
        
        setTimeout(() => {
          setUrl('');
          setContentDump('');
        }, 1500);

        setTimeout(() => {
          setSaveSuccess(false);
        }, 4000);
      }
    } catch (err) {
      setHasError(true);
      setHarvestedNugget((prev) => `[NETWORK ERROR]: ${err.message}\n\n${prev}`);
    } finally {
      setIsSaving(false);
    }
  };

  if (!isAdmin) {
    return (
      <div className="flex flex-col items-center justify-center h-full w-full bg-[#080a0c] text-xs font-mono text-[#e2e8f0] p-6 select-none">
        <div
          className="max-w-2xl w-full rounded-md border border-[#DAA520]/60 p-6 space-y-5 shadow-[0_0_30px_rgba(0,0,0,0.85)]"
          style={{ background: 'linear-gradient(135deg, #162238 0%, #0b101b 55%, #080c14 100%)' }}
        >
          <div className="flex items-center justify-between border-b border-[#1e293b] pb-3">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="w-5 h-5 text-[#fbbf24]" />
              <div>
                <div className="text-sm font-bold text-[#fbbf24] tracking-wider uppercase">
                  12 REVIEW // MANAGED INTELLIGENCE REFINERY
                </div>
                <div className="text-[10px] text-[#94a3b8]">
                  CURATED &amp; MAINTAINED BY RHYTHMTRADINGCO RESEARCH OPERATIONS
                </div>
              </div>
            </div>
            <span className="px-2.5 py-1 rounded border border-[#10b981]/50 bg-[#10b981]/10 text-[#10b981] text-[9px] font-bold">
              MANAGED SERVICE ACTIVE
            </span>
          </div>

          <p className="text-[#e2e8f0] leading-relaxed text-[11px]">
            You never have to waste time or API credits scraping videos and raw research feeds. Our research desk continuously tracks breakthroughs across the AI industry and distills them into verified operational dossiers inside <strong className="text-[#fbbf24]">13 DOCS</strong>—keeping your AI agents current before they execute any task.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-[10px]">
            <div className="bg-[#080c14] border border-[#1e293b] rounded p-3 space-y-1">
              <div className="text-[#fbbf24] font-bold flex items-center gap-1.5">
                <Cpu className="w-3.5 h-3.5" />
                <span>MANDATORY AGENT BRIEFING BEFORE EXECUTION</span>
              </div>
              <p className="text-[#94a3b8] leading-relaxed">
                <strong>13 DOCS</strong> is built primarily for your AI agents. Before an agent builds an automated email marketing strategy or deploys a workflow, it consults its assigned domain dossier in <strong>13 DOCS</strong> so every execution reflects current AI industry standards.
              </p>
            </div>

            <div className="bg-[#080c14] border border-[#1e293b] rounded p-3 space-y-1">
              <div className="text-[#38bdf8] font-bold flex items-center gap-1.5">
                <Headphones className="w-3.5 h-3.5" />
                <span>CLIENT ACCESS: READ OR LISTEN ANYTIME</span>
              </div>
              <p className="text-[#94a3b8] leading-relaxed">
                While maintained for your agents, you have full visibility into <strong>13 DOCS</strong>. Browse any dossier to see what your agents know, or click the speaker icon to listen to audio briefings anytime.
              </p>
            </div>
          </div>

          <div className="pt-2 border-t border-[#1e293b] flex items-center justify-between">
            <span className="text-[9px] text-[#64748b]">
              RAW VIDEO INGESTION IS RESTRICTED TO EXEC_ADMIN TO PROTECT YOUR API QUOTAS.
            </span>
            <button
              onClick={() => {
                const navButtons = Array.from(document.querySelectorAll('nav button'));
                const docsBtn = navButtons.find((b) => b.textContent && b.textContent.includes('13 DOCS'));
                if (docsBtn) docsBtn.click();
              }}
              className="px-4 py-2 rounded bg-[#fbbf24] hover:bg-[#f59e0b] text-black font-bold text-[10px] tracking-wider uppercase cursor-pointer transition-all"
            >
              OPEN 13 DOCS LIBRARY &rarr;
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative flex flex-col h-full w-full bg-[#080a0c] text-xs font-mono text-[#e2e8f0] p-3 gap-3 select-none">
      
      {(isHarvesting || isSaving) && (
        <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-[#080a0c]/85 backdrop-blur-sm rounded">
          <div className="relative flex items-center justify-center w-28 h-28 mb-5">
            <div className="absolute w-full h-full border-4 border-t-[#ffb800] border-r-transparent border-b-[#10b981] border-l-transparent rounded-full animate-spin" style={{ animationDuration: '1.2s' }}></div>
            <div className="absolute w-20 h-20 border-4 border-t-transparent border-r-[#38bdf8] border-b-transparent border-l-[#ffb800] rounded-full animate-spin" style={{ animationDuration: '0.8s', animationDirection: 'reverse' }}></div>
            <Sparkles className="w-8 h-8 text-[#ffb800] animate-pulse" />
          </div>
          <div className="text-[#ffb800] font-bold text-sm tracking-widest animate-pulse drop-shadow-[0_0_8px_rgba(255,184,0,0.5)]">
            {isHarvesting ? 'EXTRACTING VECTORS & SCRAPING TRANSCRIPT...' : 'SYNTHESIZING TO OBSIDIAN VAULT...'}
          </div>
          <div className="text-[#5c6b7f] text-[10px] mt-3 font-mono tracking-widest">
            PROCESS CONTINUES IN BACKGROUND IF NAVIGATING AWAY
          </div>
        </div>
      )}

      <div className="flex items-center justify-between bg-[#0d0f12] border border-[#1f242d] px-4 py-2.5 rounded">
        <div>
          <div className="text-[#ffb800] font-bold text-sm tracking-wider">
            12 REVIEW // RESEARCH & INTELLIGENCE REFINERY
          </div>
          <div className="text-[10px] text-[#5c6b7f]">
            Fluff-to-nugget gauge • Universal domain classification • Canonical dossier synthesis
          </div>
        </div>
        <div className="flex items-center gap-4">
          <button 
            onClick={handleCls} 
            className="flex items-center gap-1.5 px-4 py-1.5 bg-[#14171c] hover:bg-[#ef4444]/20 border border-[#ef4444]/40 hover:border-[#ef4444] text-[whitesmoke] hover:text-[#fca5a5] rounded text-[11px] font-extrabold transition-all cursor-pointer shadow-[0_0_10px_rgba(239,68,68,0.1)]"
          >
            <Trash2 className="w-3.5 h-3.5" /> CLS TERMINAL
          </button>
          <div className="flex items-center gap-2 border-l border-[#1f242d] pl-4">
            <span className="text-[10px] text-[whitesmoke]">TRIAGE JUDGE:</span>
            <span className="px-3 py-1.5 bg-[#14171c] border border-[#232832] text-[#ffb800] font-bold rounded text-[11px]">
              01 MONTY (GEMINI CLOUD)
            </span>
          </div>
        </div>
      </div>

      <div className="bg-[#0d0f12] border border-[#1f242d] p-3 rounded space-y-1.5">
        <div className="flex justify-between items-center text-[11px]">
          <span className="text-[#5c6b7f] font-bold tracking-wide">SIGNAL DENSITY // FLUFF-TO-NUGGET RATIO</span>
          <div className="space-x-3">
            <span className={hasError ? "text-[#ef4444] font-bold" : "text-[#10b981] font-bold"}>
              NUGGET: {signalRatio.nuggetInt}%
            </span>
            <span className="text-[#5c6b7f]">STRIPPED FLUFF: {signalRatio.fluffInt}%</span>
          </div>
        </div>
        <div className="w-full h-2 bg-[#14171c] rounded overflow-hidden border border-[#1f242d]">
          <div 
            className={`h-full transition-all duration-500 ${hasError ? 'bg-[#ef4444]' : 'bg-gradient-to-r from-[#10b981]/40 to-[#10b981]'}`}
            style={{ width: `${hasError ? 100 : signalRatio.nuggetInt}%` }}
          />
        </div>
        <div className="flex justify-between items-center text-[10px] text-[#5c6b7f] pt-1">
          <span className={hasError ? "text-[#ef4444]" : saveSuccess ? "text-[#10b981] font-bold" : ""}>
            STATUS: {isHarvesting ? 'EXTRACTING VECTORS VIA GEMINI CLOUD...' : isSaving ? 'SYNTHESIZING TO VAULT...' : saveSuccess ? 'SYNTHESIS COMPLETE' : hasError ? 'ERROR ENCOUNTERED' : 'AWAITING CONTENT SCAN'}
          </span>
          <span>ESTIMATED READING/WATCH TIME SAVED: ~{Math.round(signalRatio.fluffInt * 0.3)} MINS</span>
        </div>
      </div>

      <div className="flex-1 grid grid-cols-1 lg:grid-cols-2 gap-3 min-h-0">
        
        <div className="flex flex-col bg-[#0d0f12] border border-[#1f242d] rounded p-3 space-y-3 overflow-y-auto custom-scrollbar">
          <div className="flex justify-between items-center text-[11px] text-[#ffb800] font-bold border-b border-[#14181f] pb-2">
            <span>INTAKE & HARVESTING</span>
            <span className="text-[10px] text-[#5c6b7f] font-normal">SOP 17 ENFORCED</span>
          </div>

          <div className="space-y-1">
            <label className="text-[10px] text-[#5c6b7f] font-bold uppercase">Video or Article Link</label>
            <input
              type="text"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://www.youtube.com/watch?v=..."
              className="w-full bg-[#101317] text-[#e2e8f0] border border-[#1f242d] rounded p-2 text-xs focus:outline-none focus:border-[#ffb800]"
            />
          </div>

          <div className="flex-1 flex flex-col space-y-1 min-h-[140px]">
            <label className="text-[10px] text-[#5c6b7f] font-bold uppercase">Conversation, Code, or Document Dump</label>
            <textarea
              value={contentDump}
              onChange={(e) => setContentDump(e.target.value)}
              placeholder="Paste research transcripts, code notes, or discussion logs here..."
              className="flex-1 w-full bg-[#101317] text-[#e2e8f0] border border-[#1f242d] rounded p-2 text-xs focus:outline-none focus:border-[#ffb800] resize-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <div className="flex justify-between items-center">
                <label className="text-[10px] text-[#5c6b7f] font-bold uppercase">1. Topic Domain</label>
                <button onClick={handleAddDomain} className="text-[9px] text-[#ffb800] hover:underline cursor-pointer">+ Add</button>
              </div>
              <select
                value={topicDomain}
                onChange={handleDomainChange}
                className="w-full bg-[#101317] text-[#e2e8f0] border border-[#1f242d] rounded p-1.5 text-xs outline-none focus:border-[#ffb800] cursor-pointer"
              >
                {topicDomains.map(d => <option key={d} value={d}>{d}</option>)}
              </select>
            </div>

            <div className="space-y-1">
              <div className="flex justify-between items-center">
                <label className="text-[10px] text-[#5c6b7f] font-bold uppercase">2. Specialization / Sub-Niche</label>
                <button onClick={handleAddSpecialization} className="text-[9px] text-[#ffb800] hover:underline cursor-pointer">+ Add</button>
              </div>
              <select
                value={specialization}
                onChange={(e) => setSpecialization(e.target.value)}
                className="w-full bg-[#101317] text-[#e2e8f0] border border-[#1f242d] rounded p-1.5 text-xs outline-none focus:border-[#ffb800] cursor-pointer"
              >
                {(specializationsMap[topicDomain] || ['General']).map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
          </div>

          <div className="flex items-center justify-between pt-1 mt-2">
            <div className="flex items-center gap-2">
              <input 
                type="checkbox" 
                checked={pruneAndMerge} 
                onChange={(e) => setPruneAndMerge(e.target.checked)}
                id="pruneCheck" 
                className="accent-[#ffb800] cursor-pointer" 
              />
              <label htmlFor="pruneCheck" className="text-[10px] text-[#5c6b7f] cursor-pointer">
                Prune & merge into canonical master dossier (Eliminates duplicates)
              </label>
            </div>
            
            <button
              type="button"
              onClick={handleSuggestTaxonomy}
              disabled={isSuggesting || isHarvesting}
              className="flex items-center gap-1.5 px-3 py-1 bg-[#14171c] hover:bg-[#ffb800]/20 text-[#ffb800] border border-[#ffb800]/40 hover:border-[#ffb800] rounded text-[10px] font-bold transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              {isSuggesting ? '⚡ ANALYZING...' : '✦ SUGGEST TOPIC & SUB-NICHE'}
            </button>
          </div>

          <button
            onClick={handleHarvest}
            disabled={isHarvesting || (!url.trim() && !contentDump.trim())}
            className={`w-full mt-2 py-2 font-bold rounded text-xs flex items-center justify-center gap-2 transition-all ${
              isHarvesting || (!url.trim() && !contentDump.trim())
                ? 'bg-[#14171c] text-[#5c6b7f] border border-[#232832] cursor-not-allowed'
                : 'bg-[#ffb800] hover:bg-[#e6a600] text-black cursor-pointer'
            }`}
          >
            {isHarvesting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            <span>{isHarvesting ? 'HARVESTING VECTORS...' : 'HARVEST PURE NUGGET'}</span>
          </button>
        </div>

        <div className="flex flex-col bg-[#0d0f12] border border-[#1f242d] rounded p-3 space-y-3">
          <div className={`flex justify-between items-center text-[11px] font-bold border-b border-[#14181f] pb-2 ${hasError ? 'text-[#ef4444]' : saveSuccess ? 'text-[#10b981]' : 'text-[#10b981]'}`}>
            <span>THE HARVESTED NUGGET (EDITABLE)</span>
            <div className="flex items-center gap-2">
              <span className="text-[10px] text-[#5c6b7f] font-normal">
                {isHarvesting ? 'PROCESSING...' : isSaving ? 'SYNTHESIZING...' : saveSuccess ? 'SUCCESS' : hasError ? 'ERROR' : 'IDLE // READY'}
              </span>
              <button
                onClick={handleCopyNugget}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-[10px] font-bold border transition-all cursor-pointer ${
                  copied
                    ? 'bg-[#10b981] text-black border-[#10b981]'
                    : 'bg-[#14171c] hover:bg-[#ffb800]/20 text-[#ffb800] border-[#ffb800]/40 hover:border-[#ffb800]'
                }`}
                title="Copy Harvested Nugget to Clipboard"
              >
                {copied ? <Check className="w-3 h-3 text-black" /> : <Copy className="w-3 h-3 text-[#ffb800]" />}
                <span>{copied ? 'COPIED!' : 'COPY NUGGET'}</span>
              </button>
              <SpeakerBtn text={harvestedNugget} label="VOICE NUGGET" />
            </div>
          </div>

          <div className="flex items-center gap-2 bg-[#101317] border border-[#1f242d] p-2 rounded text-[10px]">
            <span className="text-[#5c6b7f]">CANONICAL FILE:</span>
            <span className="text-[#ffb800] font-bold">{topicDomain}</span>
            <span className="text-[#5c6b7f]">&gt;</span>
            <span className="text-[#38bdf8] font-bold">{specialization.replace(/\s+/g, '_')}.md</span>
          </div>

          <textarea
            value={harvestedNugget}
            onChange={(e) => setHarvestedNugget(e.target.value)}
            className={`flex-1 w-full bg-[#101317] border rounded p-3 text-xs focus:outline-none resize-none font-mono leading-relaxed whitespace-pre-wrap ${
              hasError 
                ? 'text-[#fca5a5] border-[#ef4444]/30 focus:border-[#ef4444]' 
                : saveSuccess
                ? 'text-[#10b981] border-[#10b981]/50 focus:border-[#10b981]'
                : 'text-[#d1d5db] border-[#1f242d] focus:border-[#10b981]'
            }`}
          />

          <button
            onClick={handlePushToDocs}
            disabled={hasError || isHarvesting || isSaving || saveSuccess}
            className={`w-full py-2 font-bold rounded text-xs flex items-center justify-center gap-2 transition-colors ${
              saveSuccess
                ? 'bg-[#10b981] text-black border border-[#10b981] cursor-default'
                : hasError || isHarvesting || isSaving
                ? 'bg-[#14171c] text-[#5c6b7f] border border-[#232832] cursor-not-allowed'
                : 'bg-[#10b981]/20 hover:bg-[#10b981]/30 text-[#34d399] border border-[#10b981]/50 cursor-pointer'
            }`}
          >
            {isSaving ? <Loader2 className="w-4 h-4 text-[#10b981] animate-spin" /> : saveSuccess ? <CheckCircle className="w-4 h-4 text-black" /> : hasError ? <AlertOctagon className="w-4 h-4 text-[#ef4444]" /> : <Database className="w-4 h-4 text-[#10b981]" />}
            <span>{isSaving ? 'SYNTHESIZING TO VAULT...' : saveSuccess ? 'SYNTHESIS COMPLETE' : 'PUSH TO 13 DOCS LIBRARY'}</span>
          </button>
        </div>

      </div>
    </div>
  );
}