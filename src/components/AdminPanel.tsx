import React, { useState, useEffect } from 'react';
import { 
  DndContext, 
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  useSortable
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { 
  Save, 
  Plus, 
  Trash2, 
  GripVertical, 
  Check, 
  X,
  CreditCard,
  Settings,
  Users,
  Image as ImageIcon,
  MessageCircle,
  Menu as MenuIcon,
  Star,
  Upload,
  Sparkles
} from 'lucide-react';
import { AppConfig, PaymentMethod, TestimonialConfig, getAppConfig, updateAppConfig, getPaymentMethods, updatePaymentMethod } from '../services/configService';
import { collection, getDocs, query, orderBy } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { cn } from '../lib/utils';

function SortableItem({ method, onToggle }: { method: PaymentMethod, onToggle: (id: string) => void }) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
  } = useSortable({ id: method.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div 
      ref={setNodeRef} 
      style={style} 
      className="flex items-center gap-4 p-4 bg-white border border-gray-200 rounded-xl mb-2 shadow-sm"
    >
      <div {...attributes} {...listeners} className="cursor-grab text-gray-400">
        <GripVertical size={20} />
      </div>
      <div className="flex-1">
        <p className="font-bold text-gray-800">{method.name}</p>
        <p className="text-xs text-gray-500">{method.icon}</p>
      </div>
      <button 
        onClick={() => onToggle(method.id)}
        className={`px-3 py-1 rounded-full text-xs font-bold ${method.enabled ? 'bg-green-100 text-green-600' : 'bg-red-100 text-red-600'}`}
      >
        {method.enabled ? 'Attivo' : 'Disattivo'}
      </button>
    </div>
  );
}

export default function AdminPanel() {
  const [config, setConfig] = useState<AppConfig>({
    heroTitle: '',
    heroSubtitle: '',
    heroDescription: '',
    heroImage: 'https://picsum.photos/seed/fashion/1920/1080',
    premiumPrice: '',
    contactEmail: '',
    packages: [],
    testimonials: []
  });
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<'content' | 'payments' | 'testimonials' | 'users'>('content');
  const [loading, setLoading] = useState(true);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  useEffect(() => {
    async function init() {
      try {
        const c = await getAppConfig();
        if (c) setConfig(c);
        
        const p = await getPaymentMethods();
        setPaymentMethods(p);

        const uSnapshot = await getDocs(query(collection(db, 'users'), orderBy('createdAt', 'desc')));
        setUsers(uSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
      } catch (err: any) {
        console.error("Admin init error:", err);
      } finally {
        setLoading(false);
      }
    }
    init();
  }, []);

  const handleBootstrap = async () => {
    const defaultConfig: AppConfig = {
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
    };
    
    const defaultPayments: PaymentMethod[] = [
      { id: 'stripe', name: 'Stripe (Carta)', icon: '💳', order: 0, enabled: true },
      { id: 'paypal', name: 'PayPal', icon: '🅿️', order: 1, enabled: true }
    ];

    try {
      await updateAppConfig(defaultConfig);
      for (const p of defaultPayments) {
        await updatePaymentMethod(p);
      }
      setConfig(defaultConfig);
      setPaymentMethods(defaultPayments);
      alert("Database inizializzato con successo!");
    } catch (err) {
      alert("Errore durante il bootstrap: " + err);
    }
  };

  const handleConfigSave = async () => {
    await updateAppConfig(config);
    alert("Configurazione salvata!");
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>, callback: (url: string) => void) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    // Check size (max 2MB for base64 safety)
    if (file.size > 2 * 1024 * 1024) {
      alert("Immagine troppo grande. Massimo 2MB.");
      return;
    }

    const reader = new FileReader();
    reader.onloadend = () => {
      callback(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  const addTestimonial = () => {
    const newT: TestimonialConfig = {
      id: Math.random().toString(36).substr(2, 9),
      name: 'Nuovo Nome',
      role: 'Ruolo',
      content: 'Il contenuto della testimonianza...',
      avatar: 'https://i.pravatar.cc/150?u=' + Math.random(),
      rating: 5
    };
    setConfig({...config, testimonials: [...(config.testimonials || []), newT]});
  };

  const removeTestimonial = (id: string) => {
    setConfig({...config, testimonials: config.testimonials.filter(t => t.id !== id)});
  };

  const updateTestimonial = (id: string, updates: Partial<TestimonialConfig>) => {
    setConfig({
      ...config, 
      testimonials: config.testimonials.map(t => t.id === id ? {...t, ...updates} : t)
    });
  };

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;

    if (active.id !== over?.id) {
      setPaymentMethods((items) => {
        const oldIndex = items.findIndex(i => i.id === active.id);
        const newIndex = items.findIndex(i => i.id === over?.id);
        const newArray = arrayMove(items, oldIndex, newIndex);
        
        // Update orders in Firestore
        newArray.forEach((item, index) => {
          updatePaymentMethod({ ...item, order: index });
        });
        
        return newArray;
      });
    }
  };

  const togglePayment = (id: string) => {
    setPaymentMethods(prev => prev.map(m => {
      if (m.id === id) {
        const updated = { ...m, enabled: !m.enabled };
        updatePaymentMethod(updated);
        return updated;
      }
      return m;
    }));
  };

  if (loading) return <div className="p-20 text-center">Caricamento Backend...</div>;

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col md:flex-row">
      {/* Mobile Header */}
      <div className="md:hidden bg-white border-b border-gray-200 p-4 flex items-center justify-between sticky top-0 z-50 transition-all duration-300">
        <h2 className="text-lg font-serif font-bold text-accent-warm">Chromo Therapy Admin</h2>
        <button onClick={() => setIsSidebarOpen(!isSidebarOpen)} className="p-2 text-gray-600 active:scale-95">
          {isSidebarOpen ? <X size={24} /> : <MenuIcon size={24} />}
        </button>
      </div>

      {/* Sidebar */}
      <aside className={cn(
        "fixed inset-y-0 left-0 z-50 w-64 bg-white border-r border-gray-200 p-6 flex flex-col gap-2 transform transition-transform duration-300 ease-in-out md:relative md:translate-x-0 md:z-auto",
        isSidebarOpen ? "translate-x-0 shadow-2xl" : "-translate-x-full"
      )}>
        <div className="flex items-center justify-between mb-8">
          <h2 className="text-xl font-serif font-bold text-accent-warm hidden md:block">Chromo Therapy Admin</h2>
          <button onClick={() => setIsSidebarOpen(false)} className="md:hidden text-gray-400">
            <X size={24} />
          </button>
        </div>

        <nav className="flex flex-col gap-2">
          <button 
            onClick={() => { setActiveTab('content'); setIsSidebarOpen(false); }}
            className={cn(
              "flex items-center gap-3 p-3 rounded-xl transition-all font-medium text-sm",
              activeTab === 'content' ? "bg-accent-warm text-white shadow-md shadow-accent-warm/20" : "text-gray-600 hover:bg-gray-100"
            )}
          >
            <Settings size={18} /> Contenuti Hero
          </button>
          <button 
            onClick={() => { setActiveTab('testimonials'); setIsSidebarOpen(false); }}
            className={cn(
              "flex items-center gap-3 p-3 rounded-xl transition-all font-medium text-sm",
              activeTab === 'testimonials' ? "bg-accent-warm text-white shadow-md shadow-accent-warm/20" : "text-gray-600 hover:bg-gray-100"
            )}
          >
            <MessageCircle size={18} /> Testimonianze
          </button>
          <button 
            onClick={() => { setActiveTab('payments'); setIsSidebarOpen(false); }}
            className={cn(
              "flex items-center gap-3 p-3 rounded-xl transition-all font-medium text-sm",
              activeTab === 'payments' ? "bg-accent-warm text-white shadow-md shadow-accent-warm/20" : "text-gray-600 hover:bg-gray-100"
            )}
          >
            <CreditCard size={18} /> Pagamenti
          </button>
          <button 
            onClick={() => { setActiveTab('users'); setIsSidebarOpen(false); }}
            className={cn(
              "flex items-center gap-3 p-3 rounded-xl transition-all font-medium text-sm",
              activeTab === 'users' ? "bg-accent-warm text-white shadow-md shadow-accent-warm/20" : "text-gray-600 hover:bg-gray-100"
            )}
          >
            <Users size={18} /> Utenti Registrati
          </button>
        </nav>
      </aside>

      {/* Overlay for mobile sidebar */}
      {isSidebarOpen && (
        <div 
          className="fixed inset-0 bg-black/50 backdrop-blur-sm z-40 md:hidden"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}

      {/* Main Content */}
      <main className="flex-1 p-4 md:p-10 overflow-y-auto w-full transition-all duration-300">
        {activeTab === 'content' && (
          <div className="max-w-4xl mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
            <div className="bg-white p-6 md:p-8 rounded-3xl shadow-sm border border-gray-200 transition-all hover:shadow-md">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8">
                <div>
                  <h3 className="text-2xl font-serif font-bold tracking-tight">Testi & Immagini Hero</h3>
                  <p className="text-sm text-text-light">Gestisci l'impatto visivo principale dell'app.</p>
                </div>
                {!config.heroTitle && (
                  <button 
                    onClick={handleBootstrap}
                    className="text-xs bg-accent-cool/10 text-accent-cool px-4 py-2 rounded-full font-bold hover:bg-accent-cool/20 transition-colors"
                  >
                    Inizializza Database
                  </button>
                )}
              </div>
              
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
                <div className="space-y-6">
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-gray-400 mb-2 tracking-widest">Hero Title</label>
                    <input 
                      type="text" 
                      value={config.heroTitle}
                      onChange={e => setConfig({...config, heroTitle: e.target.value})}
                      className="w-full p-4 border border-gray-100 bg-gray-50/50 rounded-2xl focus:ring-2 focus:ring-accent-warm focus:bg-white transition-all outline-none text-sm font-medium"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-gray-400 mb-2 tracking-widest text-text-dark">Hero Description</label>
                    <textarea 
                      value={config.heroDescription}
                      onChange={e => setConfig({...config, heroDescription: e.target.value})}
                      className="w-full p-4 border border-gray-100 bg-gray-50/50 rounded-2xl focus:ring-2 focus:ring-accent-warm focus:bg-white transition-all outline-none h-40 text-sm leading-relaxed text-text-dark"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-gray-400 mb-2 tracking-widest">Prezzo Premium</label>
                      <input 
                        type="text" 
                        value={config.premiumPrice}
                        onChange={e => setConfig({...config, premiumPrice: e.target.value})}
                        className="w-full p-4 border border-gray-100 bg-gray-50/50 rounded-2xl focus:ring-2 focus:ring-accent-warm focus:bg-white transition-all outline-none font-mono text-text-dark"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-gray-400 mb-2 tracking-widest">Email Assistenza</label>
                      <input 
                        type="email" 
                        value={config.contactEmail}
                        onChange={e => setConfig({...config, contactEmail: e.target.value})}
                        className="w-full p-4 border border-gray-100 bg-gray-50/50 rounded-2xl focus:ring-2 focus:ring-accent-warm focus:bg-white transition-all outline-none text-text-dark"
                      />
                    </div>
                  </div>
                </div>

                <div className="space-y-6">
                  <label className="block text-[10px] font-bold uppercase text-gray-400 mb-2 tracking-widest text-text-dark">Immagine Hero (Background)</label>
                  <div className="relative aspect-[16/10] bg-gray-100 rounded-2xl overflow-hidden border-2 border-dashed border-gray-200 flex flex-col items-center justify-center group transition-all hover:border-accent-warm/50">
                    {config.heroImage ? (
                      <>
                        <img src={config.heroImage} className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" />
                        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-4 backdrop-blur-sm">
                          <label className="cursor-pointer bg-white text-text-dark px-5 py-2.5 rounded-2xl text-xs font-bold flex items-center gap-2 hover:scale-105 transition-all shadow-xl active:scale-95">
                            <Upload size={16} /> Cambia Foto
                            <input type="file" className="hidden" accept="image/*" onChange={e => handleFileUpload(e, (url) => setConfig({...config, heroImage: url}))} />
                          </label>
                          <button 
                            onClick={() => setConfig({...config, heroImage: 'https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&q=80&w=1920'})}
                            className="bg-black/20 hover:bg-black/40 text-white px-4 py-2.5 rounded-2xl text-xs font-bold transition-all"
                          >
                            Ripristina Originale
                          </button>
                        </div>
                      </>
                    ) : (
                      <label className="cursor-pointer flex flex-col items-center gap-4 p-8 text-center group">
                         <div className="w-16 h-16 bg-white rounded-2xl flex items-center justify-center shadow-sm group-hover:scale-110 transition-transform">
                           <ImageIcon className="text-gray-300 w-8 h-8" />
                         </div>
                         <div>
                            <span className="block text-sm font-bold text-gray-600">Scegli una foto bellissima</span>
                            <span className="text-[10px] text-gray-400 uppercase tracking-widest font-bold">Max 2MB • 1920x1080</span>
                         </div>
                         <input type="file" className="hidden" accept="image/*" onChange={e => handleFileUpload(e, (url) => setConfig({...config, heroImage: url}))} />
                      </label>
                    )}
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-white p-6 md:p-8 rounded-3xl shadow-sm border border-gray-200">
              <h3 className="text-xl font-serif font-bold mb-6">Piani & Tariffe</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
                {config.packages?.map((pkg, idx) => (
                  <div key={pkg.id} className="p-6 bg-gray-50/50 rounded-3xl border border-gray-100 transition-all hover:bg-white hover:border-accent-warm/20 hover:shadow-lg">
                    <div className="mb-4 text-text-dark">
                      <label className="block text-[10px] font-bold uppercase text-gray-400 mb-1">Nome Piano</label>
                      <input 
                        type="text" 
                        value={pkg.name}
                        onChange={e => {
                          const newPkgs = [...config.packages];
                          newPkgs[idx].name = e.target.value;
                          setConfig({...config, packages: newPkgs});
                        }}
                        className="w-full p-2 bg-transparent border-b border-gray-200 focus:border-accent-warm transition-colors outline-none text-base font-bold text-text-dark"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-gray-400 mb-1">Costo</label>
                      <input 
                        type="text" 
                        value={pkg.price}
                        onChange={e => {
                          const newPkgs = [...config.packages];
                          newPkgs[idx].price = e.target.value;
                          setConfig({...config, packages: newPkgs});
                        }}
                        className="w-full p-2 bg-transparent border-b border-gray-200 focus:border-accent-warm transition-colors outline-none text-lg font-mono font-bold text-accent-warm"
                      />
                    </div>
                  </div>
                ))}
              </div>
              
              <button 
                onClick={handleConfigSave}
                className="w-full py-5 bg-accent-warm text-white font-bold rounded-2xl flex items-center justify-center gap-3 hover:bg-accent-warm/90 transition-all shadow-xl shadow-accent-warm/20 active:scale-[0.98]"
              >
                <Save size={22} /> Salva Configurazione Globale
              </button>
            </div>
          </div>
        )}

        {activeTab === 'testimonials' && (
          <div className="max-w-5xl mx-auto animate-in fade-in slide-in-from-bottom-4 duration-500">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-10">
               <div>
                <h3 className="text-3xl font-serif font-bold tracking-tight">Social Proof</h3>
                <p className="text-sm text-text-light">Cosa dicono i clienti di Chromo Therapy.</p>
               </div>
               <button 
                onClick={addTestimonial}
                className="bg-accent-warm text-white px-6 py-3 rounded-2xl text-sm font-bold flex items-center gap-2 hover:bg-accent-warm/90 active:scale-95 transition-all shadow-lg shadow-accent-warm/10"
               >
                 <Plus size={20} /> Carica Recensione
               </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
               {(config.testimonials || []).map((t) => (
                 <div key={t.id} className="bg-white p-6 rounded-[2.5rem] border border-gray-100 shadow-sm relative group transition-all hover:shadow-xl hover:-translate-y-1">
                    <button 
                      onClick={() => removeTestimonial(t.id)}
                      className="absolute top-4 right-4 p-2.5 text-gray-300 hover:text-red-500 hover:bg-red-50 rounded-full opacity-0 group-hover:opacity-100 transition-all active:scale-90"
                    >
                      <Trash2 size={18} />
                    </button>

                    <div className="flex flex-col items-center text-center gap-4 mb-6">
                      <div className="relative w-20 h-20 rounded-3xl bg-gray-50 overflow-hidden border-2 border-gray-50 flex-shrink-0 shadow-inner group/avatar">
                        <img src={t.avatar} className="w-full h-full object-cover" />
                        <label className="absolute inset-0 bg-black/50 opacity-0 group-hover/avatar:opacity-100 transition-opacity flex items-center justify-center cursor-pointer backdrop-blur-xs">
                          <Upload size={18} className="text-white" />
                          <input type="file" className="hidden" accept="image/*" onChange={e => handleFileUpload(e, (url) => updateTestimonial(t.id, {avatar: url}))} />
                        </label>
                      </div>
                      <div className="w-full">
                        <input 
                          type="text" 
                          value={t.name}
                          onChange={e => updateTestimonial(t.id, {name: e.target.value})}
                          placeholder="Nome Cliente"
                          className="block w-full font-bold text-xl text-center focus:outline-none focus:text-accent-warm bg-transparent text-text-dark"
                        />
                        <input 
                          type="text" 
                          value={t.role}
                          onChange={e => updateTestimonial(t.id, {role: e.target.value})}
                          placeholder="Titolo/Ruolo"
                          className="block w-full text-[10px] uppercase font-bold tracking-widest text-text-light text-center focus:outline-none bg-transparent"
                        />
                      </div>
                    </div>

                    <textarea 
                      value={t.content}
                      onChange={e => updateTestimonial(t.id, {content: e.target.value})}
                      placeholder="Scrivi qui la recensione..."
                      className="w-full p-4 bg-gray-50/50 rounded-3xl border-2 border-transparent focus:border-accent-warm/20 focus:bg-white transition-all outline-none text-sm leading-relaxed italic mb-6 h-36 resize-none text-text-dark"
                    />

                    <div className="flex items-center justify-between border-t border-gray-50 pt-4">
                      <div className="flex gap-1">
                        {[1,2,3,4,5].map(star => (
                          <button 
                            key={star}
                            onClick={() => updateTestimonial(t.id, {rating: star})}
                            className={cn("transition-transform active:scale-125", star <= t.rating ? "text-yellow-400" : "text-gray-200")}
                          >
                            <Star size={18} fill={star <= t.rating ? "currentColor" : "none"} />
                          </button>
                        ))}
                      </div>
                      <div className="flex items-center gap-1.5 px-3 py-1 bg-green-50 text-green-600 rounded-full">
                         <Check size={10} strokeWidth={4} />
                         <span className="text-[9px] font-bold uppercase tracking-tighter">Verificato</span>
                      </div>
                    </div>
                 </div>
               ))}
            </div>

            <div className="mt-16 flex justify-center pb-20">
              <button 
                onClick={handleConfigSave}
                className="max-w-md w-full py-5 bg-text-dark text-white font-bold rounded-2xl flex items-center justify-center gap-3 hover:bg-black transition-all shadow-2xl active:scale-[0.98] group"
              >
                <Save size={22} className="group-hover:rotate-12 transition-transform" /> 
                <span>Salva Recensioni</span>
              </button>
            </div>
          </div>
        )}

        {activeTab === 'payments' && (
          <div className="max-w-3xl mx-auto animate-in fade-in slide-in-from-bottom-4 duration-500">
            <h3 className="text-3xl font-serif font-bold mb-2 tracking-tight">Cassa & Gateway</h3>
            <p className="text-sm text-text-light mb-10">Configura l'ordine dei metodi di pagamento.</p>
            
            <div className="bg-white p-4 md:p-8 rounded-[2.5rem] border border-gray-100 shadow-sm mb-10">
              <DndContext 
                sensors={sensors}
                collisionDetection={closestCenter}
                onDragEnd={handleDragEnd}
              >
                <SortableContext 
                  items={paymentMethods.map(p => p.id)}
                  strategy={verticalListSortingStrategy}
                >
                  <div className="space-y-4">
                    {paymentMethods.map((method) => (
                      <SortableItem key={method.id} method={method} onToggle={togglePayment} />
                    ))}
                  </div>
                </SortableContext>
              </DndContext>
            </div>
            
            <div className="flex items-center justify-center p-8 border-2 border-dashed border-gray-200 rounded-[2rem] group hover:border-accent-warm/40 transition-colors">
              <button className="flex items-center gap-3 text-accent-warm font-bold hover:scale-105 transition-transform active:scale-95">
                <Plus size={24} className="bg-accent-warm/10 p-1.5 rounded-lg" />
                <span>Integra nuovo processore</span>
              </button>
            </div>
          </div>
        )}

        {activeTab === 'users' && (
          <div className="max-w-6xl mx-auto animate-in fade-in slide-in-from-bottom-4 duration-500">
            <div className="flex justify-between items-center mb-8 px-2">
              <h3 className="text-3xl font-serif font-bold tracking-tight">Database Utenti</h3>
              <div className="hidden sm:flex items-center gap-2 px-4 py-2 bg-white rounded-xl border border-gray-100 shadow-sm text-sm font-medium text-text-light">
                <Users size={16} /> {users.length} Registrati
              </div>
            </div>

            <div className="bg-white rounded-[2.5rem] shadow-sm border border-gray-100 overflow-hidden ring-1 ring-gray-100/50">
              <div className="overflow-x-auto text-text-dark">
                <table className="w-full text-left min-w-[700px]">
                  <thead>
                    <tr className="bg-gray-50/50 border-b border-gray-100 text-[10px] font-bold uppercase tracking-widest text-gray-400">
                      <th className="p-6">Profilo Utente</th>
                      <th className="p-6">Contatti</th>
                      <th className="p-6 text-center">Status Account</th>
                      <th className="p-6 text-center">Metriche</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {users.map(u => (
                      <tr key={u.id} className="group hover:bg-gray-50/80 transition-colors">
                        <td className="p-6">
                          <div className="flex items-center gap-4">
                            <div className="w-12 h-12 bg-gray-100 rounded-2xl flex items-center justify-center text-gray-400 overflow-hidden border border-gray-100 group-hover:scale-110 transition-transform shadow-inner">
                              {u.avatar ? <img src={u.avatar} className="w-full h-full object-cover" /> : <Users size={20} />}
                            </div>
                            <div>
                               <p className="font-bold text-sm text-text-dark">{u.displayName || 'Utente'}</p>
                               <p className="text-[10px] text-text-light">ID: {u.id.substring(0,8)}...</p>
                            </div>
                          </div>
                        </td>
                        <td className="p-6">
                           <span className="text-sm text-gray-600 font-medium">{u.email}</span>
                        </td>
                        <td className="p-6 text-center">
                            <span className={cn(
                              "px-3 py-1.5 rounded-2xl text-[10px] font-bold uppercase tracking-wider shadow-sm",
                              u.level === 'premium' ? "bg-premium-gold/10 text-premium-gold" : "bg-white border border-gray-100 text-gray-400"
                            )}>
                              {u.level}
                            </span>
                        </td>
                        <td className="p-6">
                          <div className="flex items-center justify-center gap-2">
                            <div className="flex flex-col items-center">
                              <span className="text-lg font-mono font-bold text-text-dark">{u.analysisCount || 0}</span>
                              <span className="text-[8px] uppercase font-bold text-gray-400 tracking-tighter text-text-dark">Analisi</span>
                            </div>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
