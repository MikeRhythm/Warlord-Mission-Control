import React, { useState, useEffect, useRef } from 'react';
import {
  X, Plus, Check, Trash2, Mic, MicOff, ArrowUpRight,
  HelpCircle, CheckSquare, Sparkles, ArrowUp, ArrowDown,
  Pencil, Copy
} from 'lucide-react';

const PRIORITY_ORDER = ['p1', 'p2', 'p3', 'p4'];
const PRIORITY_RANK = { p1: 1, p2: 2, p3: 3, p4: 4 };

const PRIORITY_META = {
  p1: { label: 'P1 // CRIT', short: 'P1', color: '#FF4500', bg: 'rgba(255, 69, 0, 0.12)', border: 'rgba(255, 69, 0, 0.45)', glow: '0 0 10px rgba(255, 69, 0, 0.25)' },
  p2: { label: 'P2 // HIGH', short: 'P2', color: '#DAA520', bg: 'rgba(218, 165, 32, 0.14)', border: 'rgba(218, 165, 32, 0.50)', glow: '0 0 10px rgba(218, 165, 32, 0.22)' },
  p3: { label: 'P3 // NORM', short: 'P3', color: '#1E90FF', bg: 'rgba(30, 144, 255, 0.12)', border: 'rgba(30, 144, 255, 0.45)', glow: '0 0 10px rgba(30, 144, 255, 0.20)' },
  p4: { label: 'P4 // NOTE', short: 'P4', color: '#94a3b8', bg: 'rgba(148, 163, 184, 0.08)', border: 'rgba(148, 163, 184, 0.28)', glow: 'none' }
};

function normalizePriority(val, fallback = 'p4') {
  const clean = String(val || '').trim().toLowerCase();
  return Object.prototype.hasOwnProperty.call(PRIORITY_RANK, clean) ? clean : fallback;
}

function sortP1Top(list) {
  return (Array.isArray(list) ? list.slice() : []).sort((a, b) => {
    const ra = PRIORITY_RANK[normalizePriority(a?.priority)] || 4;
    const rb = PRIORITY_RANK[normalizePriority(b?.priority)] || 4;
    if (ra !== rb) return ra - rb;
    const oa = typeof a?.sortOrder === 'number' ? a.sortOrder : 0;
    const ob = typeof b?.sortOrder === 'number' ? b.sortOrder : 0;
    if (oa !== ob) return oa - ob;
    return String(b?.createdAt || '').localeCompare(String(a?.createdAt || ''));
  });
}

export default function QuickTodoDrawer({ isOpen, onClose, activeTabId, onCountChange }) {
  const [items, setItems] = useState([]);
  const [inputText, setInputText] = useState('');
  const [selectedPriority, setSelectedPriority] = useState('p2');
  const [filterMode, setFilterMode] = useState('OPEN');
  const [loading, setLoading] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [toast, setToast] = useState('');
  const [inputFocused, setInputFocused] = useState(false);

  const [editingId, setEditingId] = useState(null);
  const [editingText, setEditingText] = useState('');

  const inputRef = useRef(null);
  const editInputRef = useRef(null);
  const recognitionRef = useRef(null);
  const shouldKeepListeningRef = useRef(false);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 2600);
  };

  const scrollInputToEnd = () => {
    const el = inputRef.current;
    if (!el) return;
    requestAnimationFrame(() => {
      try {
        const len = el.value ? el.value.length : 0;
        el.focus();
        el.setSelectionRange(len, len);
        el.scrollLeft = el.scrollWidth;
      } catch (e) {}
    });
  };

  const applyItems = (nextItems) => {
    const sorted = sortP1Top(nextItems);
    setItems(sorted);
    if (typeof onCountChange === 'function') {
      onCountChange(sorted.filter(i => !i.completed).length);
    }
  };

  const stopVoiceCapture = (jumpToEnd = false) => {
    shouldKeepListeningRef.current = false;
    setIsListening(false);
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch (e) {}
    }
    if (jumpToEnd) {
      setTimeout(scrollInputToEnd, 60);
    }
  };

  const fetchTodos = async () => {
    try {
      const res = await fetch('/api/quick-todos');
      const data = await res.json();
      if (data && data.success && Array.isArray(data.items)) {
        applyItems(data.items);
      }
    } catch (e) {}
  };

  useEffect(() => {
    fetchTodos();
    return () => {
      stopVoiceCapture(false);
    };
  }, []);

  useEffect(() => {
    if (isOpen) {
      fetchTodos();
      setTimeout(() => {
        if (inputRef.current) inputRef.current.focus();
      }, 120);
    } else {
      stopVoiceCapture(false);
      setEditingId(null);
      setEditingText('');
    }
  }, [isOpen]);

  useEffect(() => {
    if (editingId && editInputRef.current) {
      editInputRef.current.focus();
      const len = editInputRef.current.value.length;
      try {
        editInputRef.current.setSelectionRange(len, len);
      } catch (e) {}
    }
  }, [editingId]);

  const handleAdd = async (e) => {
    if (e) e.preventDefault();
    const trimmed = inputText.trim();
    if (!trimmed || loading) return;

    stopVoiceCapture(false);
    setLoading(true);
    try {
      const hasExplicitPrio = /(?:^|\s)!p[1-4]\b/i.test(trimmed);
      const res = await fetch('/api/quick-todos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: trimmed,
          priority: hasExplicitPrio ? undefined : selectedPriority,
          sourceTab: activeTabId || '01 EXEC'
        })
      });
      const data = await res.json();
      if (data && data.success && Array.isArray(data.items)) {
        applyItems(data.items);
        setInputText('');
        showToast('LOGGED TO VAULT');
      }
    } catch (err) {
      showToast('WRITE FAULT');
    } finally {
      setLoading(false);
    }
  };

  const toggleComplete = async (item) => {
    try {
      const res = await fetch(`/api/quick-todos/${item.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ completed: !item.completed })
      });
      const data = await res.json();
      if (data && data.success && Array.isArray(data.items)) {
        applyItems(data.items);
      }
    } catch (e) {}
  };

  const startEdit = (item) => {
    setEditingId(item.id);
    setEditingText(item.title || '');
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditingText('');
  };

  const saveEdit = async (id) => {
    const trimmed = editingText.trim();
    if (!trimmed) {
      cancelEdit();
      return;
    }
    try {
      const res = await fetch(`/api/quick-todos/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: trimmed })
      });
      const data = await res.json();
      if (data && data.success && Array.isArray(data.items)) {
        applyItems(data.items);
        setEditingId(null);
        setEditingText('');
        showToast('UPDATED');
      }
    } catch (e) {
      showToast('EDIT FAULT');
    }
  };

  const moveItem = async (item, direction) => {
    const delta = direction === 'up' ? -1 : 1;
    const sorted = sortP1Top(items);
    const sameBucket = sorted.filter(
      (i) => i.completed === item.completed && normalizePriority(i.priority) === normalizePriority(item.priority)
    );
    const bucketIdx = sameBucket.findIndex((i) => i.id === item.id);
    const curPrio = normalizePriority(item.priority);
    const prioIdx = PRIORITY_ORDER.indexOf(curPrio);

    let payloadItems = [];

    if (bucketIdx !== -1 && bucketIdx + delta >= 0 && bucketIdx + delta < sameBucket.length) {
      // Swap position inside the same priority tier
      const reorderedBucket = sameBucket.slice();
      const [moved] = reorderedBucket.splice(bucketIdx, 1);
      reorderedBucket.splice(bucketIdx + delta, 0, moved);

      const newOrderMap = new Map();
      reorderedBucket.forEach((bItem, i) => newOrderMap.set(bItem.id, i));

      let runningOrder = 0;
      const rebuilt = sorted.map((s) => {
        if (newOrderMap.has(s.id)) return null;
        return { id: s.id, priority: normalizePriority(s.priority), sortOrder: runningOrder++ };
      }).filter(Boolean);

      const bucketPayload = reorderedBucket.map((bItem, i) => ({
        id: bItem.id,
        priority: normalizePriority(bItem.priority),
        sortOrder: i
      }));

      payloadItems = [...bucketPayload, ...rebuilt.map((r, i) => ({ ...r, sortOrder: r.sortOrder + bucketPayload.length + i }))];
    } else if (prioIdx + delta >= 0 && prioIdx + delta < PRIORITY_ORDER.length) {
      // Step across P1 / P2 / P3 / P4 priority boundary
      const nextPrio = PRIORITY_ORDER[prioIdx + delta];
      const nextSort = direction === 'up' ? 999999 : -1;
      payloadItems = sorted.map((s) => ({
        id: s.id,
        priority: s.id === item.id ? nextPrio : normalizePriority(s.priority),
        sortOrder: s.id === item.id ? nextSort : (typeof s.sortOrder === 'number' ? s.sortOrder : 0)
      }));
    } else {
      return;
    }

    try {
      const res = await fetch('/api/quick-todos/reorder', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items: payloadItems })
      });
      const data = await res.json();
      if (data && data.success && Array.isArray(data.items)) {
        applyItems(data.items);
        if (bucketIdx === -1 || bucketIdx + delta < 0 || bucketIdx + delta >= sameBucket.length) {
          const nextPrio = PRIORITY_ORDER[prioIdx + delta];
          showToast(`MOVED TO ${nextPrio.toUpperCase()}`);
        }
      }
    } catch (e) {
      showToast('REORDER FAULT');
    }
  };

  const deleteItem = async (id) => {
    try {
      const res = await fetch(`/api/quick-todos/${id}`, { method: 'DELETE' });
      const data = await res.json();
      if (data && data.success && Array.isArray(data.items)) {
        applyItems(data.items);
      }
    } catch (e) {}
  };

  const promoteToDocs = async (id) => {
    try {
      const res = await fetch(`/api/quick-todos/${id}/promote`, { method: 'POST' });
      const data = await res.json();
      if (data && data.success && Array.isArray(data.items)) {
        applyItems(data.items);
        showToast('SYNCED TO 13 DOCS');
      }
    } catch (e) {
      showToast('SYNC FAULT');
    }
  };

  const clearCompleted = async () => {
    try {
      const res = await fetch('/api/quick-todos/clear-completed', { method: 'POST' });
      const data = await res.json();
      if (data && data.success && Array.isArray(data.items)) {
        applyItems(data.items);
        showToast('PURGED COMPLETED');
      }
    } catch (e) {}
  };

  const copyListToClipboard = async () => {
    const visible = getFilteredItems();
    if (!visible.length) {
      showToast('LIST EMPTY');
      return;
    }
    const text = visible.map((item) => {
      const pLabel = normalizePriority(item.priority).toUpperCase();
      const status = item.completed ? '[x]' : '[ ]';
      const src = item.sourceTab ? ` (${item.sourceTab})` : '';
      const assignee = item.assignee ? ` @${item.assignee}` : '';
      const tags = Array.isArray(item.tags) && item.tags.length ? ` ${item.tags.map(t => `#${t}`).join(' ')}` : '';
      return `${status} [${pLabel}] ${item.title}${src}${assignee}${tags}`;
    }).join('\n');

    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      showToast(`COPIED ${visible.length} ITEM${visible.length === 1 ? '' : 'S'}`);
    } catch (e) {
      showToast('COPY FAULT');
    }
  };

  const toggleVoiceCapture = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      showToast('MIC UNAVAILABLE');
      return;
    }

    if (isListening || shouldKeepListeningRef.current) {
      stopVoiceCapture(true);
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = 'en-US';
    recognition.continuous = true;
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    shouldKeepListeningRef.current = true;
    setIsListening(true);

    recognition.onstart = () => setIsListening(true);

    recognition.onerror = (event) => {
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        shouldKeepListeningRef.current = false;
        setIsListening(false);
        showToast('MIC PERMISSION DENIED');
      }
    };

    recognition.onend = () => {
      if (shouldKeepListeningRef.current) {
        try {
          recognition.start();
        } catch (e) {
          shouldKeepListeningRef.current = false;
          setIsListening(false);
          scrollInputToEnd();
        }
      } else {
        setIsListening(false);
        scrollInputToEnd();
      }
    };

    recognition.onresult = (event) => {
      let appended = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        if (event.results[i].isFinal) {
          const piece = event.results[i][0]?.transcript?.trim();
          if (piece) appended = appended ? `${appended} ${piece}` : piece;
        }
      }
      if (appended) {
        setInputText((prev) => (prev ? `${prev} ${appended}` : appended));
        setTimeout(scrollInputToEnd, 20);
      }
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch (e) {
      shouldKeepListeningRef.current = false;
      setIsListening(false);
    }
  };

  if (!isOpen) return null;

  const sortedAll = sortP1Top(items);
  const openCount = sortedAll.filter(i => !i.completed).length;
  const p1Count = sortedAll.filter(i => !i.completed && normalizePriority(i.priority) === 'p1').length;
  const tabCount = sortedAll.filter(i => !i.completed && i.sourceTab === activeTabId).length;
  const doneCount = sortedAll.filter(i => i.completed).length;

  const getFilteredItems = () => sortedAll.filter((item) => {
    if (filterMode === 'OPEN') return !item.completed;
    if (filterMode === 'P1') return !item.completed && normalizePriority(item.priority) === 'p1';
    if (filterMode === 'TAB') return !item.completed && item.sourceTab === activeTabId;
    if (filterMode === 'DONE') return item.completed;
    return true;
  });

  const filteredItems = getFilteredItems();

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 100010,
        display: 'flex',
        justifyContent: 'flex-end',
        background: 'rgba(2, 6, 12, 0.14)',
        backdropFilter: 'blur(4px)'
      }}
      onClick={() => {
        stopVoiceCapture(false);
        onClose();
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '450px',
          maxWidth: '95vw',
          height: '100vh',
          background: 'linear-gradient(180deg, #071318 0%, #050a10 55%, #060d12 100%)',
          borderLeft: '1px solid rgba(16, 185, 129, 0.48)',
          boxShadow: '-18px 0 55px rgba(0, 0, 0, 0.88), inset 1px 0 0 rgba(52, 211, 153, 0.18)',
          display: 'flex',
          flexDirection: 'column',
          fontFamily: "'JetBrains Mono', monospace",
          color: '#e2e8f0'
        }}
      >
        <div
          style={{
            height: '2px',
            background: 'linear-gradient(90deg, rgba(16,185,129,0.2) 0%, #10b981 50%, #34d399 100%)'
          }}
        />

        {/* HEADER */}
        <div
          style={{
            padding: '15px 18px 13px',
            borderBottom: '1px solid rgba(16, 185, 129, 0.22)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            background: 'linear-gradient(135deg, rgba(8, 28, 30, 0.95) 0%, rgba(6, 13, 18, 0.98) 100%)'
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <div
                style={{
                  width: '24px',
                  height: '24px',
                  borderRadius: '4px',
                  background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.25) 0%, rgba(16, 185, 129, 0.06) 100%)',
                  border: '1px solid rgba(52, 211, 153, 0.55)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: '0 0 12px rgba(16, 185, 129, 0.24)'
                }}
              >
                <CheckSquare size={13} color="#34d399" />
              </div>
              <span style={{ fontSize: '12px', fontWeight: 800, letterSpacing: '1.6px', color: '#34d399' }}>
                COMMAND LEDGER // TODO
              </span>
              <button
                type="button"
                onClick={() => setShowHelp(!showHelp)}
                title="Quick Capture Syntax Guide"
                style={{
                  background: showHelp ? 'rgba(218, 165, 32, 0.18)' : 'transparent',
                  border: '1px solid rgba(218, 165, 32, 0.45)',
                  borderRadius: '50%',
                  width: '18px',
                  height: '18px',
                  cursor: 'pointer',
                  padding: 0,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#DAA520'
                }}
              >
                <HelpCircle size={11} />
              </button>
            </div>
            <div style={{ fontSize: '9.5px', color: '#8fa0b5', marginTop: '5px', letterSpacing: '0.6px' }}>
              CONTEXT: <span style={{ color: '#1E90FF', fontWeight: 700 }}>{activeTabId || '01 EXEC'}</span>
              <span style={{ margin: '0 6px', color: '#334155' }}>|</span>
              HOTKEY: <span style={{ color: '#34d399', fontWeight: 700 }}>ALT + T</span>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <button
              type="button"
              onClick={copyListToClipboard}
              title="Copy current list to clipboard"
              style={{
                background: 'rgba(16, 185, 129, 0.12)',
                border: '1px solid rgba(52, 211, 153, 0.42)',
                color: '#34d399',
                borderRadius: '4px',
                padding: '5px 8px',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                fontSize: '9px',
                fontWeight: 800,
                letterSpacing: '0.6px',
                fontFamily: 'inherit'
              }}
            >
              <Copy size={11} /> COPY
            </button>
            <button
              type="button"
              onClick={() => {
                stopVoiceCapture(false);
                onClose();
              }}
              style={{
                background: 'rgba(15, 23, 42, 0.9)',
                border: '1px solid rgba(16, 185, 129, 0.28)',
                color: '#94a3b8',
                borderRadius: '4px',
                padding: '6px',
                cursor: 'pointer',
                display: 'inline-flex'
              }}
            >
              <X size={14} />
            </button>
          </div>
        </div>

        {showHelp && (
          <div
            style={{
              padding: '11px 18px',
              background: 'linear-gradient(90deg, rgba(16, 185, 129, 0.12) 0%, rgba(10, 20, 26, 0.95) 100%)',
              borderBottom: '1px solid rgba(16, 185, 129, 0.28)',
              fontSize: '10px',
              lineHeight: '1.65',
              color: '#cbd5e1'
            }}
          >
            <div style={{ color: '#34d399', fontWeight: 700, letterSpacing: '1px', marginBottom: '4px' }}>
              INLINE COMMAND SYNTAX:
            </div>
            <div>&bull; <strong style={{ color: '#FF4500' }}>!p1</strong> (Top/Critical) &bull; <strong style={{ color: '#DAA520' }}>!p2</strong> (High) &bull; <strong style={{ color: '#1E90FF' }}>!p3</strong> (Normal) &bull; <strong style={{ color: '#94a3b8' }}>!p4</strong> (Note)</div>
            <div>&bull; <strong style={{ color: '#1E90FF' }}>#tag</strong> attaches domain labels (e.g. <code>#vps #bounty</code>)</div>
            <div>&bull; <strong style={{ color: '#c084fc' }}>@director</strong> assigns an agent (e.g. <code>@charlie @roxy</code>)</div>
            <div>&bull; Click <strong>Pencil</strong> or double-click any card to edit; use <strong>&uarr;/&darr;</strong> to reorder or cross P1&ndash;P4 boundaries.</div>
          </div>
        )}

        {/* CAPTURE INPUT */}
        <form
          onSubmit={handleAdd}
          style={{
            padding: '14px 18px',
            borderBottom: '1px solid rgba(16, 185, 129, 0.14)',
            background: 'rgba(5, 11, 15, 0.92)'
          }}
        >
          <div
            style={{
              display: 'flex',
              gap: '6px',
              marginBottom: '10px',
              padding: '4px',
              background: '#03080b',
              borderRadius: '6px',
              border: isListening
                ? '1px solid #FF4500'
                : inputFocused
                ? '1px solid rgba(16, 185, 129, 0.85)'
                : '1px solid rgba(16, 185, 129, 0.25)',
              boxShadow: isListening
                ? '0 0 16px rgba(255, 69, 0, 0.28), inset 0 1px 3px rgba(0,0,0,0.85)'
                : inputFocused
                ? '0 0 16px rgba(16, 185, 129, 0.20), inset 0 1px 3px rgba(0,0,0,0.85)'
                : 'inset 0 1px 3px rgba(0,0,0,0.85)',
              transition: 'all 0.18s ease'
            }}
          >
            <input
              ref={inputRef}
              type="text"
              value={inputText}
              onFocus={() => setInputFocused(true)}
              onBlur={() => setInputFocused(false)}
              onChange={(e) => setInputText(e.target.value)}
              placeholder={isListening ? 'Listening continuously... pause anytime' : 'Capture directive... (!p1 #tag @director)'}
              style={{
                flex: 1,
                background: 'transparent',
                border: 'none',
                padding: '7px 8px',
                color: '#f8fafc',
                fontSize: '11.5px',
                outline: 'none',
                fontFamily: 'inherit'
              }}
            />
            <button
              type="button"
              onClick={toggleVoiceCapture}
              title={isListening ? 'Mic Live (Click to Stop & Jump to End)' : 'Start Continuous Voice Dictation'}
              style={{
                background: isListening ? 'rgba(255, 69, 0, 0.22)' : 'rgba(10, 26, 28, 0.95)',
                border: isListening ? '1px solid #FF4500' : '1px solid rgba(16, 185, 129, 0.42)',
                color: isListening ? '#FF4500' : '#34d399',
                borderRadius: '4px',
                padding: '0 9px',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                fontSize: '9px',
                fontWeight: 800,
                fontFamily: 'inherit'
              }}
            >
              {isListening ? <><MicOff size={13} /> LIVE</> : <Mic size={13} />}
            </button>
            <button
              type="submit"
              disabled={loading || !inputText.trim()}
              style={{
                background: 'linear-gradient(135deg, #059669 0%, #10b981 55%, #34d399 100%)',
                border: 'none',
                color: '#03100c',
                fontWeight: 800,
                fontSize: '10.5px',
                letterSpacing: '0.8px',
                borderRadius: '4px',
                padding: '0 13px',
                cursor: loading || !inputText.trim() ? 'not-allowed' : 'pointer',
                opacity: loading || !inputText.trim() ? 0.45 : 1,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                boxShadow: '0 2px 10px rgba(16, 185, 129, 0.32)'
              }}
            >
              <Plus size={13} strokeWidth={3} /> LOG
            </button>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', gap: '5px', alignItems: 'center' }}>
              <span style={{ fontSize: '9px', color: '#64748b', letterSpacing: '0.8px', marginRight: '3px' }}>PRIORITY:</span>
              {PRIORITY_ORDER.map((p) => {
                const meta = PRIORITY_META[p];
                const active = selectedPriority === p;
                return (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setSelectedPriority(p)}
                    style={{
                      background: active ? meta.bg : 'rgba(15, 23, 42, 0.5)',
                      border: `1px solid ${active ? meta.border : 'rgba(148,163,184,0.16)'}`,
                      color: active ? meta.color : '#64748b',
                      boxShadow: active ? meta.glow : 'none',
                      fontSize: '9px',
                      fontWeight: 700,
                      padding: '2px 8px',
                      borderRadius: '3px',
                      cursor: 'pointer',
                      fontFamily: 'inherit',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    {meta.short}
                  </button>
                );
              })}
            </div>
            {toast && (
              <span style={{ fontSize: '9px', color: '#34d399', fontWeight: 700, letterSpacing: '0.8px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                <Sparkles size={10} /> {toast}
              </span>
            )}
          </div>
        </form>

        {/* FILTER RAIL */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(4, 1fr)',
            gap: '6px',
            padding: '10px 18px',
            borderBottom: '1px solid rgba(16, 185, 129, 0.14)',
            background: '#050b10'
          }}
        >
          {[
            { id: 'OPEN', label: `INBOX (${openCount})` },
            { id: 'P1', label: `P1 (${p1Count})` },
            { id: 'TAB', label: `TAB (${tabCount})` },
            { id: 'DONE', label: `DONE (${doneCount})` }
          ].map((tab) => {
            const active = filterMode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterMode(tab.id)}
                style={{
                  background: active
                    ? 'linear-gradient(135deg, rgba(16, 185, 129, 0.22) 0%, rgba(10, 24, 28, 0.95) 100%)'
                    : 'rgba(10, 18, 26, 0.7)',
                  border: active ? '1px solid rgba(52, 211, 153, 0.65)' : '1px solid rgba(148, 163, 184, 0.14)',
                  color: active ? '#34d399' : '#8fa0b5',
                  fontSize: '9.5px',
                  fontWeight: 700,
                  letterSpacing: '0.5px',
                  padding: '6px 4px',
                  borderRadius: '4px',
                  cursor: 'pointer',
                  fontFamily: 'inherit',
                  boxShadow: active ? 'inset 0 1px 0 rgba(52, 211, 153, 0.25)' : 'none'
                }}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* TASK CARDS (P1 ALWAYS ON TOP) */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '14px 18px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {filteredItems.length === 0 ? (
            <div
              style={{
                textAlign: 'center',
                padding: '42px 16px',
                color: '#64748b',
                fontSize: '11px',
                border: '1px dashed rgba(16, 185, 129, 0.22)',
                borderRadius: '6px',
                background: 'rgba(7, 18, 22, 0.45)'
              }}
            >
              {filterMode === 'DONE'
                ? 'No completed directives in archive.'
                : 'LEDGER CLEAR // Hit Enter or Mic to log a directive.'}
            </div>
          ) : (
            filteredItems.map((item) => {
              const prioKey = normalizePriority(item.priority);
              const pMeta = PRIORITY_META[prioKey] || PRIORITY_META.p4;
              const isEditing = editingId === item.id;
              return (
                <div
                  key={item.id}
                  style={{
                    background: item.completed
                      ? 'rgba(10, 18, 24, 0.45)'
                      : 'linear-gradient(145deg, rgba(10, 24, 30, 0.92) 0%, rgba(6, 12, 18, 0.96) 100%)',
                    border: `1px solid ${item.completed ? 'rgba(148,163,184,0.10)' : 'rgba(16,185,129,0.22)'}`,
                    borderLeft: `3px solid ${item.completed ? '#10b981' : pMeta.color}`,
                    borderRadius: '6px',
                    padding: '11px 12px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '8px',
                    boxShadow: item.completed ? 'none' : '0 4px 14px rgba(0, 0, 0, 0.35)'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
                    <button
                      type="button"
                      onClick={() => toggleComplete(item)}
                      title={item.completed ? 'Reopen Directive' : 'Complete Directive'}
                      style={{
                        width: '18px',
                        height: '18px',
                        minWidth: '18px',
                        marginTop: '1px',
                        borderRadius: '50%',
                        border: `1.5px solid ${item.completed ? '#10b981' : pMeta.color}`,
                        background: item.completed ? '#10b981' : 'rgba(5, 8, 16, 0.8)',
                        color: '#050810',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        cursor: 'pointer',
                        padding: 0,
                        boxShadow: item.completed ? '0 0 8px rgba(16, 185, 129, 0.4)' : 'none'
                      }}
                    >
                      {item.completed && <Check size={11} strokeWidth={3.5} />}
                    </button>

                    {isEditing ? (
                      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '6px' }}>
                        <textarea
                          ref={editInputRef}
                          value={editingText}
                          onChange={(e) => setEditingText(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && !e.shiftKey) {
                              e.preventDefault();
                              saveEdit(item.id);
                            } else if (e.key === 'Escape') {
                              cancelEdit();
                            }
                          }}
                          rows={2}
                          style={{
                            width: '100%',
                            background: '#03080b',
                            border: '1px solid #DAA520',
                            borderRadius: '4px',
                            color: '#f8fafc',
                            fontSize: '11.5px',
                            fontFamily: 'inherit',
                            padding: '6px 8px',
                            outline: 'none',
                            resize: 'vertical'
                          }}
                        />
                        <div style={{ display: 'flex', gap: '6px' }}>
                          <button
                            type="button"
                            onClick={() => saveEdit(item.id)}
                            style={{
                              background: 'rgba(16, 185, 129, 0.22)',
                              border: '1px solid rgba(52, 211, 153, 0.65)',
                              color: '#34d399',
                              fontSize: '8.5px',
                              fontWeight: 800,
                              padding: '2px 8px',
                              borderRadius: '3px',
                              cursor: 'pointer',
                              fontFamily: 'inherit'
                            }}
                          >
                            SAVE
                          </button>
                          <button
                            type="button"
                            onClick={cancelEdit}
                            style={{
                              background: 'rgba(148, 163, 184, 0.12)',
                              border: '1px solid rgba(148, 163, 184, 0.35)',
                              color: '#cbd5e1',
                              fontSize: '8.5px',
                              fontWeight: 700,
                              padding: '2px 8px',
                              borderRadius: '3px',
                              cursor: 'pointer',
                              fontFamily: 'inherit'
                            }}
                          >
                            CANCEL
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div
                        onDoubleClick={() => startEdit(item)}
                        title="Double-click to edit"
                        style={{
                          flex: 1,
                          fontSize: '12px',
                          lineHeight: '1.5',
                          color: item.completed ? '#64748b' : '#f1f5f9',
                          textDecoration: item.completed ? 'line-through' : 'none',
                          wordBreak: 'break-word',
                          cursor: 'text'
                        }}
                      >
                        {item.title}
                      </div>
                    )}
                  </div>

                  {/* METADATA PILLS & ACTIONS */}
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingLeft: '28px', flexWrap: 'wrap', gap: '6px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '5px', flexWrap: 'wrap' }}>
                      <span
                        style={{
                          fontSize: '8.5px',
                          fontWeight: 800,
                          letterSpacing: '0.5px',
                          color: pMeta.color,
                          background: pMeta.bg,
                          border: `1px solid ${pMeta.border}`,
                          padding: '1px 6px',
                          borderRadius: '3px'
                        }}
                      >
                        {pMeta.short}
                      </span>
                      <span
                        style={{
                          fontSize: '8.5px',
                          fontWeight: 700,
                          color: '#1E90FF',
                          background: 'rgba(30, 144, 255, 0.10)',
                          border: '1px solid rgba(30, 144, 255, 0.28)',
                          padding: '1px 6px',
                          borderRadius: '3px'
                        }}
                      >
                        {item.sourceTab}
                      </span>
                      {item.assignee && (
                        <span
                          style={{
                            fontSize: '8.5px',
                            fontWeight: 700,
                            color: '#c084fc',
                            background: 'rgba(192, 132, 252, 0.10)',
                            border: '1px solid rgba(192, 132, 252, 0.28)',
                            padding: '1px 6px',
                            borderRadius: '3px'
                          }}
                        >
                          @{item.assignee}
                        </span>
                      )}
                      {Array.isArray(item.tags) && item.tags.map((tag) => (
                        <span
                          key={tag}
                          style={{
                            fontSize: '8.5px',
                            color: '#94a3b8',
                            background: 'rgba(148, 163, 184, 0.08)',
                            border: '1px solid rgba(148, 163, 184, 0.18)',
                            padding: '1px 5px',
                            borderRadius: '3px'
                          }}
                        >
                          #{tag}
                        </span>
                      ))}
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <button
                        type="button"
                        onClick={() => moveItem(item, 'up')}
                        title="Move Up (toward P1)"
                        style={{
                          background: 'rgba(15, 23, 42, 0.75)',
                          border: '1px solid rgba(148, 163, 184, 0.25)',
                          color: '#cbd5e1',
                          borderRadius: '3px',
                          padding: '2px 4px',
                          cursor: 'pointer',
                          display: 'inline-flex'
                        }}
                      >
                        <ArrowUp size={11} />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveItem(item, 'down')}
                        title="Move Down (toward P4)"
                        style={{
                          background: 'rgba(15, 23, 42, 0.75)',
                          border: '1px solid rgba(148, 163, 184, 0.25)',
                          color: '#cbd5e1',
                          borderRadius: '3px',
                          padding: '2px 4px',
                          cursor: 'pointer',
                          display: 'inline-flex'
                        }}
                      >
                        <ArrowDown size={11} />
                      </button>
                      <button
                        type="button"
                        onClick={() => startEdit(item)}
                        title="Edit Directive"
                        style={{
                          background: 'rgba(218, 165, 32, 0.10)',
                          border: '1px solid rgba(218, 165, 32, 0.35)',
                          color: '#DAA520',
                          borderRadius: '3px',
                          padding: '2px 4px',
                          cursor: 'pointer',
                          display: 'inline-flex'
                        }}
                      >
                        <Pencil size={10} />
                      </button>
                      <button
                        type="button"
                        onClick={() => promoteToDocs(item.id)}
                        title="Commit straight to Tab 13 Active Task Register"
                        style={{
                          background: item.promotedToDocs ? 'rgba(16, 185, 129, 0.22)' : 'rgba(16, 185, 129, 0.10)',
                          border: `1px solid ${item.promotedToDocs ? 'rgba(52, 211, 153, 0.65)' : 'rgba(16, 185, 129, 0.42)'}`,
                          color: '#34d399',
                          fontSize: '8.5px',
                          fontWeight: 700,
                          letterSpacing: '0.5px',
                          padding: '2px 6px',
                          borderRadius: '3px',
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '3px',
                          fontFamily: 'inherit'
                        }}
                      >
                        <ArrowUpRight size={10} /> {item.promotedToDocs ? 'IN 13 DOCS' : '13 DOCS'}
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteItem(item.id)}
                        title="Delete Directive"
                        style={{
                          background: 'transparent',
                          border: 'none',
                          color: '#64748b',
                          cursor: 'pointer',
                          padding: '2px',
                          display: 'inline-flex'
                        }}
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* FOOTER */}
        <div
          style={{
            padding: '11px 18px',
            borderTop: '1px solid rgba(16, 185, 129, 0.22)',
            background: 'linear-gradient(180deg, #071318 0%, #04090d 100%)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: '9.5px',
            letterSpacing: '0.8px',
            color: '#8fa0b5'
          }}
        >
          <span>
            <strong style={{ color: '#34d399' }}>{openCount}</strong> OPEN
            <span style={{ margin: '0 7px', color: '#334155' }}>&bull;</span>
            <strong style={{ color: '#FF4500' }}>{p1Count}</strong> CRIT
            <span style={{ margin: '0 7px', color: '#334155' }}>&bull;</span>
            <strong style={{ color: '#10b981' }}>{doneCount}</strong> DONE
          </span>
          {doneCount > 0 && (
            <button
              type="button"
              onClick={clearCompleted}
              style={{
                background: 'rgba(255, 69, 0, 0.10)',
                border: '1px solid rgba(255, 69, 0, 0.35)',
                color: '#FF4500',
                fontSize: '9px',
                fontWeight: 700,
                letterSpacing: '0.6px',
                padding: '3px 8px',
                borderRadius: '3px',
                cursor: 'pointer',
                fontFamily: 'inherit'
              }}
            >
              PURGE DONE
            </button>
          )}
        </div>
      </div>
    </div>
  );
}