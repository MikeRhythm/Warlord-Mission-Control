import React, { useState, useEffect, useRef, useMemo } from 'react';
import { 
  RefreshCw, 
  Search, 
  PlusCircle, 
  CheckCircle, 
  Edit3, 
  Save, 
  X, 
  Loader2, 
  FileText,
  Copy,
  Mic,
  Send,
  Calendar,
  Zap,
  Wand2,
  Trash2,
  CheckSquare,
  Square
} from 'lucide-react';
import SpeakerBtn from './SpeakerBtn';

const CANONICAL_KNOWLEDGE_DOMAINS = {
  'Agent Protocols & System SOPs': {
    tip: 'Core Warlord agent charters (Monty, Charlie, Roxy, Jack, Tess, Amber), operational ROE, and system governance rules. Preserved & protected.',
    niches: ['16-Director Charters & Roles', 'System SOPs & Rules of Engagement', 'Multi-Model Routing & Escalation']
  },
  'Client Onboarding & Operations': {
    tip: 'Client setup checklists, 80/20 OpenRouter cost rules (no "use it or lose it" monthly resets), tier comparisons (R899 vs R1,449), and daily operator playbooks.',
    niches: ['Client Onboarding & Setup', '80/20 OpenRouter Cost Playbook', 'Billing & Subscription Tiers']
  },
  'Cutting-Edge AI & Models': {
    tip: 'Daily-updated frontier LLM releases, benchmarks, local runtimes, and routing rules (Claude, GPT, Grok, Hermes, NIM, Gemini, Groq).',
    niches: ['Frontier LLMs (Claude / GPT / Grok)', 'Local & Open-Weights (Hermes / Ollama / Qwen)', 'Free-Tier Pools (NIM / Gemini / Groq)', 'AI Agents, MCP & Automation Workflows']
  },
  'SEO & Search Domination': {
    tip: 'Technical SEO, Cloudflare Edge meta/JSON-LD injection, keyword architecture, schema markup, and organic search ranking playbooks.',
    niches: ['Cloudflare Edge SEO & Schema', 'Keyword & Search Intent Strategy', 'Technical Site Audits & Speed']
  },
  'Email Marketing & Funnels': {
    tip: 'Automated email sequences, deliverability/DKIM setup, high-converting landing pages, lead magnets, and checkout funnels.',
    niches: ['Automated Email Sequences', 'Landing Pages & Conversion Copy', 'Deliverability & List Segmentation']
  },
  'Social Media & Viral Distribution': {
    tip: 'Short-form video clipping pipelines, YouTube Shorts / TikTok / Instagram / Pinterest scheduling, hooks, and automated posting engines.',
    niches: ['Short-Form Video & Clipping Engines', 'YouTube, TikTok & Instagram Growth', 'Pinterest & Visual Traffic Automation']
  },
  'Graphics, Branding & UI/UX': {
    tip: 'High-finance visual systems, Metal Midnight & Goldenrod design rules, AI image/video generation prompts, and brand kits.',
    niches: ['High-Finance UI & Palette Systems', 'AI Image & Visual Prompting', 'Brand Identity & Marketing Assets']
  },
  'AI Side Hustles & Ventures': {
    tip: 'Validated commercial playbooks, micro-SaaS templates, creator bounty systems, and client-ready monetization models.',
    niches: ['Creator Bounties & Content Arbitrage', 'Micro-SaaS & Digital Products', 'AI Agency & Client Fulfillment']
  },
  'Quantitative Trading & MQL5': {
    tip: 'Algorithmic trading systems, Deriv/MT5 options execution, volatility scans, trigger analytics, and risk/Martingale guardrails.',
    niches: ['MQL5 & Deriv Options Systems', 'Volatility & Trigger Analytics', 'Risk & Capital Guardrails']
  },
  'Engineering & Server Infrastructure': {
    tip: 'Node.js/React codebases, WebSocket bridges, Base 1 hardware specs, Oracle Cloud VPS setups, and Cloudflare tunnels.',
    niches: ['Node.js & React Dashboards', 'Base 1 & Server Hardware', 'Oracle VPS & Cloudflare Tunnels']
  }
};

export default function Tab13Docs({ ws }) {
  const [customDomains, setCustomDomains] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('mcnc_custom_doc_domains') || '[]');
    } catch (e) {
      return [];
    }
  });
  const [docs, setDocs] = useState([]);
  const [selectedDoc, setSelectedDoc] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [domainFilter, setDomainFilter] = useState('ALL');
  const [nicheFilter, setNicheFilter] = useState('ALL');
  const [loading, setLoading] = useState(false);

  // Editor and Save States
  const [isEditing, setIsEditing] = useState(false);
  const [editedTitle, setEditedTitle] = useState('');
  const [editedDomain, setEditedDomain] = useState('');
  const [editedNiche, setEditedNiche] = useState('');
  const [editedContent, setEditedContent] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [isReverting, setIsReverting] = useState(false);
  const [isConsolidating, setIsConsolidating] = useState(false);
  const [copiedDoc, setCopiedDoc] = useState(false);

  // Modal / New Doc States
  const [showNewDocModal, setShowNewDocModal] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDomain, setNewDomain] = useState('');
  const [newNiche, setNewNiche] = useState('');
  const [newContent, setNewContent] = useState('');
  const [isModalRecording, setIsModalRecording] = useState(false);

  // To-Do Prompter & Section Mutation States
  const [todoInput, setTodoInput] = useState('');
  const [isTodoRecording, setIsTodoRecording] = useState(false);
  const [isAddingTodo, setIsAddingTodo] = useState(false);
  const [isMutatingTodo, setIsMutatingTodo] = useState(false);

  // Speech Recognition Refs
  const modalRecognitionRef = useRef(null);
  const todoRecognitionRef = useRef(null);

  // Fetch all Vault markdown files from Base 1 daemon
  const fetchDocs = async () => {
    setLoading(true);
    try {
      const res = await fetch('http://localhost:8081/api/docs');
      if (res.ok) {
        const data = await res.json();
        setDocs(data);
        if (data.length > 0 && !selectedDoc) {
          handleSelectDoc(data[0]);
        } else if (selectedDoc) {
          const updated = data.find(d => d.path.toLowerCase() === selectedDoc.path.toLowerCase());
          if (updated) {
            setSelectedDoc(updated);
            if (!isEditing) {
              setEditedContent(updated.content);
              setEditedTitle(updated.title || updated.filename);
              setEditedDomain(updated.domain || '');
              setEditedNiche(updated.niche || '');
            }
          }
        }
      }
    } catch (err) {
      console.error('Failed to load Vault docs:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDocs();

    const handleExternalPush = () => {
      fetchDocs();
    };

    window.addEventListener('MCNC_PUSH_TO_DOCS', handleExternalPush);
    return () => {
      window.removeEventListener('MCNC_PUSH_TO_DOCS', handleExternalPush);
      if (modalRecognitionRef.current) modalRecognitionRef.current.abort();
      if (todoRecognitionRef.current) todoRecognitionRef.current.abort();
    };
  }, []);

  const handleSelectDoc = (doc) => {
    setSelectedDoc(doc);
    setIsEditing(false);
    setEditedTitle(doc.title || doc.filename.replace('.md', ''));
    setEditedDomain(doc.domain || '');
    setEditedNiche(doc.niche || '');
    setEditedContent(doc.content || '');
  };

  const handleCopyDocContent = () => {
    if (!selectedDoc || !selectedDoc.content) return;
    navigator.clipboard.writeText(selectedDoc.content);
    setCopiedDoc(true);
    setTimeout(() => setCopiedDoc(false), 2000);
  };

  // Reconstitute archived thread back into 01 Exec active chat ledger
  const handleRevertToExec = async () => {
    if (!selectedDoc) return;
    setIsReverting(true);

    try {
      const response = await fetch('http://localhost:8082/api/chats/revert', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          filePath: selectedDoc.path,
          content: selectedDoc.content,
          project: selectedDoc.domain,
          filename: selectedDoc.filename
        })
      });

      const data = await response.json();
      if (data.success) {
        window.dispatchEvent(new CustomEvent('MCNC_REVERT_CHAT', { detail: data }));
        await fetchDocs();
      } else {
        alert(`Revert failed: ${data.error || 'Unknown error'}`);
      }
    } catch (err) {
      console.error('Failed to revert chat to 01 Exec:', err);
    } finally {
      setIsReverting(false);
    }
  };

  // Consolidate Master Ledger via Server Pipeline
  const handleConsolidateMaster = async () => {
    if (!selectedDoc || !selectedDoc.path) return;
    setIsConsolidating(true);

    try {
      const response = await fetch('http://localhost:8082/api/docs/consolidate-master', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          project: selectedDoc.domain,
          filePath: selectedDoc.path,
          content: selectedDoc.content
        })
      });

      const data = await response.json();
      if (data.success) {
        await fetchDocs();
      } else {
        alert(`Consolidation failed: ${data.error || 'Unknown error'}`);
      }
    } catch (err) {
      console.error('Failed to consolidate master chat:', err);
    } finally {
      setIsConsolidating(false);
    }
  };

  // Commit updates to existing document
  const handleSaveExistingDoc = async () => {
    if (!selectedDoc) return;
    setIsSaving(true);
    try {
      const res = await fetch('http://localhost:8081/api/docs/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          filePath: selectedDoc.path,
          filename: selectedDoc.filename,
          title: editedTitle,
          domain: editedDomain,
          niche: editedNiche,
          content: editedContent
        })
      });
      if (res.ok) {
        setIsEditing(false);
        await fetchDocs();
      }
    } catch (err) {
      console.error('Failed to commit doc to disk:', err);
    } finally {
      setIsSaving(false);
    }
  };

  // Persist direct markdown mutations (section delete, item delete, checkbox toggle)
  const commitTodoMarkdown = async (updatedMarkdown) => {
    if (!selectedDoc) return;
    setIsMutatingTodo(true);
    try {
      const res = await fetch('http://localhost:8081/api/docs/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          filePath: selectedDoc.path,
          filename: selectedDoc.filename,
          title: selectedDoc.title || selectedDoc.filename.replace('.md', ''),
          domain: selectedDoc.domain || 'Vault',
          niche: selectedDoc.niche || 'General',
          content: updatedMarkdown
        })
      });
      if (res.ok) {
        await fetchDocs();
      }
    } catch (err) {
      console.error('Failed to commit todo mutation:', err);
    } finally {
      setIsMutatingTodo(false);
    }
  };

  // Create new dossier in the Obsidian Vault
  const handleCreateNewDoc = async (e) => {
    if (e) e.preventDefault();
    if (!newTitle.trim()) return;
    setIsSaving(true);
    try {
      const cleanFilename = newTitle.trim().replace(/[^a-zA-Z0-9_-]/g, '_') + '.md';
      const res = await fetch('http://localhost:8081/api/docs/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          filename: cleanFilename,
          title: newTitle.trim(),
          domain: newDomain.trim() || 'General',
          niche: newNiche.trim() || 'Vault',
          content: newContent
        })
      });
      if (res.ok) {
        setShowNewDocModal(false);
        setNewTitle('');
        setNewDomain('');
        setNewNiche('');
        setNewContent('');
        if (modalRecognitionRef.current) modalRecognitionRef.current.abort();
        setIsModalRecording(false);
        await fetchDocs();
      }
    } catch (err) {
      console.error('Failed to create new doc:', err);
    } finally {
      setIsSaving(false);
    }
  };

  // Speech Recognition for New Doc Modal
  const toggleModalMic = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert('Speech Recognition not supported in this browser.');
      return;
    }

    if (isModalRecording) {
      if (modalRecognitionRef.current) modalRecognitionRef.current.stop();
      setIsModalRecording(false);
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = 'en-US';

    recognition.onresult = (event) => {
      for (let i = event.resultIndex; i < event.results.length; i++) {
        if (event.results[i].isFinal) {
          setNewContent((prev) => {
            const spacer = prev && !prev.endsWith(' ') && !prev.endsWith('\n') ? ' ' : '';
            return prev + spacer + event.results[i][0].transcript;
          });
        }
      }
    };

    recognition.onerror = () => setIsModalRecording(false);
    recognition.onend = () => setIsModalRecording(false);

    modalRecognitionRef.current = recognition;
    recognition.start();
    setIsModalRecording(true);
  };

  // Speech Recognition for To-Do Quick Prompter
  const toggleTodoMic = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert('Speech Recognition not supported in this browser.');
      return;
    }

    if (isTodoRecording) {
      if (todoRecognitionRef.current) todoRecognitionRef.current.stop();
      setIsTodoRecording(false);
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = 'en-US';

    recognition.onresult = (event) => {
      for (let i = event.resultIndex; i < event.results.length; i++) {
        if (event.results[i].isFinal) {
          setTodoInput((prev) => {
            const spacer = prev && !prev.endsWith(' ') ? ' ' : '';
            return prev + spacer + event.results[i][0].transcript;
          });
        }
      }
    };

    recognition.onerror = () => setIsTodoRecording(false);
    recognition.onend = () => setIsTodoRecording(false);

    todoRecognitionRef.current = recognition;
    recognition.start();
    setIsTodoRecording(true);
  };

  const getTodayDateHeading = () => {
    const now = new Date();
    const day = String(now.getDate()).padStart(2, '0');
    const month = now.toLocaleString('en-US', { month: 'short' });
    const year = now.getFullYear();
    return `${day} ${month} ${year}`;
  };

  const handleAddTodoItem = async () => {
    if (!todoInput.trim() || !selectedDoc) return;
    setIsAddingTodo(true);

    const todayHeading = getTodayDateHeading();
    let currentBody = selectedDoc.content || '';
    const cleanItem = todoInput.trim().replace(/^[•\-\*]\s*/, '');
    const formattedBullet = `• ${cleanItem}`;

    let updatedContent = '';
    if (currentBody.includes(todayHeading)) {
      const dateIndex = currentBody.indexOf(todayHeading);
      const afterDate = currentBody.slice(dateIndex);
      const nextDateMatch = afterDate.slice(todayHeading.length).search(/\n\d{1,2}\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+\d{4}/i);

      if (nextDateMatch !== -1) {
        const insertPos = dateIndex + todayHeading.length + nextDateMatch;
        updatedContent = currentBody.slice(0, insertPos).trimEnd() + '\n' + formattedBullet + '\n\n' + currentBody.slice(insertPos).trimStart();
      } else {
        updatedContent = currentBody.trimEnd() + '\n' + formattedBullet;
      }
    } else {
      const newSection = `\n\n${todayHeading}\n${formattedBullet}`;
      updatedContent = currentBody.trim() ? `${currentBody.trim()}${newSection}` : `${todayHeading}\n${formattedBullet}`;
    }

    try {
      const res = await fetch('http://localhost:8081/api/docs/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          filePath: selectedDoc.path,
          filename: selectedDoc.filename,
          title: selectedDoc.title || selectedDoc.filename.replace('.md', ''),
          domain: selectedDoc.domain || 'Vault',
          niche: selectedDoc.niche || 'General',
          content: updatedContent
        })
      });

      if (res.ok) {
        setTodoInput('');
        if (isTodoRecording && todoRecognitionRef.current) {
          todoRecognitionRef.current.stop();
          setIsTodoRecording(false);
        }
        await fetchDocs();
      }
    } catch (err) {
      console.error('Failed to append todo item:', err);
    } finally {
      setIsAddingTodo(false);
    }
  };

  const isCurrentDocTodo = selectedDoc && (
    selectedDoc.filename.toLowerCase().includes('todo') || 
    (selectedDoc.title && selectedDoc.title.toLowerCase().includes('todo')) ||
    (selectedDoc.niche && selectedDoc.niche.toLowerCase().includes('todo'))
  );

  // Parse markdown into discrete sections (### headings or DD Mon YYYY date blocks)
  const parsedTodoSections = useMemo(() => {
    if (!isCurrentDocTodo || !selectedDoc || !selectedDoc.content) return [];
    const lines = selectedDoc.content.split(/\r?\n/);
    const sections = [];
    let current = null;

    const isHeaderLine = (trimmed) => {
      if (/^#{1,4}\s+/.test(trimmed)) return true;
      if (/^\d{1,2}\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+\d{4}$/i.test(trimmed)) return true;
      return false;
    };

    lines.forEach((line, idx) => {
      const trimmed = line.trim();
      if (isHeaderLine(trimmed)) {
        if (current) {
          current.endLine = idx - 1;
          sections.push(current);
        }
        current = {
          id: `sec_${idx}`,
          header: trimmed.replace(/^#{1,4}\s+/, ''),
          rawHeader: line,
          startLine: idx,
          endLine: idx,
          items: []
        };
      } else {
        if (!current) {
          if (trimmed === '' || trimmed === '---') return;
          current = {
            id: `sec_${idx}`,
            header: 'GENERAL REGISTER',
            rawHeader: '',
            startLine: idx,
            endLine: idx,
            items: []
          };
        }
        if (trimmed !== '' && trimmed !== '---') {
          const checkedMatch = trimmed.match(/^-\s*\[x\]\s*(.*)$/i);
          const uncheckedMatch = trimmed.match(/^-\s*\[\s\]\s*(.*)$/);
          const bulletMatch = trimmed.match(/^[•\-\*]\s*(.*)$/);

          if (checkedMatch) {
            current.items.push({ lineIndex: idx, type: 'checkbox', checked: true, text: checkedMatch[1], raw: line });
          } else if (uncheckedMatch) {
            current.items.push({ lineIndex: idx, type: 'checkbox', checked: false, text: uncheckedMatch[1], raw: line });
          } else if (bulletMatch) {
            current.items.push({ lineIndex: idx, type: 'bullet', checked: false, text: bulletMatch[1], raw: line });
          } else {
            current.items.push({ lineIndex: idx, type: 'text', checked: false, text: trimmed, raw: line });
          }
        }
      }
    });

    if (current) {
      current.endLine = lines.length - 1;
      sections.push(current);
    }

    return sections;
  }, [isCurrentDocTodo, selectedDoc]);

  const handleDeleteSection = async (section) => {
    if (!selectedDoc || !selectedDoc.content || isMutatingTodo) return;
    if (!window.confirm(`Delete entire section "${section.header}" and all ${section.items.length} item(s) inside it?`)) return;

    const lines = selectedDoc.content.split(/\r?\n/);
    let removeEnd = section.endLine;
    while (removeEnd + 1 < lines.length && (lines[removeEnd + 1].trim() === '' || lines[removeEnd + 1].trim() === '---')) {
      removeEnd++;
    }
    const nextLines = [
      ...lines.slice(0, section.startLine),
      ...lines.slice(removeEnd + 1)
    ];
    const updatedContent = nextLines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
    await commitTodoMarkdown(updatedContent);
  };

  const handleDeleteTodoItem = async (item) => {
    if (!selectedDoc || !selectedDoc.content || isMutatingTodo) return;
    const lines = selectedDoc.content.split(/\r?\n/);
    const nextLines = lines.filter((_, idx) => idx !== item.lineIndex);
    const updatedContent = nextLines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
    await commitTodoMarkdown(updatedContent);
  };

  const handleToggleTodoItem = async (item) => {
    if (!selectedDoc || !selectedDoc.content || isMutatingTodo) return;
    const lines = selectedDoc.content.split(/\r?\n/);
    const targetLine = lines[item.lineIndex];
    if (/^-\s*\[x\]/i.test(targetLine.trim())) {
      lines[item.lineIndex] = targetLine.replace(/^(\s*-\s*)\[x\]/i, '$1[ ]');
    } else if (/^-\s*\[\s\]/.test(targetLine.trim())) {
      lines[item.lineIndex] = targetLine.replace(/^(\s*-\s*)\[\s\]/, '$1[x]');
    } else if (/^\s*[•\-\*]\s+/.test(targetLine)) {
      lines[item.lineIndex] = targetLine.replace(/^(\s*)[•\-\*]\s+/, '$1- [x] ');
    }
    await commitTodoMarkdown(lines.join('\n'));
  };

  // Accurate check for archived thread
  const isArchivedThread = selectedDoc && (
    (selectedDoc.content && selectedDoc.content.toLowerCase().includes('# archived thread:')) ||
    (selectedDoc.title && selectedDoc.title.toLowerCase().includes('archived thread')) ||
    (selectedDoc.filename && selectedDoc.filename.toLowerCase().startsWith('chat_'))
  );

  // Accurate check for project master ledger
  const isMasterLedger = selectedDoc && (
    selectedDoc.filename.toLowerCase() === 'master_chat.md' ||
    (selectedDoc.title && selectedDoc.title.toLowerCase().includes('master chat ledger'))
  );

  // Canonical 10 Knowledge Domains + Custom User-Added Domains
  const domains = useMemo(() => {
    const base = Object.keys(CANONICAL_KNOWLEDGE_DOMAINS);
    const merged = Array.from(new Set([...base, ...customDomains]));
    return ['ALL', ...merged];
  }, [customDomains]);

  // Contextual Niches List (strictly scoped to active domain)
  const niches = useMemo(() => {
    if (domainFilter === 'ALL') {
      const allCanonical = Object.values(CANONICAL_KNOWLEDGE_DOMAINS).flatMap(d => d.niches);
      const fromDocs = docs.map(d => (d.niche || '').trim()).filter(Boolean);
      return ['ALL', ...Array.from(new Set([...allCanonical, ...fromDocs]))];
    }
    const preset = CANONICAL_KNOWLEDGE_DOMAINS[domainFilter]?.niches || [];
    const targetDomain = domainFilter.trim().toLowerCase();
    const fromDocs = docs
      .filter(d => (d.domain || '').trim().toLowerCase() === targetDomain)
      .map(d => (d.niche || '').trim())
      .filter(Boolean);
    return ['ALL', ...Array.from(new Set([...preset, ...fromDocs]))];
  }, [docs, domainFilter]);

  const handleAddCustomDomain = () => {
    const raw = window.prompt('ENTER NEW CANONICAL KNOWLEDGE DOMAIN:');
    if (!raw || !raw.trim()) return;
    const clean = raw.trim();
    const next = Array.from(new Set([...customDomains, clean]));
    setCustomDomains(next);
    localStorage.setItem('mcnc_custom_doc_domains', JSON.stringify(next));
    handleDomainFilterChange(clean);
  };

  const activeDomainTip = domainFilter === 'ALL'
    ? '10 Canonical Knowledge Domains keep agent training dossiers isolated by discipline. Select a domain to inspect its exact scope and niche sub-folders.'
    : (CANONICAL_KNOWLEDGE_DOMAINS[domainFilter]?.tip || `Custom Knowledge Domain: ${domainFilter}`);

  // Strict Filtering Logic: Domain and Niche matches are enforced
  const filteredDocs = useMemo(() => {
    const cleanDomain = domainFilter.trim().toLowerCase();
    const cleanNiche = nicheFilter.trim().toLowerCase();
    const query = searchTerm.trim().toLowerCase();

    return docs.filter(doc => {
      const docDomain = (doc.domain || '').trim().toLowerCase();
      const docNiche = (doc.niche || '').trim().toLowerCase();

      const matchesDomain = cleanDomain === 'all' || docDomain === cleanDomain;
      const matchesNiche = cleanNiche === 'all' || docNiche === cleanNiche;

      const matchesSearch = !query || 
        (doc.title && doc.title.toLowerCase().includes(query)) ||
        (doc.content && doc.content.toLowerCase().includes(query)) ||
        (doc.filename && doc.filename.toLowerCase().includes(query));

      return matchesDomain && matchesNiche && matchesSearch;
    });
  }, [docs, domainFilter, nicheFilter, searchTerm]);

  // Handle Domain Switch
  const handleDomainFilterChange = (newDomain) => {
    setDomainFilter(newDomain);
    setNicheFilter('ALL');

    const cleanDomain = newDomain.trim().toLowerCase();
    const matched = docs.filter(d => cleanDomain === 'all' || (d.domain || '').trim().toLowerCase() === cleanDomain);
    if (matched.length > 0) {
      handleSelectDoc(matched[0]);
    }
  };

  // Handle Niche Switch
  const handleNicheFilterChange = (newNiche) => {
    setNicheFilter(newNiche);

    const cleanDomain = domainFilter.trim().toLowerCase();
    const cleanNiche = newNiche.trim().toLowerCase();
    const matched = docs.filter(d => {
      const matchDom = cleanDomain === 'all' || (d.domain || '').trim().toLowerCase() === cleanDomain;
      const matchNic = cleanNiche === 'all' || (d.niche || '').trim().toLowerCase() === cleanNiche;
      return matchDom && matchNic;
    });
    if (matched.length > 0) {
      handleSelectDoc(matched[0]);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', width: '100%', padding: '16px', boxSizing: 'border-box', gap: '14px', backgroundColor: '#090b0e', color: '#e2e8f0', fontFamily: "'JetBrains Mono', monospace" }}>
      
      {/* HEADER BAR */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '1px solid #1f242d', paddingBottom: '12px' }}>
        <div>
          <div style={{ color: '#DAA520', fontSize: '1.05rem', fontWeight: 'bold', letterSpacing: '1px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span>13 DOCS // THE OBSIDIAN VAULT & KNOWLEDGE STUDY</span>
            {/* Quiet Metallic Status Dot */}
            <span style={{ width: '7px', height: '7px', borderRadius: '50%', backgroundColor: '#475569', display: 'inline-block' }} title="Vault link nominal"></span>
          </div>
          <div style={{ fontSize: '0.72rem', color: '#64748b', marginTop: '4px' }}>
            Live Filesystem Telemetry • Distilled Intelligence • Active Base 1 Repositories
          </div>
        </div>

        <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
          <button 
            onClick={fetchDocs}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '6px 12px',
              backgroundColor: '#12151b',
              border: '1px solid #1f242d',
              color: '#DAA520',
              fontSize: '0.72rem',
              fontWeight: 'bold',
              cursor: 'pointer',
              borderRadius: '3px'
            }}
          >
            <RefreshCw className={loading ? 'animate-spin' : ''} style={{ width: '13px', height: '13px' }} />
            <span>REFRESH DISK</span>
          </button>

          <button 
            onClick={() => setShowNewDocModal(true)}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '6px 12px',
              backgroundColor: 'rgba(16, 185, 129, 0.1)',
              border: '1px solid #10b981',
              color: '#10b981',
              fontSize: '0.72rem',
              fontWeight: 'bold',
              cursor: 'pointer',
              borderRadius: '3px'
            }}
          >
            <PlusCircle style={{ width: '13px', height: '13px' }} />
            <span>+ NEW DOC</span>
          </button>

          <div style={{ padding: '4px 10px', border: '1px solid #1f242d', backgroundColor: '#101318', borderRadius: '3px', fontSize: '0.7rem' }}>
            <span style={{ color: '#64748b' }}>ARCHIVE CAPACITY: </span>
            <span style={{ color: '#DAA520', fontWeight: 'bold' }}>{docs.length} LIVE DOSSIERS</span>
          </div>
        </div>
      </div>

      {/* FILTER & SEARCH ROW */}
      <div style={{ display: 'grid', gridTemplateColumns: '1.15fr 1.15fr 1.7fr', gap: '12px', alignItems: 'center' }}>
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <label style={{ fontSize: '0.65rem', color: '#64748b' }}>1. KNOWLEDGE DOMAIN</label>
              <span
                title={activeDomainTip}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: '14px',
                  height: '14px',
                  borderRadius: '50%',
                  border: '1px solid #DAA520',
                  color: '#DAA520',
                  fontSize: '0.6rem',
                  fontWeight: 'bold',
                  cursor: 'help'
                }}
              >
                ?
              </span>
            </div>
            <button
              type="button"
              onClick={handleAddCustomDomain}
              style={{ background: 'transparent', border: 'none', color: '#DAA520', fontSize: '0.62rem', fontWeight: 'bold', cursor: 'pointer', padding: 0 }}
              title="Add a new Knowledge Domain category"
            >
              + ADD DOMAIN
            </button>
          </div>
          <select 
            value={domainFilter} 
            onChange={(e) => handleDomainFilterChange(e.target.value)}
            style={{ width: '100%', padding: '6px 10px', backgroundColor: '#101318', border: '1px solid #1f242d', color: '#fff', fontSize: '0.75rem', borderRadius: '3px', outline: 'none' }}
          >
            {domains.map(d => <option key={d} value={d}>{d}</option>)}
          </select>
        </div>

        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '4px' }}>
            <label style={{ fontSize: '0.65rem', color: '#64748b' }}>2. SUBJECT / NICHE</label>
            <span
              title="Sub-folder specialization inside the active Knowledge Domain. AI Directors read the matching niche dossier before executing any task in that discipline."
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: '14px',
                height: '14px',
                borderRadius: '50%',
                border: '1px solid #DAA520',
                color: '#DAA520',
                fontSize: '0.6rem',
                fontWeight: 'bold',
                cursor: 'help'
              }}
            >
              ?
            </span>
          </div>
          <select 
            value={nicheFilter} 
            onChange={(e) => handleNicheFilterChange(e.target.value)}
            style={{ width: '100%', padding: '6px 10px', backgroundColor: '#101318', border: '1px solid #1f242d', color: '#fff', fontSize: '0.75rem', borderRadius: '3px', outline: 'none' }}
          >
            {niches.map(n => <option key={n} value={n}>{n}</option>)}
          </select>
        </div>

        <div>
          <label style={{ fontSize: '0.65rem', color: '#64748b', display: 'block', marginBottom: '4px' }}>QUICK SEARCH ACROSS VAULT</label>
          <div style={{ position: 'relative' }}>
            <Search style={{ position: 'absolute', left: '10px', top: '8px', width: '13px', height: '13px', color: '#64748b' }} />
            <input 
              type="text" 
              placeholder="Search vectors, filenames, models, ROEs..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              style={{ width: '100%', padding: '6px 10px 6px 30px', backgroundColor: '#101318', border: '1px solid #1f242d', color: '#fff', fontSize: '0.75rem', borderRadius: '3px', boxSizing: 'border-box', outline: 'none' }}
            />
          </div>
        </div>
      </div>

      {/* CORE WORKSPACE GRID */}
      <div style={{ display: 'grid', gridTemplateColumns: '280px 1fr', gap: '14px', flex: 1, minHeight: 0 }}>
        
        {/* SIDEBAR DOSSIER LIST (STRICTLY SCOPED) */}
        <div style={{ display: 'flex', flexDirection: 'column', backgroundColor: '#0d1015', border: '1px solid #1f242d', borderRadius: '4px', overflow: 'hidden' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 12px', borderBottom: '1px solid #1f242d', backgroundColor: '#11141a' }}>
            <span style={{ fontSize: '0.72rem', color: '#DAA520', fontWeight: 'bold' }}>
              AVAILABLE DOSSIERS ({filteredDocs.length})
            </span>
          </div>

          <div style={{ flex: 1, overflowY: 'auto', padding: '8px' }} className="custom-scrollbar">
            {filteredDocs.length === 0 ? (
              <div style={{ fontSize: '0.72rem', color: '#64748b', padding: '16px', textAlign: 'center' }}>
                No dossiers registered under this scope.
              </div>
            ) : (
              filteredDocs.map((doc) => {
                const isSelected = selectedDoc && selectedDoc.path.toLowerCase() === doc.path.toLowerCase();
                return (
                  <div
                    key={doc.path}
                    onClick={() => handleSelectDoc(doc)}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '10px',
                      marginBottom: '6px',
                      borderRadius: '3px',
                      cursor: 'pointer',
                      border: isSelected ? '1px solid #10b981' : '1px solid #1a1e27',
                      backgroundColor: isSelected ? 'rgba(16, 185, 129, 0.05)' : '#101319',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    <div style={{ overflow: 'hidden', paddingRight: '6px' }}>
                      <div style={{ fontSize: '0.78rem', color: isSelected ? '#10b981' : '#fff', fontWeight: 'bold', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {doc.title || doc.filename.replace('.md', '')}
                      </div>
                      <div style={{ fontSize: '0.65rem', color: '#64748b', marginTop: '2px' }}>
                        {doc.domain} &gt; {doc.niche}
                      </div>
                    </div>
                    <span style={{ fontSize: '0.6rem', color: '#DAA520', border: '1px solid #2a313d', padding: '2px 5px', borderRadius: '2px', flexShrink: 0 }}>
                      MD
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* MAIN DOSSIER VIEWER & EDITOR */}
        <div style={{ display: 'flex', flexDirection: 'column', backgroundColor: '#0d1015', border: '1px solid #1f242d', borderRadius: '4px', overflow: 'hidden' }}>
          {selectedDoc ? (
            <>
              {/* DOSSIER CONTROL STRIP */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 16px', borderBottom: '1px solid #1f242d', backgroundColor: '#11141a' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', overflow: 'hidden', paddingRight: '10px' }}>
                  <FileText style={{ width: '14px', height: '14px', color: '#DAA520', flexShrink: 0 }} />
                  <span style={{ color: '#fff', fontSize: '0.88rem', fontWeight: 'bold', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {isEditing ? editedTitle : (selectedDoc.title || selectedDoc.filename)}
                  </span>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexShrink: 0 }}>
                  <div style={{ fontSize: '0.68rem', color: '#64748b' }}>
                    DOMAIN: <span style={{ color: '#DAA520' }}>{selectedDoc.domain}</span>
                    {' • '}
                    NICHE: <span style={{ color: '#DAA520' }}>{selectedDoc.niche}</span>
                  </div>

                  <span style={{ fontSize: '0.68rem', color: '#10b981', fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <CheckCircle style={{ width: '12px', height: '12px' }} /> AUTHENTIC FILE
                  </span>

                  {/* CONSOLIDATE & CLEANUP BUTTON (MOUNTED ON MASTER CHATS) */}
                  {isMasterLedger && (
                    <button
                      onClick={handleConsolidateMaster}
                      disabled={isConsolidating}
                      title="Run fluff-stripping SOP pass and categorize according to Project Mission"
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px',
                        padding: '3px 9px',
                        backgroundColor: '#161a22',
                        border: '1px solid #DAA520',
                        color: '#DAA520',
                        fontSize: '0.68rem',
                        fontWeight: 'bold',
                        cursor: isConsolidating ? 'not-allowed' : 'pointer',
                        borderRadius: '3px',
                        transition: 'all 0.15s ease'
                      }}
                    >
                      {isConsolidating ? <Loader2 className="animate-spin" style={{ width: '11px', height: '11px' }} /> : <Wand2 style={{ width: '11px', height: '11px', strokeWidth: 3 }} />}
                      <span>{isConsolidating ? 'CONSOLIDATING...' : '✨ CONSOLIDATE & CLEANUP'}</span>
                    </button>
                  )}

                  {/* REVERT TO 01 EXEC BUTTON (MOUNTED ON ARCHIVED THREADS) */}
                  {isArchivedThread && (
                    <button
                      onClick={handleRevertToExec}
                      disabled={isReverting}
                      title="Reconstitute thread back into 01 Exec active chat ledger"
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px',
                        padding: '3px 9px',
                        backgroundColor: '#161a22',
                        border: '1px solid #eab308',
                        color: '#facc15',
                        fontSize: '0.68rem',
                        fontWeight: 'bold',
                        cursor: isReverting ? 'not-allowed' : 'pointer',
                        borderRadius: '3px',
                        transition: 'all 0.15s ease'
                      }}
                    >
                      {isReverting ? <Loader2 className="animate-spin" style={{ width: '11px', height: '11px' }} /> : <Zap style={{ width: '11px', height: '11px', fill: '#facc15' }} />}
                      <span>{isReverting ? 'RESTORING...' : '⚡ REVERT TO 01 EXEC'}</span>
                    </button>
                  )}

                  <SpeakerBtn text={selectedDoc.content} label="READ DOSSIER" />

                  <button
                    onClick={handleCopyDocContent}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '4px',
                      padding: '3px 8px',
                      backgroundColor: '#161a22',
                      border: copiedDoc ? '1px solid #10b981' : '1px solid #1f242d',
                      color: copiedDoc ? '#10b981' : '#cbd5e1',
                      fontSize: '0.68rem',
                      fontWeight: 'bold',
                      cursor: 'pointer',
                      borderRadius: '3px',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    <Copy style={{ width: '11px', height: '11px' }} />
                    <span>{copiedDoc ? '✓ COPIED' : 'COPY'}</span>
                  </button>

                  {isEditing ? (
                    <div style={{ display: 'flex', gap: '6px' }}>
                      <button
                        onClick={handleSaveExistingDoc}
                        disabled={isSaving}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '4px',
                          padding: '3px 8px',
                          backgroundColor: 'rgba(16, 185, 129, 0.15)',
                          border: '1px solid #10b981',
                          color: '#10b981',
                          fontSize: '0.68rem',
                          fontWeight: 'bold',
                          cursor: 'pointer',
                          borderRadius: '3px'
                        }}
                      >
                        {isSaving ? <Loader2 className="animate-spin" style={{ width: '11px', height: '11px' }} /> : <Save style={{ width: '11px', height: '11px' }} />}
                        <span>{isSaving ? 'COMMITTING...' : 'SAVE CHANGES'}</span>
                      </button>
                      <button
                        onClick={() => setIsEditing(false)}
                        disabled={isSaving}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '4px',
                          padding: '3px 8px',
                          backgroundColor: '#161a22',
                          border: '1px solid #1f242d',
                          color: '#ef4444',
                          fontSize: '0.68rem',
                          cursor: 'pointer',
                          borderRadius: '3px'
                        }}
                      >
                        <X style={{ width: '11px', height: '11px' }} />
                        <span>CANCEL</span>
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => setIsEditing(true)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px',
                        padding: '3px 8px',
                        backgroundColor: '#161a22',
                        border: '1px solid #1f242d',
                        color: '#DAA520',
                        fontSize: '0.68rem',
                        fontWeight: 'bold',
                        cursor: 'pointer',
                        borderRadius: '3px'
                      }}
                    >
                      <Edit3 style={{ width: '11px', height: '11px' }} />
                      <span>EDIT FILE</span>
                    </button>
                  )}
                </div>
              </div>

              {/* TO-DO LIST QUICK PROMPTER */}
              {isCurrentDocTodo && !isEditing && (
                <div style={{
                  padding: '8px 16px',
                  backgroundColor: '#0c0f14',
                  borderBottom: '1px solid #1f242d',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.68rem', color: '#DAA520', fontWeight: 'bold' }}>
                    <Calendar style={{ width: '12px', height: '12px' }} />
                    <span>TODAY ({getTodayDateHeading()}):</span>
                  </div>

                  <input 
                    type="text"
                    value={todoInput}
                    onChange={(e) => setTodoInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleAddTodoItem();
                    }}
                    placeholder={isTodoRecording ? 'Listening for todo task...' : 'Enter new task bullet (auto-stamps today\'s date)...'}
                    style={{
                      flex: 1,
                      backgroundColor: '#12161f',
                      border: isTodoRecording ? '1px solid #ef4444' : '1px solid #1f242d',
                      color: '#e2e8f0',
                      padding: '6px 10px',
                      fontSize: '0.75rem',
                      borderRadius: '3px',
                      outline: 'none',
                      fontFamily: "'JetBrains Mono', monospace"
                    }}
                  />

                  <button
                    type="button"
                    onClick={toggleTodoMic}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '4px',
                      padding: '6px 10px',
                      backgroundColor: isTodoRecording ? '#2b0d0d' : '#161a22',
                      border: isTodoRecording ? '1px solid #ef4444' : '1px solid #1f242d',
                      color: isTodoRecording ? '#ef4444' : '#DAA520',
                      fontSize: '0.68rem',
                      fontWeight: 'bold',
                      cursor: 'pointer',
                      borderRadius: '3px'
                    }}
                  >
                    <Mic style={{ width: '11px', height: '11px' }} />
                    <span>{isTodoRecording ? 'STOP' : 'MIC'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleAddTodoItem}
                    disabled={isAddingTodo || !todoInput.trim()}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '4px',
                      padding: '6px 12px',
                      backgroundColor: 'rgba(16, 185, 129, 0.15)',
                      border: '1px solid #10b981',
                      color: '#10b981',
                      fontSize: '0.68rem',
                      fontWeight: 'bold',
                      cursor: 'pointer',
                      borderRadius: '3px',
                      opacity: (!todoInput.trim() || isAddingTodo) ? 0.5 : 1
                    }}
                  >
                    {isAddingTodo ? <Loader2 className="animate-spin" style={{ width: '11px', height: '11px' }} /> : <Send style={{ width: '11px', height: '11px' }} />}
                    <span>ADD ITEM</span>
                  </button>
                </div>
              )}

              {/* DOSSIER BODY */}
              <div style={{ flex: 1, overflowY: 'auto', padding: '20px' }} className="custom-scrollbar">
                {isEditing ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', height: '100%' }}>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px' }}>
                      <input 
                        type="text" 
                        value={editedTitle}
                        onChange={(e) => setEditedTitle(e.target.value)}
                        placeholder="Document Title"
                        style={{ padding: '6px 10px', backgroundColor: '#101318', border: '1px solid #1f242d', color: '#fff', fontSize: '0.75rem', borderRadius: '3px' }}
                      />
                      <input 
                        type="text" 
                        value={editedDomain}
                        onChange={(e) => setEditedDomain(e.target.value)}
                        placeholder="Domain"
                        style={{ padding: '6px 10px', backgroundColor: '#101318', border: '1px solid #1f242d', color: '#fff', fontSize: '0.75rem', borderRadius: '3px' }}
                      />
                      <input 
                        type="text" 
                        value={editedNiche}
                        onChange={(e) => setEditedNiche(e.target.value)}
                        placeholder="Niche"
                        style={{ padding: '6px 10px', backgroundColor: '#101318', border: '1px solid #1f242d', color: '#fff', fontSize: '0.75rem', borderRadius: '3px' }}
                      />
                    </div>
                    <textarea 
                      value={editedContent}
                      onChange={(e) => setEditedContent(e.target.value)}
                      style={{ 
                        flex: 1, 
                        width: '100%', 
                        minHeight: '380px', 
                        padding: '12px', 
                        backgroundColor: '#101318', 
                        border: '1px solid #1f242d', 
                        color: '#cbd5e1', 
                        fontSize: '0.78rem', 
                        fontFamily: "'JetBrains Mono', monospace", 
                        borderRadius: '3px', 
                        resize: 'none', 
                        boxSizing: 'border-box' 
                      }}
                    />
                  </div>
                ) : isCurrentDocTodo && parsedTodoSections.length > 0 ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                    {parsedTodoSections.map((section) => (
                      <div
                        key={section.id}
                        style={{
                          backgroundColor: '#101318',
                          border: '1px solid #1f242d',
                          borderRadius: '4px',
                          overflow: 'hidden'
                        }}
                      >
                        {/* SECTION HEADER WITH RIGHT-ALIGNED TRASH BIN & GOLDENROD HELP TOOLTIP */}
                        <div style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          padding: '8px 12px',
                          backgroundColor: '#141820',
                          borderBottom: '1px solid #1f242d'
                        }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <span style={{ color: '#DAA520', fontSize: '0.8rem', fontWeight: 'bold', letterSpacing: '0.5px' }}>
                              {section.header}
                            </span>
                            <span style={{ fontSize: '0.65rem', color: '#64748b' }}>
                              ({section.items.length} {section.items.length === 1 ? 'item' : 'items'})
                            </span>
                            <span
                              title="Section controls: Click checkboxes to mark tasks complete, or click the Trash Bin on the right to delete an item or purge the entire section from disk."
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                width: '14px',
                                height: '14px',
                                borderRadius: '50%',
                                border: '1px solid #DAA520',
                                color: '#DAA520',
                                fontSize: '0.6rem',
                                fontWeight: 'bold',
                                cursor: 'help'
                              }}
                            >
                              ?
                            </span>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleDeleteSection(section)}
                            disabled={isMutatingTodo}
                            title={`Delete entire section "${section.header}"`}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: '4px',
                              padding: '4px 8px',
                              backgroundColor: 'rgba(239, 68, 68, 0.1)',
                              border: '1px solid rgba(239, 68, 68, 0.45)',
                              color: '#ef4444',
                              fontSize: '0.66rem',
                              fontWeight: 'bold',
                              cursor: isMutatingTodo ? 'not-allowed' : 'pointer',
                              borderRadius: '3px',
                              transition: 'all 0.15s ease'
                            }}
                          >
                            <Trash2 style={{ width: '12px', height: '12px' }} />
                            <span>DELETE SECTION</span>
                          </button>
                        </div>

                        {/* SECTION ITEMS WITH INDIVIDUAL RIGHT-ALIGNED TRASH BINS */}
                        <div style={{ padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                          {section.items.length === 0 ? (
                            <div style={{ fontSize: '0.72rem', color: '#64748b', fontStyle: 'italic' }}>
                              Empty section.
                            </div>
                          ) : (
                            section.items.map((item) => (
                              <div
                                key={item.lineIndex}
                                style={{
                                  display: 'flex',
                                  justifyContent: 'space-between',
                                  alignItems: 'flex-start',
                                  gap: '10px',
                                  padding: '6px 8px',
                                  backgroundColor: item.checked ? 'rgba(16, 185, 129, 0.04)' : '#0d1015',
                                  border: '1px solid #1a1f29',
                                  borderRadius: '3px'
                                }}
                              >
                                <div
                                  onClick={() => handleToggleTodoItem(item)}
                                  title="Click to toggle completed status"
                                  style={{
                                    display: 'flex',
                                    alignItems: 'flex-start',
                                    gap: '8px',
                                    flex: 1,
                                    cursor: 'pointer',
                                    fontSize: '0.76rem',
                                    lineHeight: '1.5',
                                    color: item.checked ? '#64748b' : '#cbd5e1',
                                    textDecoration: item.checked ? 'line-through' : 'none'
                                  }}
                                >
                                  {item.checked ? (
                                    <CheckSquare style={{ width: '14px', height: '14px', color: '#10b981', flexShrink: 0, marginTop: '3px' }} />
                                  ) : (
                                    <Square style={{ width: '14px', height: '14px', color: '#DAA520', flexShrink: 0, marginTop: '3px' }} />
                                  )}
                                  <span style={{ wordBreak: 'break-word' }}>{item.text}</span>
                                </div>

                                <button
                                  type="button"
                                  onClick={() => handleDeleteTodoItem(item)}
                                  disabled={isMutatingTodo}
                                  title="Delete this task item"
                                  style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    padding: '4px',
                                    backgroundColor: 'transparent',
                                    border: '1px solid #262c38',
                                    color: '#ef4444',
                                    cursor: isMutatingTodo ? 'not-allowed' : 'pointer',
                                    borderRadius: '3px',
                                    flexShrink: 0
                                  }}
                                >
                                  <Trash2 style={{ width: '12px', height: '12px' }} />
                                </button>
                              </div>
                            ))
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <pre style={{ 
                    fontFamily: "'JetBrains Mono', monospace", 
                    fontSize: '0.78rem', 
                    color: '#cbd5e1', 
                    lineHeight: '1.6', 
                    whiteSpace: 'pre-wrap', 
                    wordBreak: 'break-word', 
                    margin: 0 
                  }}>
                    {selectedDoc.content}
                  </pre>
                )}
              </div>
            </>
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', color: '#64748b', fontSize: '0.78rem' }}>
              Select a dossier from the sidebar repository to view its contents.
            </div>
          )}
        </div>

      </div>

      {/* NEW DOSSIER MODAL */}
      {showNewDocModal && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(0, 0, 0, 0.75)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 9999
        }}>
          <div style={{
            width: '600px',
            backgroundColor: '#0d1015',
            border: '1px solid #1f242d',
            borderRadius: '4px',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 16px', borderBottom: '1px solid #1f242d', backgroundColor: '#11141a' }}>
              <span style={{ fontSize: '0.85rem', color: '#DAA520', fontWeight: 'bold' }}>
                INITIALIZE NEW VAULT DOSSIER
              </span>
              <button 
                onClick={() => {
                  if (modalRecognitionRef.current) modalRecognitionRef.current.abort();
                  setIsModalRecording(false);
                  setShowNewDocModal(false);
                }}
                style={{ background: 'transparent', border: 'none', color: '#64748b', cursor: 'pointer' }}
              >
                <X style={{ width: '16px', height: '16px' }} />
              </button>
            </div>

            <form onSubmit={handleCreateNewDoc} style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div>
                <label style={{ fontSize: '0.65rem', color: '#64748b', display: 'block', marginBottom: '4px' }}>DOSSIER TITLE</label>
                <input 
                  type="text" 
                  required
                  placeholder="e.g. Rhythm V8 Option Triggers"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  style={{ width: '100%', padding: '8px 10px', backgroundColor: '#101318', border: '1px solid #1f242d', color: '#fff', fontSize: '0.75rem', borderRadius: '3px', boxSizing: 'border-box' }}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <label style={{ fontSize: '0.65rem', color: '#64748b', display: 'block', marginBottom: '4px' }}>DOMAIN</label>
                  <input 
                    type="text" 
                    placeholder="e.g. Quantitative Finance"
                    value={newDomain}
                    onChange={(e) => setNewDomain(e.target.value)}
                    style={{ width: '100%', padding: '8px 10px', backgroundColor: '#101318', border: '1px solid #1f242d', color: '#fff', fontSize: '0.75rem', borderRadius: '3px', boxSizing: 'border-box' }}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.65rem', color: '#64748b', display: 'block', marginBottom: '4px' }}>NICHE</label>
                  <input 
                    type="text" 
                    placeholder="e.g. MQL5 Architecture"
                    value={newNiche}
                    onChange={(e) => setNewNiche(e.target.value)}
                    style={{ width: '100%', padding: '8px 10px', backgroundColor: '#101318', border: '1px solid #1f242d', color: '#fff', fontSize: '0.75rem', borderRadius: '3px', boxSizing: 'border-box' }}
                  />
                </div>
              </div>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                  <label style={{ fontSize: '0.65rem', color: '#64748b' }}>DOSSIER CONTENT (MARKDOWN)</label>
                  <button
                    type="button"
                    onClick={toggleModalMic}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '4px',
                      padding: '2px 8px',
                      backgroundColor: isModalRecording ? '#2b0d0d' : '#161a22',
                      border: isModalRecording ? '1px solid #ef4444' : '1px solid #1f242d',
                      color: isModalRecording ? '#ef4444' : '#DAA520',
                      fontSize: '0.65rem',
                      fontWeight: 'bold',
                      cursor: 'pointer',
                      borderRadius: '3px'
                    }}
                  >
                    <Mic style={{ width: '10px', height: '10px' }} />
                    <span>{isModalRecording ? 'REC [STOP]' : 'MIC DICTATE'}</span>
                  </button>
                </div>
                <textarea 
                  rows={8}
                  placeholder={isModalRecording ? 'Listening... dictating markdown text...' : '# System Specifications\nDistilled intelligence notes...'}
                  value={newContent}
                  onChange={(e) => setNewContent(e.target.value)}
                  style={{ 
                    width: '100%', 
                    padding: '8px 10px', 
                    backgroundColor: '#101318', 
                    border: isModalRecording ? '1px solid #ef4444' : '1px solid #1f242d', 
                    color: '#fff', 
                    fontSize: '0.75rem', 
                    borderRadius: '3px', 
                    boxSizing: 'border-box', 
                    fontFamily: "'JetBrains Mono', monospace" 
                  }}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '6px' }}>
                <button
                  type="button"
                  onClick={() => {
                    if (modalRecognitionRef.current) modalRecognitionRef.current.abort();
                    setIsModalRecording(false);
                    setShowNewDocModal(false);
                  }}
                  style={{ padding: '6px 12px', backgroundColor: '#161a22', border: '1px solid #1f242d', color: '#cbd5e1', fontSize: '0.72rem', cursor: 'pointer', borderRadius: '3px' }}
                >
                  CANCEL
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  style={{ 
                    display: 'flex', 
                    alignItems: 'center', 
                    gap: '6px', 
                    padding: '6px 14px', 
                    backgroundColor: 'rgba(16, 185, 129, 0.15)', 
                    border: '1px solid #10b981', 
                    color: '#10b981', 
                    fontSize: '0.72rem', 
                    fontWeight: 'bold', 
                    cursor: 'pointer', 
                    borderRadius: '3px' 
                  }}
                >
                  {isSaving ? <Loader2 className="animate-spin" style={{ width: '12px', height: '12px' }} /> : <Save style={{ width: '12px', height: '12px' }} />}
                  <span>{isSaving ? 'COMMITTING TO DISK...' : 'COMMIT NEW DOSSIER'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}