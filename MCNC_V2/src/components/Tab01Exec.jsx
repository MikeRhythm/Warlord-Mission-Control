import React, { useState, useEffect, useRef, useMemo } from 'react';

// ============================================================================
// MCNC TAB 01 EXEC // PERSISTENT MULTI-CHAT & DOMAIN-AWARE COCKPIT
// TOKENS: Obsidian #080a0c | Wire #1f242d | Goldenrod #DAA520 | Sky Blue #38bdf8
// ============================================================================

const RAW_MODEL_TIERS = [
  {
    id: 'tier1',
    tier: 'TIER 1: OLLAMA (LOCAL)',
    models: [
      { id: 'llama3:latest', name: 'Llama 3 (Local)', badge: 'LOCAL', scores: { general: 75, code: 65, mql: 50, graphics: 20, content: 75, quant: 60 } },
      { id: 'hermes3:latest', name: 'Hermes 3 (Local)', badge: 'LOCAL', scores: { general: 82, code: 78, mql: 68, graphics: 30, content: 80, quant: 70 } },
      { id: 'qwen2.5-coder:latest', name: 'Qwen 2.5 Coder', badge: 'LOCAL', scores: { general: 70, code: 88, mql: 84, graphics: 10, content: 60, quant: 75 } }
    ]
  },
  {
    id: 'tier2',
    tier: 'TIER 2: HARVESTED CLUSTERS (FREE)',
    models: [
      { id: 'meta/llama-3.2-90b-vision-instruct', name: 'Llama 3.2 90B Vision (NIM)', badge: 'NIM-VISION', scores: { general: 90, code: 82, mql: 75, graphics: 96, content: 88, quant: 82 } },
      { id: 'meta-llama/llama-3.3-70b-instruct-instruct', name: 'Llama 3.3 70B (NIM)', badge: 'NIM', scores: { general: 93, code: 85, mql: 78, graphics: 40, content: 92, quant: 84 } },
      { id: 'meta-llama/llama-3.3-70b-instruct', name: 'Llama 3.3 70B (Groq)', badge: 'GROQ', scores: { general: 93, code: 85, mql: 78, graphics: 30, content: 92, quant: 84 } },
      { id: 'google/gemini-1.5-pro-latest', name: 'Gemini 1.5 Pro (Studio)', badge: 'GEMINI', scores: { general: 92, code: 87, mql: 76, graphics: 92, content: 96, quant: 85 } },
      { id: 'nvidia/nemotron-70b-ultra', name: 'Nemotron 70B Ultra (NIM)', badge: 'NIM', scores: { general: 91, code: 86, mql: 82, graphics: 30, content: 85, quant: 90 } }
    ]
  },
  {
    id: 'tier3',
    tier: 'TIER 3: OPENROUTER (ELITE)',
    models: [
      { id: 'anthropic/claude-3.7-sonnet', name: 'Claude 3.7 Sonnet', badge: 'ELITE', scores: { general: 98, code: 99, mql: 99, graphics: 95, content: 96, quant: 95 } },
      { id: 'anthropic/claude-sonnet-4.5', name: 'Claude Sonnet 4.5', badge: 'FRONTIER', scores: { general: 99, code: 100, mql: 100, graphics: 97, content: 98, quant: 97 } },
      { id: 'openai/gpt-4o', name: 'GPT-4o Omni', badge: 'ELITE', scores: { general: 95, code: 92, mql: 85, graphics: 96, content: 94, quant: 90 } },
      { id: 'deepseek/deepseek-r1', name: 'DeepSeek R1', badge: 'REASONING', scores: { general: 90, code: 96, mql: 95, graphics: 20, content: 80, quant: 99 } }
    ]
  },
  {
    id: 'tier4',
    tier: 'TIER 4: KAGGLE T4 (CLOUD COMPUTE)',
    models: [
      { id: 'KAGGLE/QWEN-2.5-VL-7B', name: 'Qwen 2.5-VL 7B (video)', badge: 'VISION', scores: { general: 78, code: 72, mql: 60, graphics: 95, content: 75, quant: 70 } },
      { id: 'KAGGLE/QWEN-2.5-14B', name: 'Qwen 2.5 14B (content)', badge: '128K', scores: { general: 85, code: 80, mql: 72, graphics: 40, content: 92, quant: 80 } },
      { id: 'KAGGLE/QWEN-2.5-CODER-14B', name: 'Qwen 2.5 Coder 14B (code)', badge: 'DEV', scores: { general: 80, code: 94, mql: 92, graphics: 20, content: 70, quant: 85 } },
      { id: 'KAGGLE/LLAMA-3.1-8B', name: 'Llama 3.1 8B (critique)', badge: 'FAST', scores: { general: 76, code: 74, mql: 65, graphics: 20, content: 78, quant: 72 } }
    ]
  }
];

function normalizeProjectKey(name) {
  return String(name || '').trim().replace(/[\s_]+/g, '_').toLowerCase();
}


// Dynamic Seat 01 name helper (reads from Board & SOPs config if available)
const getSeat01Name = () => {
  try {
    if (typeof window !== 'undefined') {
      if (typeof window.MCNC_GET_BOARD_CONFIG === 'function') {
        const cfg = window.MCNC_GET_BOARD_CONFIG();
        const seat = cfg && Array.isArray(cfg.directors) ? cfg.directors.find(d => d.id === 'monty' || d.seat === 1 || d.seat === '01') : null;
        if (seat && seat.name && String(seat.name).trim()) return String(seat.name).trim().toUpperCase();
      }
      if (typeof window.MCNC_GET_SYSTEM_DIRECTIVE === 'function') {
        const dir = window.MCNC_GET_SYSTEM_DIRECTIVE('monty') || '';
        const m = dir.match(/(?:You are|Display Name:|Name:)\s*([A-Za-z0-9_-]+)/i);
        if (m && m[1]) return m[1].trim().toUpperCase();
      }
    }
  } catch (e) {}
  return 'MONTY';
};
export default function Tab01Exec({ ws }) {
  // --- Active Operational Discipline Mode (Persisted) ---
  const [activeMode, setActiveModeState] = useState(() => {
    return localStorage.getItem('mcnc_active_mode') || 'general';
  });

  const [liveTiers, setLiveTiers] = useState(null);
  const [isSyncingModels, setIsSyncingModels] = useState(false);

  const fetchLiveModels = async (modeToLoad, autoSelectTop = false, forceRefresh = false) => {
    setIsSyncingModels(true);
    try {
      const url = `http://localhost:8081/api/llm/models?mode=${encodeURIComponent(modeToLoad || 'general')}${forceRefresh ? '&refresh=true' : ''}`;
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.tiers) && data.tiers.length > 0) {
          setLiveTiers(data.tiers);
        }
        if (autoSelectTop && data.recommended && data.recommended.id) {
          handleSelectModel(data.recommended.id);
          if (data.recommended.tierId) {
            setCollapsedTiers((prev) => ({ ...prev, [data.recommended.tierId]: false }));
          }
          setRoutingRationale(`AUTO-SELECTED [${modeToLoad.toUpperCase()}]: ${data.recommended.name} (${data.recommended.badge})`);
          setTimeout(() => setRoutingRationale(''), 5000);
        }
      }
    } catch (e) {
      console.warn('Live LLM registry unavailable, using local fallback:', e.message);
    } finally {
      setIsSyncingModels(false);
    }
  };

  const setActiveMode = (mode) => {
    setActiveModeState(mode);
    localStorage.setItem('mcnc_active_mode', mode);
    fetchLiveModels(mode, true, false);
  };

  useEffect(() => {
    fetchLiveModels(activeMode, false, false);
  }, []);

  // --- Dynamic Model Sorter (Live Registry with Fallback) ---
  const modelTiers = useMemo(() => {
    if (Array.isArray(liveTiers) && liveTiers.length > 0) {
      return liveTiers;
    }
    return RAW_MODEL_TIERS.map((tier) => {
      const sortedModels = [...tier.models].sort((a, b) => {
        const scoreA = a.scores[activeMode] || 0;
        const scoreB = b.scores[activeMode] || 0;
        return scoreB - scoreA;
      });
      return {
        ...tier,
        available: true,
        models: sortedModels
      };
    });
  }, [liveTiers, activeMode]);

  // --- Brain & Model Hierarchy (Auto-Upgrades Retired 3.5 Slugs) ---
  const [selectedBrain, setSelectedBrain] = useState(() => {
    const stored = localStorage.getItem('mcnc_selected_brain');
    if (!stored || stored.includes('claude-3.5-sonnet')) {
      return 'anthropic/claude-3.7-sonnet';
    }
    return stored;
  });

  const [collapsedTiers, setCollapsedTiers] = useState({
    tier1: true,
    tier2: true,
    tier2b: true,
    tier2c: true,
    tier3: true,
    tier4: true
  });

  const [kaggleStatus, setKaggleStatus] = useState(() => {
    localStorage.removeItem('kaggle_status');
    localStorage.removeItem('kaggle_cluster_status');
    return 'STANDBY';
  });

  const handleSelectModel = (modelId) => {
    const cleanId = modelId.includes('claude-3.5-sonnet') ? 'anthropic/claude-3.7-sonnet' : modelId;
    setSelectedBrain(cleanId);
    localStorage.setItem('mcnc_selected_brain', cleanId);
    window.dispatchEvent(new CustomEvent('mcnc-model-selected', { detail: { model: cleanId } }));
  };

  // --- Multi-Chat & Master Ledger State ---
  const [activeProject, setActiveProject] = useState('Bounty_Engine');
  const [activeChatId, setActiveChatId] = useState(null);
  const [activeChatTitle, setActiveChatTitle] = useState('IDLE');
  const [isMasterChat, setIsMasterChat] = useState(true);
  const [newChatPromptOpen, setNewChatPromptOpen] = useState(false);
  const [newChatTitle, setNewChatTitle] = useState('');
  const [chatCatalog, setChatCatalog] = useState({});

  // --- Execution & Chat State ---
  const [inputCommand, setInputCommand] = useState('');
  const [attachedFiles, setAttachedFiles] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isDistilling, setIsDistilling] = useState(false);
  const [isRouting, setIsRouting] = useState(false);
  const [routingRationale, setRoutingRationale] = useState('');
  const [autoRouteHover, setAutoRouteHover] = useState(false);

  const [elapsedSeconds, setElapsedSeconds] = useState('0.0');
  const [copyFeedback, setCopyFeedback] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [stagedProposal, setStagedProposal] = useState(null);

  const [chatLog, setChatLog] = useState([
    {
      sender: 'SYSTEM',
      collaborators: [],
      title: 'Zero State',
      time: new Date().toLocaleTimeString(),
      text: 'Select a project sub-chat from the ledger on the left or click [+ NEW] to initialize a new thread.'
    }
  ]);

  // --- Refs ---
  const messagesEndRef = useRef(null);
  const timerIntervalRef = useRef(null);
  const recognitionRef = useRef(null);
  const isRecordingRef = useRef(false);
  const fileInputRef = useRef(null);
  const textareaRef = useRef(null);
  const abortControllerRef = useRef(null);

  // --- Auto-Scroll on Chat Updates ---
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatLog, attachedFiles, isLoading, isDistilling, stagedProposal]);

  // --- Elapsed Timer ---
  useEffect(() => {
    if (isLoading || isDistilling) {
      const startTime = Date.now();
      timerIntervalRef.current = setInterval(() => {
        setElapsedSeconds(((Date.now() - startTime) / 1000).toFixed(1));
      }, 100);
    } else {
      if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
    }
    return () => {
      if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
    };
  }, [isLoading, isDistilling]);

  // --- Mount: Load Catalog & Listeners ---
  useEffect(() => {
    fetchChatCatalog();

    const currentStoredBrain = localStorage.getItem('mcnc_selected_brain') || selectedBrain;
    const cleanBrain = currentStoredBrain.includes('claude-3.5-sonnet')
      ? 'anthropic/claude-3.7-sonnet'
      : currentStoredBrain;
    if (cleanBrain !== selectedBrain) setSelectedBrain(cleanBrain);
    localStorage.setItem('mcnc_selected_brain', cleanBrain);
    window.dispatchEvent(new CustomEvent('mcnc-model-selected', { detail: { model: cleanBrain } }));

    const handleCustomKaggleEvent = (e) => {
      const stat = e.detail?.status;
      if (stat) {
        setKaggleStatus(stat === 'ACTIVE' || stat === 'ONLINE' ? 'ONLINE' : 'STANDBY');
      }
    };

    const handleStorageUpdate = () => {
      const brain = localStorage.getItem('mcnc_selected_brain');
      if (brain && brain !== selectedBrain) setSelectedBrain(brain);
      
      const storedMode = localStorage.getItem('mcnc_active_mode');
      if (storedMode && storedMode !== activeMode) setActiveModeState(storedMode);
    };
    
    const handleRevert = () => {
      fetchChatCatalog();
    };

    const handleProjectPurged = (e) => {
      const purgedName = e?.detail?.projectName || e?.detail?.project;
      if (purgedName && normalizeProjectKey(purgedName) === normalizeProjectKey(activeProject)) {
        setZeroState();
      }
      fetchChatCatalog();
    };

    window.addEventListener('storage', handleStorageUpdate);
    window.addEventListener('kaggle-status-changed', handleCustomKaggleEvent);
    window.addEventListener('MCNC_REVERT_CHAT', handleRevert);
    window.addEventListener('mcnc-project-created', handleRevert);
    window.addEventListener('mcnc-project-purged', handleProjectPurged);

    return () => {
      isRecordingRef.current = false;
      window.removeEventListener('storage', handleStorageUpdate);
      window.removeEventListener('kaggle-status-changed', handleCustomKaggleEvent);
      window.removeEventListener('MCNC_REVERT_CHAT', handleRevert);
      window.removeEventListener('mcnc-project-created', handleRevert);
      window.removeEventListener('mcnc-project-purged', handleProjectPurged);
      if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
      if (recognitionRef.current) recognitionRef.current.abort();
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    };
  }, [selectedBrain, activeMode, activeProject]);

  // --- Catalog API Calls (Strict Disk-Truth Filter + Deduplication) ---
  const fetchChatCatalog = async () => {
    try {
      const [chatsRes, projectsRes] = await Promise.all([
        fetch('http://localhost:8082/api/chats/all'),
        fetch('http://localhost:8082/api/projects').catch(() => null)
      ]);
      const data = await chatsRes.json();
      const projData = projectsRes && projectsRes.ok ? await projectsRes.json() : null;

      // Build canonical map of active on-disk projects from Tab 03 Projects endpoint
      const canonicalDiskMap = new Map();
      canonicalDiskMap.set('general_chats', 'General_Chats');

      if (projData && projData.success && Array.isArray(projData.projects)) {
        projData.projects
          .filter(p => p.status !== 'ARCHIVED')
          .forEach(p => {
            const canonicalId = String(p.id || p.name || '').trim().replace(/\s+/g, '_');
            const key = normalizeProjectKey(canonicalId);
            if (key && !canonicalDiskMap.has(key)) {
              canonicalDiskMap.set(key, canonicalId);
            }
          });
      }

      if (data.success && data.catalog) {
        const cleanCatalog = {};

        // Seed General_Chats + all active disk projects in exact canonical order
        canonicalDiskMap.forEach((canonicalName) => {
          cleanCatalog[canonicalName] = [];
        });

        Object.entries(data.catalog).forEach(([rawKey, threads]) => {
          const norm = normalizeProjectKey(rawKey);
          const hasDiskList = canonicalDiskMap.size > 1;
          if (hasDiskList && !canonicalDiskMap.has(norm)) {
            return; // Drop orphaned ledgers whose project was deleted (e.g. RHYTHM TRADING)
          }

          const targetLabel = canonicalDiskMap.get(norm) || rawKey;
          if (!cleanCatalog[targetLabel]) {
            cleanCatalog[targetLabel] = [];
          }

          const existingIds = new Set(cleanCatalog[targetLabel].map(t => t.id));
          (threads || []).forEach(thread => {
            if (!existingIds.has(thread.id)) {
              existingIds.add(thread.id);
              cleanCatalog[targetLabel].push({ ...thread, project: targetLabel });
            }
          });
        });

        setChatCatalog(cleanCatalog);
        const validKeys = Object.keys(cleanCatalog);
        if (validKeys.length > 0 && !cleanCatalog[activeProject]) {
          const preferred = validKeys.find(p => normalizeProjectKey(p) === 'bounty_engine') || validKeys[0];
          setActiveProject(preferred);
        }
      }
    } catch (err) {
      console.error('Catalog fetch error:', err);
    }
  };

  const loadMasterChat = async (project) => {
    try {
      setIsMasterChat(true);
      setActiveProject(project);
      setActiveChatId('Master');
      setActiveChatTitle(project + ' // MASTER CHAT');

      const res = await fetch('http://localhost:8082/api/chats/master?project=' + encodeURIComponent(project));
      const data = await res.json();

      if (data.success) {
        setChatLog([
          {
            sender: getSeat01Name(),
            collaborators: ['CHARLIE', 'JACK'],
            title: 'Chief of Staff',
            time: 'SYNCED',
            text: data.content
          }
        ]);
      }
    } catch (err) {
      console.error('Master chat load error:', err);
    }
  };

  const loadSubChat = async (project, chatId, title) => {
    try {
      setIsMasterChat(false);
      setActiveProject(project);
      setActiveChatId(chatId);
      setActiveChatTitle(title);

      const res = await fetch('http://localhost:8082/api/chats/load?project=' + encodeURIComponent(project) + '&id=' + chatId);
      const data = await res.json();

      if (data.success && data.chat) {
        setChatLog(data.chat.messages || []);
      }
    } catch (err) {
      console.error('Sub-chat load error:', err);
    }
  };

  const setZeroState = () => {
    setIsMasterChat(true);
    setActiveChatId(null);
    setActiveChatTitle('IDLE');
    setChatLog([
      {
        sender: 'SYSTEM',
        collaborators: [],
        title: 'Zero State',
        time: new Date().toLocaleTimeString(),
        text: 'Select a project sub-chat from the ledger on the left or click [+ NEW] to initialize a new thread.'
      }
    ]);
    handleClearInput();
  };

  const handleCreateNewChat = async () => {
    if (!newChatTitle.trim()) return;
    const newId = 'Chat_' + Date.now();
    const chatTitle = newChatTitle.trim();
    const initialMsg = [
      {
        sender: getSeat01Name(),
        collaborators: ['CHARLIE'],
        title: 'Chief of Staff',
        time: new Date().toLocaleTimeString(),
        text: 'Sub-chat thread [' + chatTitle + '] initialized under ' + activeProject + '. Ready for operational directives.'
      }
    ];

    const newChatObj = { id: newId, title: chatTitle, project: activeProject, updatedAt: new Date().toISOString() };
    setChatCatalog((prev) => ({
      ...prev,
      [activeProject]: [newChatObj, ...(prev[activeProject] || [])]
    }));

    setIsMasterChat(false);
    setActiveChatId(newId);
    setActiveChatTitle(chatTitle);
    setChatLog(initialMsg);
    setNewChatTitle('');
    setNewChatPromptOpen(false);

    try {
      await fetch('http://localhost:8082/api/chats/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          project: activeProject,
          id: newId,
          title: chatTitle,
          messages: initialMsg
        })
      });
      fetchChatCatalog();
    } catch (err) {
      console.error('Create chat error:', err);
    }
  };

  const handleDeleteChat = async (e, project, chatId, title) => {
    e.stopPropagation();
    if (!window.confirm('Permanently delete thread "' + title + '"?')) return;

    setChatCatalog((prev) => ({
      ...prev,
      [project]: (prev[project] || []).filter((c) => c.id !== chatId)
    }));

    if (activeChatId === chatId) {
      setZeroState();
    }

    try {
      await fetch('http://localhost:8082/api/chats/delete?project=' + encodeURIComponent(project) + '&id=' + chatId, {
        method: 'DELETE'
      });
      await fetchChatCatalog();
    } catch (err) {
      console.error('Delete chat error:', err);
    }
  };

  const handleDeleteLedger = async (e, project) => {
    e.stopPropagation();
    if (normalizeProjectKey(project) === 'general_chats') return;
    if (!window.confirm(`Purge all chat threads in ledger [${project}] and re-initialize clean Master Chat?`)) return;

    if (normalizeProjectKey(activeProject) === normalizeProjectKey(project)) {
      setZeroState();
    }

    try {
      await fetch('http://localhost:8082/api/chats/delete?project=' + encodeURIComponent(project) + '&deleteLedger=true', {
        method: 'DELETE'
      });
      await fetchChatCatalog();
    } catch (err) {
      console.error('Delete ledger error:', err);
    }
  };

  const handleArchiveChat = async (e, project, chatId, title) => {
    e.stopPropagation();
    if (!window.confirm('Archive thread "' + title + '" into ' + project + ' Master Chat and Docs?')) return;

    try {
      const res = await fetch('http://localhost:8082/api/chats/archive', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          project,
          chatId,
          title,
          summary: 'Archived thread [' + title + '] containing ' + chatLog.length + ' exchanges. Operational artifacts committed to disk.'
        })
      });

      const data = await res.json();
      if (data.success) {
        await fetchChatCatalog();
        if (activeChatId === chatId) {
          setZeroState();
        }
      }
    } catch (err) {
      console.error('Archive chat error:', err);
    }
  };

  // --- Voice Handlers ---
  const toggleSpeech = (text) => {
    if (!('speechSynthesis' in window)) return;
    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      return;
    }
    if (!text) return;

    const utterance = new SpeechSynthesisUtterance(text.replace(/[*#`_]/g, ''));
    utterance.rate = 1.0;
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);
    setIsSpeaking(true);
    window.speechSynthesis.speak(utterance);
  };

  const toggleRecording = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert('Speech Recognition is not supported by your browser.');
      return;
    }

    if (isRecording) {
      isRecordingRef.current = false;
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
      setIsRecording(false);
      return;
    }

    isRecordingRef.current = true;
    setIsRecording(true);

    const recognition = new SpeechRecognition();
    recognition.lang = 'en-US';
    recognition.continuous = true;
    recognition.interimResults = false;

    recognition.onresult = (event) => {
      let finalSpeech = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        if (event.results[i].isFinal) {
          finalSpeech += event.results[i][0].transcript;
        }
      }
      if (finalSpeech.trim()) {
        setInputCommand((prev) => (prev ? prev + ' ' + finalSpeech.trim() : finalSpeech.trim()));
      }
    };

    recognition.onerror = (e) => {
      if (e.error === 'no-speech') return;
      if (e.error === 'not-allowed') {
        isRecordingRef.current = false;
        setIsRecording(false);
      }
    };

    recognition.onend = () => {
      if (isRecordingRef.current) {
        try {
          recognition.start();
        } catch (err) {}
      } else {
        setIsRecording(false);
      }
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch (e) {
      console.error('Speech recognition start error:', e);
    }
  };

  // --- Control Bar Actions ---
  const handleCopyMsg = (text) => navigator.clipboard.writeText(text);

  const handleCopyAll = () => {
    const fullLog = chatLog.map((msg) => '[' + msg.sender + ']\n' + msg.text).join('\n\n---\n\n');
    navigator.clipboard.writeText(fullLog);
    setCopyFeedback(true);
    setTimeout(() => setCopyFeedback(false), 2000);
  };

  const handleClearInput = () => {
    setInputCommand('');
    setAttachedFiles([]);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  // ==========================================================================
  // PRUNE CRAP: PURGES FAILURE PAYLOADS, DISPATCH ERRORS & DUPLICATE PROMPTS
  // COMMITS THE CLEANSED HISTORY DIRECTLY TO DISK ON PORT 8082
  // ==========================================================================
  const handlePruneCrap = async () => {
    if (!activeChatId || isMasterChat) return;

    const cleaned = chatLog.filter((msg, index) => {
      const text = msg.text || '';
      if (
        text.includes('[LLM DISPATCH ERROR]') || 
        text.includes('DISPATCH ERROR]:') || 
        text.includes('[GROQ NATIVE DISPATCH ERROR]') ||
        text.includes('[GEMINI NATIVE DISPATCH ERROR]') ||
        text.includes('[OPENROUTER DISPATCH ERROR]') ||
        text.includes('[NIM NATIVE DISPATCH ERROR]') ||
        text.includes('Daemon link failure:') ||
        text.includes('[SYSTEM ESCALATION]:')
      ) {
        return false;
      }
      if (index > 0 && msg.sender === 'MIKE' && chatLog[index - 1].sender === 'MIKE' && msg.text === chatLog[index - 1].text) {
        return false;
      }
      return true;
    });

    const finalMessages = cleaned.length > 0 ? cleaned : [
      {
        sender: getSeat01Name(),
        collaborators: ['CHARLIE'],
        title: 'Chief of Staff',
        time: new Date().toLocaleTimeString(),
        text: 'Sub-chat thread [' + activeChatTitle + '] pruned clean. Ready for operational directives.'
      }
    ];

    setChatLog(finalMessages);

    try {
      await fetch('http://localhost:8082/api/chats/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          project: activeProject,
          id: activeChatId,
          title: activeChatTitle,
          messages: finalMessages
        })
      });
    } catch (err) {
      console.error('Failed to commit pruned chat to disk:', err);
    }
  };

  // ==========================================================================
  // SINGLE-MESSAGE PURGE: DELETE INDIVIDUAL ENTRY FROM STATE AND DISK
  // ==========================================================================
  const handleDeleteMessage = async (indexToDelete) => {
    if (!activeChatId || isMasterChat) return;

    const updated = chatLog.filter((_, idx) => idx !== indexToDelete);
    const finalMessages = updated.length > 0 ? updated : [
      {
        sender: getSeat01Name(),
        collaborators: ['CHARLIE'],
        title: 'Chief of Staff',
        time: new Date().toLocaleTimeString(),
        text: 'Sub-chat thread [' + activeChatTitle + '] re-initialized. Ready for operational directives.'
      }
    ];

    setChatLog(finalMessages);

    try {
      await fetch('http://localhost:8082/api/chats/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          project: activeProject,
          id: activeChatId,
          title: activeChatTitle,
          messages: finalMessages
        })
      });
    } catch (err) {
      console.error('Failed to delete message on disk:', err);
    }
  };

  // --- CLS: FULL SCREEN CLEAR & DISK FLUSH ---
  const handleCLS = async () => {
    handleAllStop();
    setZeroState();

    if (activeChatId && !isMasterChat) {
      try {
        await fetch('http://localhost:8082/api/chats/save', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            project: activeProject,
            id: activeChatId,
            title: activeChatTitle,
            messages: []
          })
        });
      } catch (e) {
        console.error('CLS sync error:', e);
      }
    }
  };

  const handleAllStop = () => {
    isRecordingRef.current = false;
    if (recognitionRef.current) {
      recognitionRef.current.stop();
    }
    setIsRecording(false);

    if (isSpeaking && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
    }
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setIsLoading(false);
    setIsDistilling(false);
  };

  const handleRefine = () => {
    const lastUserMsg = [...chatLog].reverse().find((msg) => msg.sender === 'MIKE');
    if (lastUserMsg) {
      const rawText = lastUserMsg.text.replace(/\[ATTACHMENT:.*\]/g, '').trim();
      setInputCommand(rawText);
      textareaRef.current?.focus();
    }
    setIsLoading(false);
    setIsDistilling(false);
  };

  // --- LIVE REGISTRY SYNC & AUTO-ROUTE LLM ---
  const handleAutoRouteLLM = async () => {
    setIsRouting(true);
    setIsSyncingModels(true);

    const text = inputCommand.trim().toLowerCase();
    let effectiveMode = activeMode || 'general';
    if (text) {
      if (/\b(mql4|mql5|mt4|mt5|deriv|indicator|expert advisor|ea)\b/.test(text)) effectiveMode = 'mql';
      else if (/\b(quant|backtest|volatility|martingale|sharpe|odds|probability|prd)\b/.test(text)) effectiveMode = 'quant';
      else if (/\b(html|css|react|jsx|node|server\.js|script|code|powershell|api)\b/.test(text)) effectiveMode = 'code';
      else if (/\b(image|logo|palette|ui|ux|design|banner|thumbnail|video)\b/.test(text)) effectiveMode = 'graphics';
      else if (/\b(copy|marketing|script|email|article|post|hook|youtube)\b/.test(text)) effectiveMode = 'content';
    }

    setRoutingRationale(`SYNCING LIVE PROVIDER REGISTRIES & RANKING [${effectiveMode.toUpperCase()}]...`);

    try {
      const res = await fetch('http://localhost:8081/api/llm/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: effectiveMode })
      });

      if (!res.ok) throw new Error('LLM Router sync unavailable on 8081');
      const data = await res.json();

      if (Array.isArray(data.tiers) && data.tiers.length > 0) {
        setLiveTiers(data.tiers);
      }

      if (effectiveMode !== activeMode) {
        setActiveModeState(effectiveMode);
        localStorage.setItem('mcnc_active_mode', effectiveMode);
      }

      if (data.recommended && data.recommended.id) {
        handleSelectModel(data.recommended.id);
        if (data.recommended.tierId) {
          setCollapsedTiers((prev) => ({ ...prev, [data.recommended.tierId]: false }));
        }
        setRoutingRationale(`SYNCED & ROUTED [${effectiveMode.toUpperCase()}]: ${data.recommended.name} (${data.recommended.badge})`);
        setTimeout(() => setRoutingRationale(''), 6000);
      } else {
        setRoutingRationale('SYNCED // NO ACTIVE PROVIDER KEYS DETECTED — CHECK TAB 14');
        setTimeout(() => setRoutingRationale(''), 6000);
      }
    } catch (err) {
      setRoutingRationale(`SYNC FAULT: ${err.message}`);
      setTimeout(() => setRoutingRationale(''), 5000);
    } finally {
      setIsRouting(false);
      setIsSyncingModels(false);
    }
  };

  const handleCreatePrompt = async () => {
    if (chatLog.length <= 1) {
      alert('Conversation log is empty. Exchange requirements with ' + getSeat01Name() + ' first.');
      return;
    }

    setIsDistilling(true);
    setElapsedSeconds('0.0');

    try {
      const rawTranscript = chatLog.map((m) => '[' + m.sender + ']: ' + m.text).join('\n\n');
      const _liveMontyDir = (typeof window !== 'undefined' && typeof window.MCNC_GET_SYSTEM_DIRECTIVE === 'function') ? window.MCNC_GET_SYSTEM_DIRECTIVE('monty') : '';
      const distillationTask = (_liveMontyDir ? (_liveMontyDir + '\n\n---\n\n') : '') + 'Analyze the following conversation exchange. Distill it into an executable directive for the War Room:\n' + rawTranscript;

      const response = await fetch('http://localhost:8081/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: selectedBrain,
          prompt: distillationTask,
          project: activeProject
        })
      });

      const data = await response.json();
      const synthesizedPrompt = (data.reply || '').trim();

      if (synthesizedPrompt) {
        setInputCommand(synthesizedPrompt);
        textareaRef.current?.focus();
        setChatLog((prev) => [
          ...prev,
          {
            sender: getSeat01Name() + ' [PROMPT CREATED]',
            collaborators: ['CHARLIE'],
            title: 'Chief of Staff',
            time: new Date().toLocaleTimeString(),
            text: 'Actionable directive synthesized from conversation. Ready in input dock for inspection or War Room push.'
          }
        ]);
      }
    } catch (err) {
      console.error('Distillation Error:', err);
    } finally {
      setIsDistilling(false);
    }
  };

  const handlePushToWarRoom = () => {
    const promptToSend = inputCommand.trim();
    if (!promptToSend) {
      alert('No synthesized prompt in input dock. Click "CREATE PROMPT" first.');
      return;
    }

    localStorage.setItem('mcnc_warroom_seed_prompt', promptToSend);
    localStorage.setItem('mcnc_warroom_seed_project', activeProject);

    window.dispatchEvent(new CustomEvent('push-to-warroom', {
      detail: { project: activeProject, payload: promptToSend, prompt: promptToSend }
    }));

    alert('Directive staged for War Room [Tab 02] under project: ' + activeProject);

    window.dispatchEvent(new CustomEvent('switch-tab', { detail: '02 WAR ROOM' }));
    window.dispatchEvent(new CustomEvent('switch-tab', { detail: '02' }));
    window.dispatchEvent(new CustomEvent('tab-change', { detail: '02 WAR ROOM' }));
    window.dispatchEvent(new CustomEvent('mcnc-switch-tab', { detail: '02 WAR ROOM' }));
  };

  const handleSendMessage = async () => {
    if (!inputCommand.trim() || isMasterChat || isLoading) return;

    abortControllerRef.current = new AbortController();
    const payloadText = inputCommand;
    const currentFiles = [...attachedFiles];
    const dispatchModel = selectedBrain || 'anthropic/claude-3.7-sonnet';

    const userMsg = {
      sender: 'MIKE',
      collaborators: [],
      title: 'Executive Control',
      time: new Date().toLocaleTimeString(),
      text: payloadText,
      attachments: currentFiles
    };

    const updatedLog = [...chatLog, userMsg];
    setChatLog(updatedLog);
    handleClearInput();
    setIsLoading(true);
    setElapsedSeconds('0.0');

    try {
      const response = await fetch('http://localhost:8081/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: abortControllerRef.current.signal,
        body: JSON.stringify({
          model: dispatchModel,
          mode: activeMode,
          prompt: ((typeof window !== 'undefined' && typeof window.MCNC_GET_SYSTEM_DIRECTIVE === 'function') ? (window.MCNC_GET_SYSTEM_DIRECTIVE('monty') + '\n\n---\n\n') : '') + payloadText,
          project: activeProject,
          chatId: activeChatId,
          attachments: currentFiles,
          history: updatedLog
        })
      });

      const data = await response.json();
      const reply = data.reply || data.output || 'Transmission processed and staged on Base 1.';

      const proposeMatch = reply.match(/```diff([\s\S]*?)```/);
      if (proposeMatch) {
        setStagedProposal({
          diffText: proposeMatch[1].trim(),
          newContent: reply.split('```diff')[0].trim()
        });
      }

      const aiMsg = {
        sender: (!data.sender || data.sender === 'MONTY') ? getSeat01Name() : data.sender,
        collaborators: data.collaborators || ['CHARLIE', 'JACK'],
        title: data.title || 'Chief of Staff',
        time: new Date().toLocaleTimeString(),
        text: reply
      };

      const finalMessages = [...updatedLog, aiMsg];
      setChatLog(finalMessages);

      await fetch('http://localhost:8082/api/chats/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          project: activeProject,
          id: activeChatId,
          title: activeChatTitle,
          messages: finalMessages
        })
      });
    } catch (err) {
      if (err.name === 'AbortError') {
        setChatLog((prev) => [...prev, { sender: 'SYSTEM', collaborators: [], title: 'System', time: new Date().toLocaleTimeString(), text: 'Execution aborted by Mike.' }]);
      } else {
        setChatLog((prev) => [
          ...prev,
          {
            sender: getSeat01Name() + ' [FAIL]',
            collaborators: ['CHARLIE', 'JACK'],
            title: 'Chief of Staff',
            time: new Date().toLocaleTimeString(),
            text: 'Daemon link failure: ' + err.message + '. Ensure node server.js is running on Port 8081.'
          }
        ]);
      }
    } finally {
      setIsLoading(false);
      abortControllerRef.current = null;
    }
  };

  const handleConfirmFileWrite = async () => {
    if (!stagedProposal) return;
    try {
      const response = await fetch('http://localhost:8081/api/file/write', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          filePath: stagedProposal.filePath,
          content: stagedProposal.newContent,
          confirmed: true
        })
      });
      const data = await response.json();
      if (data.status === 'SUCCESS') {
        setChatLog((prev) => [
          ...prev,
          { sender: 'SYSTEM', collaborators: [], title: 'System', time: new Date().toLocaleTimeString(), text: 'Confirmed: ' + stagedProposal.filePath + ' has been written to disk.' }
        ]);
        setStagedProposal(null);
      }
    } catch (err) {
      alert('File write failed: ' + err.message);
    }
  };

  const renderIdentityHeader = (msg, msgIdx) => {
    if (msg.sender === 'MIKE') {
      return (
        <div className="flex items-center gap-2">
          <span className="bg-[#DAA520] text-[#080a0c] px-2 py-0.5 rounded text-[10px] font-bold">
            [MIKE] Executive Control
          </span>
          <span className="text-gray-500 text-[9px]">{msg.time}</span>
        </div>
      );
    }

    if (msg.sender === 'SYSTEM') {
      return (
        <div className="flex items-center gap-2">
          <span className="bg-[#1f242d] text-gray-400 px-2 py-0.5 rounded text-[10px] font-bold">
            [SYSTEM]
          </span>
          <span className="text-gray-500 text-[9px]">{msg.time}</span>
        </div>
      );
    }

    return (
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="bg-[#14171c] border border-[#DAA520] text-[#DAA520] px-2 py-0.5 rounded text-[10px] font-bold">
          [{msg.sender}] here, {msg.title || 'Director'}.
        </span>
        {msg.collaborators && msg.collaborators.length > 0 && (
          <span className="text-[#94A3B8] text-[10px] flex items-center gap-1">
            Collaborating:
            {msg.collaborators.map((c, idx) => (
              <span key={idx} className="bg-[#0b0e14] border border-[#C5BD9F]/30 text-[#C5BD9F] px-1.5 py-0.5 rounded text-[9px]">
                [{c}]
              </span>
            ))}
          </span>
        )}
        <span className="text-gray-500 text-[9px] ml-auto">{msg.time}</span>
      </div>
    );
  };

  return (
    <div className="flex w-full h-[calc(100vh-40px)] max-h-full min-h-0 bg-[#080a0c] text-gray-200 font-mono overflow-hidden box-border pt-1">
      
      <input
        type="file"
        ref={fileInputRef}
        className="hidden"
        multiple
        onChange={(e) => {
          if (e.target.files?.length) {
            setAttachedFiles([...attachedFiles, ...Array.from(e.target.files).map((f) => f.name)]);
          }
        }}
      />

      {/* LEFT SIDEBAR */}
      <div 
        className="w-[300px] shrink-0 border-r border-[#1f242d] bg-[#080a0c] flex flex-col h-full overflow-y-auto min-h-0"
        style={{ scrollbarWidth: 'thin', scrollbarColor: '#1f242d #080a0c' }}
      >
        <div className="p-2 flex flex-col gap-2 shrink-0">
          
          {/* SECTION HEADER: COMPUTE TIERS POOL */}
          <div className="flex items-center justify-between pb-1.5 mb-1 border-b border-[#1f242d]">
            <span className="text-[10px] font-bold text-[#DAA520] tracking-wider uppercase">
              COMPUTE TIERS // ENGINE POOL
            </span>
            <button
              type="button"
              onClick={() => {
                const anyOpen = Object.values(collapsedTiers).some(v => v === false);
                setCollapsedTiers({
                  tier1: anyOpen,
                  tier2: anyOpen,
                  tier3: anyOpen,
                  tier4: anyOpen
                });
              }}
              className="text-gray-500 hover:text-[#DAA520] text-[8px] font-bold uppercase transition-colors cursor-pointer"
              title="Toggle all accordions"
            >
              {Object.values(collapsedTiers).some(v => v === false) ? 'COLLAPSE ALL' : 'EXPAND ALL'}
            </button>
          </div>

          {modelTiers.map((tierGroup) => {
            const isCollapsed = collapsedTiers[tierGroup.id];
            const isTier4 = tierGroup.id === 'tier4';

            return (
              <div key={tierGroup.id} className="flex flex-col gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setCollapsedTiers((prev) => ({ ...prev, [tierGroup.id]: !prev[tierGroup.id] }))}
                  className="flex items-center justify-between text-[10px] font-bold text-[#DAA520] hover:text-white px-2 py-1.5 rounded bg-[#0b0e14] border border-[#1f242d] cursor-pointer transition-colors"
                >
                  <div className="flex items-center gap-1.5 min-w-0 pr-1">
                    <span className="truncate">{tierGroup.tier}</span>
                    {isTier4 && (
                      <span className={'text-[8px] px-1 rounded ' + (kaggleStatus === 'ONLINE' ? 'bg-emerald-950 text-emerald-400 border border-emerald-500' : 'bg-[#14171c] text-gray-400')}>
                        {kaggleStatus}
                      </span>
                    )}
                  </div>
                  <span className="text-gray-500 text-[9px] font-bold">{isCollapsed ? '+' : '-'}</span>
                </button>

                {!isCollapsed && (
                  <div className="flex flex-col gap-1 pl-1">
                    {tierGroup.models.map((m, rankIndex) => {
                      const isSelected = selectedBrain === m.id;
                      const isTopRank = rankIndex === 0;

                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => handleSelectModel(m.id)}
                          className={'flex items-center justify-between px-2 py-1 rounded text-[10px] text-left border cursor-pointer transition-all ' + (
                            isSelected
                              ? 'bg-[#14171c] border-[#DAA520] text-[#DAA520] font-bold shadow-[0_0_8px_rgba(218,165,32,0.15)]'
                              : 'bg-transparent border-transparent text-gray-400 hover:text-gray-200 hover:bg-[#14171c]/50'
                          )}
                        >
                          <div className="flex items-center gap-1.5 truncate pr-1">
                            {isTopRank && (
                              <span className="text-[#DAA520] text-[8px] font-bold">?</span>
                            )}
                            <span className="truncate">{m.name}</span>
                          </div>
                          <span className="text-[8px] bg-[#1f242d] px-1 py-0.5 rounded text-gray-400 shrink-0">
                            {m.badge}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* DYNAMIC CHAT CATALOG LEDGERS (DRIVEN BY DISK TRUTH) */}
        <div className="mt-6 border-t border-[#1f242d] pt-3 p-2 flex flex-col shrink-0 bg-[#0d0f12]">
          <div className="flex items-center justify-between pb-1.5 mb-2 border-b border-[#1f242d]">
            <span className="text-[10px] font-bold text-[#DAA520] tracking-wider uppercase">
              PROJECT CHAT LEDGERS
            </span>
            <button
              type="button"
              onClick={() => setNewChatPromptOpen(true)}
              className="bg-[#DAA520] hover:bg-[#DAA520]/80 text-[#080a0c] text-[9px] font-bold px-1.5 py-0.5 rounded cursor-pointer"
            >
              + NEW
            </button>
          </div>

          <div className="flex flex-col gap-2.5">
            {Object.keys(chatCatalog).map((proj) => (
              <div key={proj} className="flex flex-col gap-1">
                <div className="flex items-center justify-between px-1">
                  <span className="text-[9px] font-bold text-[#DAA520] uppercase truncate">{proj}</span>
                  {normalizeProjectKey(proj) !== 'general_chats' && (
                    <button
                      type="button"
                      title={`Reset/purge chat ledger for ${proj}`}
                      onClick={(e) => handleDeleteLedger(e, proj)}
                      className="text-gray-500 hover:text-red-400 text-[8px] px-1 rounded hover:bg-[#1f242d] cursor-pointer"
                    >
                      [DEL]
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => loadMasterChat(proj)}
                  className={'flex items-center justify-between px-2 py-1 rounded text-[10px] border cursor-pointer text-left ' + (
                    activeProject === proj && isMasterChat
                      ? 'bg-[#14171c] border-[#DAA520] text-[#DAA520] font-bold'
                      : 'bg-[#0b0e14] border-dashed border-[#1f242d] text-[#DAA520]/80 hover:bg-[#14171c] hover:text-[#DAA520]'
                  )}
                >
                  <div className="flex items-center gap-1.5 truncate">
                    <span className="text-[#DAA520]">*</span>
                    <span className="truncate">MASTER CHAT</span>
                  </div>
                  <span className="text-[8px] text-gray-500 shrink-0">[LOCK]</span>
                </button>

                {(chatCatalog[proj] || []).map((c) => (
                  <div
                    key={c.id}
                    onClick={() => loadSubChat(proj, c.id, c.title)}
                    className={'flex items-center justify-between px-2 py-1 rounded text-[10px] cursor-pointer ' + (
                      activeChatId === c.id
                        ? 'bg-[#14171c] border-l-2 border-[#DAA520] text-gray-100 font-bold'
                        : 'text-gray-400 hover:text-gray-200 hover:bg-[#14171c]/50'
                    )}
                  >
                    <div className="flex items-center gap-1 truncate min-w-0 pr-1">
                      <span className="text-gray-500">-</span>
                      <span className="truncate">{c.title}</span>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        title="Archive into Master Chat"
                        onClick={(e) => handleArchiveChat(e, proj, c.id, c.title)}
                        className="text-gray-500 hover:text-[#DAA520] text-[9px] px-1 rounded hover:bg-[#1f242d]"
                      >
                        [ARC]
                      </button>
                      <button
                        type="button"
                        title="Delete chat permanently"
                        onClick={(e) => handleDeleteChat(e, proj, c.id, c.title)}
                        className="text-gray-500 hover:text-red-400 text-[9px] px-1 rounded hover:bg-[#1f242d]"
                      >
                        [DEL]
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* MAIN VIEWPORT */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden relative">
        <div className="h-9 shrink-0 border-b border-[#1f242d] bg-[#0b0e14] flex items-center justify-between px-3 text-[10px]">
          <div className="flex items-center gap-2">
            <span className="text-emerald-400 font-bold flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
              DAEMON LINKED (PORT 8081 / 8082)
            </span>
            <span className="text-gray-600">|</span>
            <span className="text-gray-400">BRAIN:</span>
            <span className="text-[#DAA520] font-bold uppercase">{selectedBrain}</span>
            <span className="text-gray-600">|</span>
            <span className="text-gray-300 font-bold truncate max-w-[280px]">
              {activeChatId === null ? 'IDLE' : activeChatTitle}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {isMasterChat && activeChatId === 'Master' && (
              <span className="border border-[#DAA520] text-[#DAA520] bg-[#DAA520]/10 px-2 py-0.5 rounded text-[8px] font-bold">
                MASTER LEDGER (READ ONLY)
              </span>
            )}
            <button
              type="button"
              onClick={() => toggleSpeech(chatLog[chatLog.length - 1]?.text)}
              className={'border px-1.5 py-0.5 rounded text-[8px] cursor-pointer transition-all ' + (
                isSpeaking
                  ? 'border-[#ef4444] text-[#ef4444] bg-[#ef4444]/10 font-bold'
                  : 'border-[#DAA520] text-[#DAA520] hover:bg-[#DAA520]/10'
              )}
            >
              {isSpeaking ? 'STOP VOICE' : 'VOICE BRIEF'}
            </button>
            <button
              type="button"
              onClick={handleCopyAll}
              className="border border-[#1f242d] hover:border-[#DAA520] text-gray-400 hover:text-white px-1.5 py-0.5 rounded text-[8px] cursor-pointer"
            >
              {copyFeedback ? 'COPIED' : 'COPY ALL'}
            </button>
          </div>
        </div>

        <div
          className="flex-1 overflow-y-auto p-3 flex flex-col gap-2 min-h-0 relative"
          style={{ scrollbarWidth: 'thin', scrollbarColor: '#1f242d #080a0c' }}
        >
          {chatLog.map((msg, i) => (
            <div
              key={i}
              className="border border-[#1f242d] bg-[#0b0e14] p-3 rounded flex flex-col gap-1.5 shrink-0"
            >
              <div className="flex items-center justify-between text-[9px] pb-1 border-b border-[#1f242d]/50">
                {renderIdentityHeader(msg, i)}
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleCopyMsg(msg.text)}
                    className="text-gray-500 hover:text-gray-300 text-[8px] cursor-pointer"
                  >
                    COPY
                  </button>
                  {!isMasterChat && (
                    <button
                      type="button"
                      title="Delete this message"
                      onClick={() => handleDeleteMessage(i)}
                      className="text-gray-600 hover:text-red-400 text-[9px] font-bold px-1 rounded hover:bg-[#1f242d] cursor-pointer"
                    >
                      ×
                    </button>
                  )}
                </div>
              </div>

              <div className="text-[11px] text-gray-300 whitespace-pre-wrap leading-relaxed font-mono">
                {msg.text}
              </div>

              {msg.attachments && msg.attachments.length > 0 && (
                <div className="flex flex-wrap gap-1 mt-1 pt-1 border-t border-[#1f242d]/30">
                  {msg.attachments.map((file, idx) => (
                    <span key={idx} className="text-[8px] bg-[#14171c] border border-[#1f242d] text-gray-400 px-1.5 py-0.5 rounded">
                      FILE: {file}
                    </span>
                  ))}
                </div>
              )}
            </div>
          ))}

          {stagedProposal && (
            <div className="border border-[#DAA520] bg-[#14171c] p-3 rounded flex flex-col gap-2">
              <div className="flex items-center justify-between text-[10px] font-bold text-[#DAA520]">
                <span>CODE DIFF READY FOR WRITE</span>
                <button
                  type="button"
                  onClick={handleConfirmFileWrite}
                  className="bg-[#10b981] hover:bg-emerald-400 text-[#080a0c] px-3 py-1 rounded font-bold cursor-pointer"
                >
                  CONFIRM WRITE
                </button>
              </div>
              <pre className="text-[10px] text-emerald-400 bg-[#080a0c] p-2 rounded overflow-x-auto max-h-48">
                {stagedProposal.diffText}
              </pre>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* FULL VIEWPORT ORBITAL HUD OVERLAY */}
        {(isLoading || isDistilling) && (
          <div 
            style={{
              position: 'fixed',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              backgroundColor: 'rgba(8, 10, 12, 0.88)',
              backdropFilter: 'blur(8px)',
              WebkitBackdropFilter: 'blur(8px)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              zIndex: 99999,
              pointerEvents: 'all'
            }}
          >
            <div style={{ position: 'relative', width: '130px', height: '130px', marginBottom: '22px' }}>
              <svg viewBox="0 0 100 100" style={{ width: '100%', height: '100%', overflow: 'visible' }}>
                <circle
                  cx="50"
                  cy="50"
                  r="44"
                  fill="none"
                  stroke="#10b981"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeDasharray="75 160"
                  style={{ transformOrigin: '50% 50%', animation: 'spin-cw 2.4s linear infinite' }}
                />
                <circle
                  cx="50"
                  cy="50"
                  r="34"
                  fill="none"
                  stroke="#38bdf8"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeDasharray="50 120"
                  style={{ transformOrigin: '50% 50%', animation: 'spin-ccw 1.8s linear infinite' }}
                />
                <circle
                  cx="50"
                  cy="50"
                  r="24"
                  fill="none"
                  stroke="#ffb800"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeDasharray="38 90"
                  style={{ transformOrigin: '50% 50%', animation: 'spin-cw 1.2s ease-in-out infinite' }}
                />
              </svg>

              <div 
                style={{
                  position: 'absolute',
                  inset: 0,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#ffb800'
                }}
              >
                <span style={{ fontSize: '18px', lineHeight: 1, textShadow: '0 0 8px #ffb800' }}>?</span>
                <span style={{ fontSize: '10px', fontWeight: 800, color: '#38bdf8', marginTop: '2px', letterSpacing: '-0.5px' }}>
                  {elapsedSeconds}s
                </span>
              </div>
            </div>

            <div 
              style={{
                fontSize: '13px',
                fontWeight: 900,
                letterSpacing: '2px',
                color: '#ffb800',
                textTransform: 'uppercase',
                marginBottom: '8px',
                textShadow: '0 0 14px rgba(255, 184, 0, 0.5)'
              }}
            >
              {isDistilling ? 'SYNTHESIZING ACTIONABLE DIRECTIVE...' : 'EXECUTING INFERENCE RUN...'}
            </div>

            <div 
              style={{
                fontSize: '11px',
                color: '#94a3b8',
                fontWeight: 700,
                letterSpacing: '1px',
                display: 'flex',
                alignItems: 'center',
                gap: '10px'
              }}
            >
              <span>ENGINE:</span>
              <span 
                style={{
                  color: '#38bdf8',
                  backgroundColor: '#0c1a29',
                  border: '1px solid #1e3a5f',
                  padding: '3px 10px',
                  borderRadius: '3px',
                  boxShadow: '0 0 10px rgba(56, 189, 248, 0.25)'
                }}
              >
                {selectedBrain.toUpperCase()}
              </span>
              <span style={{ color: '#334155' }}>|</span>
              <span style={{ color: '#10b981' }}>PROCESS IS LOCKED &amp; RUNNING</span>
            </div>

            <div 
              style={{
                fontSize: '9px',
                color: '#64748b',
                marginTop: '16px',
                letterSpacing: '1.5px',
                textTransform: 'uppercase'
              }}
            >
              Process continues in background if navigating away
            </div>
          </div>
        )}

        {/* NEW CHAT MODAL */}
        {newChatPromptOpen && (
          <div className="mx-3 mb-2 p-2 border border-[#DAA520] bg-[#14171c] rounded flex items-center gap-2">
            <span className="text-[10px] font-bold text-[#DAA520] shrink-0">NEW SUB-CHAT:</span>
            <input
              type="text"
              placeholder={'Thread name under ' + activeProject + '...'}
              value={newChatTitle}
              onChange={(e) => setNewChatTitle(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleCreateNewChat()}
              className="flex-1 bg-[#080a0c] border border-[#1f242d] text-gray-200 px-2 py-1 text-[11px] rounded outline-none focus:border-[#DAA520]"
            />
            <button
              type="button"
              onClick={handleCreateNewChat}
              className="bg-[#DAA520] hover:bg-[#DAA520]/80 text-[#080a0c] px-3 py-1 rounded text-[10px] font-bold cursor-pointer"
            >
              CREATE
            </button>
            <button
              type="button"
              onClick={() => setNewChatPromptOpen(false)}
              className="bg-[#1f242d] text-gray-400 hover:text-white px-2 py-1 rounded text-[10px] cursor-pointer"
            >
              CANCEL
            </button>
          </div>
        )}

        {/* INPUT DOCK */}
        <div className="border-t border-[#1f242d] bg-[#0b0e14] p-2.5 flex flex-col gap-2 shrink-0">
          {routingRationale && (
            <div className="bg-[#07131e] border border-[#38bdf8] text-[#38bdf8] px-2.5 py-1 rounded text-[9px] font-bold flex items-center justify-between shadow-[0_0_12px_rgba(56,189,248,0.3)]">
              <span>? {routingRationale}</span>
              <span className="text-[#C5BD9F] text-[8px] font-normal">AUTO-ROUTER LOCKED</span>
            </div>
          )}

          <div className="flex items-center justify-between text-[9px]">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="text-[#DAA520] hover:underline cursor-pointer flex items-center gap-1"
              >
                + ATTACH FILE / SCREENSHOT (CTRL+V)
              </button>
              {attachedFiles.length > 0 && (
                <span className="text-gray-400">({attachedFiles.length} file staged)</span>
              )}
            </div>

            <button
              type="button"
              onClick={toggleRecording}
              className={'flex items-center gap-1 px-1.5 py-0.5 rounded cursor-pointer transition-all ' + (
                isRecording
                  ? 'bg-red-500/20 text-red-400 border border-red-500 animate-pulse font-bold'
                  : 'text-gray-400 hover:text-white border border-[#1f242d]'
              )}
            >
              <span>MIC</span> {isRecording ? 'LISTENING (CONTINUOUS)...' : 'CHROME MIC'}
            </button>
          </div>

          <textarea
            ref={textareaRef}
            disabled={isMasterChat || activeChatId === null}
            rows={2}
            value={inputCommand}
            onChange={(e) => setInputCommand(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSendMessage();
              }
            }}
            placeholder={
              isMasterChat
                ? "Master Chat is read-only. Select or create an active sub-chat thread on the left."
                : 'Enter command for ' + getSeat01Name() + ' dispatch via ' + selectedBrain + '...'
            }
            className={'w-full bg-[#080a0c] border rounded p-2 text-[11px] text-gray-200 font-mono outline-none resize-none transition-all ' + (
              isMasterChat || activeChatId === null
                ? 'border-[#1f242d] cursor-not-allowed text-gray-600'
                : 'border-[#1f242d] focus:border-[#DAA520]'
            )}
          />

          {/* SINGLE-ROW COCKPIT CONTROLS */}
          <div className="flex flex-nowrap items-center gap-1.5 pt-0.5 overflow-x-auto w-full" style={{ scrollbarWidth: 'none' }}>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                disabled={isMasterChat || activeChatId === null || isLoading}
                onClick={handleSendMessage}
                className={'text-[10px] font-bold px-3 py-1.5 rounded flex items-center gap-1 cursor-pointer transition-all ' + (
                  isMasterChat || activeChatId === null || isLoading
                    ? 'bg-[#1f242d] text-gray-500 cursor-not-allowed'
                    : 'bg-[#DAA520] hover:bg-[#DAA520]/80 text-[#080a0c] shadow-[0_0_8px_rgba(218,165,32,0.2)]'
                )}
              >
                SUBMIT
              </button>

              <button
                type="button"
                disabled={isRouting || isSyncingModels}
                onClick={handleAutoRouteLLM}
                onMouseEnter={() => setAutoRouteHover(true)}
                onMouseLeave={() => setAutoRouteHover(false)}
                title="Sync live provider registries & auto-select the #1 model for your active mode"
                style={{
                  position: 'relative',
                  padding: '6px 14px',
                  fontSize: '10px',
                  fontWeight: 900,
                  letterSpacing: '1px',
                  borderRadius: '3px',
                  cursor: (isRouting || isSyncingModels) ? 'wait' : 'pointer',
                  opacity: (isRouting || isSyncingModels) ? 0.75 : 1,
                  transition: 'all 0.16s ease-in-out',
                  color: autoRouteHover ? '#ffffff' : '#f0f9ff',
                  background: autoRouteHover
                    ? 'linear-gradient(180deg, #1b5b94 0%, #2982d6 45%, #196bb8 55%, #0f406e 100%)'
                    : 'linear-gradient(180deg, #144673 0%, #1f68ab 45%, #165389 55%, #0c3154 100%)',
                  border: '1px solid #38bdf8',
                  boxShadow: autoRouteHover
                    ? 'inset 0 1px 1px rgba(224, 242, 254, 0.95), inset 0 -1px 2px rgba(0, 0, 0, 0.9), 0 4px 20px rgba(56, 189, 248, 0.6), 0 2px 5px rgba(0, 0, 0, 0.9)'
                    : 'inset 0 1px 1px rgba(186, 230, 253, 0.8), inset 0 -1px 2px rgba(0, 0, 0, 0.85), 0 3px 14px rgba(2, 132, 199, 0.45), 0 1px 2px rgba(0, 0, 0, 0.8)',
                  textShadow: '0 1px 2px rgba(0, 0, 0, 0.95), 0 0 10px rgba(56, 189, 248, 0.65)',
                  transform: autoRouteHover ? 'translateY(-1px)' : 'translateY(0)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  flexShrink: 0
                }}
              >
                <span style={{
                  display: 'inline-block',
                  width: '6px',
                  height: '6px',
                  borderRadius: '50%',
                  backgroundColor: '#38bdf8',
                  boxShadow: '0 0 8px #38bdf8, 0 0 16px #0284c7',
                  animation: isRouting ? 'pulse 0.8s infinite' : 'none'
                }} />
                {(isRouting || isSyncingModels) ? 'SYNCING & ROUTING...' : 'AUTO-ROUTE LLM'}
              </button>
            </div>

            <div className="flex items-center gap-1 bg-[#080a0c] border border-[#1f242d] px-1 py-0.5 rounded shrink-0">
              <button
                type="button"
                disabled={isDistilling}
                onClick={handleCreatePrompt}
                className="border border-[#10b981] text-[#10b981] hover:bg-[#10b981]/15 font-bold text-[9px] px-2 py-1 rounded cursor-pointer transition-all shrink-0"
              >
                {isDistilling ? 'DISTILLING (' + elapsedSeconds + 's)' : 'CREATE PROMPT'}
              </button>

              <button
                type="button"
                onClick={handlePushToWarRoom}
                className="border border-[#C5BD9F] text-[#C5BD9F] hover:bg-[#C5BD9F]/15 font-bold text-[9px] px-2 py-1 rounded cursor-pointer transition-all shrink-0"
              >
                PUSH TO WAR ROOM
              </button>

              <button
                type="button"
                onClick={handleRefine}
                className="border border-[#1f242d] text-gray-400 hover:text-white hover:bg-[#14171c] text-[9px] px-2 py-1 rounded cursor-pointer transition-all shrink-0"
              >
                REFINE
              </button>

              <button
                type="button"
                onClick={handleCopyAll}
                className="border border-[#1f242d] text-gray-400 hover:text-white hover:bg-[#14171c] text-[9px] px-2 py-1 rounded cursor-pointer transition-all shrink-0"
              >
                {copyFeedback ? 'COPIED' : 'COPY ALL'}
              </button>

              <button
                type="button"
                onClick={handlePruneCrap}
                className="border border-[#eab308] text-[#eab308] hover:bg-[#eab308]/15 font-bold text-[9px] px-2 py-1 rounded cursor-pointer transition-all shrink-0"
                title="Purge errors, failure dumps, and duplicate prompts while saving clean chat to disk"
              >
                PRUNE CRAP
              </button>

              <button
                type="button"
                onClick={handleCLS}
                className="border border-[#1f242d] text-gray-400 hover:text-red-400 hover:bg-[#14171c] text-[9px] px-2 py-1 rounded cursor-pointer transition-all shrink-0"
              >
                CLS
              </button>

              <button
                type="button"
                onClick={handleAllStop}
                className="border border-[#ef4444] text-[#ef4444] hover:bg-[#ef4444]/15 font-bold text-[9px] px-2.5 py-1 rounded cursor-pointer transition-all shrink-0"
              >
                ALL STOP
              </button>
            </div>

            <div className="flex-1 min-w-[20px]" />

            <button
              type="button"
              onClick={() => setNewChatPromptOpen(true)}
              className="border border-[#DAA520] text-[#DAA520] hover:bg-[#DAA520]/20 font-bold text-[9px] px-2.5 py-1.5 rounded cursor-pointer transition-all shadow-[0_0_6px_rgba(218,165,32,0.15)] shrink-0"
            >
              + NEW CHAT
            </button>

            <div className="h-5 w-[1px] bg-[#1f242d] mx-0.5 shrink-0"></div>

            <div className="flex items-center gap-1 bg-[#080a0c] border border-[#1f242d] px-1.5 py-1 rounded shadow-inner shrink-0">
              <span className="text-[9px] text-[#DAA520] uppercase font-bold tracking-wider mr-0.5">
                MODE:
              </span>
              {[
                { id: 'general', label: 'GENERAL' },
                { id: 'code', label: 'CODE' },
                { id: 'mql', label: 'MQL' },
                { id: 'graphics', label: 'GRAPHICS' },
                { id: 'content', label: 'CONTENT' },
                { id: 'quant', label: 'QUANT' }
              ].map((mode) => {
                const isActive = activeMode === mode.id;
                return (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => setActiveMode(mode.id)}
                    className={'text-[9px] px-2 py-0.5 rounded font-bold cursor-pointer transition-all border ' + (
                      isActive
                        ? 'bg-[#DAA520] border-[#DAA520] text-[#080a0c] shadow-[0_0_10px_rgba(218,165,32,0.4)] scale-105'
                        : 'bg-[#0d0f12] border-[#1f242d] text-gray-400 hover:text-gray-100 hover:border-[#DAA520]/60 hover:bg-[#14171c]'
                    )}
                  >
                    {mode.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      <style>{`
        @keyframes spin-cw {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        @keyframes spin-ccw {
          from { transform: rotate(0deg); }
          to { transform: rotate(0deg); }
        }
      `}</style>
    </div>
  );
}