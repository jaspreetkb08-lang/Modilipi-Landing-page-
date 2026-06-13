import React, { useState, useEffect, useRef } from 'react';
import { 
  Upload, ZoomIn, ZoomOut, RotateCcw, FileText, Search, Settings, 
  ChevronRight, Download, Globe, Award, Users, BookOpen, Layers, 
  X, Send, ArrowLeft, FileDown, ShieldAlert, Sparkles, Compass, 
  ArrowRight, Eye, Database, Check
} from 'lucide-react';
import FloatingModiBackground from './FloatingModiBackground';

const API_BASE = window.location.origin;

function App() {
  // Hash Routing
  const [currentPath, setCurrentPath] = useState(window.location.hash || '#/');
  const [documents, setDocuments] = useState([]);
  const [activeSection, setActiveSection] = useState('');
  
  // Settings & Credentials
  const [showSettings, setShowSettings] = useState(false);
  const [apiKey, setApiKey] = useState(localStorage.getItem('modilipi_gemini_key') || '');
  const [selectedModel, setSelectedModel] = useState('gemini-1.5-flash');
  const [apiStatus, setApiStatus] = useState({ checked: false, online: false });

  // Ingestion In Progress State
  const [isProcessing, setIsProcessing] = useState(false);
  const [processingProgress, setProcessingProgress] = useState(0);
  const [activeProgressStep, setActiveProgressStep] = useState(''); // 'uploading', 'processing', 'ocr', 'transliterating', 'translating'
  const [uploadError, setUploadError] = useState(null);

  // Active Workspace State
  const [selectedDoc, setSelectedDoc] = useState(null);
  const [docTab, setDocTab] = useState('ocr'); // 'ocr', 'marathi', 'english', 'analysis'
  const [zoomScale, setZoomScale] = useState(1);
  const [panOffset, setPanOffset] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });

  const fileInputRef = useRef(null);

  // Parse path
  const getRouteParams = (hash) => {
    if (hash.startsWith('#/document/')) {
      return { route: 'document', id: hash.replace('#/document/', '') };
    }
    if (hash === '#/upload') return { route: 'upload' };
    if (hash === '#/dashboard') return { route: 'dashboard' };
    return { route: 'landing' };
  };

  const { route, id } = getRouteParams(currentPath);

  // Listen to hash changes
  useEffect(() => {
    const handleHashChange = () => {
      setCurrentPath(window.location.hash || '#/');
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  const navigateTo = (hashPath) => {
    window.location.hash = hashPath;
  };

  const handleScrollTo = (sectionId) => {
    setActiveSection(sectionId);
    if (window.location.hash !== '#/' && window.location.hash !== '') {
      navigateTo('#/');
      setTimeout(() => {
        const el = document.getElementById(sectionId);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 150);
    } else {
      const el = document.getElementById(sectionId);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  // Ping backend API to check status
  const fetchDocuments = () => {
    fetch(`${API_BASE}/api/documents`)
      .then(res => {
        if (res.ok) {
          setApiStatus({ checked: true, online: true });
          return res.json();
        }
        throw new Error("API Offline");
      })
      .then(data => {
        setDocuments(data);
      })
      .catch(err => {
        console.warn("Backend server not responding. Operating in standalone demo mode.");
        setApiStatus({ checked: true, online: false });
      });
  };

  useEffect(() => {
    fetchDocuments();
  }, []);

  // Update selected doc when routing matches a valid ID
  useEffect(() => {
    if (route === 'document' && id) {
      const doc = documents.find(d => d.id === id);
      if (doc) {
        setSelectedDoc(doc);
        setZoomScale(1);
        setPanOffset({ x: 0, y: 0 });
      } else {
        setSelectedDoc(null);
      }
    } else {
      setSelectedDoc(null);
    }
  }, [route, id, documents]);

  // Sync API Key to local storage
  useEffect(() => {
    localStorage.setItem('modilipi_gemini_key', apiKey);
  }, [apiKey]);

  // Drag and Pan Controls
  const handleZoomIn = () => setZoomScale(prev => Math.min(prev + 0.25, 4));
  const handleZoomOut = () => setZoomScale(prev => Math.max(prev - 0.25, 0.5));
  const handleResetZoom = () => {
    setZoomScale(1);
    setPanOffset({ x: 0, y: 0 });
  };

  const handleMouseDown = (e) => {
    if (!selectedDoc) return;
    setIsDragging(true);
    setDragStart({ x: e.clientX - panOffset.x, y: e.clientY - panOffset.y });
  };

  const handleMouseMove = (e) => {
    if (!isDragging) return;
    setPanOffset({
      x: e.clientX - dragStart.x,
      y: e.clientY - dragStart.y
    });
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  // Document Upload Process
  const triggerFileInput = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    // File size check: Max 50MB
    const MAX_SIZE = 50 * 1024 * 1024; // 50MB
    if (file.size > MAX_SIZE) {
      setUploadError("File size exceeds the 50MB limit. Select a smaller manuscript page.");
      return;
    }

    await uploadDocument(file);
  };

  const runUploadTimeline = async () => {
    setActiveProgressStep('uploading');
    setProcessingProgress(10);
    await new Promise(r => setTimeout(r, 600));

    setActiveProgressStep('processing');
    setProcessingProgress(35);
    await new Promise(r => setTimeout(r, 800));

    setActiveProgressStep('ocr');
    setProcessingProgress(60);
    await new Promise(r => setTimeout(r, 900));

    setActiveProgressStep('transliterating');
    setProcessingProgress(85);
    await new Promise(r => setTimeout(r, 700));

    setActiveProgressStep('translating');
    setProcessingProgress(100);
    await new Promise(r => setTimeout(r, 400));
  };

  const uploadDocument = async (file) => {
    setIsProcessing(true);
    setUploadError(null);
    setProcessingProgress(0);

    const formData = new FormData();
    formData.append("file", file);

    try {
      if (apiStatus.online) {
        // Run progression bar simulation parallel to upload API call
        const timelinePromise = runUploadTimeline();
        
        const headers = {};
        if (apiKey) headers['X-Gemini-Key'] = apiKey;
        headers['X-Gemini-Model'] = selectedModel;

        const responsePromise = fetch(`${API_BASE}/api/upload`, {
          method: "POST",
          headers: headers,
          body: formData
        });

        const [_, response] = await Promise.all([timelinePromise, responsePromise]);

        if (!response.ok) {
          const errData = await response.json();
          throw new Error(errData.error || "Failed to process document");
        }

        const newDoc = await response.json();
        setDocuments(prev => [newDoc, ...prev]);
        setIsProcessing(false);
        navigateTo(`#/document/${newDoc.id}`);
      } else {
        // Standalone Demo Mode Progression
        await runUploadTimeline();
        
        const localUrl = URL.createObjectURL(file);
        const mockNewDoc = {
          id: `doc-${Date.now()}`,
          title: file.name,
          filename: localUrl, // Use local blob URL for offline canvas preview
          script: "Modi Script",
          script_detected: true,
          confidence: 85.0,
          raw_ocr: `[Simulated OCR extraction for ${file.name}]`,
          marathi: `[सिम्युलेटेड देवनागरी लिप्यंतरण - '${file.name}' फाईलसाठी. पूर्ण विश्लेषणासाठी कृपया Credentials मध्ये Gemini API Key सेट करा.]`,
          english: `[Simulated English Translation for '${file.name}'. To perform real AI-powered translation of this manuscript, configure your Gemini API Key in the Credentials settings.]`,
          analysis: `This is a simulated analysis for the uploaded manuscript file '${file.name}'. Operating in standalone offline mode. Configure a Gemini API key and connect to the backend server to run full OCR translation.`,
          metadata: {
            date: "Undetermined (Standalone)",
            scribe: "Unknown (Standalone)",
            ruler: "Undetermined (Standalone)",
            type: `Uploaded Manuscript (${file.name})`
          },
          entities: {
            names: [],
            locations: [],
            concepts: ["Simulated Extraction"]
          }
        };

        setDocuments(prev => [mockNewDoc, ...prev]);
        setIsProcessing(false);
        navigateTo(`#/document/${mockNewDoc.id}`);
      }
    } catch (err) {
      console.error(err);
      setUploadError(err.message || "Failed to process manuscript. Check connection status.");
      setIsProcessing(false);
    }
  };

  // Update document text area
  const handleFieldChange = (field, val) => {
    if (!selectedDoc) return;
    const updated = { ...selectedDoc, [field]: val };
    setSelectedDoc(updated);
    setDocuments(prev => prev.map(d => d.id === selectedDoc.id ? updated : d));
  };

  // Export Document Dossiers
  const handleExport = (format) => {
    if (!selectedDoc) return;
    
    if (apiStatus.online) {
      fetch(`${API_BASE}/api/export`, {
        method: "POST",
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          document_id: selectedDoc.id,
          format: format,
          title: selectedDoc.title,
          ocr: selectedDoc.raw_ocr,
          marathi: selectedDoc.marathi,
          english: selectedDoc.english,
          analysis: selectedDoc.analysis
        })
      })
      .then(res => {
        if (!res.ok) throw new Error("Export failed");
        return res.blob();
      })
      .then(blob => {
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${selectedDoc.id || 'export'}.${format}`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
      })
      .catch(err => {
        console.error(err);
        localExport(format);
      });
    } else {
      localExport(format);
    }
  };

  const localExport = (format) => {
    let content = "";
    let mime = "text/plain";
    if (format === 'json') {
      content = JSON.stringify(selectedDoc, null, 2);
      mime = "application/json";
    } else {
      content = `MODILIPI AI DOSSIER REPORT\nTITLE: ${selectedDoc.title}\n\n1. OCR:\n${selectedDoc.raw_ocr}\n\n2. MARATHI:\n${selectedDoc.marathi}\n\n3. ENGLISH:\n${selectedDoc.english}\n\n4. HISTORICAL ANALYSIS:\n${selectedDoc.analysis}\n`;
    }

    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${selectedDoc.id || 'export'}.${format === 'json' ? 'json' : 'txt'}`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh', backgroundColor: 'transparent' }}>
      <FloatingModiBackground />
      
      {/* RENDER HEAD FLOATING NAV FOR NON-WORKSPACE PAGES */}
      {route !== 'document' && (
        <div className="nav-wrapper">
          <nav className="floating-nav">
            <a href="#/" className="nav-brand" onClick={(e) => { e.preventDefault(); navigateTo('#/'); setActiveSection(''); }}>
              <Sparkles size={18} color="var(--primary)" fill="var(--accent)" style={{ strokeWidth: 1.5 }} />
              ModiLipi AI
            </a>
            
            <ul className="nav-links">
              <li><a href="#/" className={`nav-link ${route === 'landing' && activeSection === 'features' ? 'active' : ''}`} onClick={(e) => { e.preventDefault(); handleScrollTo('features'); }}>Features</a></li>
              <li><a href="#/" className={`nav-link ${route === 'landing' && activeSection === 'timeline' ? 'active' : ''}`} onClick={(e) => { e.preventDefault(); handleScrollTo('timeline'); }}>How It Works</a></li>
              <li><a href="#/" className={`nav-link ${route === 'landing' && activeSection === 'pricing' ? 'active' : ''}`} onClick={(e) => { e.preventDefault(); handleScrollTo('pricing'); }}>Pricing</a></li>
              <li><a href="#/dashboard" className={`nav-link ${route === 'dashboard' ? 'active' : ''}`} onClick={() => navigateTo('#/dashboard')}>Dashboard</a></li>
            </ul>

            <div className="nav-actions">
              <button className="btn btn-ghost">Sign In</button>
              <button className="btn btn-primary btn-accent" style={{ color: 'var(--primary)' }} onClick={() => navigateTo('#/upload')}>
                Upload Document
              </button>
            </div>
          </nav>
        </div>
      )}

      {/* OVERLAY PROCESSING TIMELINE */}
      {isProcessing && (
        <div className="settings-overlay">
          <div className="upload-card" style={{ maxWidth: '500px' }}>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '24px', textAlign: 'center' }}>
              <div className="spinner-luxury" style={{ borderTopColor: 'var(--primary)', width: '32px', height: '32px' }}></div>
              <div>
                <h3 style={{ fontSize: '18px', marginBottom: '4px' }}>AI Ingestion Active</h3>
                <p style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Progress: {processingProgress}%</p>
              </div>

              {/* Progress states timeline */}
              <div className="progress-timeline">
                <div className={`progress-step ${activeProgressStep === 'uploading' ? 'active' : 'completed'}`}>
                  <div className="progress-dot"></div>
                  <span className="progress-text">Upload</span>
                </div>
                <div className={`progress-step ${activeProgressStep === 'processing' ? 'active' : activeProgressStep !== 'uploading' ? 'completed' : ''}`}>
                  <div className="progress-dot"></div>
                  <span className="progress-text">Process</span>
                </div>
                <div className={`progress-step ${activeProgressStep === 'ocr' ? 'active' : (activeProgressStep === 'transliterating' || activeProgressStep === 'translating') ? 'completed' : ''}`}>
                  <div className="progress-dot"></div>
                  <span className="progress-text">OCR</span>
                </div>
                <div className={`progress-step ${activeProgressStep === 'transliterating' ? 'active' : activeProgressStep === 'translating' ? 'completed' : ''}`}>
                  <div className="progress-dot"></div>
                  <span className="progress-text">Translit</span>
                </div>
                <div className={`progress-step ${activeProgressStep === 'translating' ? 'active' : ''}`}>
                  <div className="progress-dot"></div>
                  <span className="progress-text">Translate</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SYSTEM SETTINGS MODAL */}
      {showSettings && (
        <div className="settings-overlay">
          <div className="settings-card">
            <div className="settings-hdr">
              <span className="settings-title">Configuration Credentials</span>
              <button className="control-btn" onClick={() => setShowSettings(false)}><X size={16} /></button>
            </div>
            <div className="settings-body">
              <div className="settings-group">
                <label className="settings-lbl">Gemini API Key</label>
                <input 
                  type="password"
                  placeholder="Enter sk-... Key"
                  className="settings-input"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                />
                <span style={{ fontSize: '10px', color: 'var(--text-muted)' }}>Stored locally in browser context.</span>
              </div>
              <div className="settings-group">
                <label className="settings-lbl">Generative model</label>
                <select 
                  className="settings-input"
                  value={selectedModel}
                  onChange={(e) => setSelectedModel(e.target.value)}
                >
                  <option value="gemini-1.5-flash">Gemini 1.5 Flash (Fast)</option>
                  <option value="gemini-1.5-pro">Gemini 1.5 Pro (Scholarly)</option>
                </select>
              </div>
              
              <div style={{ display: 'flex', gap: '8px', padding: '12px', borderRadius: '6px', backgroundColor: 'rgba(34, 13, 80, 0.03)', border: '1px solid var(--border)', color: 'var(--primary)', fontSize: '11px', alignItems: 'center' }}>
                <div className={`status-dot ${apiStatus.online ? 'online' : ''}`} style={{ backgroundColor: apiStatus.online ? 'var(--success)' : '#9CA3AF', width: '6px', height: '6px', borderRadius: '50%' }}></div>
                <span>Server API Status: {apiStatus.online ? "Connected" : "Offline / Demo Fallback Mode"}</span>
              </div>

              <button className="btn btn-primary" onClick={() => setShowSettings(false)} style={{ alignSelf: 'flex-end', padding: '8px 20px' }}>
                Save Settings
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PAGES ROUTE ROUTER SWITCH */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>

        {/* 1. LANDING PAGE VIEW */}
        {route === 'landing' && (
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
            <div className="hero-container">
              <div className="hero-left">
                <span className="hero-eyebrow">AI-Powered Historical Archive</span>
                <h1 className="hero-headline">Unlock Centuries of Marathi History</h1>
                <p className="hero-subtext">
                  Upload Modi Script manuscripts and instantly convert them into searchable Marathi and English using AI.
                </p>
                <div className="hero-actions">
                  <button className="btn btn-primary btn-accent" style={{ padding: '12px 24px', fontSize: '14px', color: 'var(--primary)' }} onClick={() => navigateTo('#/upload')}>
                    Upload Document <ArrowRight size={14} />
                  </button>
                  <button className="btn btn-ghost btn-outline" style={{ padding: '12px 24px', fontSize: '14px', borderRadius: '9999px' }} onClick={() => navigateTo('#/dashboard')}>
                    Access Archives
                  </button>
                </div>
              </div>

              {/* Hero Workspace Mockup (REAL UI, NOT DECORATIVE ART) */}
              <div className="hero-right">
                <div className="mockup-card">
                  <div className="mockup-toolbar">
                    <div className="mockup-window-controls">
                      <div className="mockup-dot red"></div>
                      <div className="mockup-dot yellow"></div>
                      <div className="mockup-dot green"></div>
                    </div>
                    <span style={{ fontSize: '10px', color: 'rgba(255,255,255,0.4)', fontWeight: '600', letterSpacing: '0.5px' }}>
                      WORKSPACE PREVIEW
                    </span>
                    <div style={{ width: '36px' }}></div>
                  </div>

                  <div className="mockup-body">
                    {/* Left half: dropzone placeholder */}
                    <div className="mockup-left">
                      <div className="mockup-dropzone">
                        <Upload size={20} color="rgba(255,255,255,0.3)" />
                        <span>Drop manuscript here</span>
                      </div>
                    </div>
                    {/* Right half: tabs empty state */}
                    <div className="mockup-right">
                      <div className="mockup-tabs">
                        <div className="mockup-tab active">OCR</div>
                        <div className="mockup-tab">Marathi</div>
                        <div className="mockup-tab">English</div>
                        <div className="mockup-tab">Analysis</div>
                      </div>
                      <div className="mockup-tab-content">
                        <span>Awaiting OCR Processing</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Stats bar */}
            <div className="stats-bar">
              <div className="stat-item">
                <span className="stat-val">50K+</span>
                <span className="stat-lbl">Documents</span>
              </div>
              <div className="stat-item">
                <span className="stat-val">95%</span>
                <span className="stat-lbl">Accuracy</span>
              </div>
              <div className="stat-item">
                <span className="stat-val">100+</span>
                <span className="stat-lbl">Universities</span>
              </div>
              <div className="stat-item">
                <span className="stat-val">3</span>
                <span className="stat-lbl">Languages</span>
              </div>
            </div>

            {/* Features section (3-col grid) */}
            <div className="section-header" id="features">
              <span className="badge" style={{ backgroundColor: 'rgba(34, 13, 80, 0.04)', color: 'var(--primary)' }}>SYSTEM CAPABILITIES</span>
              <h2 className="section-title">Core Processing Engines</h2>
              <p className="section-sub">Engineered to restore, parse, and analyze medieval administrative manuscripts.</p>
            </div>

            <div className="features-grid">
              <div className="feature-card">
                <div className="feature-icon"><FileText size={18} /></div>
                <h3 className="feature-title">Modi OCR</h3>
                <p className="feature-desc">Extract complex handwritten Modi Script lines with advanced visual binarization correction.</p>
              </div>
              <div className="feature-card">
                <div className="feature-icon"><Layers size={18} /></div>
                <h3 className="feature-title">Devanagari</h3>
                <p className="feature-desc">Instant phonetic transliteration mapping ancient characters directly to modern Devanagari strings.</p>
              </div>
              <div className="feature-card">
                <div className="feature-icon"><Globe size={18} /></div>
                <h3 className="feature-title">English</h3>
                <p className="feature-desc">Scholarly translations preserving historical vocabulary (such as Ryot, Hon, Subha, etc.).</p>
              </div>
              <div className="feature-card">
                <div className="feature-icon"><BookOpen size={18} /></div>
                <h3 className="feature-title">Analysis</h3>
                <p className="feature-desc">Identify historical rulers, scribes, dates, and administrative contexts using specialized context engines.</p>
              </div>
              <div className="feature-card">
                <div className="feature-icon"><Search size={18} /></div>
                <h3 className="feature-title">Archive Search</h3>
                <p className="feature-desc">Search indexed database records by keywords, locations, or associated rulers.</p>
              </div>
              <div className="feature-card">
                <div className="feature-icon"><Download size={18} /></div>
                <h3 className="feature-title">Export</h3>
                <p className="feature-desc">Download complete document dossiers in print-ready PDF, Microsoft Word DOCX, or raw JSON.</p>
              </div>
            </div>

            {/* How It Works (numbered steps, horizontal flow) */}
            <div className="section-header" id="timeline">
              <span className="badge" style={{ backgroundColor: 'rgba(34, 13, 80, 0.04)', color: 'var(--primary)' }}>INGESTION WORKFLOW</span>
              <h2 className="section-title">Processing Timeline</h2>
              <p className="section-sub">Step-by-step metadata extraction pipeline.</p>
            </div>

            <div className="how-it-works-timeline">
              <div className="timeline-step">
                <div className="timeline-dot">1</div>
                <span className="timeline-title">Upload</span>
              </div>
              <div className="timeline-step">
                <div className="timeline-dot">2</div>
                <span className="timeline-title">OCR</span>
              </div>
              <div className="timeline-step">
                <div className="timeline-dot">3</div>
                <span className="timeline-title">Transliterate</span>
              </div>
              <div className="timeline-step">
                <div className="timeline-dot">4</div>
                <span className="timeline-title">Translate</span>
              </div>
              <div className="timeline-step">
                <div className="timeline-dot">5</div>
                <span className="timeline-title">Analyze</span>
              </div>
              <div className="timeline-step">
                <div className="timeline-dot">6</div>
                <span className="timeline-title">Export</span>
              </div>
            </div>

            {/* Pricing Section */}
            <div className="section-header" id="pricing">
              <span className="badge" style={{ backgroundColor: 'rgba(34, 13, 80, 0.04)', color: 'var(--primary)' }}>MEMBERSHIP PLANS</span>
              <h2 className="section-title">Transparent Scholar Pricing</h2>
              <p className="section-sub">Flexible subscriptions designed for individual researchers and academic institutions.</p>
            </div>

            <div className="pricing-grid">
              <div className="pricing-card">
                <div className="pricing-hdr">
                  <span className="pricing-tier">Researcher</span>
                  <div className="pricing-price">
                    <span className="price-currency">$</span>
                    <span className="price-value">0</span>
                    <span className="price-period">/month</span>
                  </div>
                </div>
                <ul className="pricing-features">
                  <li>Up to 5 uploads per month</li>
                  <li>Standard Modi OCR parsing</li>
                  <li>Basic Marathi Transliterator</li>
                  <li>Community Support</li>
                </ul>
                <button className="btn btn-outline" onClick={() => navigateTo('#/upload')} style={{ width: '100%', marginTop: '12px' }}>Get Started</button>
              </div>

              <div className="pricing-card active">
                <div className="pricing-badge-popular">MOST POPULAR</div>
                <div className="pricing-hdr">
                  <span className="pricing-tier">Scholar Pro</span>
                  <div className="pricing-price">
                    <span className="price-currency">$</span>
                    <span className="price-value">29</span>
                    <span className="price-period">/month</span>
                  </div>
                </div>
                <ul className="pricing-features">
                  <li>Unlimited manuscript uploads</li>
                  <li>Advanced Gemini Pro OCR engine</li>
                  <li>Phonetic Devanagari translation</li>
                  <li>Contextual historical analysis</li>
                  <li>PDF, Word & JSON exports</li>
                  <li>Priority Email Support</li>
                </ul>
                <button className="btn btn-primary" onClick={() => navigateTo('#/upload')} style={{ width: '100%', marginTop: '12px' }}>Upgrade to Pro</button>
              </div>

              <div className="pricing-card">
                <div className="pricing-hdr">
                  <span className="pricing-tier">Institution</span>
                  <div className="pricing-price">
                    <span className="price-value">Custom</span>
                  </div>
                </div>
                <ul className="pricing-features">
                  <li>All Scholar Pro capabilities</li>
                  <li>Multi-user seat licensing</li>
                  <li>API access for batch analysis</li>
                  <li>Custom trained models</li>
                  <li>Dedicated scholar coordinator</li>
                  <li>SLA uptime guarantee</li>
                </ul>
                <button className="btn btn-outline" onClick={() => navigateTo('#/upload')} style={{ width: '100%', marginTop: '12px' }}>Contact Sales</button>
              </div>
            </div>
            
            {/* Minimal footer */}
            <footer className="minimal-footer">
              <div className="footer-content">
                <span className="footer-brand">ModiLipi AI</span>
                <span className="footer-copy">© 2026 ModiLipi AI SaaS Inc. Archival Ingest Platform.</span>
              </div>
            </footer>
          </div>
        )}

        {/* 2. UPLOAD PAGE VIEW */}
        {route === 'upload' && (
          <div className="upload-container">
            <div className="section-header" style={{ margin: 0 }}>
              <span className="badge">Ingest Manuscript</span>
              <h2 className="section-title">Upload Manuscript</h2>
              <p className="section-sub">Select a scanned file to run the AI transcription and translation pipeline.</p>
            </div>

            <div className="upload-card">
              <div className="upload-zone" onClick={triggerFileInput}>
                <Upload size={32} color="var(--primary)" style={{ opacity: 0.8 }} />
                <div className="upload-title">Select manuscript document</div>
                <span className="upload-sub">Supports scanned JPG, PNG, PDF, TIFF</span>
                <span className="upload-sub" style={{ fontSize: '11px', marginTop: '-4px' }}>Max size: 50MB</span>
                <input 
                  type="file" 
                  ref={fileInputRef} 
                  onChange={handleFileChange} 
                  style={{ display: 'none' }} 
                  accept="image/*,application/pdf"
                />
              </div>

              {uploadError && (
                <div style={{ display: 'flex', gap: '8px', padding: '16px', borderRadius: '8px', backgroundColor: '#FEF2F2', border: '1px solid #FCA5A5', color: '#B91C1C', fontSize: '13px', marginTop: '24px' }}>
                  <ShieldAlert size={16} />
                  <span>{uploadError}</span>
                </div>
              )}
            </div>

            <button className="btn btn-outline" onClick={() => navigateTo('#/dashboard')} style={{ padding: '10px 24px', borderRadius: '9999px' }}>
              ← Return to Dashboard
            </button>
          </div>
        )}

        {/* 3. DASHBOARD PAGE VIEW */}
        {route === 'dashboard' && (
          <div style={{ maxWidth: '1100px', margin: '40px auto 100px auto', padding: '0 24px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '32px' }}>
              <div>
                <span className="badge" style={{ backgroundColor: 'rgba(34, 13, 80, 0.04)', color: 'var(--primary)' }}>Index catalog</span>
                <h2 className="section-title" style={{ textAlign: 'left', marginTop: '4px', fontSize: '32px' }}>Historical Ledgers</h2>
              </div>
              
              <div style={{ display: 'flex', gap: '12px' }}>
                <button className="btn btn-outline" style={{ borderRadius: '9999px', padding: '8px 18px' }} onClick={() => setShowSettings(true)}>
                  <Settings size={14} /> Credentials
                </button>
                <button className="btn btn-primary" style={{ borderRadius: '9999px', padding: '8px 18px' }} onClick={() => navigateTo('#/upload')}>
                  <Upload size={14} /> Ingest File
                </button>
              </div>
            </div>

            {documents.length === 0 ? (
              <div className="dashboard-empty">
                <Database size={40} color="var(--text-muted)" style={{ strokeWidth: 1.2 }} />
                <h3 className="dashboard-empty-title">Your Archives are Empty</h3>
                <p className="dashboard-empty-desc">
                  There are no processed manuscripts cataloged. Ingest a scanned manuscript page to trigger binarization and OCR.
                </p>
                <button className="btn btn-primary" style={{ borderRadius: '9999px', padding: '10px 24px' }} onClick={() => navigateTo('#/upload')}>
                  Upload First Manuscript
                </button>
              </div>
            ) : (
              <div className="dashboard-grid">
                {documents.map(doc => (
                  <div 
                    key={doc.id}
                    className="dash-card"
                    onClick={() => navigateTo(`#/document/${doc.id}`)}
                  >
                    <span className="dash-card-title">{doc.title}</span>
                    <div className="dash-card-meta">
                      <span>Accuracy: {doc.confidence}%</span>
                      <span>{doc.metadata?.date || 'Unknown Date'}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* 4. WORKSPACE PAGE VIEW */}
        {route === 'document' && (
          <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, zIndex: 1000, display: 'flex', flexDirection: 'column' }}>
            <div className="workspace-container">
              
              {/* TOP BAR */}
              <header className="workspace-topbar">
                <div className="workspace-left-sect">
                  <a href="#/" className="workspace-logo" onClick={(e) => { e.preventDefault(); navigateTo('#/'); }}>
                    ModiLipi AI
                  </a>
                  <div className="workspace-breadcrumbs">
                    <a href="#/" className="nav-link-breadcrumb" onClick={(e) => { e.preventDefault(); navigateTo('#/'); }}>Home</a>
                    <span className="breadcrumb-separator">&gt;</span>
                    <a href="#/dashboard" className="nav-link-breadcrumb" onClick={(e) => { e.preventDefault(); navigateTo('#/dashboard'); }}>Documents</a>
                    <span className="breadcrumb-separator">&gt;</span>
                    <span className="breadcrumb-current" title={selectedDoc ? selectedDoc.title : 'Empty Document'}>
                      {selectedDoc ? selectedDoc.title : 'Empty Document'}
                    </span>
                  </div>
                </div>

                {/* Centered Topbar Tabs */}
                <div className="workspace-tabs-container">
                  <button 
                    className={`workspace-tab-btn ${docTab === 'ocr' ? 'active' : ''}`}
                    onClick={() => setDocTab('ocr')}
                  >
                    OCR
                  </button>
                  <button 
                    className={`workspace-tab-btn ${docTab === 'marathi' ? 'active' : ''}`}
                    onClick={() => setDocTab('marathi')}
                  >
                    Marathi
                  </button>
                  <button 
                    className={`workspace-tab-btn ${docTab === 'english' ? 'active' : ''}`}
                    onClick={() => setDocTab('english')}
                  >
                    English
                  </button>
                  <button 
                    className={`workspace-tab-btn ${docTab === 'analysis' ? 'active' : ''}`}
                    onClick={() => setDocTab('analysis')}
                  >
                    Analysis
                  </button>
                </div>

                {/* Right side controls */}
                <div className="workspace-right-sect">
                  <button className="btn btn-outline" style={{ borderRadius: '9999px', padding: '6px 14px', fontSize: '12px', gap: '4px' }} onClick={() => navigateTo('#/upload')}>
                    <Upload size={13} /> Ingest New
                  </button>
                  {selectedDoc && (
                    <div style={{ position: 'relative' }}>
                      <button className="btn btn-outline" style={{ borderRadius: '9999px', padding: '6px 14px', fontSize: '12px', gap: '4px' }} onClick={() => handleExport('txt')}>
                        <FileDown size={13} /> Export Report
                      </button>
                    </div>
                  )}
                  <button className="control-btn" onClick={() => setShowSettings(true)} title="Credentials Config">
                    <Settings size={16} />
                  </button>
                  <button className="btn btn-primary" style={{ padding: '6px 14px', fontSize: '12px', borderRadius: '9999px' }} onClick={() => navigateTo('#/dashboard')}>
                    ← Dashboard
                  </button>
                </div>
              </header>

              {/* 50/50 WORKSPACE LAYOUT */}
              <div className="workspace-main">
                
                {/* Left Panel: Manuscript Image Viewer */}
                <div className="workspace-left-panel">
                  {selectedDoc ? (
                    <>
                      <div 
                        className="workspace-left-viewport"
                        onMouseDown={handleMouseDown}
                        onMouseMove={handleMouseMove}
                        onMouseUp={handleMouseUp}
                        onMouseLeave={handleMouseUp}
                      >
                        <div 
                          className="manuscript-img-container"
                          style={{
                            transform: `translate(${panOffset.x}px, ${panOffset.y}px) scale(${zoomScale})`
                          }}
                        >
                          <img 
                            src={selectedDoc.filename.startsWith('blob:') || selectedDoc.filename.startsWith('data:') || selectedDoc.filename.startsWith('http:') || selectedDoc.filename.startsWith('https:') ? selectedDoc.filename : (selectedDoc.filename.startsWith('/') ? selectedDoc.filename : `/${selectedDoc.filename}`)} 
                            alt={selectedDoc.title}
                            onDragStart={(e) => e.preventDefault()}
                          />
                        </div>
                      </div>
                      
                      {/* Floating zoom controls */}
                      <div className="workspace-floating-controls">
                        <button className="control-btn" onClick={handleZoomOut} style={{ padding: '4px' }}><ZoomOut size={14} /></button>
                        <span style={{ fontSize: '11px', fontWeight: '600', minWidth: '32px', textAlign: 'center' }}>{Math.round(zoomScale * 100)}%</span>
                        <button className="control-btn" onClick={handleZoomIn} style={{ padding: '4px' }}><ZoomIn size={14} /></button>
                        <div className="control-divider"></div>
                        <button className="control-btn" onClick={handleResetZoom} style={{ padding: '4px' }}><RotateCcw size={14} /></button>
                      </div>
                    </>
                  ) : (
                    // Large dashed upload zone empty state
                    <div className="workspace-left-viewport" style={{ padding: '40px' }}>
                      <div className="upload-zone" onClick={() => navigateTo('#/upload')} style={{ width: '100%', height: '100%', backgroundColor: 'transparent' }}>
                        <Upload size={32} color="var(--primary)" style={{ opacity: 0.5 }} />
                        <div className="upload-title">Drop your Modi Script manuscript here</div>
                        <span className="upload-sub">Awaiting document upload redirection</span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Right Panel: Tab Content Area */}
                <div className="workspace-right-panel">
                  {!selectedDoc ? (
                    // Empty states before upload selection
                    <div className="workspace-empty-pane">
                      <Database size={32} color="var(--text-muted)" style={{ strokeWidth: 1.2 }} />
                      <h3 className="workspace-empty-title">Awaiting Document Selection</h3>
                      <p style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
                        Select a record in the archives index dashboard or drop a manuscript page file in the upload zone.
                      </p>
                    </div>
                  ) : (
                    // Tab content selectors
                    <>
                      {docTab === 'ocr' && (
                        selectedDoc.raw_ocr ? (
                          <textarea 
                            className="workspace-textarea-scholarly"
                            style={{ letterSpacing: '1px', fontSize: '18px', fontFamily: 'monospace' }}
                            value={selectedDoc.raw_ocr}
                            onChange={(e) => handleFieldChange('raw_ocr', e.target.value)}
                          />
                        ) : (
                          <div className="workspace-empty-pane">
                            <h3 className="workspace-empty-title">Awaiting OCR Processing</h3>
                            <p style={{ fontSize: '13px', color: 'var(--text-muted)' }}>Ensure your API Key is configured and upload process completed.</p>
                          </div>
                        )
                      )}

                      {docTab === 'marathi' && (
                        selectedDoc.raw_ocr ? (
                          <textarea 
                            className="workspace-textarea-scholarly devanagari"
                            value={selectedDoc.marathi}
                            onChange={(e) => handleFieldChange('marathi', e.target.value)}
                          />
                        ) : (
                          <div className="workspace-empty-pane">
                            <h3 className="workspace-empty-title">OCR required first</h3>
                            <p style={{ fontSize: '13px', color: 'var(--text-muted)' }}>Transliteration results will show up once character shapes are isolated.</p>
                          </div>
                        )
                      )}

                      {docTab === 'english' && (
                        selectedDoc.marathi ? (
                          <textarea 
                            className="workspace-textarea-scholarly"
                            value={selectedDoc.english}
                            onChange={(e) => handleFieldChange('english', e.target.value)}
                          />
                        ) : (
                          <div className="workspace-empty-pane">
                            <h3 className="workspace-empty-title">Transliteration required first</h3>
                            <p style={{ fontSize: '13px', color: 'var(--text-muted)' }}>Translation reports will compile after Devanagari lines are generated.</p>
                          </div>
                        )
                      )}

                      {docTab === 'analysis' && (
                        selectedDoc.english ? (
                          <div style={{ display: 'flex', flexTarget: 'column', flexDirection: 'column', gap: '20px', height: '100%' }}>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                              <div style={{ background: 'var(--bg)', padding: '16px', borderRadius: '8px', fontSize: '12px' }}>
                                <span style={{ fontSize: '10px', fontWeight: '700', textTransform: 'uppercase', color: 'var(--text-muted)' }}>Metadata & Scribe</span>
                                <div style={{ marginTop: '8px' }}>
                                  <div><strong>Estimated Date:</strong> {selectedDoc.metadata?.date}</div>
                                  <div><strong>Scribe Chitnis:</strong> {selectedDoc.metadata?.scribe}</div>
                                </div>
                              </div>
                              <div style={{ background: 'var(--bg)', padding: '16px', borderRadius: '8px', fontSize: '12px' }}>
                                <span style={{ fontSize: '10px', fontWeight: '700', textTransform: 'uppercase', color: 'var(--text-muted)' }}>Associated Ruler</span>
                                <div style={{ marginTop: '8px' }}>
                                  <div><strong>Historical Ruler:</strong> {selectedDoc.metadata?.ruler}</div>
                                  <div><strong>Record Type:</strong> {selectedDoc.metadata?.type}</div>
                                </div>
                              </div>
                            </div>
                            
                            <textarea 
                              className="workspace-textarea-scholarly"
                              style={{ border: '1px solid var(--border)', padding: '16px', borderRadius: '8px', minHeight: '160px' }}
                              value={selectedDoc.analysis}
                              onChange={(e) => handleFieldChange('analysis', e.target.value)}
                            />

                            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', borderTop: '1px solid var(--border)', paddingTop: '16px' }}>
                              <span style={{ fontSize: '11px', fontWeight: '700', textTransform: 'uppercase', color: 'var(--text-muted)' }}>Isolated Named Entities</span>
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                <div>
                                  <span style={{ fontSize: '10px', color: 'var(--text-muted)', fontWeight: '600' }}>People</span>
                                  <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: '4px' }}>
                                    {selectedDoc.entities?.names.map((n, i) => <span key={i} style={{ fontSize: '11px', background: 'rgba(34,0,80,0.04)', color: 'var(--primary)', padding: '2px 8px', borderRadius: '4px' }}>{n}</span>)}
                                  </div>
                                </div>
                                <div>
                                  <span style={{ fontSize: '10px', color: 'var(--text-muted)', fontWeight: '600' }}>Geographies</span>
                                  <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: '4px' }}>
                                    {selectedDoc.entities?.locations.map((l, i) => <span key={i} style={{ fontSize: '11px', background: 'rgba(74,23,104,0.04)', color: 'var(--secondary)', padding: '2px 8px', borderRadius: '4px' }}>{l}</span>)}
                                  </div>
                                </div>
                              </div>
                            </div>
                          </div>
                        ) : (
                          <div className="workspace-empty-pane">
                            <h3 className="workspace-empty-title">Translation required first</h3>
                            <p style={{ fontSize: '13px', color: 'var(--text-muted)' }}>Historical context summaries will be generated after English translating finishes.</p>
                          </div>
                        )
                      )}
                    </>
                  )}
                </div>

              </div>
            </div>
          </div>
        )}

      </div>

    </div>
  );
}

export default App;
