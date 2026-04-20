/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { 
  Camera, 
  Sparkles, 
  ShoppingBag, 
  Users, 
  Download, 
  MessageSquare, 
  Menu, 
  Search, 
  Globe, 
  User as UserIcon,
  CheckCircle2,
  Crown,
  ChevronRight,
  Share2,
  Image as ImageIcon,
  ArrowLeft,
  X,
  Send,
  Loader2,
  Lock,
  LayoutDashboard,
  Ghost,
  CameraOff,
  Star,
  Shirt as TopIcon,
  ShoppingBag as AccessoryIcon,
  Footprints as FootwearIcon,
  Diamond as JewelIcon,
  Palette as BrushIcon
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from './lib/utils';
import { analyzeColor, getAssistantResponse } from './lib/gemini';
import { User, USER_LEVELS, Post, AnalysisResult } from './types';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import Markdown from 'react-markdown';
import confetti from 'canvas-confetti';
import { auth, db, loginWithGoogle } from './lib/firebase';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { doc, getDoc, setDoc, onSnapshot, collection, query, orderBy, getDocs, updateDoc, increment } from 'firebase/firestore';
import { AppConfig, subscribeToConfig } from './services/configService';
import AdminPanel from './components/AdminPanel';

// --- Mock Data ---
const MOCK_POSTS: Post[] = [
  {
    id: '1',
    user: 'Chiara R.',
    avatar: 'https://picsum.photos/seed/chiara/100/100',
    content: "Finalmente ho scoperto di essere un'Estate Soft! I consigli di Chromo Therapy per il makeup mi hanno cambiato la vita.",
    image: 'https://picsum.photos/seed/palette1/600/400',
    likes: 124,
    comments: 12,
    tags: ['#EstateSoft', '#BeautyTips'],
    createdAt: '2 ore fa'
  },
  {
    id: '2',
    user: 'Marco V.',
    avatar: 'https://picsum.photos/seed/marco/100/100',
    content: "Consiglio per l'Inverno Profondo: i gioielli in argento satinato sono pazzeschi.",
    likes: 45,
    comments: 3,
    tags: ['#InvernoProfondo', '#Jewelry'],
    createdAt: '5 ore fa'
  }
];

const CONSULTATION_TYPES = [
  { id: 'makeup', label: 'Makeup', icon: '💄' },
  { id: 'vestiti', label: 'Vestiti', icon: '👗' },
  { id: 'gioielli', label: 'Gioielli', icon: '💍' },
  { id: 'capelli', label: 'Capelli', icon: '💇‍♀️' },
  { id: 'colori', label: 'Colori', icon: '🎨' },
  { id: 'completa', label: 'Consulenza Completa', icon: '✨', premium: true },
];

const PACKAGES = [
  { 
    id: 'free', 
    name: 'Base', 
    price: '0€', 
    features: ['1 Analisi gratuita', 'Palette base', 'Community access'],
    color: 'bg-gray-50'
  },
  { 
    id: 'premium', 
    name: 'Premium', 
    price: '18,99€', 
    monthlyPrice: '3,99€',
    features: ['Analisi illimitate', 'Consulente AI 24/7 sempre presente', 'Shopping personalizzato', 'Export PDF/JPEG High Quality'],
    color: 'bg-rose-50',
    highlight: true,
    note: 'Poi 3,99€/mese per il consulente virtuale'
  }
];

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [appConfig, setAppConfig] = useState<AppConfig>({
    heroTitle: 'Scopri la tua vera stagione, torna a risplendere!',
    heroSubtitle: '',
    heroDescription: 'Scopri la tua stagione ideale con l\'intelligenza artificiale di Chromo Therapy. Vivi un\'esperienza sartoriale digitale ispirata all\'eleganza senza tempo',
    heroImage: 'https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&q=80&w=1920',
    premiumPrice: '18,99€',
    contactEmail: 'hello@chromotherapy.ai',
    packages: [
      { id: 'free', name: 'Base', price: '0€', features: ['1 Analisi gratuita', 'Palette base', 'Community access'] },
      { id: 'premium', name: 'Premium', price: '18,99€', features: ['Analisi illimitate', 'Consulente AI 24/7 sempre presente', 'Shopping personalizzato', 'Export PDF/JPEG High Quality'] }
    ],
    testimonials: [
      { id: 't1', name: 'Chiara R.', role: 'Fashion Blogger', content: 'Incredibile come la palette giusta possa cambiare l\'umore del mattino!', avatar: 'https://i.pravatar.cc/150?u=chiara', rating: 5 },
      { id: 't2', name: 'Marco V.', role: 'Architect', content: 'Un servizio rapido, professionale e visivamente appagante.', avatar: 'https://i.pravatar.cc/150?u=marco', rating: 5 }
    ]
  });
  const [view, setView] = useState<'home' | 'analysis' | 'result' | 'community' | 'premium' | 'assistant' | 'admin'>('home');
  const [selectedTypes, setSelectedTypes] = useState<string[]>([]);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [analysisError, setAnalysisError] = useState<{ message: string, suggestions: string[] } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const categoriesRef = useRef<HTMLDivElement>(null);

  // --- Firebase Sync ---
  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, async (fbUser) => {
      console.log("Auth state changed:", fbUser?.uid);
      if (fbUser) {
        try {
          const userDocRef = doc(db, 'users', fbUser.uid);
          const userDoc = await getDoc(userDocRef);
          
          if (userDoc.exists()) {
            console.log("User document found");
            setUser({ uid: fbUser.uid, ...userDoc.data() } as User);
          } else {
            console.log("Creating new user document...");
            const newUser: User = {
              uid: fbUser.uid,
              displayName: fbUser.displayName || 'Utente',
              email: fbUser.email || '',
              level: USER_LEVELS.FREE,
              analysisCount: 0,
              savedAnalyses: [],
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString()
            };
            await setDoc(userDocRef, newUser);
            setUser(newUser);
            console.log("New user document created");
          }

          // Check Admin
          const adminDoc = await getDoc(doc(db, 'admins', fbUser.uid));
          setIsAdmin(adminDoc.exists() || fbUser.email === 'seag16@gmail.com');
        } catch (err: any) {
          console.error("Error in onAuthStateChanged Firestore operations:", err);
          // If it's a permission error, it might be due to missing admins collection or similar
          if (err.code === 'permission-denied') {
             // Fallback to minimal user info if DB fails but Auth succeeded
             setUser({
               uid: fbUser.uid,
               displayName: fbUser.displayName || 'Utente',
               email: fbUser.email || '',
               level: USER_LEVELS.FREE,
               analysisCount: 0,
               savedAnalyses: [],
               createdAt: new Date().toISOString(),
               updatedAt: new Date().toISOString()
             });
          }
        }
      } else {
        setUser(null);
        setIsAdmin(false);
      }
    });

    const unsubConfig = subscribeToConfig((cfg) => {
      setAppConfig(cfg);
    });

    // PWA Install Prompt
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    });

    return () => {
      unsubAuth();
      unsubConfig();
    };
  }, []);

  // --- Handlers ---
  const handleLogin = async () => {
    try {
      console.log("Starting Google Login...");
      const result = await loginWithGoogle();
      console.log("Login successful:", result.uid);
      setShowAuthModal(false);
    } catch (err: any) {
      console.error("Detailed Login Error:", err);
      if (err.code === 'auth/popup-blocked') {
        alert("Il popup è stato bloccato dal browser. Abilita i popup per questo sito.");
      } else if (err.code === 'auth/operation-not-allowed') {
        alert("Il login con Google non è abilitato nella console Firebase. Vai in Auth > Sign-in method.");
      } else {
        alert(`Errore durante il login: ${err.message}`);
      }
    }
  };

  const handleLogout = async () => {
    await signOut(auth);
    setUser(null);
    setView('home');
    setIsMenuOpen(false);
  };

  const installPWA = () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      deferredPrompt.userChoice.then((choiceResult: any) => {
        if (choiceResult.outcome === 'accepted') {
          console.log('App installata');
        }
        setDeferredPrompt(null);
      });
    }
  };

  const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && user) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setUser({ ...user, avatar: reader.result as string });
      };
      reader.readAsDataURL(file);
    }
  };

  const [freeAnalysesUsed, setFreeAnalysesUsed] = useState(0);

  const handleAnalysisStart = () => {
    if (selectedTypes.length === 0) {
      alert("Seleziona almeno una tipologia di consulenza per iniziare.");
      return;
    }

    const isPremiumSelection = selectedTypes.length > 1 || selectedTypes.includes('completa');

    // Forced registration or upgrade
    if (!user) {
      if (isPremiumSelection) {
        setShowUpgradeModal(true);
      } else {
        setShowAuthModal(true);
      }
      return;
    }

    if (isPremiumSelection && user.level !== USER_LEVELS.PREMIUM) {
      setShowUpgradeModal(true);
      return;
    }

    setView('analysis');
  };

  const processAnalysis = async (image: string) => {
    setIsAnalyzing(true);
    setAnalysisError(null);
    try {
      const data = await analyzeColor(image, selectedTypes);
      
      if (data.isValid === false) {
        setAnalysisError({
          message: data.retryMessage || "Non siamo riusciti ad analizzare la foto.",
          suggestions: data.suggestions || ["Assicurati che il volto sia ben visibile", "Usa luce naturale", "Evita ombre forti"]
        });
        setIsAnalyzing(false);
        return;
      }

      setResult(data);
      setCapturedImage(image);
      setView('result');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      
      confetti({
        particleCount: 150,
        spread: 70,
        origin: { y: 0.6 },
        colors: data.palette
      });

      // Save to Firestore
      if (user) {
        const analysisId = `analysis_${Date.now()}`;
        const analysisData = {
          userId: user.uid,
          season: data.season,
          result: data,
          createdAt: new Date().toISOString()
        };
        
        await setDoc(doc(db, 'analyses', analysisId), analysisData);
        
        // Update user count
        await updateDoc(doc(db, 'users', user.uid), {
          analysisCount: increment(1),
          updatedAt: new Date().toISOString()
        });
      }
    } catch (error) {
      console.error(error);
      alert("Errore durante l'analisi. Riprova.");
    } finally {
      setIsAnalyzing(false);
    }
  };

  const downloadPDF = () => {
    const doc = new jsPDF();
    doc.text(`Report Armocromia: ${result?.season}`, 10, 10);
    doc.text(`Sottotono: ${result?.subtone}`, 10, 20);
    doc.text(result?.description || '', 10, 30, { maxWidth: 180 });
    doc.save('chromia-report.pdf');
  };

  const downloadJPEG = async () => {
    const el = document.getElementById('report-summary');
    if (el) {
      const canvas = await html2canvas(el);
      const link = document.createElement('a');
      link.download = 'chromia-badge.jpg';
      link.href = canvas.toDataURL();
      link.click();
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      {/* Header - Airbnb Style */}
      <header className="sticky top-0 z-50 bg-white border-b border-gray-100 px-4 md:px-20 h-20 flex items-center justify-between">
        <div 
          className="flex items-center gap-2 cursor-pointer"
          onClick={() => setView('home')}
        >
          <div className="bg-accent-warm p-1.5 rounded-lg">
            <Sparkles className="text-white w-6 h-6" />
          </div>
          <span className="text-accent-warm font-serif font-bold text-2xl tracking-tighter hidden md:block">Chromo Therapy</span>
        </div>

        <nav className="hidden md:flex items-center gap-6">
          <button onClick={() => setView('home')} className={cn("text-text-light hover:text-text-dark font-medium", view === 'home' && "text-text-dark border-b-2 border-accent-warm pb-1")}>Home</button>
          <button onClick={() => setView('community')} className={cn("text-text-light hover:text-text-dark font-medium", view === 'community' && "text-text-dark border-b-2 border-accent-warm pb-1")}>Community</button>
          <button onClick={() => setView('premium')} className={cn("text-accent-warm hover:text-accent-warm/80 font-bold", view === 'premium' && "text-accent-warm underline underline-offset-4")}>Go Premium</button>
          {user?.level === USER_LEVELS.PREMIUM && (
             <button onClick={() => setView('assistant')} className="text-premium-gold hover:text-premium-gold/80 font-bold flex items-center gap-1">
               <Crown className="w-4 h-4" /> AI AIssistant
             </button>
          )}
        </nav>

        <div className="flex items-center gap-3">
          <button className="p-3 hover:bg-gray-100 rounded-full transition-colors hidden sm:block">
            <Globe className="w-5 h-5 text-gray-600" />
          </button>
          <div 
            className="flex items-center gap-3 p-2 border border-gray-200 rounded-full hover:shadow-md transition-shadow cursor-pointer relative"
            onClick={() => setIsMenuOpen(!isMenuOpen)}
          >
            <Menu className="w-4 h-4 ml-1" />
            <div className="w-8 h-8 bg-gray-500 rounded-full flex items-center justify-center text-white overflow-hidden pointer-events-none">
               {user ? (
                 user.avatar ? <img src={user.avatar} alt="avatar" className="w-full h-full object-cover" /> : <img src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${user.displayName}`} alt="avatar" />
               ) : (
                 <UserIcon className="w-5 h-5" />
               )}
            </div>
            
            {/* Dropdown */}
            <AnimatePresence>
              {isMenuOpen && (
                <motion.div 
                  initial={{ opacity: 0, scale: 0.95, y: 10 }}
                  animate={{ opacity: 1, scale: 1, y: 5 }}
                  exit={{ opacity: 0, scale: 0.95, y: 10 }}
                  className="absolute top-full right-0 mt-2 w-64 bg-white airbnb-shadow rounded-xl p-2 z-[60]"
                >
                  {!user ? (
                    <>
                      <button onClick={handleLogin} className="w-full text-left p-3 hover:bg-gray-50 rounded-lg font-medium">Log in</button>
                      <button onClick={handleLogin} className="w-full text-left p-3 hover:bg-gray-50 rounded-lg">Sign up</button>
                    </>
                  ) : (
                    <>
                      <div className="p-3 border-bottom border-border-soft">
                        <div className="flex items-center gap-3 mb-2">
                           <div className="w-10 h-10 bg-gray-200 rounded-full overflow-hidden flex-shrink-0">
                              {user.avatar ? <img src={user.avatar} alt="avatar" className="w-full h-full object-cover" /> : <img src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${user.displayName}`} alt="avatar" />}
                           </div>
                           <div className="overflow-hidden">
                              <p className="font-bold truncate">{user.displayName}</p>
                              <p className="text-[10px] text-text-light truncate">{user.email}</p>
                           </div>
                        </div>
                        <button 
                          onClick={() => fileInputRef.current?.click()}
                          className="w-full text-center py-1.5 border border-border-soft rounded-lg text-xs font-bold hover:bg-bg-base transition-colors"
                        >
                          Cambia Avatar
                        </button>
                        <input 
                           type="file" 
                           ref={fileInputRef} 
                           onChange={handleAvatarUpload} 
                           className="hidden" 
                           accept="image/*"
                         />
                        <span className="inline-block mt-3 px-2 py-0.5 bg-accent-warm/10 text-accent-warm text-[10px] rounded-full font-bold uppercase">
                          {user.level}
                        </span>
                      </div>
                      <button onClick={() => { setView('home'); setIsMenuOpen(false); }} className="w-full text-left p-3 hover:bg-bg-base rounded-lg">Mie Analisi</button>
                      <button onClick={handleLogout} className="w-full text-left p-3 hover:bg-bg-base rounded-lg text-accent-warm">Log out</button>
                    </>
                  )}
                  <div className="h-px bg-border-soft my-2" />
                  {isAdmin && (
                     <button onClick={() => { setView('admin'); setIsMenuOpen(false); }} className="w-full text-left p-3 hover:bg-bg-base rounded-lg font-bold text-accent-cool flex items-center gap-2">
                       <LayoutDashboard size={16} /> Backend Admin
                     </button>
                  )}
                  {deferredPrompt && (
                    <button onClick={() => { installPWA(); setIsMenuOpen(false); }} className="w-full text-left p-3 hover:bg-bg-base rounded-lg font-bold text-green-600 flex items-center gap-2">
                      <Download size={16} /> Scarica App (APK)
                    </button>
                  )}
                  <button onClick={() => setView('premium')} className="w-full text-left p-3 hover:bg-bg-base rounded-lg">Chromo Therapy Premium</button>
                  <button className="w-full text-left p-3 hover:bg-gray-50 rounded-lg">Centro Assistenza</button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 overflow-auto bg-white">
        <AnimatePresence mode="wait">
          {view === 'admin' ? (
            <div className="flex-1">
              <AdminPanel />
            </div>
          ) : view === 'home' && (
            <motion.div 
              key="home"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="px-4 md:px-20 py-10"
            >
              {/* Hero */}
              <div className="relative h-[650px] md:h-[850px] rounded-3xl overflow-hidden mb-12 group bg-bg-base">
                <img 
                  src={appConfig.heroImage} 
                  alt="Elegant Woman" 
                  className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                  referrerPolicy="no-referrer"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/30 to-transparent flex flex-col items-center justify-end text-center px-6 pb-20 pt-32">
                  <motion.h1 
                    initial={{ y: 20, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    transition={{ delay: 0.2 }}
                    className="text-white text-3xl md:text-5xl lg:text-6xl font-serif font-bold mb-6 tracking-tighter drop-shadow-2xl max-w-5xl"
                  >
                    {appConfig.heroTitle}
                  </motion.h1>
                  {appConfig.heroSubtitle && (
                    <motion.p 
                      initial={{ y: 20, opacity: 0 }}
                      animate={{ y: 0, opacity: 1 }}
                      transition={{ delay: 0.4 }}
                      className="text-white/90 text-2xl md:text-3xl font-bold mb-4 font-sans"
                    >
                      {appConfig.heroSubtitle}
                    </motion.p>
                  )}
                  <motion.p 
                    initial={{ y: 20, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    transition={{ delay: 0.6 }}
                    className="text-white/80 text-lg md:text-xl max-w-3xl mb-8 font-sans font-light"
                  >
                    {appConfig.heroDescription}
                  </motion.p>
                  <div className="flex flex-col sm:flex-row gap-4 mb-8">
                    <button 
                      onClick={() => categoriesRef.current?.scrollIntoView({ behavior: 'smooth' })}
                      className="bg-accent-warm text-white hover:bg-accent-warm/90 px-14 py-5 rounded-2xl font-bold text-lg airbnb-shadow-hover transition-all flex items-center justify-center gap-2 whitespace-nowrap active:scale-95"
                    >
                      Prova l'analisi gratis <ArrowLeft className="w-5 h-5 rotate-[270deg]" />
                    </button>
                    {user?.level !== USER_LEVELS.PREMIUM && (
                      <button 
                        onClick={() => setView('premium')}
                        className="bg-white/10 backdrop-blur-md text-white border border-white/20 hover:bg-white/20 px-14 py-5 rounded-2xl font-bold text-lg transition-all flex items-center justify-center gap-2 whitespace-nowrap"
                      >
                        Passa a Premium <Crown className="w-5 h-5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div ref={categoriesRef} className="mb-16 scroll-mt-24">
                <div className="text-center max-w-2xl mx-auto mb-12">
                  <h2 className="text-4xl font-serif font-bold mb-4 text-text-dark">Di cosa hai bisogno oggi?</h2>
                  <p className="text-text-light italic">Seleziona una o più opzioni per una consulenza su misura. (1 opzione base è gratuita)</p>
                </div>
                
                <div className="grid grid-cols-2 lg:grid-cols-3 gap-6 mb-12">
                  {CONSULTATION_TYPES.map((type) => {
                    const isSelected = selectedTypes.includes(type.id);
                    const isOverallPremium = selectedTypes.length > 1 || selectedTypes.includes('completa');
                    
                    return (
                      <button
                        key={type.id}
                        onClick={() => {
                          if (isSelected) {
                            setSelectedTypes(selectedTypes.filter(id => id !== type.id));
                          } else {
                            if (type.id === 'completa') {
                              setSelectedTypes(['completa']);
                            } else {
                              setSelectedTypes([...selectedTypes.filter(id => id !== 'completa'), type.id]);
                            }
                          }
                        }}
                        className={cn(
                          "relative group flex flex-col items-center justify-center p-8 rounded-[2rem] border-2 transition-all duration-300",
                          isSelected 
                            ? "bg-white border-accent-warm airbnb-shadow ring-4 ring-accent-warm/5" 
                            : "bg-bg-base border-transparent hover:border-border-soft hover:bg-white"
                        )}
                      >
                        {/* Badges */}
                        <AnimatePresence>
                          {isSelected && (
                            <motion.div 
                              initial={{ opacity: 0, scale: 0.5, y: -10 }}
                              animate={{ opacity: 1, scale: 1, y: 0 }}
                              className={cn(
                                "absolute -top-3 right-6 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest shadow-sm flex items-center gap-1 z-10",
                                isOverallPremium || type.premium 
                                  ? "bg-premium-gold text-white" 
                                  : "bg-accent-cool text-white"
                              )}
                            >
                              {(isOverallPremium || type.premium) ? (
                                <><Crown className="w-3 h-3" /> Premium</>
                              ) : (
                                "Free"
                              )}
                            </motion.div>
                          )}
                        </AnimatePresence>

                        <div className={cn(
                          "w-16 h-16 rounded-2xl mb-4 flex items-center justify-center text-3xl transition-transform group-hover:scale-110 shadow-sm border",
                          isSelected ? "bg-accent-warm/10 border-accent-warm/20" : "bg-white border-border-soft"
                        )}>
                          {type.icon}
                        </div>
                        <span className={cn(
                          "font-serif font-bold text-lg",
                          isSelected ? "text-accent-warm" : "text-text-dark"
                        )}>
                          {type.label}
                        </span>
                        
                        {type.premium && !isSelected && (
                           <div className="mt-2 flex items-center gap-1 text-[10px] font-bold text-premium-gold uppercase tracking-tighter">
                             <Crown className="w-3 h-3" /> Consigliata
                           </div>
                        )}
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-col items-center gap-6">
                   <button 
                     disabled={selectedTypes.length === 0}
                     onClick={handleAnalysisStart}
                     className={cn(
                       "group px-16 py-6 rounded-2xl font-bold text-xl transition-all flex items-center gap-4 shadow-xl active:scale-95",
                       selectedTypes.length > 0
                        ? "bg-text-dark text-white hover:bg-black"
                        : "bg-gray-100 text-gray-400 cursor-not-allowed"
                     )}
                   >
                     Prosegui con l'Analisi
                     <ChevronRight className="w-6 h-6 transition-transform group-hover:translate-x-1" />
                   </button>
                   
                   <p className="text-xs text-text-light flex items-center gap-2">
                     <Sparkles className="w-3 h-3 text-accent-warm" /> 
                     {selectedTypes.length > 1 || selectedTypes.includes('completa') 
                       ? "Hai sbloccato l'esperienza Premium" 
                       : "L'analisi base include una tipologia a scelta"}
                   </p>
                </div>
              </div>

              {/* Testimonials */}
              {appConfig.testimonials && appConfig.testimonials.length > 0 && (
                <div className="mb-20">
                  <div className="text-center max-w-2xl mx-auto mb-12">
                    <h2 className="text-4xl font-serif font-bold mb-4 text-text-dark">Feedback della Community</h2>
                    <p className="text-text-light italic">Chromo Therapy ha già aiutato migliaia di persone a trovare la propria luce.</p>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                    {appConfig.testimonials.map((t) => (
                      <motion.div 
                        key={t.id}
                        initial={{ opacity: 0, y: 20 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true }}
                        className="bg-white p-8 rounded-[2.5rem] airbnb-shadow border border-border-soft flex flex-col"
                      >
                        <div className="flex gap-1 mb-4">
                          {[...Array(t.rating)].map((_, i) => (
                            <Star key={i} size={14} className="text-yellow-400 fill-current" />
                          ))}
                        </div>
                        <p className="text-lg text-text-dark italic mb-8 flex-1 leading-relaxed">"{t.content}"</p>
                        <div className="flex items-center gap-4 pt-6 border-t border-border-soft">
                          <img src={t.avatar} alt={t.name} className="w-12 h-12 rounded-full border border-border-soft" />
                          <div>
                            <p className="font-bold text-text-dark">{t.name}</p>
                            <p className="text-[10px] uppercase font-bold tracking-widest text-text-light">{t.role}</p>
                          </div>
                        </div>
                      </motion.div>
                    ))}
                  </div>
                </div>
              )}

              {/* Inspiration Section */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-12 mb-20">
                 <div className="rounded-[3rem] overflow-hidden group relative h-[500px] border border-border-soft">
                    <img 
                      src="https://images.unsplash.com/photo-1544441893-675973e31985?auto=format&fit=crop&q=80&w=1000" 
                      alt="Closet" 
                      className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                      referrerPolicy="no-referrer"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent flex flex-col justify-end p-10">
                       <h3 className="text-white text-3xl font-serif font-bold mb-2">Guardaroba Armocromatico</h3>
                       <p className="text-white/80">Impara ad abbinare ogni accessorio per una coerenza cromatica perfetta.</p>
                    </div>
                 </div>
                 <div className="rounded-[3rem] overflow-hidden group relative h-[500px] border border-border-soft">
                    <img 
                      src="https://images.unsplash.com/photo-1512496015851-a90fb38ba796?auto=format&fit=crop&q=80&w=1000" 
                      alt="Cosmetics" 
                      className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                      referrerPolicy="no-referrer"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent flex flex-col justify-end p-10">
                       <h3 className="text-white text-3xl font-serif font-bold mb-2">Beauty & Makeup</h3>
                       <p className="text-white/80">Scegli le nuance che esaltano il tuo incarnato naturale senza sforzo.</p>
                    </div>
                 </div>
              </div>
            </motion.div>
          )}

          {view === 'analysis' && (
             <div className="fixed inset-0 z-50 bg-black flex flex-col">
                <button 
                  onClick={() => setView('home')}
                  className="absolute top-6 left-6 text-white p-3 hover:bg-white/10 rounded-full z-[60]"
                >
                  <ArrowLeft className="w-6 h-6" />
                </button>
                
                <CameraInterface 
                  onCapture={processAnalysis} 
                  isAnalyzing={isAnalyzing} 
                  error={analysisError}
                  onResetError={() => setAnalysisError(null)}
                />
             </div>
          )}

          {view === 'result' && result && (
             <motion.div 
               key="result"
               initial={{ opacity: 0 }}
               animate={{ opacity: 1 }}
               className="px-4 md:px-20 py-10 max-w-6xl mx-auto"
             >
                <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center mb-12 gap-8">
                  <div>
                    <h2 className="text-4xl font-serif font-bold tracking-tight mb-2 text-text-dark">La tua Diagnosi</h2>
                    <p className="text-text-light flex items-center gap-2">
                       <CheckCircle2 className="w-4 h-4 text-accent-cool" /> Analisi completata con successo
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2 w-full lg:w-auto">
                    <button onClick={downloadPDF} className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 py-2 border border-border-soft rounded-xl hover:bg-bg-base font-medium whitespace-nowrap">
                      <Download className="w-4 h-4" /> PDF
                    </button>
                    <button onClick={downloadJPEG} className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 py-2 border border-border-soft rounded-xl hover:bg-bg-base font-medium whitespace-nowrap">
                      <ImageIcon className="w-4 h-4" /> JPEG
                    </button>
                    <button onClick={() => setView('home')} className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-5 py-2 bg-text-dark text-white rounded-xl hover:bg-black font-medium transition-colors whitespace-nowrap">
                      <Sparkles className="w-4 h-4 text-accent-warm" /> Nuova
                    </button>
                    <button className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-5 py-2 border border-border-soft rounded-xl hover:bg-bg-base font-medium transition-colors whitespace-nowrap">
                      <Share2 className="w-4 h-4" /> Condividi
                    </button>
                  </div>
                </div>

                <div className="grid md:grid-cols-3 gap-8">
                  {/* Summary Card */}
                  <div id="report-summary" className="w-full md:col-span-1 bg-white border border-border-soft rounded-[2.5rem] p-4 shadow-xl relative overflow-hidden h-fit">
                    <div className="flex bg-white rounded-[2rem] overflow-hidden border border-border-soft">
                      <div className="flex-1 aspect-[3/4] overflow-hidden">
                        <img src={capturedImage || ''} alt="User Face" className="w-full h-full object-cover" />
                      </div>
                      <div className="w-12 md:w-16 flex flex-col border-l border-border-soft">
                        {result.palette.slice(0, 6).map((color, idx) => (
                          <div key={idx} style={{ backgroundColor: color }} className="flex-1 w-full" />
                        ))}
                      </div>
                    </div>
                    
                    <div className="p-6 md:p-8 text-center">
                      <h3 className="text-3xl md:text-4xl font-serif italic mb-1 text-text-dark tracking-tighter">{result.season}</h3>
                      <div className="flex flex-col items-center gap-1 mb-6">
                        <p className="text-accent-warm font-bold tracking-widest uppercase text-[10px] bg-accent-warm/5 py-1.5 rounded-full px-4 inline-block">Sottotono: {result.subtone}</p>
                        <div className="flex gap-2">
                          <p className="text-accent-cool font-bold tracking-widest uppercase text-[9px] bg-accent-cool/5 py-1.5 rounded-full px-3 inline-block">Contrasto: {result.contrast}</p>
                          <p className="text-premium-gold font-bold tracking-widest uppercase text-[9px] bg-premium-gold/5 py-1.5 rounded-full px-3 inline-block">Valore: {result.value}</p>
                        </div>
                      </div>
                      
                      <div className="grid grid-cols-6 gap-2 mb-8">
                         {result.palette.map((color, idx) => (
                           <motion.div 
                            key={idx} 
                            initial={{ opacity: 0, scale: 0.8 }}
                            animate={{ opacity: 1, scale: 1 }}
                            transition={{ delay: idx * 0.05 }}
                            whileHover={{ scale: 1.1, rotate: 2 }}
                            style={{ backgroundColor: color }} 
                            className="aspect-square rounded-lg border border-black/5 shadow-sm cursor-pointer"
                           />
                         ))}
                      </div>

                      <div className="p-4 md:p-6 bg-bg-base border border-border-soft rounded-3xl text-left relative overflow-hidden group">
                        <div className="absolute top-0 right-0 p-2 opacity-10 group-hover:opacity-20 transition-opacity">
                          <Sparkles className="w-10 h-10 text-accent-warm" />
                        </div>
                        <p className="text-[10px] font-bold uppercase tracking-widest text-text-light mb-2">La tua Essenza:</p>
                        <div className="text-xs md:text-sm text-text-dark italic leading-relaxed relative z-10 markdown-body prose-sm">
                          <Markdown>{result.description}</Markdown>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Detailed Analysis */}
                  <div className="md:col-span-2 space-y-8">
                    {/* Outfit Examples Section */}
                    <section className="bg-white border border-border-soft rounded-[2.5rem] p-6 md:p-10 airbnb-shadow w-full overflow-hidden">
                       <h4 className="text-xl md:text-2xl font-serif font-bold mb-8 flex items-center gap-3 text-text-dark decoration-accent-cool decoration-4 underline underline-offset-8">
                         <Crown className="w-6 h-6 text-accent-cool flex-shrink-0" /> Esempi di Capi Ideali
                       </h4>
                       <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
                          {result.outfitExamples.map((item, i) => {
                            const getIconForCategory = (cat: string) => {
                              switch (cat?.toLowerCase()) {
                                case 'top': return <TopIcon className="w-12 h-12 stroke-1 opacity-20" />;
                                case 'bottom': return <div className="w-14 h-14 opacity-20"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round"><path d="M7 3h10v20h-3v-8h-4v8h-3V3z"/></svg></div>;
                                case 'dress': return <div className="w-14 h-14 opacity-20"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round"><path d="M7 3l2 3h6l2-3M4 11l3-5h10l3 5-2 10H6L4 11z"/></svg></div>;
                                case 'coat': return <div className="w-14 h-14 opacity-20"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round"><path d="M10 3h4m-4 0l-3 3h10l-3-3M7 6v15m10-15v15M5 6l2 2m12-2l-2 2"/></svg></div>;
                                case 'shoes': return <FootwearIcon className="w-12 h-12 stroke-1 opacity-20" />;
                                case 'accessory': return <AccessoryIcon className="w-10 h-10 stroke-1 opacity-20" />;
                                default: return <TopIcon className="w-12 h-12 stroke-1 opacity-20" />;
                              }
                            };

                            return (
                              <div key={i} className="group relative">
                                <div 
                                  className="w-full aspect-[3/4] rounded-3xl overflow-hidden relative border border-border-soft flex flex-col items-center justify-center transition-all duration-500 hover:shadow-2xl hover:-translate-y-2"
                                  style={{ backgroundColor: item.color + '08' }}
                                >
                                  {/* The Sketch Concept */}
                                  <div className="relative z-10 text-text-dark flex flex-col items-center gap-4">
                                     <div 
                                       className="w-20 h-20 rounded-full flex items-center justify-center transition-transform group-hover:scale-110 duration-700"
                                       style={{ backgroundColor: item.color + '15' }}
                                     >
                                        {getIconForCategory(item.category)}
                                     </div>
                                     <div className="px-4 text-center">
                                       <span className="text-[10px] font-bold tracking-widest uppercase text-text-dark/40 block mb-1">{item.category}</span>
                                       <span className="text-xs font-serif italic text-text-dark font-semibold block">{item.name}</span>
                                     </div>
                                  </div>

                                  {/* High-End Color reference Jewel */}
                                  <div className="absolute top-4 right-4 flex flex-col items-center gap-2">
                                     <div 
                                       className="w-10 h-10 rounded-full shadow-lg border-2 border-white ring-1 ring-black/5" 
                                       style={{ backgroundColor: item.color }}
                                     />
                                  </div>

                                  {/* Search link for Zalando/ASOS */}
                                  <a 
                                    href={`https://www.google.com/search?q=${encodeURIComponent(item.name + ' ' + item.color + ' zalando asos')}&tbm=isch`}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="absolute bottom-4 right-4 w-8 h-8 rounded-full bg-white/80 backdrop-blur-sm border border-border-soft flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hover:bg-white"
                                    title="Cerca prodotti reali"
                                  >
                                    <ShoppingBag className="w-4 h-4 text-accent-cool" />
                                  </a>
                                </div>
                              </div>
                            );
                          })}
                       </div>
                    </section>

                    {/* Consigli Esperti & Colors to Avoid */}
                    <section className="bg-white border border-border-soft rounded-[2.5rem] p-10 airbnb-shadow">
                      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 mb-10">
                        <h4 className="text-2xl font-serif font-bold flex items-center gap-3 text-text-dark">
                          <Sparkles className="w-6 h-6 text-accent-warm" /> Consigli Esperti
                        </h4>
                        <div className="flex flex-wrap gap-2">
                           <span className="px-3 py-1 bg-red-50 text-red-500 text-[10px] font-bold uppercase rounded-full border border-red-100 italic">Colori da evitare</span>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-10">
                         <AdviceBlock 
                           title="Makeup" 
                           content={result.makeupAdvice} 
                           icon="💄" 
                           isLocked={user?.level === USER_LEVELS.FREE && (!selectedTypes.includes('trucco') && !selectedTypes.includes('completa'))} 
                         />
                         <AdviceBlock 
                           title="Abbigliamento" 
                           content={result.clothingAdvice} 
                           icon="👗" 
                           isLocked={user?.level === USER_LEVELS.FREE && (!selectedTypes.includes('vestiti') && !selectedTypes.includes('completa'))}
                         />
                         <AdviceBlock 
                           title="Gioielli" 
                           content={result.jewelryAdvice} 
                           icon="💍" 
                           isLocked={user?.level === USER_LEVELS.FREE && (!selectedTypes.includes('gioielli') && !selectedTypes.includes('completa'))}
                         />
                         <AdviceBlock 
                           title="Capelli" 
                           content={result.hairAdvice} 
                           icon="💇‍♀️" 
                           isLocked={user?.level === USER_LEVELS.FREE && (!selectedTypes.includes('capelli') && !selectedTypes.includes('completa'))}
                         />
                      </div>

                      <div className="p-8 bg-red-50/50 border border-red-100 rounded-[2rem] mb-8">
                         <p className="text-xs font-bold text-red-500 uppercase tracking-widest mb-4 flex items-center gap-2">
                           <X className="w-4 h-4" /> Colori Nemici (Da evitare)
                         </p>
                         <div className="flex flex-wrap gap-3">
                            {result.colorsToAvoid.map((color, i) => (
                              <span key={i} className="px-4 py-2 bg-white border border-red-100 text-red-600 text-sm font-medium rounded-xl shadow-sm">
                                {color}
                              </span>
                            ))}
                         </div>
                      </div>

                      {result.colorCombinations && (
                        <div className="p-8 bg-premium-gold/5 border border-premium-gold/20 rounded-[2.5rem] mb-8">
                           <h5 className="text-xl font-serif font-bold text-text-dark mb-6 flex items-center gap-3">
                             <Sparkles className="w-6 h-6 text-premium-gold" /> Suggerimenti Abbinamenti
                           </h5>
                           <div className="prose prose-base max-w-none text-text-light markdown-body">
                             <Markdown>{result.colorCombinations}</Markdown>
                           </div>
                        </div>
                      )}

                      {/* AI Chat Teaser for Premium */}
                      <div className={cn(
                        "p-8 rounded-[2.5rem] border transition-all relative overflow-hidden",
                        user?.level === USER_LEVELS.PREMIUM 
                          ? "bg-text-dark text-white border-transparent shadow-2xl" 
                          : "bg-bg-base border-border-soft"
                      )}>
                         <div className="relative z-10">
                            <div className="flex items-center gap-3 mb-4">
                              <div className={cn(
                                "w-10 h-10 rounded-xl flex items-center justify-center",
                                user?.level === USER_LEVELS.PREMIUM ? "bg-premium-gold" : "bg-neutral-200"
                              )}>
                                <MessageSquare className="w-6 h-6" />
                              </div>
                              <h5 className={cn(
                                "text-xl font-serif font-bold",
                                user?.level === USER_LEVELS.PREMIUM ? "text-white" : "text-text-dark"
                              )}>
                                Chiedi all'Esperto AI
                              </h5>
                            </div>
                            <p className={cn(
                              "mb-6 text-sm leading-relaxed",
                              user?.level === USER_LEVELS.PREMIUM ? "text-white/80" : "text-text-light"
                            )}>
                              Hai una domanda specifica? Vuoi sapere se quel vestito nel tuo carrello è adatto alla tua stagione? Parla con il tuo consulente virtuale.
                            </p>
                            
                            {user?.level === USER_LEVELS.PREMIUM ? (
                              <button 
                                onClick={() => setView('assistant')}
                                className="px-6 py-3 bg-white text-text-dark font-bold rounded-xl hover:bg-neutral-100 transition-colors flex items-center gap-2"
                              >
                                Inizia Chat <ArrowLeft className="w-4 h-4 rotate-180" />
                              </button>
                            ) : (
                              <div className="flex flex-col items-center p-6 bg-white/50 backdrop-blur-sm rounded-2xl border border-dashed border-border-soft">
                                 <Lock className="w-8 h-8 text-premium-gold mb-3" />
                                 <p className="font-bold text-text-dark text-sm mb-4">Funzionalità esclusiva Premium</p>
                                 <button 
                                   onClick={() => setShowUpgradeModal(true)}
                                   className="px-8 py-3 bg-premium-gold text-white font-bold rounded-xl hover:bg-premium-gold/90 transition-all active:scale-95"
                                 >
                                   Sblocca Ora
                                 </button>
                              </div>
                            )}
                         </div>
                         
                         {user?.level === USER_LEVELS.PREMIUM && (
                           <div className="absolute -bottom-10 -right-10 opacity-10 blur-xl scale-150">
                              <Sparkles className="w-64 h-64 text-premium-gold" />
                           </div>
                         )}
                      </div>
                    </section>

                    {/* Gated Content Banner for Free Users */}
                    {user?.level === USER_LEVELS.FREE && (
                       <div className="bg-gradient-to-r from-premium-gold to-accent-warm p-8 rounded-[2.5rem] mb-8 text-white airbnb-shadow flex flex-col items-center text-center">
                          <Crown className="w-12 h-12 mb-4" />
                          <h4 className="text-2xl font-serif font-bold mb-2">Accedi a Premium per l'Analisi Completa</h4>
                          <p className="mb-6 opacity-90 max-w-sm">Hai sbloccato solo una parte della tua bellezza. Ottieni il report completo su makeup, capelli e outfit.</p>
                          <div className="flex flex-col sm:flex-row gap-4 w-full justify-center">
                             <button 
                               onClick={() => setShowUpgradeModal(true)}
                               className="px-8 py-4 bg-white text-premium-gold font-bold rounded-2xl hover:bg-neutral-50 shadow-xl transition-all active:scale-95"
                             >
                               Sblocca Tutto Ora
                             </button>
                             <button 
                               onClick={() => {
                                 if (freeAnalysesUsed < 1) {
                                   setFreeAnalysesUsed(freeAnalysesUsed + 1);
                                   setView('home');
                                 } else {
                                   alert("Hai terminato i test gratuiti.");
                                 }
                               }}
                               className="px-6 py-4 bg-white/20 border border-white/40 text-xs font-bold rounded-2xl hover:bg-white/30 transition-colors"
                             >
                               Oppure riprova l'ultima analisi gratuita
                             </button>
                          </div>
                       </div>
                    )}

                    {result.ethicalAdvice && (
                      <section className="bg-emerald-50 border border-emerald-100 rounded-[2.5rem] p-8 md:p-10 mb-8 relative overflow-hidden">
                        <div className="absolute top-0 right-0 p-10 opacity-5 pointer-events-none">
                          <Globe className="w-32 h-32 text-emerald-600" />
                        </div>
                        <h4 className="text-2xl font-serif font-bold flex items-center gap-3 text-emerald-900 mb-6">
                           <Globe className="w-6 h-6 text-emerald-600" /> Consigli Green & Etici
                        </h4>
                        <div className="prose prose-base max-w-none text-emerald-800 markdown-body">
                          <Markdown>{result.ethicalAdvice}</Markdown>
                        </div>
                      </section>
                    )}

                    <section className="bg-white border border-border-soft rounded-[2.5rem] p-6 md:p-10 airbnb-shadow overflow-hidden">
                      <div className="flex justify-between items-center mb-10 px-2 md:px-0">
                        <h4 className="text-2xl font-serif font-bold flex items-center gap-3 text-text-dark">
                          <ShoppingBag className="w-6 h-6 text-accent-warm" /> Shopping Advisor
                        </h4>
                        <span className="text-xs font-bold text-accent-cool uppercase tracking-widest bg-accent-cool/10 px-3 py-1 rounded-full">Feed Curato</span>
                      </div>
                      
                      <div className="space-y-8">
                         {result.shoppingSuggestions.map((category, idx) => (
                           <div key={idx} className="bg-bg-base/30 rounded-[2rem] p-6 border border-border-soft">
                              <div className="flex items-center gap-4 mb-6">
                                <h5 className="font-serif font-bold text-xl text-text-dark">{category.category}</h5>
                                <div className="h-px bg-border-soft flex-1"></div>
                              </div>
                              <div className="space-y-4">
                               {category.items.map((item, i) => (
                                 <a 
                                   key={i} 
                                   href={item.storeUrl || `https://www.google.com/search?q=${encodeURIComponent(item.brand + ' ' + item.name)}`}
                                   target="_blank"
                                   rel="noopener noreferrer"
                                   className="group flex flex-col md:flex-row items-stretch bg-white border border-border-soft rounded-2xl overflow-hidden transition-all hover:shadow-xl hover:border-accent-warm/50"
                                 >
                                    {item.imageUrl && (
                                      <div className="md:w-32 aspect-square md:aspect-auto overflow-hidden bg-neutral-100 flex-shrink-0 border-r border-border-soft">
                                        <img 
                                          src={item.imageUrl} 
                                          alt={item.name} 
                                          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                                          referrerPolicy="no-referrer"
                                          onError={(e) => (e.currentTarget.style.display = 'none')}
                                        />
                                      </div>
                                    )}
                                    <div className="p-5 flex-1 flex flex-col justify-center">
                                       <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 mb-2">
                                          <div>
                                             <p className="text-[10px] font-black uppercase tracking-tight text-accent-cool mb-0.5">{item.brand}</p>
                                             <p className="font-bold text-text-dark text-lg leading-tight group-hover:text-accent-warm transition-colors">{item.name}</p>
                                          </div>
                                          <div className="bg-bg-base px-3 py-1 rounded-full text-xs font-bold text-text-dark border border-border-soft w-fit">
                                            {item.estimatedPrice}
                                          </div>
                                       </div>
                                       <p className="text-xs text-text-light line-clamp-1 italic">"{item.reason}"</p>
                                       
                                       <div className="mt-3 flex items-center gap-2 text-[10px] font-bold text-text-light uppercase tracking-widest">
                                          <Globe className="w-3 h-3" /> {new URL(item.storeUrl || 'https://google.com').hostname.replace('www.', '')}
                                          <ChevronRight className="w-3 h-3 text-accent-warm" />
                                       </div>
                                    </div>
                                 </a>
                               ))}
                              </div>
                           </div>
                         ))}
                      </div>
                    </section>
                  </div>
                </div>
             </motion.div>
          )}

          {view === 'community' && (
             <motion.div 
               key="community"
               initial={{ opacity: 0 }}
               animate={{ opacity: 1 }}
               className="px-4 md:px-20 py-10 max-w-4xl mx-auto"
             >
                <div className="flex justify-between items-center mb-10">
                   <h2 className="text-4xl font-serif font-bold tracking-tight text-text-dark">Community</h2>
                   <button className="bg-accent-warm text-white px-6 py-2 rounded-xl font-bold airbnb-shadow-hover transition-transform active:scale-95">Condividi Look</button>
                </div>
                
                <div className="space-y-8">
                   {MOCK_POSTS.map(post => (
                     <div key={post.id} className="bg-white border border-border-soft rounded-3xl overflow-hidden airbnb-shadow-hover p-6">
                        <div className="flex items-center gap-4 mb-6">
                           <img src={post.avatar} alt={post.user} className="w-12 h-12 rounded-full border border-border-soft" />
                           <div>
                              <p className="font-bold text-text-dark">{post.user}</p>
                              <p className="text-sm text-text-light">{post.createdAt}</p>
                           </div>
                        </div>
                        <p className="text-lg text-text-dark mb-4">{post.content}</p>
                        {post.image && (
                          <div className="mb-4 rounded-2xl overflow-hidden aspect-[16/9] border border-border-soft">
                            <img src={post.image} alt="post" className="w-full h-full object-cover" />
                          </div>
                        )}
                        <div className="flex items-center gap-3 mb-4">
                           {post.tags.map(tag => (
                             <span key={tag} className="px-3 py-1 bg-bg-base text-text-light rounded-full text-[10px] font-bold uppercase tracking-wider border border-border-soft">{tag}</span>
                           ))}
                        </div>
                        <div className="flex items-center gap-6 pt-4 border-t border-border-soft">
                           <button className="flex items-center gap-2 text-text-light hover:text-accent-warm transition-colors">
                              <Sparkles className="w-5 h-5" /> {post.likes}
                           </button>
                           <button className="flex items-center gap-2 text-text-light hover:text-accent-cool transition-colors">
                              <MessageSquare className="w-5 h-5" /> {post.comments}
                           </button>
                           <button className="flex items-center gap-2 text-text-light hover:text-text-dark transition-colors ml-auto">
                              <Share2 className="w-5 h-5" />
                           </button>
                        </div>
                     </div>
                   ))}
                </div>
             </motion.div>
          )}

          {view === 'premium' && (
            <motion.div 
              key="premium"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="px-4 md:px-20 py-20 flex flex-col items-center bg-bg-base"
            >
               <div className="text-center max-w-2xl mb-16">
                 <div className="inline-flex items-center gap-2 bg-white px-4 py-1.5 rounded-full airbnb-shadow border border-premium-gold/20 mb-6">
                   <Crown className="w-4 h-4 text-premium-gold" />
                   <span className="text-premium-gold font-bold text-xs uppercase tracking-widest">Upgrade Esclusivo</span>
                 </div>
                 <h2 className="text-5xl font-serif font-bold mb-6 tracking-tight text-text-dark">Sblocca il tuo pieno potenziale</h2>
                 <p className="text-xl text-text-light italic">L'armocromia non è solo colori, è un viaggio alla scoperta di sé. Chromo Therapy Premium è il tuo passaporto.</p>
               </div>

               <div className="grid md:grid-cols-2 gap-8 w-full max-w-5xl">
                  {appConfig.packages.map(pkg => (
                    <div 
                      key={pkg.id} 
                      className={cn(
                        "p-10 rounded-[2.5rem] border transition-all relative overflow-hidden bg-white",
                        pkg.id === 'premium' ? "border-premium-gold airbnb-shadow scale-105" : "border-border-soft"
                      )}
                    >
                       {pkg.id === 'premium' && (
                         <div className="absolute top-0 right-0 bg-premium-gold text-white px-6 py-2 rounded-bl-3xl font-bold text-xs">PIÙ SCELTO</div>
                       )}
                       <h3 className="text-3xl font-serif font-bold mb-2 text-text-dark">{pkg.name}</h3>
                       <p className="text-5xl font-serif font-bold mb-8 text-text-dark">{pkg.price} <span className="text-lg text-text-light font-normal">/ analisi</span></p>
                       
                       <ul className="space-y-4 mb-10">
                          {pkg.features.map(f => (
                            <li key={f} className="flex items-center gap-3 text-lg text-text-dark">
                               <CheckCircle2 className="w-6 h-6 text-accent-cool" /> {f}
                            </li>
                          ))}
                       </ul>

                       <button 
                        onClick={() => {
                          if (user) {
                            setUser({...user, level: pkg.id === 'premium' ? USER_LEVELS.PREMIUM : USER_LEVELS.FREE});
                            setView('home');
                            alert(`Ora sei un utente ${pkg.name}!`);
                          } else {
                            handleLogin();
                          }
                        }}
                        className={cn(
                          "w-full py-4 rounded-2xl font-bold text-xl transition-all",
                          pkg.id === 'premium' ? "bg-premium-gold text-white hover:bg-premium-gold/90" : "bg-white border-2 border-text-dark text-text-dark hover:bg-text-dark hover:text-white"
                        )}
                       >
                         Seleziona
                       </button>
                    </div>
                  ))}
               </div>
            </motion.div>
          )}

          {view === 'assistant' && user?.level === USER_LEVELS.PREMIUM && (
            <div className="fixed inset-0 z-50 bg-bg-base flex flex-col pt-20">
               <div className="px-4 md:px-20 py-4 border-b border-border-soft flex items-center justify-between bg-white">
                  <div className="flex items-center gap-3">
                     <div className="w-10 h-10 bg-premium-gold rounded-xl flex items-center justify-center text-white">
                        <Crown className="w-6 h-6" />
                     </div>
                     <div>
                        <h3 className="font-bold text-text-dark">AIssistant</h3>
                        <p className="text-[10px] text-accent-cool font-bold uppercase tracking-widest">Premium Support</p>
                     </div>
                  </div>
                  <button onClick={() => setView('home')} className="p-2 hover:bg-bg-base rounded-full">
                     <X className="w-6 h-6 text-text-light" />
                  </button>
               </div>
               
               <AIChat analysis={result} />
            </div>
          )}
        </AnimatePresence>
      </main>

      {/* Footer - Natural Tones Style */}
      <footer className="bg-white border-t border-border-soft px-4 md:px-20 py-16">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8 mb-12">
          <div>
            <h5 className="font-serif font-bold mb-4 uppercase text-[10px] tracking-widest text-text-light">Assistenza</h5>
            <ul className="space-y-3 text-sm text-text-light">
              <li className="hover:text-accent-warm cursor-pointer transition-colors">Centro Assistenza</li>
              <li className="hover:text-accent-warm cursor-pointer transition-colors">Prezzi</li>
              <li className="hover:text-accent-warm cursor-pointer transition-colors">Opzioni di cancellazione</li>
            </ul>
          </div>
          <div>
            <h5 className="font-serif font-bold mb-4 uppercase text-[10px] tracking-widest text-text-light">Community</h5>
            <ul className="space-y-3 text-sm text-text-light">
              <li className="hover:text-accent-warm cursor-pointer transition-colors">Cerca Utenti</li>
              <li className="hover:text-accent-warm cursor-pointer transition-colors">Forum Pro</li>
              <li className="hover:text-accent-warm cursor-pointer transition-colors">Inspi-Nation</li>
            </ul>
          </div>
          <div>
             <h5 className="font-serif font-bold mb-4 uppercase text-[10px] tracking-widest text-text-light">Chromo Therapy</h5>
             <ul className="space-y-3 text-sm text-text-light">
               <li className="hover:text-accent-warm cursor-pointer transition-colors">La nostra storia</li>
               <li className="hover:text-accent-warm cursor-pointer transition-colors">Lavora con noi</li>
               <li className="hover:text-accent-warm cursor-pointer transition-colors">Privacy</li>
               {isAdmin && (
                 <li onClick={() => setView('admin')} className="text-accent-cool font-bold cursor-pointer hover:underline flex items-center gap-1 border-t border-border-soft pt-2 mt-2">
                   <LayoutDashboard size={14} /> Pannello Admin
                 </li>
               )}
             </ul>
          </div>
          <div className="col-span-2 md:col-span-1 border-t md:border-t-0 pt-8 md:pt-0">
            <h5 className="font-serif font-bold mb-4 text-text-dark">Ricevi consigli settimanali</h5>
             <div className="flex gap-2">
               <input type="email" placeholder="La tua email" className="flex-1 bg-bg-base border border-border-soft rounded-xl px-4 py-2 focus:ring-2 focus:ring-accent-warm focus:outline-none text-sm text-text-dark" />
               <button className="bg-accent-warm text-white px-4 py-2 rounded-xl font-bold hover:bg-accent-warm/90 transition-colors">Ok</button>
             </div>
          </div>
        </div>
        <div className="pt-8 border-t border-border-soft flex flex-col md:flex-row justify-between items-center gap-4 text-xs text-text-light uppercase tracking-widest">
           <p>© 2026 Chromo Therapy AI, Inc. • Privacy • Termini • Mappa del sito</p>
           <div className="flex gap-4">
              <Globe className="w-4 h-4 cursor-pointer" />
              <span>Italiano (IT)</span>
              <span>EUR €</span>
           </div>
        </div>
      </footer>

      {/* Modals */}
      <AnimatePresence shadow-overlay>
        {showAuthModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
              <motion.div 
                initial={{ opacity: 0 }} 
                animate={{ opacity: 1 }} 
                exit={{ opacity: 0 }} 
                onClick={() => setShowAuthModal(false)}
                className="absolute inset-0 bg-black/60 backdrop-blur-sm" 
              />
              <motion.div 
                initial={{ opacity: 0, scale: 0.9, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.9, y: 20 }}
                className="relative bg-white w-full max-w-md rounded-[2.5rem] p-10 airbnb-shadow"
              >
                <div className="text-center mb-8">
                  <div className="w-16 h-16 bg-accent-warm/10 rounded-2xl flex items-center justify-center mx-auto mb-4">
                     <UserIcon className="w-8 h-8 text-accent-warm" />
                  </div>
                  <h3 className="text-3xl font-serif font-bold text-text-dark mb-2">Inizia il tuo viaggio</h3>
                  <p className="text-text-light italic">Registrati gratuitamente per salvare le tue analisi e sbloccare la community.</p>
                </div>

                <div className="space-y-4">
                  <button onClick={handleLogin} className="w-full flex items-center justify-center gap-3 py-4 bg-text-dark text-white rounded-2xl font-bold hover:bg-black transition-all active:scale-95">
                    Continua con Google
                  </button>
                  <button onClick={handleLogin} className="w-full flex items-center justify-center gap-3 py-4 border border-border-soft rounded-2xl font-bold hover:bg-bg-base transition-all active:scale-95">
                    Registrati con email
                  </button>
                </div>
                
                <p className="mt-8 text-center text-xs text-text-light px-6">
                  Registrandoti accetti i nostri Termini di Servizio e la Privacy Policy.
                </p>
              </motion.div>
          </div>
        )}

        {showUpgradeModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
              <motion.div 
                initial={{ opacity: 0 }} 
                animate={{ opacity: 1 }} 
                exit={{ opacity: 0 }} 
                onClick={() => setShowUpgradeModal(false)}
                className="absolute inset-0 bg-black/60 backdrop-blur-sm" 
              />
              <motion.div 
                initial={{ opacity: 0, scale: 0.9, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.9, y: 20 }}
                className="relative bg-white w-full max-w-lg rounded-[3rem] p-10 airbnb-shadow overflow-hidden"
              >
                <div className="absolute top-0 left-0 right-0 h-2 bg-gradient-to-r from-premium-gold via-accent-warm to-premium-gold" />
                
                <div className="text-center mb-10">
                  <div className="w-16 h-16 bg-premium-gold rounded-full flex items-center justify-center mx-auto mb-4 shadow-lg">
                     <Crown className="w-9 h-9 text-white" />
                  </div>
                  <h3 className="text-3xl font-serif font-bold text-text-dark mb-2">
                    {user ? "Passa a Premium" : "Registrazione Premium"}
                  </h3>
                  <p className="text-text-light italic">
                    {user 
                      ? "Hai selezionato un'esperienza completa ed esclusiva." 
                      : "Crea il tuo account per sbloccare la consulenza multivariata."}
                  </p>
                </div>

                <div className="bg-bg-base rounded-3xl p-6 mb-8 border border-border-soft">
                  <div className="flex justify-between items-end mb-4">
                    <div>
                      <p className="text-[10px] font-bold text-premium-gold uppercase tracking-widest mb-1">Quota Iscrizione</p>
                      <p className="text-4xl font-serif font-bold text-text-dark">18,99€</p>
                    </div>
                    <p className="text-lg font-bold text-text-light mb-1">/ una tantum</p>
                  </div>
                  <div className="h-px bg-border-soft my-4" />
                  <div className="flex justify-between items-center">
                    <div>
                      <p className="font-medium text-text-dark">Consulente Virtuale 24/7</p>
                      <p className="text-[10px] text-text-light uppercase font-bold tracking-tighter">Esclusivo per te</p>
                    </div>
                    <p className="font-bold text-accent-warm">3,99€/mese</p>
                  </div>
                </div>

                <ul className="space-y-3 mb-10">
                  <li className="flex items-center gap-3 text-sm text-text-dark font-medium">
                    <CheckCircle2 className="w-5 h-5 text-accent-cool" /> Analisi multivariata simultanea
                  </li>
                  <li className="flex items-center gap-3 text-sm text-text-dark font-medium">
                    <CheckCircle2 className="w-5 h-5 text-accent-cool" /> Chat live sempre presente ed esclusiva
                  </li>
                  <li className="flex items-center gap-3 text-sm text-text-dark font-medium">
                    <CheckCircle2 className="w-5 h-5 text-accent-cool" /> Shopping feed illimitato e link diretti
                  </li>
                </ul>

                <div className="flex flex-col gap-3">
                  <button 
                    onClick={() => {
                      if (!user) {
                        handleLogin(); // Simulate login/signup
                        setUser(prev => prev ? {...prev, level: USER_LEVELS.PREMIUM} : null);
                      } else {
                        setUser({...user, level: USER_LEVELS.PREMIUM});
                      }
                      setShowUpgradeModal(false);
                      setView('analysis');
                    }}
                    className="w-full flex items-center justify-center gap-3 py-5 bg-premium-gold text-white rounded-2xl font-bold text-xl hover:bg-premium-gold/90 transition-all shadow-xl active:scale-95"
                  >
                    {user ? "Acquista Ora" : "Registrati e Acquista"} <ArrowLeft className="w-5 h-5 rotate-180" />
                  </button>
                  <button 
                    onClick={() => setShowUpgradeModal(false)}
                    className="w-full py-3 bg-white border border-border-soft rounded-2xl font-bold text-text-light hover:bg-bg-base transition-colors"
                  >
                    Torna Indietro
                  </button>
                </div>
              </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

// --- Sub-Components ---

function CameraInterface({ onCapture, isAnalyzing, error, onResetError }: { 
  onCapture: (img: string) => void, 
  isAnalyzing: boolean,
  error?: { message: string, suggestions: string[] } | null,
  onResetError?: () => void
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);

  useEffect(() => {
    async function setupCamera() {
      try {
        const s = await navigator.mediaDevices.getUserMedia({ 
          video: { facingMode: 'user', width: { ideal: 1080 }, height: { ideal: 1080 } } 
        });
        setStream(s);
        if (videoRef.current) videoRef.current.srcObject = s;
      } catch (err) {
        console.error(err);
        alert("Impossibile accedere alla webcam.");
      }
    }
    setupCamera();
    return () => {
      stream?.getTracks().forEach(t => t.stop());
    };
  }, []);

  const takePhoto = () => {
    if (videoRef.current && canvasRef.current) {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d');
      ctx?.drawImage(video, 0, 0);
      const data = canvas.toDataURL('image/jpeg', 0.8);
      onCapture(data);
    }
  };

  const handleGalleryUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        onCapture(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  return (
    <div className="flex-1 relative flex flex-col items-center justify-center">
      <div className="relative w-full max-w-2xl bg-neutral-900 rounded-[3rem] overflow-hidden aspect-square border-4 border-white/20">
        <video 
          ref={videoRef} 
          autoPlay 
          playsInline 
          className="w-full h-full object-cover scale-x-[-1]" 
        />
        
        {/* Oval Mask Overlay */}
        <div className="absolute inset-0 pointer-events-none z-10">
          <svg className="w-full h-full" viewBox="0 0 100 100" preserveAspectRatio="none">
            <defs>
              <mask id="oval-mask">
                <rect x="0" y="0" width="100" height="100" fill="white" />
                <ellipse cx="50" cy="50" rx="28" ry="38" fill="black" />
              </mask>
            </defs>
            <rect 
              x="0" y="0" width="100" height="100" 
              fill="white" fillOpacity="0.9" 
              mask="url(#oval-mask)"
              className="backdrop-blur-[2px]"
            />
            {/* Guide Border */}
            <ellipse 
              cx="50" cy="50" rx="28" ry="38" 
              fill="none" stroke="white" strokeWidth="0.5" 
              strokeDasharray="2" opacity="0.6"
            />
          </svg>
        </div>
        
        {isAnalyzing && (
          <div className="absolute inset-0 bg-white/80 backdrop-blur-xl flex flex-col items-center justify-center p-12 text-center text-text-dark z-30">
            <Loader2 className="w-16 h-16 animate-spin text-accent-warm mb-6" />
            <h3 className="text-3xl font-serif font-bold mb-4 tracking-tight">Il tuo consulente armocromatico sta analizzando...</h3>
            <p className="text-text-light italic max-w-xs mx-auto">Gemini sta mappando la temperatura, l'intensità e il sottotono unico del tuo incarnato.</p>
          </div>
        )}

        {error && (
          <div className="absolute inset-0 bg-white/95 backdrop-blur-xl flex flex-col items-center justify-center p-8 md:p-12 text-center text-text-dark z-40 overflow-y-auto">
            <motion.div 
              initial={{ scale: 0.5, rotate: -20, opacity: 0 }}
              animate={{ scale: 1, rotate: 0, opacity: 1 }}
              className="bg-accent-warm/10 p-6 rounded-[2.5rem] mb-6 relative group"
            >
              <Ghost className="w-16 h-16 text-accent-warm group-hover:animate-bounce" />
              <div className="absolute -top-2 -right-2 bg-text-dark text-white p-2 rounded-full border-4 border-white shadow-lg">
                <CameraOff className="w-4 h-4" />
              </div>
            </motion.div>

            <h3 className="text-3xl font-serif font-bold mb-2 tracking-tighter">Oops! Qualcosa è andato storto</h3>
            <p className="text-text-dark font-bold text-lg mb-8 italic">"{error.message}"</p>
            
            <div className="w-full max-w-sm text-left bg-bg-base p-6 rounded-[2rem] border border-border-soft mb-10 shadow-sm">
              <p className="text-[10px] font-bold uppercase tracking-widest text-text-light mb-4 flex items-center gap-2">
                <Sparkles className="w-3 h-3 text-accent-warm" /> Proviamo così:
              </p>
              <ul className="space-y-3">
                {error.suggestions.map((s, i) => (
                  <li key={i} className="flex gap-3 text-sm text-text-dark font-medium leading-tight">
                    <span className="w-5 h-5 flex-shrink-0 bg-text-dark text-white rounded-full flex items-center justify-center text-[10px] font-bold">{i+1}</span>
                    {s}
                  </li>
                ))}
              </ul>
            </div>

            <button 
              onClick={onResetError}
              className="w-full max-w-xs py-5 bg-text-dark text-white rounded-2xl font-bold text-xl hover:bg-black transition-all active:scale-95 shadow-xl hover:shadow-accent-warm/20"
            >
              Riprova Scatto 📸
            </button>
          </div>
        )}
      </div>

      {!isAnalyzing && (
        <div className="mt-12 flex flex-col items-center gap-6 w-full max-w-2xl px-6">
           <div className="flex items-center justify-around w-full">
             <div className="w-16" /> {/* Placeholder per bilanciare */}
             <button 
              onClick={takePhoto}
              className="w-20 h-20 bg-white rounded-full flex items-center justify-center airbnb-shadow-hover active:scale-95 transition-all outline outline-offset-4 outline-2 outline-white/30"
             >
               <div className="w-16 h-16 border-4 border-neutral-900 rounded-full" />
             </button>
             <div className="relative">
               <button 
                onClick={() => galleryInputRef.current?.click()}
                className="w-16 h-16 bg-white/10 backdrop-blur-md border border-white/20 rounded-full flex flex-col items-center justify-center text-white hover:bg-white/20 transition-all active:scale-95"
               >
                 <ImageIcon className="w-6 h-6" />
                 <span className="text-[8px] font-bold uppercase mt-1">Carica</span>
               </button>
               <input 
                type="file" 
                ref={galleryInputRef} 
                className="hidden" 
                accept="image/*" 
                onChange={handleGalleryUpload} 
               />
             </div>
           </div>
           
           <div className="text-center space-y-2">
             <p className="text-white font-medium flex items-center gap-2 justify-center">
               <Sparkles className="w-4 h-4 text-accent-warm" /> Assicurati di avere una buona luce naturale
             </p>
             <p className="text-white/60 text-xs italic">
               Per risultati ottimali, evita trucco eccessivo sui lineamenti
             </p>
           </div>
        </div>
      )}
      <canvas ref={canvasRef} className="hidden" />
    </div>
  );
}

function AdviceBlock({ title, content, icon, isLocked }: { title: string, content: string, icon: string, isLocked?: boolean }) {
  return (
    <div className={cn(
      "relative p-6 rounded-2xl border border-border-soft bg-white transition-all overflow-hidden h-full",
      isLocked ? "bg-bg-base/50" : "hover:shadow-md"
    )}>
       <div className="flex items-center gap-3 mb-4">
         <span className="text-2xl">{icon}</span>
         <h5 className="font-serif font-bold text-text-dark text-lg">{title}</h5>
       </div>

       {isLocked && (
         <div className="absolute inset-x-0 bottom-0 top-[60px] z-20 flex flex-col items-center justify-center bg-white/30 backdrop-blur-[4px] p-6 text-center border-t border-border-soft/20">
            <Lock className="w-6 h-6 text-premium-gold mb-2" />
            <p className="text-[10px] font-bold text-premium-gold uppercase tracking-widest">Premium Analysis</p>
         </div>
       )}
       
       <div className={cn(
         "prose prose-base max-w-none text-text-light leading-relaxed markdown-body",
         isLocked && "blur-[3px] opacity-40 select-none overflow-hidden h-[100px]"
       )}>
         <Markdown>
           {isLocked ? (content.substring(0, 60) + "...") : content}
         </Markdown>
       </div>
    </div>
  );
}

function AIChat({ analysis }: { analysis: AnalysisResult | null }) {
  const [messages, setMessages] = useState<{role: 'user' | 'assistant', text: string}[]>([]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (messages.length === 0) {
      setMessages([{ 
        role: 'assistant', 
        text: `Benvenuto nella tua **Consulenza Live** Premium. ✨

Ho analizzato i dettagli del tuo profilo **${analysis?.season || 'nuovo'}**. Come tuo consulente personale, sono qui per esplorare ogni sfumatura cromatica del tuo incarnato e suggerirti look rivoluzionari.

Cosa desideri approfondire? Possiamo parlare di tonalità di capelli, texture di tessuti o abbinamenti audaci per un evento speciale.` 
      }]);
    }
    scrollRef.current?.scrollTo(0, scrollRef.current.scrollHeight);
  }, [messages, analysis]);

  const handleSend = async () => {
    if (!input) return;
    const userMsg = input;
    setInput('');
    setMessages(prev => [...prev, { role: 'user', text: userMsg }]);
    setIsTyping(true);

    try {
      const response = await getAssistantResponse(userMsg, messages, analysis || undefined);
      setMessages(prev => [...prev, { role: 'assistant', text: response || '' }]);
    } catch (err) {
      console.error(err);
    } finally {
      setIsTyping(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col bg-bg-base">
       <div ref={scrollRef} className="flex-1 overflow-auto p-4 md:p-10 space-y-8 bg-gradient-to-br from-orange-400 via-amber-500 to-orange-600">
          {messages.map((m, i) => (
            <div key={i} className={cn("flex flex-col max-w-2xl", m.role === 'user' ? "ml-auto items-end" : "mr-auto items-start")}>
               {m.role === 'assistant' && (
                 <div className="flex items-center gap-2 mb-2 px-2">
                   <div className="w-6 h-6 bg-premium-gold rounded-md flex items-center justify-center">
                     <Crown className="w-4 h-4 text-white" />
                   </div>
                   <span className="text-[10px] font-bold text-premium-gold uppercase tracking-widest">Master Colorist</span>
                 </div>
               )}
               <div className={cn(
                 "p-5 rounded-3xl text-lg relative",
                 m.role === 'user' 
                   ? "bg-gradient-to-br from-neutral-800 to-neutral-900 text-white shadow-xl border border-white/10" 
                   : "bg-white/5 border border-white/10 text-white/90 backdrop-blur-md shadow-2xl"
               )}>
                 {m.role === 'assistant' && (
                   <div className="absolute -left-1 top-4 w-2 h-2 bg-white/10 rotate-45" />
                 )}
                 <div className="prose prose-invert prose-p:leading-relaxed prose-strong:text-premium-gold prose-p:text-inherit">
                   <Markdown>{m.text}</Markdown>
                 </div>
               </div>
            </div>
          ))}
          {isTyping && (
             <div className="flex items-center gap-3 p-5 bg-white/5 border border-white/10 rounded-3xl w-fit text-premium-gold text-sm font-medium animate-pulse">
                <Loader2 className="w-5 h-5 animate-spin" /> 
                <span className="tracking-wide">L'esperto sta elaborando la tua visione...</span>
             </div>
          )}
       </div>
       <div className="p-6 md:p-10 bg-orange-600 border-t border-white/20">
          <div className="max-w-4xl mx-auto flex gap-4">
             <input 
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={e => e.key === 'ENTER' && handleSend()}
              placeholder="Rivolgiti al tuo esperto Chromo Therapy..." 
              className="flex-1 bg-white/5 border border-white/10 rounded-2xl px-8 py-5 focus:ring-2 focus:ring-premium-gold focus:outline-none text-lg text-white placeholder:text-white/20 transition-all focus:bg-white/10" 
             />
             <button onClick={handleSend} className="bg-premium-gold text-white px-8 rounded-2xl hover:bg-premium-gold/90 transition-all shadow-[0_0_20px_rgba(212,175,55,0.3)] active:scale-95 group">
                <Send className="w-7 h-7 group-hover:translate-x-1 group-hover:-translate-y-1 transition-transform" />
             </button>
          </div>
       </div>
    </div>
  );
}
