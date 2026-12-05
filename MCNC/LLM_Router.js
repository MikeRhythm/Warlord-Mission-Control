// ============================================================================
// MCNC BASE 1 // DYNAMIC MULTI-PROVIDER LLM ROUTER & DISCIPLINE AUTO-SELECTOR
// TARGET_FILE: C:\Warlord_Inc\Warlord_WASP\MCNC\LLM_Router.js
// ============================================================================

const fs = require('fs');
const path = require('path');

const SYNC_TTL_MS = 6 * 60 * 60 * 1000; // 6-hour live registry cache

const DISCIPLINE_MODES = ['general', 'code', 'mql', 'graphics', 'content', 'quant'];

// ----------------------------------------------------------------------------
// 1. DYNAMIC CAPABILITY SCORING ENGINE (NO HARDCODED MODEL SLUGS REQUIRED)
// ----------------------------------------------------------------------------
function scoreModelForModes(modelId, providerId, meta = {}) {
  const id = String(modelId || '').toLowerCase();
  const name = String(meta.name || modelId || '').toLowerCase();
  const s = { general: 65, code: 60, mql: 55, graphics: 30, content: 65, quant: 60 };

  // Filter out non-chat / embedding / audio-only models
  if (/(embed|rerank|whisper|tts|moderation|guard|bge-|e5-|aqa|imagen|veo|lyria|audio-only|detector|gliner|pii|nvclip|riva-|translate|content-safety|parse|ocr|retriever)/i.test(id)) {
    return null;
  }

  // Frontier & Reasoning Families
  if (id.includes('claude')) {
    s.general += 28; s.code += 36; s.mql += 38; s.content += 30; s.quant += 28; s.graphics += 55;
    if (id.includes('opus') || id.includes('fable')) { s.code += 4; s.quant += 6; s.general += 4; }
    if (id.includes('sonnet')) { s.code += 4; s.mql += 4; }
  } else if (id.includes('gemini')) {
    s.general += 26; s.code += 26; s.mql += 24; s.graphics += 62; s.content += 30; s.quant += 26;
    if (id.includes('pro') || id.includes('carbon') || id.includes('neon') || id.includes('ultra')) {
      s.general += 6; s.code += 8; s.mql += 8; s.quant += 8; s.graphics += 5;
    }
    if (id.includes('flash') || id.includes('hydrogen')) {
      s.general += 3; s.content += 4;
    }
  } else if (id.includes('gpt-') || id.includes('o1') || id.includes('o3') || id.includes('o4')) {
    s.general += 27; s.code += 30; s.mql += 28; s.graphics += 60; s.content += 27; s.quant += 30;
    if (/\b(o1|o3|o4|astra|pro)\b/.test(id)) { s.quant += 8; s.code += 6; s.mql += 6; }
  } else if (id.includes('deepseek')) {
    s.general += 22; s.code += 33; s.mql += 34; s.content += 18; s.quant += 36;
    if (id.includes('r1') || id.includes('reason')) { s.quant += 5; s.code += 3; }
  } else if (id.includes('qwen')) {
    s.general += 18; s.code += 24; s.mql += 22; s.content += 20; s.quant += 22;
    if (id.includes('coder')) { s.code += 14; s.mql += 15; }
    if (id.includes('vl') || id.includes('vision')) { s.graphics += 62; }
  } else if (id.includes('nemotron')) {
    s.general += 24; s.code += 26; s.mql += 25; s.content += 20; s.quant += 31;
    if (id.includes('ultra') || id.includes('70b') || id.includes('340b')) { s.quant += 5; s.code += 4; }
  } else if (id.includes('kimi') || id.includes('moonshot')) {
    s.general += 24; s.code += 27; s.mql += 25; s.content += 26; s.quant += 27;
  } else if (id.includes('llama')) {
    s.general += 20; s.code += 20; s.mql += 18; s.content += 22; s.quant += 20;
    if (id.includes('70b') || id.includes('90b') || id.includes('405b')) {
      s.general += 6; s.code += 6; s.quant += 6; s.content += 5;
    }
    if (id.includes('vision')) { s.graphics += 64; }
  } else if (id.includes('mistral') || id.includes('codestral') || id.includes('devstral')) {
    s.general += 18; s.code += 24; s.mql += 22; s.content += 20; s.quant += 18;
    if (id.includes('codestral') || id.includes('devstral')) { s.code += 12; s.mql += 12; }
  } else if (id.includes('hermes')) {
    s.general += 18; s.code += 18; s.mql += 15; s.content += 18; s.quant += 16;
  }

  // Vision / Multimodal bonus from metadata or slug
  if (id.includes('vision') || id.includes('-vl') || name.includes('vision') || meta.multimodal) {
    s.graphics = Math.max(s.graphics, 90);
  }

  // Slight tie-breaker preference for direct/free clusters over paid proxy when scores are equal
  const providerBonus = {
    nvidia_nim: 2,
    gemini: 2,
    groq: 1,
    openrouter: 3,
    kaggle: 1,
    ollama: 0
  }[providerId] || 0;

  DISCIPLINE_MODES.forEach((m) => {
    s[m] = Math.min(100, Math.max(10, s[m] + providerBonus));
  });

  return s;
}

function buildBadge(providerId, modelId) {
  const id = String(modelId || '').toLowerCase();
  if (providerId === 'nvidia_nim') return id.includes('vision') || id.includes('vl') ? 'NIM-VISION' : 'NIM';
  if (providerId === 'gemini') return 'GEMINI';
  if (providerId === 'groq') return 'GROQ';
  if (providerId === 'openrouter') return id.includes('r1') ? 'REASONING' : 'ELITE';
  if (providerId === 'kaggle') return id.includes('vl') ? 'KAGGLE-VL' : 'KAGGLE-T4';
  return 'LOCAL';
}

// ----------------------------------------------------------------------------
// 2. ROUTER FACTORY (MOUNTS ON EXPRESS APP + EXPORTS dispatchToBrain)
// ----------------------------------------------------------------------------
function createLLMRouter(options = {}) {
  const {
    keysDir,
    resolveTenantContext,
    broadcast = () => {}
  } = options;

  const registryCache = {
    lastSync: 0,
    providers: {
      ollama: { id: 'ollama', tierId: 'tier1', tier: 'TIER 1: OLLAMA (LOCAL)', available: false, models: [] },
      nvidia_nim: { id: 'nvidia_nim', tierId: 'tier2', tier: 'TIER 2: NVIDIA NIM CLUSTER', available: false, models: [] },
      gemini: { id: 'gemini', tierId: 'tier2b', tier: 'TIER 2B: GOOGLE GEMINI (AI STUDIO)', available: false, models: [] },
      groq: { id: 'groq', tierId: 'tier2c', tier: 'TIER 2C: GROQ CLOUD LPU', available: false, models: [] },
      openrouter: { id: 'openrouter', tierId: 'tier3', tier: 'TIER 3: OPENROUTER (FRONTIER)', available: false, models: [] },
      kaggle: { id: 'kaggle', tierId: 'tier4', tier: 'TIER 4: KAGGLE T4 (CLOUD COMPUTE)', available: false, models: [] }
    }
  };

  // --- Key Readers (Per-Tenant Vault with Base 1 Master Fallback) ---
  function readJsonKeys(filePath) {
    try {
      if (!filePath || !fs.existsSync(filePath)) return [];
      const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
      const arr = Array.isArray(parsed.keys) ? parsed.keys : [];
      return arr
        .filter((k) => k && (k.status === 'ACTIVE' || k.status === 'VALID' || !k.status))
        .map((k) => (typeof k === 'string' ? k : k.key))
        .filter(Boolean);
    } catch (e) {
      return [];
    }
  }

  function getProviderKeysForTenant(tenantCtx = null) {
    const isMaster = !tenantCtx || (tenantCtx.role === 'EXEC_ADMIN' && tenantCtx.effectiveTenant === 'Mike');
    const tenantKeysDir = !isMaster && tenantCtx.tenantRoot
      ? path.join(tenantCtx.tenantRoot, 'Keys')
      : keysDir;

    const nimVault = readJsonKeys(path.join(tenantKeysDir, 'nim_cluster.json'));
    const groqVault = readJsonKeys(path.join(tenantKeysDir, 'groq_cluster.json'));
    const geminiVault = readJsonKeys(path.join(tenantKeysDir, 'gemini_cluster.json'));
    const openRouterVault = readJsonKeys(path.join(tenantKeysDir, 'openrouter_cluster.json'));

    return {
      nvidia_nim: Array.from(new Set([
        ...nimVault,
        ...(isMaster ? [process.env.NVIDIA_API_KEY, process.env.NIM_API_KEY, process.env.VITE_NVIDIA_API_KEY, process.env.NVIDIA_NIM_KEY] : [])
      ].filter(Boolean))),
      gemini: Array.from(new Set([
        ...geminiVault,
        ...(isMaster ? [process.env.GEMINI_API_KEY, process.env.GEMINI_KEY_2, process.env.VITE_GEMINI_API_KEY] : [])
      ].filter(Boolean))),
      groq: Array.from(new Set([
        ...groqVault,
        ...(isMaster ? [process.env.GROQ_API_KEY, process.env.VITE_GROQ_API_KEY] : [])
      ].filter(Boolean))),
      openrouter: Array.from(new Set([
        ...openRouterVault,
        ...(isMaster ? [process.env.OPENROUTER_API_KEY, process.env.VITE_OPENROUTER_API_KEY] : [])
      ].filter(Boolean))),
      kaggleUrl: (process.env.KAGGLE_TUNNEL_URL || '').trim().replace(/\/+$/, '')
    };
  }

  // --- Live Discovery Fetchers ---
  async function fetchWithTimeout(url, opts = {}, ms = 6000) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), ms);
    try {
      return await fetch(url, { ...opts, signal: controller.signal });
    } finally {
      clearTimeout(timer);
    }
  }

  async function syncProviderRegistry(force = false, tenantCtx = null) {
    if (!force && registryCache.lastSync > 0 && (Date.now() - registryCache.lastSync < SYNC_TTL_MS)) {
      return registryCache;
    }

    const keys = getProviderKeysForTenant(tenantCtx);

    await Promise.allSettled([
      // 1. Local Ollama
      (async () => {
        try {
          const res = await fetchWithTimeout('http://localhost:11434/api/tags', {}, 2500);
          if (res.ok) {
            const data = await res.json();
            const list = (data.models || []).map((m) => {
              const scores = scoreModelForModes(m.name, 'ollama');
              return scores ? { id: m.name, name: `${m.name} (Local)`, provider: 'ollama', badge: 'LOCAL', scores } : null;
            }).filter(Boolean);
            registryCache.providers.ollama.available = list.length > 0;
            registryCache.providers.ollama.models = list;
          }
        } catch (e) {
          registryCache.providers.ollama.available = false;
        }
      })(),

      // 2. NVIDIA NIM
      (async () => {
        if (keys.nvidia_nim.length === 0) {
          registryCache.providers.nvidia_nim.available = false;
          registryCache.providers.nvidia_nim.models = [];
          return;
        }
        try {
          const res = await fetchWithTimeout('https://integrate.api.nvidia.com/v1/models', {
            headers: { Authorization: `Bearer ${keys.nvidia_nim[0]}` }
          });
          if (res.ok) {
            const data = await res.json();
            const list = (data.data || []).map((m) => {
              const scores = scoreModelForModes(m.id, 'nvidia_nim');
              return scores ? { id: m.id, name: m.id, provider: 'nvidia_nim', badge: buildBadge('nvidia_nim', m.id), scores } : null;
            }).filter(Boolean);
            registryCache.providers.nvidia_nim.available = list.length > 0;
            registryCache.providers.nvidia_nim.models = list.slice(0, 40);
          }
        } catch (e) {}
      })(),

      // 3. Google Gemini (AI Studio)
      (async () => {
        if (keys.gemini.length === 0) {
          registryCache.providers.gemini.available = false;
          registryCache.providers.gemini.models = [];
          return;
        }
        try {
          const res = await fetchWithTimeout('https://generativelanguage.googleapis.com/v1beta/models?pageSize=100', {
            headers: { 'x-goog-api-key': keys.gemini[0] }
          });
          if (res.ok) {
            const data = await res.json();
            const list = (data.models || [])
              .filter((m) => Array.isArray(m.supportedGenerationMethods) && m.supportedGenerationMethods.includes('generateContent'))
              .map((m) => {
                const cleanId = String(m.name || '').replace(/^models\//, '');
                const scores = scoreModelForModes(cleanId, 'gemini', { name: m.displayName, multimodal: true });
                return scores ? { id: cleanId, name: m.displayName || cleanId, provider: 'gemini', badge: 'GEMINI', scores } : null;
              }).filter(Boolean);
            registryCache.providers.gemini.available = list.length > 0;
            registryCache.providers.gemini.models = list;
          }
        } catch (e) {}
      })(),

      // 4. Groq Cloud
      (async () => {
        if (keys.groq.length === 0) {
          registryCache.providers.groq.available = false;
          registryCache.providers.groq.models = [];
          return;
        }
        try {
          const res = await fetchWithTimeout('https://api.groq.com/openai/v1/models', {
            headers: { Authorization: `Bearer ${keys.groq[0]}` }
          });
          if (res.ok) {
            const data = await res.json();
            const list = (data.data || []).map((m) => {
              const scores = scoreModelForModes(m.id, 'groq');
              return scores ? { id: m.id, name: `${m.id} (Groq)`, provider: 'groq', badge: 'GROQ', scores } : null;
            }).filter(Boolean);
            registryCache.providers.groq.available = list.length > 0;
            registryCache.providers.groq.models = list;
          }
        } catch (e) {}
      })(),

      // 5. OpenRouter
      (async () => {
        if (keys.openrouter.length === 0) {
          registryCache.providers.openrouter.available = false;
          registryCache.providers.openrouter.models = [];
          return;
        }
        try {
          const res = await fetchWithTimeout('https://openrouter.ai/api/v1/models', {
            headers: { Authorization: `Bearer ${keys.openrouter[0]}` }
          });
          if (res.ok) {
            const data = await res.json();
            const priorityVendors = ['anthropic/', 'openai/', 'google/', 'deepseek/', 'moonshotai/', 'qwen/', 'nvidia/'];
            const list = (data.data || [])
              .filter((m) => priorityVendors.some((v) => String(m.id || '').startsWith(v)))
              .map((m) => {
                const scores = scoreModelForModes(m.id, 'openrouter', { name: m.name });
                return scores ? { id: m.id, name: m.name || m.id, provider: 'openrouter', badge: buildBadge('openrouter', m.id), scores } : null;
              }).filter(Boolean);
            registryCache.providers.openrouter.available = list.length > 0;
            registryCache.providers.openrouter.models = list.slice(0, 60);
          }
        } catch (e) {}
      })(),

      // 6. Kaggle T4 Tunnel
      (async () => {
        if (!keys.kaggleUrl) {
          registryCache.providers.kaggle.available = false;
          registryCache.providers.kaggle.models = [];
          return;
        }
        try {
          const endpoint = keys.kaggleUrl.endsWith('/v1') ? `${keys.kaggleUrl}/models` : `${keys.kaggleUrl}/v1/models`;
          const res = await fetchWithTimeout(endpoint, {}, 3500);
          if (res.ok) {
            const data = await res.json();
            const list = (data.data || []).map((m) => {
              const scores = scoreModelForModes(m.id, 'kaggle');
              return scores ? { id: `KAGGLE/${m.id}`, name: `${m.id} (Kaggle T4)`, provider: 'kaggle', badge: 'KAGGLE-T4', scores } : null;
            }).filter(Boolean);
            registryCache.providers.kaggle.available = list.length > 0;
            registryCache.providers.kaggle.models = list;
          }
        } catch (e) {
          registryCache.providers.kaggle.available = false;
        }
      })()
    ]);

    registryCache.lastSync = Date.now();
    broadcast('TRACE', '[LLM ROUTER] Live model registry synchronized across active providers.');
    return registryCache;
  }

  // --- Select Best Model for Active Discipline Mode ---
  function getRankedCatalog(mode = 'general', tenantCtx = null) {
    const activeMode = DISCIPLINE_MODES.includes(String(mode).toLowerCase())
      ? String(mode).toLowerCase()
      : 'general';

    const keys = getProviderKeysForTenant(tenantCtx);
    const providerKeyReady = {
      ollama: registryCache.providers.ollama.available,
      nvidia_nim: keys.nvidia_nim.length > 0 && registryCache.providers.nvidia_nim.models.length > 0,
      gemini: keys.gemini.length > 0 && registryCache.providers.gemini.models.length > 0,
      groq: keys.groq.length > 0 && registryCache.providers.groq.models.length > 0,
      openrouter: keys.openrouter.length > 0 && registryCache.providers.openrouter.models.length > 0,
      kaggle: Boolean(keys.kaggleUrl) && registryCache.providers.kaggle.available
    };

    const tiers = [];
    const allAvailableCandidates = [];

    Object.values(registryCache.providers).forEach((prov) => {
      const isReady = Boolean(providerKeyReady[prov.id]);
      const sortedModels = [...prov.models].sort((a, b) => (b.scores[activeMode] || 0) - (a.scores[activeMode] || 0)).slice(0, 6);

      tiers.push({
        id: prov.tierId,
        provider: prov.id,
        tier: prov.tier,
        available: isReady,
        statusLabel: isReady ? 'ACTIVE' : 'NO KEY — CONFIGURE IN TAB 14',
        models: sortedModels
      });

      if (isReady) {
        sortedModels.forEach((m) => allAvailableCandidates.push({ ...m, tierId: prov.tierId }));
      }
    });

    allAvailableCandidates.sort((a, b) => (b.scores[activeMode] || 0) - (a.scores[activeMode] || 0));
    const recommended = allAvailableCandidates[0] || null;

    return {
      success: true,
      mode: activeMode,
      lastSync: registryCache.lastSync,
      recommended: recommended
        ? {
            id: recommended.id,
            name: recommended.name,
            provider: recommended.provider,
            tierId: recommended.tierId,
            badge: recommended.badge,
            score: recommended.scores[activeMode],
            reason: `Top-ranked live ${activeMode.toUpperCase()} model in your active arsenal (${recommended.badge})`
          }
        : null,
      tiers
    };
  }

  // --- Provider Dispatchers ---
  async function callOpenAICompatible(endpoint, apiKey, model, systemPrompt, userContent, maxTokens, extraHeaders = {}) {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
        ...extraHeaders
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userContent }
        ],
        temperature: 0.2,
        max_tokens: maxTokens
      })
    });
    if (!res.ok) return null;
    const data = await res.json();
    return data.choices?.[0]?.message?.content?.trim() || null;
  }

  async function callGemini(apiKey, model, systemPrompt, userContent, maxTokens) {
    const cleanModel = String(model).replace(/^models\//, '').replace(/^google\//, '');
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${cleanModel}:generateContent?key=${apiKey}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: `${systemPrompt}\n\n${userContent}` }] }],
        generationConfig: { temperature: 0.2, maxOutputTokens: maxTokens }
      })
    });
    if (!res.ok) return null;
    const data = await res.json();
    return data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || null;
  }

  async function callOllama(model, systemPrompt, userContent, isCode) {
    const res = await fetch('http://localhost:11434/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userContent }
        ],
        stream: false,
        options: { temperature: 0.2, num_ctx: isCode ? 16384 : 8192 }
      })
    });
    if (!res.ok) return null;
    const data = await res.json();
    return data.message?.content?.trim() || null;
  }

  async function dispatchToBrain(systemPrompt, rawBody, tenantCtx = null) {
    await syncProviderRegistry(false, tenantCtx);
    const keys = getProviderKeysForTenant(tenantCtx);
    const userContent = String(rawBody.prompt || rawBody.text || rawBody.message || '').trim();
    const mode = String(rawBody.mode || 'general').toLowerCase();
    const isCode = mode === 'code' || mode === 'mql' || /<!DOCTYPE html>|TARGET_FILE:/i.test(userContent);
    const maxTokens = isCode ? 16384 : 8192;

    // Resolve target model (auto-pick best for mode if 'AUTO' or unspecified)
    let requestedModel = String(rawBody.model || 'AUTO').trim();
    const catalog = getRankedCatalog(mode, tenantCtx);
    if (!requestedModel || requestedModel.toUpperCase() === 'AUTO') {
      requestedModel = catalog.recommended ? catalog.recommended.id : '';
    }

    // Build ordered execution attempts: requested model first, then top live fallbacks
    const flatModels = catalog.tiers.filter((t) => t.available).flatMap((t) => t.models);
    const requestedEntry = flatModels.find((m) => m.id === requestedModel);

    const attempts = [];
    if (requestedEntry) attempts.push(requestedEntry);
    flatModels.slice(0, 6).forEach((m) => {
      if (!attempts.some((a) => a.id === m.id && a.provider === m.provider)) {
        attempts.push(m);
      }
    });

    for (const candidate of attempts) {
      try {
        if (candidate.provider === 'nvidia_nim') {
          for (const key of keys.nvidia_nim) {
            const reply = await callOpenAICompatible('https://integrate.api.nvidia.com/v1/chat/completions', key, candidate.id, systemPrompt, userContent, Math.min(maxTokens, 8192));
            if (reply) return { reply, modelUsed: `${candidate.id} (NVIDIA NIM)` };
          }
        } else if (candidate.provider === 'gemini') {
          for (const key of keys.gemini) {
            const reply = await callGemini(key, candidate.id, systemPrompt, userContent, maxTokens);
            if (reply) return { reply, modelUsed: `${candidate.id} (Gemini AI Studio)` };
          }
        } else if (candidate.provider === 'groq') {
          for (const key of keys.groq) {
            const reply = await callOpenAICompatible('https://api.groq.com/openai/v1/chat/completions', key, candidate.id, systemPrompt, userContent, maxTokens);
            if (reply) return { reply, modelUsed: `${candidate.id} (Groq Cloud)` };
          }
        } else if (candidate.provider === 'openrouter') {
          for (const key of keys.openrouter) {
            const reply = await callOpenAICompatible('https://openrouter.ai/api/v1/chat/completions', key, candidate.id, systemPrompt, userContent, maxTokens, {
              'HTTP-Referer': 'https://rhythmtradingco.com',
              'X-Title': 'MCNC Master'
            });
            if (reply) return { reply, modelUsed: `${candidate.id} (OpenRouter)` };
          }
        } else if (candidate.provider === 'kaggle' && keys.kaggleUrl) {
          const cleanId = candidate.id.replace(/^KAGGLE\//, '');
          const endpoint = keys.kaggleUrl.endsWith('/v1') ? `${keys.kaggleUrl}/chat/completions` : `${keys.kaggleUrl}/v1/chat/completions`;
          const reply = await callOpenAICompatible(endpoint, '', cleanId, systemPrompt, userContent, maxTokens);
          if (reply) return { reply, modelUsed: `${cleanId} (Kaggle T4)` };
        } else if (candidate.provider === 'ollama') {
          const reply = await callOllama(candidate.id, systemPrompt, userContent, isCode);
          if (reply) return { reply, modelUsed: `${candidate.id} (Ollama Local)` };
        }
      } catch (e) {}
    }

    return {
      reply: '[SYSTEM ALERT]: No active LLM provider could be reached. Verify API keys in Tab 14 (PIPE-LINE) or local Ollama status.',
      modelUsed: 'ALL_OFFLINE'
    };
  }

  // --- Mount Express Routes ---
  function mountRoutes(app) {
    app.get('/api/llm/models', async (req, res) => {
      try {
        const tenantCtx = resolveTenantContext ? resolveTenantContext(req) : null;
        await syncProviderRegistry(req.query.refresh === 'true', tenantCtx);
        const mode = req.query.mode || 'general';
        return res.json(getRankedCatalog(mode, tenantCtx));
      } catch (err) {
        return res.status(500).json({ success: false, error: err.message });
      }
    });

    app.post('/api/llm/sync', async (req, res) => {
      try {
        const tenantCtx = resolveTenantContext ? resolveTenantContext(req) : null;
        await syncProviderRegistry(true, tenantCtx);
        const mode = req.body?.mode || 'general';
        return res.json(getRankedCatalog(mode, tenantCtx));
      } catch (err) {
        return res.status(500).json({ success: false, error: err.message });
      }
    });
  }

  return {
    mountRoutes,
    syncProviderRegistry,
    getRankedCatalog,
    dispatchToBrain
  };
}

module.exports = { createLLMRouter };