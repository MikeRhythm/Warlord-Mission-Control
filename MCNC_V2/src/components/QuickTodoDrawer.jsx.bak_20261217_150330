import React, { useState, useEffect, useRef } from 'react';
import { X, Plus, Check, Trash2, Mic, MicOff, ArrowUpRight, HelpCircle, CheckSquare, Sparkles } from 'lucide-react';

const PRIORITY_META = {
  p1: { label: 'P1 // CRIT', short: 'P1', color: '#FF4500', bg: 'rgba(255, 69, 0, 0.12)', border: 'rgba(255, 69, 0, 0.45)', glow: '0 0 10px rgba(255, 69, 0, 0.25)' },
  p2: { label: 'P2 // HIGH', short: 'P2', color: '#DAA520', bg: 'rgba(218, 165, 32, 0.14)', border: 'rgba(218, 165, 32, 0.50)', glow: '0 0 10px rgba(218, 165, 32, 0.22)' },
  p3: { label: 'P3 // NORM', short: 'P3', color: '#1E90FF', bg: 'rgba(30, 144, 255, 0.12)', border: 'rgba(30, 144, 255, 0.45)', glow: '0 0 10px rgba(30, 144, 255, 0.20)' },
  p4: { label: 'P4 // NOTE', short: 'P4', color: '#94a3b8', bg: 'rgba(148, 163, 184, 0.08)', border: 'rgba(148, 163, 184, 0.28)', glow: 'none' }
};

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

  const inputRef = useRef(null);
  const recognitionRef = useRef(null);
  const shouldKeepListeningRef = useRef(false);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 2600);
  };

  const stopVoiceCapture = () => {
    shouldKeepListeningRef.current = false;
    setIsListening(false);
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch (e) {}
    }
  };

  const fetchTodos = async () => {
    try {
      const res = await fetch('/api/quick-todos');
      const data = await res.json();
      if (data && data.success && Array.isArray(data.items)) {
        setItems(data.items);
        if (typeof onCountChange === 'function') {
          onCountChange(data.items.filter(i => !i.completed).length);
        }
      }
    } catch (e) {}
  };

  useEffect(() => {
    fetchTodos();
    return () => {
      stopVoiceCapture();
    };
  }, []);

  useEffect(() => {
    if (isOpen) {
      fetchTodos();
      setTimeout(() => {
        if (inputRef.current) inputRef.current.focus();
      }, 120);
    } else {
      stopVoiceCapture();
    }
  }, [isOpen]);

  const handleAdd = async (e) => {
    if (e) e.preventDefault();
    const trimmed = inputText.trim();
    if (!trimmed || loading) return;

    stopVoiceCapture();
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
        setItems(data.items);
        setInputText('');
        if (typeof onCountChange === 'function') {
          onCountChange(data.items.filter(i => !i.completed).length);
        }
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
        setItems(data.items);
        if (typeof onCountChange === 'function') {
          onCountChange(data.items.filter(i => !i.completed).length);
        }
      }
    } catch (e) {}
  };

  const deleteItem = async (id) => {
    try {
      const res = await fetch(`/api/quick-todos/${id}`, { method: 'DELETE' });
      const data = await res.json();
      if (data && data.success && Array.isArray(data.items)) {
        setItems(data.items);
        if (typeof onCountChange === 'function') {
          onCountChange(data.items.filter(i => !i.completed).length);
        }
      }
    } catch (e) {}
  };

  const promoteToDocs = async (id) => {
    try {
      const res = await fetch(`/api/quick-todos/${id}/promote`, { method: 'POST' });
      const data = await res.json();
      if (data && data.success && Array.isArray(data.items)) {
        setItems(data.items);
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
        setItems(data.items);
        showToast('PURGED COMPLETED');
      }
    } catch (e) {}
  };

  const toggleVoiceCapture = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      showToast('MIC UNAVAILABLE');
      return;
    }

    if (isListening || shouldKeepListeningRef.current) {
      stopVoiceCapture();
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
        }
      } else {
        setIsListening(false);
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
        if (inputRef.current) inputRef.current.focus();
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

  const openCount = items.filter(i => !i.completed).length;
  const p1Count = items.filter(i => !i.completed && i.priority === 'p1').length;
  const tabCount = items.filter(i => !i.completed && i.sourceTab === activeTabId).length;
  const doneCount = items.filter(i => i.completed).length;

  const filteredItems = items.filter((item) => {
    if (filterMode === 'OPEN') return !item.completed;
    if (filterMode === 'P1') return !item.completed && item.priority === 'p1';
    if (filterMode === 'TAB') return !item.completed && item.sourceTab === activeTabId;
    if (filterMode === 'DONE') return item.completed;
    return true;
  });

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9999,
        display: 'flex',
        justifyContent: 'flex-end',
        background: 'rgba(2, 6, 12, 0.68)',
        backdropFilter: 'blur(5px)'
      }}
      onClick={() => {
        stopVoiceCapture();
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
        {/* TOP EMERALD HAIRLINE ACCENT */}
        <div
          style={{
            height: '2px',
            background: 'linear-gradient(90deg, rgba(16,185,129,0.2) 0%, #10b981 50%, #34d399 100%)'
          }}
        />

        {/* HIGH-FINANCE EMERALD HEADER */}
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

          <button
            type="button"
            onClick={() => {
              stopVoiceCapture();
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

        {/* COLLAPSIBLE SYNTAX BRIEFING */}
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
            <div>&bull; <strong style={{ color: '#FF4500' }}>!p1</strong> (Critical) &bull; <strong style={{ color: '#DAA520' }}>!p2</strong> (High) &bull; <strong style={{ color: '#1E90FF' }}>!p3</strong> (Normal)</div>
            <div>&bull; <strong style={{ color: '#1E90FF' }}>#tag</strong> attaches domain labels (e.g. <code>#vps #bounty</code>)</div>
            <div>&bull; <strong style={{ color: '#c084fc' }}>@director</strong> assigns an agent (e.g. <code>@charlie @roxy</code>)</div>
            <div>&bull; <strong>Continuous Mic:</strong> Stays open through pauses until you click Mic again or hit <strong>LOG</strong></div>
          </div>
        )}

        {/* RECESSED EMERALD CAPTURE WELL */}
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
              title={isListening ? 'Mic Live (Click to Stop)' : 'Start Continuous Voice Dictation'}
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

          {/* PRIORITY SELECTOR + LIVE TELEMETRY TOAST */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', gap: '5px', alignItems: 'center' }}>
              <span style={{ fontSize: '9px', color: '#64748b', letterSpacing: '0.8px', marginRight: '3px' }}>PRIORITY:</span>
              {(['p1', 'p2', 'p3', 'p4']).map((p) => {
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

        {/* SEGMENTED EMERALD FILTER RAIL */}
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

        {/* TASK CARDS LEDGER */}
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
              const pMeta = PRIORITY_META[item.priority] || PRIORITY_META.p4;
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

                    <div
                      style={{
                        flex: 1,
                        fontSize: '12px',
                        lineHeight: '1.5',
                        color: item.completed ? '#64748b' : '#f1f5f9',
                        textDecoration: item.completed ? 'line-through' : 'none',
                        wordBreak: 'break-word'
                      }}
                    >
                      {item.title}
                    </div>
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

                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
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
                          padding: '2px 7px',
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

        {/* HIGH-FINANCE EMERALD TELEMETRY FOOTER */}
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