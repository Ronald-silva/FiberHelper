
import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ServiceOrder, PhotoRecord, MaterialItem, PhotoCategory } from '../types';
import { storageService } from '../services/storageService';
import { ocrService } from '../services/ocrService';
import { watermarkImage } from '../utils/imageUtils';
import Layout from '../components/Layout';
import { QUICK_PHRASES, REQUIRED_PHOTOS } from '../constants';

const OSDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [order, setOrder] = useState<ServiceOrder | null>(null);
  const [activeTab, setActiveTab] = useState<'fotos' | 'materiais' | 'notas'>('fotos');
  const [isOcrLoading, setIsOcrLoading] = useState(false);
  const [previewPhoto, setPreviewPhoto] = useState<PhotoRecord | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<PhotoCategory>(PhotoCategory.OUTROS);
  const [showQuickPhrases, setShowQuickPhrases] = useState(false);
  const [showFinalizationModal, setShowFinalizationModal] = useState(false);
  const [finalizationStep, setFinalizationStep] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (id) {
      loadOrder(id);
    }
  }, [id]);

  const loadOrder = async (orderId: string) => {
    const orders = await storageService.getAllOrders();
    const found = orders.find(o => o.id === orderId);
    if (found) {
      setOrder(found);
    } else {
      navigate('/');
    }
  };

  const updateOrder = async (updated: ServiceOrder) => {
    setOrder(updated);
    await storageService.saveOrder(updated);
  };

  const handleToggleMaterial = (matId: string) => {
    if (!order) return;
    const newMats = order.materials.map(m => 
      m.id === matId ? { ...m, selected: !m.selected } : m
    );
    updateOrder({ ...order, materials: newMats });
  };

  const handleMaterialQty = (matId: string, delta: number) => {
    if (!order) return;
    const newMats = order.materials.map(m => 
      m.id === matId ? { ...m, quantity: Math.max(0, m.quantity + delta), selected: true } : m
    );
    updateOrder({ ...order, materials: newMats });
  };

  const handleAddPhotoClick = () => {
    setShowCategoryModal(true);
  };

  const handleCategorySelect = (category: PhotoCategory) => {
    setSelectedCategory(category);
    setShowCategoryModal(false);
    fileInputRef.current?.click();
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || !order) return;
    const files = Array.from(e.target.files) as File[];

    files.forEach(file => {
      const reader = new FileReader();
      reader.onload = async (ev) => {
        const dataUrl = ev.target?.result as string;
        const timestamp = new Date().toLocaleString('pt-BR');
        const watermarked = await watermarkImage(dataUrl, `OS: ${order.osNumber} - ${order.type}`, timestamp);

        const newPhoto: PhotoRecord = {
          id: crypto.randomUUID(),
          dataUrl: watermarked,
          label: selectedCategory,
          timestamp,
          category: selectedCategory
        };
        const updatedPhotos = [...order.photos, newPhoto];
        updateOrder({ ...order, photos: updatedPhotos });
      };
      reader.readAsDataURL(file);
    });
  };

  const handleOCR = async (photo: PhotoRecord) => {
    if (!order) return;
    setIsOcrLoading(true);
    try {
      const text = await ocrService.extractText(photo.dataUrl);
      const serialMatch = text.match(/SN:\s*([A-Z0-9]+)/i);
      if (serialMatch && serialMatch[1]) {
        updateOrder({ ...order, serialNumber: serialMatch[1].toUpperCase() });
      } else {
        alert("Texto extraído:\n" + text);
      }
    } catch (e) {
      alert("Falha no OCR");
    } finally {
      setIsOcrLoading(false);
    }
  };

  const startVoiceSerial = () => {
    if (!('webkitSpeechRecognition' in window)) {
      alert("Comando de voz não suportado.");
      return;
    }
    const SpeechRecognition = (window as any).webkitSpeechRecognition;
    const recognition = new SpeechRecognition();
    recognition.lang = 'pt-BR';
    recognition.onstart = () => setIsListening(true);
    recognition.onend = () => setIsListening(false);
    recognition.onresult = (event: any) => {
      const result = event.results[0][0].transcript.toUpperCase().replace(/\s/g, '');
      if (order) updateOrder({ ...order, serialNumber: result });
    };
    recognition.start();
  };

  // FUNÇÃO DE BAIXA INTELIGENTE: Gera o texto para colar no WFM
  const copyMaterialsToWfm = () => {
    if (!order) return;
    const selectedMats = order.materials.filter(m => m.selected);
    if (selectedMats.length === 0) {
      alert("Nenhum material selecionado!");
      return;
    }
    
    const matText = selectedMats
      .map(m => `• ${m.name}: ${m.quantity} ${m.unit}`)
      .join('\n');
    
    const finalBaixa = `--- BAIXA DE MATERIAIS OS ${order.osNumber} ---\n${matText}\nSN: ${order.serialNumber || 'N/A'}`;
    
    navigator.clipboard.writeText(finalBaixa);
    alert("Lista de materiais copiada! Vá ao WFM e cole no campo de baixa.");
  };

  const generateFullSummary = () => {
    if (!order) return;
    const selectedMats = order.materials.filter(m => m.selected);
    const matText = selectedMats.map(m => `${m.quantity}${m.unit} ${m.name}`).join(', ');
    const summary = `FINALIZAÇÃO OS ${order.osNumber}\nServiço: ${order.type}\nSerial: ${order.serialNumber || 'N/A'}\nMAC: ${order.macAddress || 'N/A'}\nMateriais: ${matText}\nObs: ${order.notes || 'Sem observações'}`;
    
    navigator.clipboard.writeText(summary);
    alert("Resumo completo copiado!");
  };

  const handleDownloadPhoto = (photo: PhotoRecord) => {
    const a = document.createElement('a');
    a.href = photo.dataUrl;
    const categorySlug = (photo.category || 'foto').replace(/[^a-zA-Z0-9]/g, '_');
    a.download = `OS_${order?.osNumber}_${categorySlug}_${photo.id.slice(0,4)}.jpg`;
    a.click();
  };

  // Download de todas as fotos em lote
  const handleDownloadAllPhotos = async () => {
    if (!order || order.photos.length === 0) {
      alert('Nenhuma foto para baixar!');
      return;
    }

    for (let i = 0; i < order.photos.length; i++) {
      const photo = order.photos[i];
      const categorySlug = (photo.category || 'foto').replace(/[^a-zA-Z0-9]/g, '_');
      const a = document.createElement('a');
      a.href = photo.dataUrl;
      a.download = `OS_${order.osNumber}_${String(i + 1).padStart(2, '0')}_${categorySlug}.jpg`;
      a.click();
      // Pequeno delay entre downloads para não sobrecarregar
      await new Promise(resolve => setTimeout(resolve, 300));
    }

    alert(`${order.photos.length} foto(s) baixada(s)!`);
  };

  // Função para copiar campo individual
  const copyToClipboard = (text: string, fieldName: string) => {
    if (!text) {
      alert(`${fieldName} está vazio!`);
      return;
    }
    navigator.clipboard.writeText(text);
    alert(`${fieldName} copiado!`);
  };

  // Inserir frase pronta nas notas
  const insertQuickPhrase = (phrase: string) => {
    if (!order) return;
    const currentNotes = order.notes || '';
    const newNotes = currentNotes ? `${currentNotes}\n${phrase}` : phrase;
    updateOrder({ ...order, notes: newNotes });
    setShowQuickPhrases(false);
  };

  // === ASSISTENTE DE FINALIZAÇÃO WFM ===

  // Verifica pendências antes de finalizar
  const getPendencias = () => {
    if (!order) return [];
    const pendencias: { tipo: string; descricao: string; critico: boolean }[] = [];

    // Verifica fotos obrigatórias
    const requiredPhotos = REQUIRED_PHOTOS[order.type] || [];
    requiredPhotos.forEach(cat => {
      if (!order.photos.some(p => p.category === cat)) {
        pendencias.push({ tipo: 'foto', descricao: `Foto: ${cat}`, critico: true });
      }
    });

    // Verifica campos essenciais
    if (!order.serialNumber) {
      pendencias.push({ tipo: 'campo', descricao: 'Serial Number não preenchido', critico: true });
    }
    if (!order.macAddress) {
      pendencias.push({ tipo: 'campo', descricao: 'MAC Address não preenchido', critico: false });
    }
    if (!order.notes || order.notes.trim().length < 10) {
      pendencias.push({ tipo: 'campo', descricao: 'Observações muito curtas', critico: false });
    }
    if (order.materials.filter(m => m.selected).length === 0) {
      pendencias.push({ tipo: 'material', descricao: 'Nenhum material selecionado', critico: false });
    }

    return pendencias;
  };

  // Gera texto formatado para MATERIAIS no WFM
  const getMateriaisWFM = () => {
    if (!order) return '';
    const selected = order.materials.filter(m => m.selected);
    if (selected.length === 0) return 'Nenhum material utilizado';
    return selected.map(m => `${m.quantity} ${m.unit} - ${m.name}`).join('\n');
  };

  // Gera texto formatado para OBSERVAÇÕES no WFM
  const getObservacoesWFM = () => {
    if (!order) return '';
    let obs = order.notes || 'Serviço executado com sucesso.';
    if (order.serialNumber) obs += `\nSN: ${order.serialNumber}`;
    if (order.macAddress) obs += `\nMAC: ${order.macAddress}`;
    return obs;
  };

  // Gera resumo completo para colar
  const getResumoCompleto = () => {
    if (!order) return '';
    const materiais = order.materials.filter(m => m.selected).map(m => `${m.quantity}${m.unit} ${m.name}`).join(', ');
    return `OS: ${order.osNumber}
Tipo: ${order.type}
Cliente: ${order.customerName || 'N/A'}
SN: ${order.serialNumber || 'N/A'}
MAC: ${order.macAddress || 'N/A'}
Materiais: ${materiais || 'Nenhum'}
Obs: ${order.notes || 'Serviço executado com sucesso.'}`;
  };

  // Abre o assistente de finalização
  const openFinalizationAssistant = () => {
    setFinalizationStep(0);
    setShowFinalizationModal(true);
  };

  if (!order) return null;

  const pendencias = getPendencias();

  return (
    <Layout title={`OS ${order.osNumber}`} showBack>
      <div className="space-y-6">
        {/* Status Card */}
        <div className="bg-slate-800 rounded-2xl p-5 border border-slate-700 shadow-xl">
          <div className="flex justify-between items-center mb-4">
            <div className="flex items-center gap-2">
              <span className="text-blue-400 font-bold">{order.type}</span>
              <button
                onClick={() => copyToClipboard(order.osNumber, 'Nº OS')}
                className="bg-slate-700 hover:bg-slate-600 px-2 py-1 rounded text-[9px] font-bold text-slate-300 flex items-center gap-1"
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 5H6a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2v-1M8 5a2 2 0 002 2h2a2 2 0 002-2M8 5a2 2 0 012-2h2a2 2 0 012 2" /></svg>
                OS
              </button>
            </div>
            <button
              onClick={() => updateOrder({ ...order, completedAt: order.completedAt ? undefined : Date.now() })}
              className={`text-[10px] font-bold px-3 py-1 rounded-full border ${order.completedAt ? 'bg-green-500/20 text-green-500 border-green-500/50' : 'bg-blue-500 text-white border-blue-400'}`}
            >
              {order.completedAt ? 'CONCLUÍDA' : 'FINALIZAR'}
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="relative">
              <label className="text-slate-500 text-[10px] font-bold uppercase block mb-1">Serial (OCR/Voz)</label>
              <div className="flex gap-1">
                <input
                  type="text"
                  value={order.serialNumber || ''}
                  onChange={(e) => updateOrder({ ...order, serialNumber: e.target.value.toUpperCase() })}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2 text-xs font-mono text-blue-400"
                  placeholder="SN..."
                />
                <button
                  onClick={() => copyToClipboard(order.serialNumber || '', 'Serial')}
                  className="p-2 rounded-lg bg-slate-700 hover:bg-slate-600"
                  title="Copiar Serial"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 5H6a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2v-1M8 5a2 2 0 002 2h2a2 2 0 002-2M8 5a2 2 0 012-2h2a2 2 0 012 2" /></svg>
                </button>
                <button onClick={startVoiceSerial} className={`p-2 rounded-lg ${isListening ? 'bg-red-500 animate-pulse' : 'bg-slate-700'}`}>
                   <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-20a3 3 0 013 3v10a3 3 0 01-3 3.5m0-13.5a3 3 0 00-3 3v10a3 3 0 003 3.5" /></svg>
                </button>
              </div>
            </div>
            <div>
              <label className="text-slate-500 text-[10px] font-bold uppercase block mb-1">MAC Address</label>
              <div className="flex gap-1">
                <input
                  type="text"
                  value={order.macAddress || ''}
                  onChange={(e) => updateOrder({ ...order, macAddress: e.target.value.toUpperCase() })}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2 text-xs font-mono"
                  placeholder="MAC..."
                />
                <button
                  onClick={() => copyToClipboard(order.macAddress || '', 'MAC')}
                  className="p-2 rounded-lg bg-slate-700 hover:bg-slate-600"
                  title="Copiar MAC"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 5H6a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2v-1M8 5a2 2 0 002 2h2a2 2 0 002-2M8 5a2 2 0 012-2h2a2 2 0 012 2" /></svg>
                </button>
              </div>
            </div>
          </div>

          {/* Campos extras do WFM (quando importado via print) */}
          {(order.customerName || order.address || order.contractId) && (
            <div className="mt-4 pt-4 border-t border-slate-700 space-y-3">
              {order.customerName && (
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-slate-500 text-[9px] font-bold uppercase">Cliente</span>
                    <p className="text-xs text-white font-bold">{order.customerName}</p>
                  </div>
                  <button
                    onClick={() => copyToClipboard(order.customerName || '', 'Nome')}
                    className="p-1.5 rounded bg-slate-700 hover:bg-slate-600"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 5H6a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2v-1M8 5a2 2 0 002 2h2a2 2 0 002-2M8 5a2 2 0 012-2h2a2 2 0 012 2" /></svg>
                  </button>
                </div>
              )}

              {order.address && (
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1">
                    <span className="text-slate-500 text-[9px] font-bold uppercase">Endereço</span>
                    <p className="text-[11px] text-slate-300">{order.address}</p>
                  </div>
                  <button
                    onClick={() => copyToClipboard(order.address || '', 'Endereço')}
                    className="p-1.5 rounded bg-slate-700 hover:bg-slate-600 flex-shrink-0"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 5H6a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2v-1M8 5a2 2 0 002 2h2a2 2 0 002-2M8 5a2 2 0 012-2h2a2 2 0 012 2" /></svg>
                  </button>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                {order.contractId && (
                  <div className="bg-slate-900/50 rounded-lg p-2">
                    <span className="text-slate-500 text-[8px] font-bold uppercase">Contrato</span>
                    <p className="text-[10px] text-blue-400 font-mono">{order.contractId}</p>
                  </div>
                )}
                {order.latitude && order.longitude && (
                  <button
                    onClick={() => window.open(`https://www.google.com/maps?q=${order.latitude},${order.longitude}`, '_blank')}
                    className="bg-green-600/20 hover:bg-green-600/30 rounded-lg p-2 text-left border border-green-600/30"
                  >
                    <span className="text-green-400 text-[8px] font-bold uppercase">Abrir no Maps</span>
                    <p className="text-[9px] text-green-300 font-mono">{order.latitude?.slice(0,8)}, {order.longitude?.slice(0,9)}</p>
                  </button>
                )}
              </div>

              {order.networkPath && (
                <div className="bg-slate-900/50 rounded-lg p-2">
                  <span className="text-slate-500 text-[8px] font-bold uppercase">Caminho de Rede</span>
                  <p className="text-[9px] text-slate-400 font-mono break-all">{order.networkPath}</p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Navigation Tabs */}
        <div className="flex gap-1 p-1 bg-slate-900 rounded-xl border border-slate-800">
          {(['fotos', 'materiais', 'notas'] as const).map(tab => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`flex-1 py-2 rounded-lg text-[10px] font-bold uppercase transition-all ${activeTab === tab ? 'bg-slate-700 text-white' : 'text-slate-500'}`}
            >
              {tab}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="min-h-[300px]">
          {activeTab === 'fotos' && (
            <div className="space-y-3">
              {/* Checklist de Fotos Obrigatórias */}
              {REQUIRED_PHOTOS[order.type] && (
                <div className="bg-slate-800 rounded-xl border border-slate-700 p-3">
                  <p className="text-[10px] font-bold text-slate-400 uppercase mb-2">Fotos Obrigatórias para {order.type}</p>
                  <div className="flex flex-wrap gap-2">
                    {REQUIRED_PHOTOS[order.type].map((reqPhoto) => {
                      const hasPhoto = order.photos.some(p => p.category === reqPhoto);
                      return (
                        <div
                          key={reqPhoto}
                          className={`text-[9px] px-2 py-1 rounded-full flex items-center gap-1 ${
                            hasPhoto
                              ? 'bg-green-500/20 text-green-400 border border-green-500/50'
                              : 'bg-red-500/20 text-red-400 border border-red-500/50'
                          }`}
                        >
                          {hasPhoto ? (
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                          ) : (
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>
                          )}
                          {reqPhoto}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Botão Download Todas */}
              {order.photos.length > 0 && (
                <button
                  onClick={handleDownloadAllPhotos}
                  className="w-full bg-green-600/20 hover:bg-green-600/30 text-green-400 py-3 rounded-xl text-xs font-bold border border-green-600/50 flex items-center justify-center gap-2 transition-all"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /></svg>
                  BAIXAR TODAS AS FOTOS ({order.photos.length})
                </button>
              )}

              <div className="grid grid-cols-2 gap-3">
              {order.photos.map(photo => (
                <div key={photo.id} className="bg-slate-800 rounded-xl overflow-hidden border border-slate-700 group">
                  <img src={photo.dataUrl} className="w-full h-32 object-cover" onClick={() => setPreviewPhoto(photo)} />
                  <div className="p-2">
                    <span className="text-[8px] font-bold text-blue-400 bg-blue-500/20 px-2 py-0.5 rounded-full">
                      {photo.category || photo.label}
                    </span>
                    <div className="flex justify-between mt-2">
                      <button onClick={() => handleOCR(photo)} className="text-[9px] font-bold text-green-400 bg-green-500/20 px-2 py-1 rounded">OCR</button>
                      <button onClick={() => updateOrder({...order, photos: order.photos.filter(p => p.id !== photo.id)})} className="text-red-500 bg-red-500/20 p-1 rounded">
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                      </button>
                    </div>
                  </div>
                </div>
              ))}
              <button onClick={handleAddPhotoClick} className="h-40 border-2 border-dashed border-slate-700 rounded-xl flex flex-col items-center justify-center text-slate-500 bg-slate-800/20 hover:bg-slate-800/40 transition-all">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 mb-2" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
                <span className="text-[10px] font-bold">ADD FOTO</span>
              </button>
              <input type="file" multiple accept="image/*" className="hidden" ref={fileInputRef} onChange={handleFileUpload} />
              </div>
            </div>
          )}

          {activeTab === 'materiais' && (
            <div className="space-y-2">
              <button 
                onClick={copyMaterialsToWfm}
                className="w-full bg-slate-700 text-blue-400 py-3 rounded-xl text-xs font-bold border border-slate-600 mb-4 flex items-center justify-center gap-2"
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 5H6a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2v-1M8 5a2 2 0 002 2h2a2 2 0 002-2M8 5a2 2 0 012-2h2a2 2 0 012 2" /></svg>
                COPIAR SÓ MATERIAIS PARA WFM
              </button>
              {order.materials.map(mat => (
                <div key={mat.id} className={`p-3 rounded-xl border flex items-center justify-between ${mat.selected ? 'bg-blue-600/10 border-blue-500/50' : 'bg-slate-900 border-slate-800 opacity-60'}`}>
                  <div className="flex items-center gap-3" onClick={() => handleToggleMaterial(mat.id)}>
                    <div className={`w-5 h-5 rounded border ${mat.selected ? 'bg-blue-600 border-blue-600' : 'border-slate-700'}`}></div>
                    <span className="text-xs font-bold">{mat.name}</span>
                  </div>
                  <div className="flex items-center gap-2 bg-slate-900 rounded-lg p-1 border border-slate-800">
                    <button onClick={() => handleMaterialQty(mat.id, -1)} className="px-2 text-slate-400 font-bold">-</button>
                    <span className="text-blue-400 font-mono text-sm min-w-[20px] text-center">{mat.quantity}</span>
                    <button onClick={() => handleMaterialQty(mat.id, 1)} className="px-2 text-slate-400 font-bold">+</button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'notas' && (
            <div className="space-y-3">
              {/* Botão Frases Prontas */}
              <button
                onClick={() => setShowQuickPhrases(!showQuickPhrases)}
                className="w-full bg-purple-600/20 hover:bg-purple-600/30 text-purple-400 py-3 rounded-xl text-xs font-bold border border-purple-600/50 flex items-center justify-center gap-2 transition-all"
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" /></svg>
                {showQuickPhrases ? 'OCULTAR FRASES PRONTAS' : 'FRASES PRONTAS'}
              </button>

              {/* Lista de Frases Prontas */}
              {showQuickPhrases && (
                <div className="bg-slate-800 rounded-xl border border-slate-700 p-2 max-h-48 overflow-y-auto">
                  <div className="flex flex-wrap gap-2">
                    {QUICK_PHRASES.map((phrase, idx) => (
                      <button
                        key={idx}
                        onClick={() => insertQuickPhrase(phrase)}
                        className="text-[10px] bg-slate-700 hover:bg-purple-600/30 hover:text-purple-300 px-3 py-2 rounded-lg transition-all border border-slate-600 hover:border-purple-500"
                      >
                        {phrase}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Textarea */}
              <textarea
                value={order.notes || ''}
                onChange={(e) => updateOrder({ ...order, notes: e.target.value })}
                className="w-full bg-slate-800 border border-slate-700 rounded-xl p-4 h-52 text-sm outline-none focus:ring-1 focus:ring-blue-500"
                placeholder="Relato técnico... Use as frases prontas acima para agilizar!"
              />
            </div>
          )}
        </div>

        {/* Final Actions */}
        <div className="pt-6 pb-12 space-y-3">
          {/* Botão Principal - Assistente de Finalização */}
          <button
            onClick={openFinalizationAssistant}
            className="w-full bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-500 hover:to-emerald-500 text-white font-black py-5 rounded-2xl shadow-lg shadow-green-600/30 flex items-center justify-center gap-3 transition-all active:scale-95 border border-green-400/30"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            FINALIZAR NO WFM
            {pendencias.filter(p => p.critico).length > 0 && (
              <span className="bg-red-500 text-white text-[10px] px-2 py-0.5 rounded-full font-bold">
                {pendencias.filter(p => p.critico).length} pendência(s)
              </span>
            )}
          </button>

          {/* Botão Secundário - Copiar Resumo */}
          <button
            onClick={generateFullSummary}
            className="w-full bg-slate-700 hover:bg-slate-600 text-white font-bold py-3 rounded-xl flex items-center justify-center gap-2 transition-all text-sm"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" /></svg>
            Copiar Resumo Rápido
          </button>
        </div>
      </div>

      {/* Preview Modal */}
      {previewPhoto && (
        <div className="fixed inset-0 z-50 bg-black flex flex-col items-center justify-center p-4" onClick={() => setPreviewPhoto(null)}>
          <img src={previewPhoto.dataUrl} className="max-w-full max-h-[80vh] rounded-lg shadow-2xl" />
          <button onClick={() => handleDownloadPhoto(previewPhoto)} className="mt-6 bg-blue-600 px-8 py-3 rounded-full font-bold">BAIXAR FOTO</button>
        </div>
      )}

      {isOcrLoading && (
        <div className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-sm flex items-center justify-center">
          <div className="text-center">
            <div className="animate-spin h-12 w-12 border-4 border-blue-500 border-t-transparent rounded-full mx-auto mb-4"></div>
            <p className="font-bold">LENDO ETIQUETA COM IA...</p>
          </div>
        </div>
      )}

      {/* Modal de Seleção de Categoria */}
      {showCategoryModal && (
        <div className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setShowCategoryModal(false)}>
          <div
            className="bg-slate-800 rounded-2xl w-full max-w-md border border-slate-700 overflow-hidden"
            style={{ maxHeight: 'calc(100vh - 2rem)' }}
            onClick={e => e.stopPropagation()}
          >
            <div className="p-4 border-b border-slate-700">
              <h3 className="text-center font-bold text-lg">Tipo de Foto</h3>
              <p className="text-center text-slate-400 text-xs mt-1">Selecione a categoria da foto</p>
            </div>
            <div className="p-3 grid grid-cols-2 gap-2 max-h-[60vh] overflow-y-auto">
              {Object.values(PhotoCategory).map(cat => (
                <button
                  key={cat}
                  onClick={() => handleCategorySelect(cat)}
                  className="p-3 bg-slate-700 hover:bg-slate-600 rounded-xl text-left transition-all border border-slate-600 hover:border-blue-500"
                >
                  <span className="text-xs font-bold">{cat}</span>
                </button>
              ))}
            </div>
            <div className="p-3 border-t border-slate-700">
              <button
                onClick={() => setShowCategoryModal(false)}
                className="w-full py-3 bg-slate-700 rounded-xl text-slate-400 font-bold text-sm"
              >
                CANCELAR
              </button>
            </div>
          </div>
        </div>
      )}

      {/* === MODAL ASSISTENTE DE FINALIZAÇÃO WFM === */}
      {showFinalizationModal && (
        <div className="fixed inset-0 z-[100] bg-black/90 backdrop-blur-sm flex items-center justify-center p-4">
          <div
            className="bg-slate-900 w-full max-w-md rounded-2xl border border-slate-700 overflow-hidden"
            style={{ maxHeight: 'calc(100vh - 2rem)' }}
          >
            {/* Header */}
            <div className="bg-gradient-to-r from-green-600 to-emerald-600 p-4 flex items-center justify-between">
              <div>
                <h3 className="text-white font-black text-lg">Assistente WFM</h3>
                <p className="text-green-200 text-xs">Passo {finalizationStep + 1} de 4</p>
              </div>
              <button
                onClick={() => setShowFinalizationModal(false)}
                className="p-2 bg-white/20 rounded-full text-white hover:bg-white/30"
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Progress Bar */}
            <div className="h-1 bg-slate-800 flex">
              {[0, 1, 2, 3].map(i => (
                <div
                  key={i}
                  className={`flex-1 transition-all ${i <= finalizationStep ? 'bg-green-500' : 'bg-slate-700'}`}
                />
              ))}
            </div>

            {/* Content */}
            <div className="p-4 overflow-y-auto" style={{ maxHeight: 'calc(100vh - 16rem)' }}>

              {/* STEP 0: Checklist de Pendências */}
              {finalizationStep === 0 && (
                <div className="space-y-4">
                  <div className="text-center mb-4">
                    <div className="text-4xl mb-2">{pendencias.length === 0 ? '✅' : '📋'}</div>
                    <h4 className="font-bold text-white">Verificação de Pendências</h4>
                    <p className="text-slate-400 text-xs">Confira se está tudo pronto</p>
                  </div>

                  {pendencias.length === 0 ? (
                    <div className="bg-green-500/20 border border-green-500/50 rounded-xl p-4 text-center">
                      <p className="text-green-400 font-bold">Tudo certo! Nenhuma pendência.</p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {pendencias.map((p, idx) => (
                        <div
                          key={idx}
                          className={`flex items-center gap-3 p-3 rounded-xl border ${
                            p.critico
                              ? 'bg-red-500/10 border-red-500/50'
                              : 'bg-yellow-500/10 border-yellow-500/50'
                          }`}
                        >
                          <div className={`w-2 h-2 rounded-full ${p.critico ? 'bg-red-500' : 'bg-yellow-500'}`} />
                          <span className={`text-sm ${p.critico ? 'text-red-400' : 'text-yellow-400'}`}>
                            {p.descricao}
                          </span>
                          {p.critico && (
                            <span className="ml-auto text-[9px] bg-red-500 text-white px-2 py-0.5 rounded font-bold">
                              OBRIGATÓRIO
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  <p className="text-slate-500 text-[10px] text-center mt-4">
                    {pendencias.filter(p => p.critico).length > 0
                      ? 'Você pode continuar, mas itens obrigatórios podem ser cobrados.'
                      : 'Clique em Próximo para continuar.'}
                  </p>
                </div>
              )}

              {/* STEP 1: Serial e MAC */}
              {finalizationStep === 1 && (
                <div className="space-y-4">
                  <div className="text-center mb-4">
                    <div className="text-4xl mb-2">🏷️</div>
                    <h4 className="font-bold text-white">Serial e MAC</h4>
                    <p className="text-slate-400 text-xs">Copie para o campo do WFM</p>
                  </div>

                  <div className="space-y-3">
                    <div className="bg-slate-800 rounded-xl p-4 border border-slate-700">
                      <div className="flex justify-between items-center mb-2">
                        <span className="text-[10px] text-slate-500 font-bold uppercase">Serial Number</span>
                        <button
                          onClick={() => copyToClipboard(order.serialNumber || '', 'Serial')}
                          className="bg-blue-600 hover:bg-blue-500 text-white text-xs px-3 py-1 rounded-lg font-bold"
                        >
                          COPIAR
                        </button>
                      </div>
                      <p className="text-blue-400 font-mono text-lg font-bold">{order.serialNumber || '(não preenchido)'}</p>
                    </div>

                    <div className="bg-slate-800 rounded-xl p-4 border border-slate-700">
                      <div className="flex justify-between items-center mb-2">
                        <span className="text-[10px] text-slate-500 font-bold uppercase">MAC Address</span>
                        <button
                          onClick={() => copyToClipboard(order.macAddress || '', 'MAC')}
                          className="bg-blue-600 hover:bg-blue-500 text-white text-xs px-3 py-1 rounded-lg font-bold"
                        >
                          COPIAR
                        </button>
                      </div>
                      <p className="text-white font-mono text-lg font-bold">{order.macAddress || '(não preenchido)'}</p>
                    </div>
                  </div>
                </div>
              )}

              {/* STEP 2: Materiais */}
              {finalizationStep === 2 && (
                <div className="space-y-4">
                  <div className="text-center mb-4">
                    <div className="text-4xl mb-2">📦</div>
                    <h4 className="font-bold text-white">Baixa de Materiais</h4>
                    <p className="text-slate-400 text-xs">Copie para o campo de materiais do WFM</p>
                  </div>

                  <div className="bg-slate-800 rounded-xl p-4 border border-slate-700">
                    <div className="flex justify-between items-center mb-3">
                      <span className="text-[10px] text-slate-500 font-bold uppercase">Lista de Materiais</span>
                      <button
                        onClick={() => {
                          navigator.clipboard.writeText(getMateriaisWFM());
                          alert('Materiais copiados!');
                        }}
                        className="bg-blue-600 hover:bg-blue-500 text-white text-xs px-3 py-1 rounded-lg font-bold"
                      >
                        COPIAR TUDO
                      </button>
                    </div>
                    <pre className="text-slate-300 text-xs whitespace-pre-wrap font-mono bg-slate-900 p-3 rounded-lg">
                      {getMateriaisWFM()}
                    </pre>
                  </div>
                </div>
              )}

              {/* STEP 3: Observações Finais */}
              {finalizationStep === 3 && (
                <div className="space-y-4">
                  <div className="text-center mb-4">
                    <div className="text-4xl mb-2">📝</div>
                    <h4 className="font-bold text-white">Observações</h4>
                    <p className="text-slate-400 text-xs">Copie para o campo de observações do WFM</p>
                  </div>

                  <div className="bg-slate-800 rounded-xl p-4 border border-slate-700">
                    <div className="flex justify-between items-center mb-3">
                      <span className="text-[10px] text-slate-500 font-bold uppercase">Texto para Observações</span>
                      <button
                        onClick={() => {
                          navigator.clipboard.writeText(getObservacoesWFM());
                          alert('Observações copiadas!');
                        }}
                        className="bg-blue-600 hover:bg-blue-500 text-white text-xs px-3 py-1 rounded-lg font-bold"
                      >
                        COPIAR
                      </button>
                    </div>
                    <pre className="text-slate-300 text-xs whitespace-pre-wrap font-mono bg-slate-900 p-3 rounded-lg">
                      {getObservacoesWFM()}
                    </pre>
                  </div>

                  <div className="bg-green-500/20 border border-green-500/50 rounded-xl p-4 text-center mt-4">
                    <p className="text-green-400 font-bold text-sm">Pronto! Agora finalize a OS no WFM.</p>
                    <p className="text-green-300 text-xs mt-1">Não esqueça de enviar as fotos!</p>
                  </div>
                </div>
              )}
            </div>

            {/* Footer Navigation */}
            <div className="p-4 border-t border-slate-700 flex gap-3">
              {finalizationStep > 0 ? (
                <button
                  onClick={() => setFinalizationStep(prev => prev - 1)}
                  className="flex-1 bg-slate-700 hover:bg-slate-600 text-white font-bold py-3 rounded-xl text-sm"
                >
                  Voltar
                </button>
              ) : (
                <button
                  onClick={() => setShowFinalizationModal(false)}
                  className="flex-1 bg-slate-700 hover:bg-slate-600 text-white font-bold py-3 rounded-xl text-sm"
                >
                  Cancelar
                </button>
              )}

              {finalizationStep < 3 ? (
                <button
                  onClick={() => setFinalizationStep(prev => prev + 1)}
                  className="flex-1 bg-green-600 hover:bg-green-500 text-white font-bold py-3 rounded-xl text-sm"
                >
                  Próximo
                </button>
              ) : (
                <button
                  onClick={() => {
                    updateOrder({ ...order, completedAt: Date.now() });
                    setShowFinalizationModal(false);
                    alert('OS marcada como concluída! Agora finalize no WFM.');
                  }}
                  className="flex-1 bg-green-600 hover:bg-green-500 text-white font-bold py-3 rounded-xl text-sm"
                >
                  Concluir OS
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
};

export default OSDetail;
