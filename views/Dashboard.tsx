
import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { ServiceOrder, OSType } from '../types';
import { storageService } from '../services/storageService';
import { ocrService, WFMData } from '../services/ocrService';
import { DEFAULT_MATERIALS } from '../constants';
import Layout from '../components/Layout';

const Dashboard: React.FC = () => {
  const [orders, setOrders] = useState<ServiceOrder[]>([]);
  const [filteredOrders, setFilteredOrders] = useState<ServiceOrder[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [showPrintModal, setShowPrintModal] = useState(false);
  const [isProcessingPrint, setIsProcessingPrint] = useState(false);
  const [extractedData, setExtractedData] = useState<WFMData | null>(null);
  const [newOS, setNewOS] = useState({ number: '', type: OSType.INSTALACAO });
  const printInputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    loadOrders();
    
    // Listener para o evento global disparado pela barra de navegação
    const handleOpenModal = () => setShowModal(true);
    window.addEventListener('open-new-os-modal', handleOpenModal);
    
    return () => window.removeEventListener('open-new-os-modal', handleOpenModal);
  }, []);

  useEffect(() => {
    const lowerSearch = searchTerm.toLowerCase();
    setFilteredOrders(
      orders.filter(o => 
        o.osNumber.includes(searchTerm) || 
        o.type.toLowerCase().includes(lowerSearch) ||
        (o.customerName && o.customerName.toLowerCase().includes(lowerSearch))
      )
    );
  }, [searchTerm, orders]);

  const loadOrders = async () => {
    setLoading(true);
    const data = await storageService.getAllOrders();
    const sorted = data.sort((a, b) => b.createdAt - a.createdAt);
    setOrders(sorted);
    setFilteredOrders(sorted);
    setLoading(false);
  };

  const handleAddOS = async () => {
    if (!newOS.number) return;
    
    const order: ServiceOrder = {
      id: crypto.randomUUID(),
      osNumber: newOS.number,
      type: newOS.type,
      materials: JSON.parse(JSON.stringify(DEFAULT_MATERIALS[newOS.type])),
      photos: [],
      createdAt: Date.now(),
      notes: ''
    };

    await storageService.saveOrder(order);
    setShowModal(false);
    setNewOS({ number: '', type: OSType.INSTALACAO });
    loadOrders();
    navigate(`/os/${order.id}`);
  };

  const handlePasteOS = async () => {
    try {
      const text = await navigator.clipboard.readText();
      const match = text.match(/\d{5,12}/);
      if (match) {
        setNewOS(prev => ({ ...prev, number: match[0] }));
      }
    } catch (err) {
      console.error("Failed to read clipboard", err);
    }
  };

  // Função para detectar tipo de OS baseado no texto do WFM
  const detectOSType = (osTypeText: string): OSType => {
    const text = osTypeText.toUpperCase();
    if (text.includes('INSTALAÇÃO') || text.includes('INSTALACAO')) return OSType.INSTALACAO;
    if (text.includes('REPARO') || text.includes('MANUTENÇÃO') || text.includes('MANUTENCAO')) return OSType.REPARO;
    if (text.includes('MUDANÇA') || text.includes('MUDANCA') || text.includes('ENDERECO')) return OSType.MUDANCA_ENDERECO;
    if (text.includes('TROCA') && text.includes('ONT')) return OSType.TROCA_ONT;
    if (text.includes('ATIVAÇÃO') || text.includes('ATIVACAO')) return OSType.ATIVACAO;
    if (text.includes('RETIRADA')) return OSType.RETIRADA;
    return OSType.REPARO; // Default
  };

  // Processar print do WFM
  const handlePrintUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || e.target.files.length === 0) return;

    const file = e.target.files[0];
    const reader = new FileReader();

    reader.onload = async (ev) => {
      const dataUrl = ev.target?.result as string;
      setIsProcessingPrint(true);
      setShowPrintModal(true);

      try {
        const data = await ocrService.extractWFMData(dataUrl);
        if (data) {
          setExtractedData(data);
        } else {
          alert('Não foi possível extrair os dados do print. Tente novamente.');
          setShowPrintModal(false);
        }
      } catch (error) {
        alert('Erro ao processar imagem. Verifique sua conexão.');
        setShowPrintModal(false);
      } finally {
        setIsProcessingPrint(false);
      }
    };

    reader.readAsDataURL(file);
    // Reset input
    e.target.value = '';
  };

  // Criar OS a partir dos dados extraídos
  const handleCreateFromPrint = async () => {
    if (!extractedData) return;

    const detectedType = detectOSType(extractedData.osType);

    const order: ServiceOrder = {
      id: crypto.randomUUID(),
      osNumber: extractedData.osNumber.replace(/\D/g, ''), // Só números
      type: detectedType,
      customerName: extractedData.customerName,
      address: extractedData.address,
      contractId: extractedData.contractId,
      latitude: extractedData.latitude,
      longitude: extractedData.longitude,
      networkPath: extractedData.networkPath,
      materials: JSON.parse(JSON.stringify(DEFAULT_MATERIALS[detectedType])),
      photos: [],
      createdAt: Date.now(),
      notes: ''
    };

    await storageService.saveOrder(order);
    setShowPrintModal(false);
    setExtractedData(null);
    loadOrders();
    navigate(`/os/${order.id}`);
  };

  return (
    <Layout title="FiberHelper Ronald">
      <div className="space-y-4">
        {/* Botão Criar via Print - DESTAQUE */}
        <button
          onClick={() => printInputRef.current?.click()}
          className="w-full bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-500 hover:to-blue-500 text-white py-4 rounded-2xl font-black text-sm flex items-center justify-center gap-3 shadow-lg shadow-purple-600/20 active:scale-[0.98] transition-all border border-purple-400/30"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
          </svg>
          CRIAR OS VIA PRINT DO WFM
        </button>
        <input
          type="file"
          accept="image/*"
          className="hidden"
          ref={printInputRef}
          onChange={handlePrintUpload}
        />

        {/* Statistics or Status Header */}
        <div className="grid grid-cols-2 gap-3">
          <div className="bg-slate-800/50 p-4 rounded-2xl border border-slate-700/50 shadow-sm backdrop-blur-sm">
            <div className="text-slate-400 text-[10px] font-bold uppercase tracking-widest mb-1">Total de Hoje</div>
            <div className="text-2xl font-black text-white">{orders.length}</div>
          </div>
          <div className="bg-slate-800/50 p-4 rounded-2xl border border-slate-700/50 shadow-sm backdrop-blur-sm">
            <div className="text-slate-400 text-[10px] font-bold uppercase tracking-widest mb-1">Concluídas</div>
            <div className="text-2xl font-black text-green-500">{orders.filter(o => o.completedAt).length}</div>
          </div>
        </div>

        {/* Search Bar */}
        <div className="relative group">
          <input 
            type="text"
            placeholder="Buscar OS, tipo ou cliente..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-slate-800/80 border border-slate-700 rounded-2xl px-4 py-4 pl-12 focus:ring-2 focus:ring-blue-500 outline-none text-sm transition-all shadow-inner"
          />
          <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 absolute left-4 top-1/2 -translate-y-1/2 text-slate-500 group-focus-within:text-blue-500 transition-colors" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
        </div>

        <div className="flex items-center justify-between pt-2">
          <h2 className="text-sm font-black text-slate-400 uppercase tracking-widest">Minhas Atividades</h2>
          <span className="text-[10px] text-slate-500 font-bold">{filteredOrders.length} OS filtradas</span>
        </div>

        {loading ? (
          <div className="flex flex-col items-center justify-center p-20 gap-4">
            <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-blue-500"></div>
            <p className="text-slate-500 text-[10px] animate-pulse font-black uppercase tracking-tighter">SINCRONIZANDO...</p>
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="text-center py-20 bg-slate-800/20 rounded-3xl border-2 border-dashed border-slate-800/50">
            <div className="mb-4 opacity-10 flex justify-center">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-20 w-20" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            </div>
            <p className="text-slate-500 font-bold text-sm">Nenhuma OS encontrada.</p>
            {searchTerm && <button onClick={() => setSearchTerm('')} className="text-blue-500 text-xs mt-3 font-black uppercase tracking-widest hover:underline">Limpar busca</button>}
          </div>
        ) : (
          <div className="space-y-3 pb-20">
            {filteredOrders.map((order) => (
              <div 
                key={order.id}
                onClick={() => navigate(`/os/${order.id}`)}
                className="bg-slate-800/60 p-5 rounded-2xl border border-slate-700/50 flex items-center justify-between cursor-pointer hover:bg-slate-700/80 active:scale-[0.98] transition-all group shadow-sm"
              >
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1.5">
                    <span className="text-xl font-black font-mono text-white group-hover:text-blue-400 transition-colors">OS {order.osNumber}</span>
                    {order.completedAt ? (
                      <div className="bg-green-500/10 text-green-500 text-[8px] px-2 py-0.5 rounded-lg font-black uppercase border border-green-500/20">OK</div>
                    ) : (
                      <div className="bg-blue-500/10 text-blue-400 text-[8px] px-2 py-0.5 rounded-lg font-black uppercase border border-blue-500/20">ATIVO</div>
                    )}
                  </div>
                  <div className="text-slate-400 text-xs font-bold flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-slate-600"></span>
                    {order.type}
                  </div>
                </div>
                <div className="flex flex-col items-end gap-2">
                   <div className="text-slate-500 text-[9px] font-bold flex items-center gap-1.5 bg-slate-900/50 px-2 py-1 rounded-lg">
                    {new Date(order.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-slate-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* New OS Modal */}
      {showModal && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <div
            className="bg-slate-900 w-full max-w-md rounded-3xl p-6 shadow-2xl border border-slate-700/80 transform transition-all"
            style={{ maxHeight: 'calc(100vh - 2rem)' }}
          >
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-xl font-black text-white uppercase tracking-tighter">Novo Atendimento</h3>
              <button onClick={() => setShowModal(false)} className="p-2 bg-slate-800 rounded-full text-slate-500 hover:text-white transition-colors">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            
            <div className="space-y-6">
              <div>
                <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2">Número da OS (InterFocus)</label>
                <div className="flex gap-2">
                  <input 
                    type="number"
                    value={newOS.number}
                    onChange={(e) => setNewOS(prev => ({ ...prev, number: e.target.value }))}
                    placeholder="000000"
                    autoFocus
                    className="flex-1 bg-slate-950 border border-slate-800 rounded-2xl px-4 py-4 focus:ring-2 focus:ring-blue-500 outline-none text-2xl font-black font-mono text-blue-400 placeholder:opacity-20 transition-all"
                  />
                  <button 
                    onClick={handlePasteOS}
                    className="bg-slate-800 px-5 rounded-2xl hover:bg-slate-700 active:scale-90 transition-all border border-slate-700 text-blue-500"
                    title="Colar do WFM"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                    </svg>
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2">Tipo de Serviço</label>
                <div className="relative">
                  <select 
                    value={newOS.type}
                    onChange={(e) => setNewOS(prev => ({ ...prev, type: e.target.value as OSType }))}
                    className="w-full bg-slate-950 border border-slate-800 rounded-2xl px-4 py-4 focus:ring-2 focus:ring-blue-500 outline-none appearance-none font-bold text-slate-200"
                  >
                    {Object.values(OSType).map(type => (
                      <option key={type} value={type}>{type}</option>
                    ))}
                  </select>
                  <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-slate-600">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                      <path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd" />
                    </svg>
                  </div>
                </div>
              </div>

              <div className="flex gap-3 pt-2 pb-2">
                <button 
                  onClick={() => setShowModal(false)}
                  className="flex-1 bg-slate-800 hover:bg-slate-700 font-black py-4 rounded-2xl transition-all border border-slate-700 uppercase text-xs tracking-widest"
                >
                  Cancelar
                </button>
                <button 
                  onClick={handleAddOS}
                  className="flex-1 bg-blue-600 hover:bg-blue-500 font-black py-4 rounded-2xl shadow-xl shadow-blue-600/20 active:scale-95 transition-all text-white border border-blue-400 uppercase text-xs tracking-widest"
                >
                  Criar OS
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Confirmação Print WFM */}
      {showPrintModal && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <div
            className="bg-slate-900 w-full max-w-md rounded-3xl p-6 shadow-2xl border border-slate-700/80 overflow-y-auto transform transition-all"
            style={{ maxHeight: 'calc(100vh - 2rem)' }}
          >
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-black text-white uppercase tracking-tighter flex items-center gap-2">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-purple-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                Dados Extraídos
              </h3>
              <button onClick={() => { setShowPrintModal(false); setExtractedData(null); }} className="p-2 bg-slate-800 rounded-full text-slate-500 hover:text-white transition-colors">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {isProcessingPrint ? (
              <div className="flex flex-col items-center justify-center py-12 gap-4">
                <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-purple-500"></div>
                <p className="text-slate-400 text-sm font-bold animate-pulse">Extraindo dados com IA...</p>
              </div>
            ) : extractedData ? (
              <div className="space-y-4">
                {/* OS Number */}
                <div className="bg-slate-800 rounded-xl p-3 border border-slate-700">
                  <div className="text-[9px] font-bold text-slate-500 uppercase mb-1">Número da OS</div>
                  <div className="text-xl font-black text-blue-400 font-mono">{extractedData.osNumber || 'N/A'}</div>
                </div>

                {/* Tipo */}
                <div className="bg-slate-800 rounded-xl p-3 border border-slate-700">
                  <div className="text-[9px] font-bold text-slate-500 uppercase mb-1">Tipo de Serviço</div>
                  <div className="text-sm font-bold text-white">{extractedData.osType || 'N/A'}</div>
                  <div className="text-[10px] text-purple-400 mt-1">→ {detectOSType(extractedData.osType)}</div>
                </div>

                {/* Cliente */}
                <div className="bg-slate-800 rounded-xl p-3 border border-slate-700">
                  <div className="text-[9px] font-bold text-slate-500 uppercase mb-1">Cliente</div>
                  <div className="text-sm font-bold text-white">{extractedData.customerName || 'N/A'}</div>
                </div>

                {/* Endereço */}
                <div className="bg-slate-800 rounded-xl p-3 border border-slate-700">
                  <div className="text-[9px] font-bold text-slate-500 uppercase mb-1">Endereço</div>
                  <div className="text-xs text-slate-300">{extractedData.address || 'N/A'}</div>
                </div>

                {/* Grid 2 colunas */}
                <div className="grid grid-cols-2 gap-2">
                  <div className="bg-slate-800 rounded-xl p-3 border border-slate-700">
                    <div className="text-[9px] font-bold text-slate-500 uppercase mb-1">Contrato</div>
                    <div className="text-xs font-mono text-slate-300">{extractedData.contractId || 'N/A'}</div>
                  </div>
                  <div className="bg-slate-800 rounded-xl p-3 border border-slate-700">
                    <div className="text-[9px] font-bold text-slate-500 uppercase mb-1">Coordenadas</div>
                    <div className="text-[10px] font-mono text-slate-400">
                      {extractedData.latitude && extractedData.longitude
                        ? `${extractedData.latitude.slice(0,8)}, ${extractedData.longitude.slice(0,8)}`
                        : 'N/A'}
                    </div>
                  </div>
                </div>

                {/* Caminho de Rede */}
                {extractedData.networkPath && (
                  <div className="bg-slate-800 rounded-xl p-3 border border-slate-700">
                    <div className="text-[9px] font-bold text-slate-500 uppercase mb-1">Caminho de Rede</div>
                    <div className="text-[10px] font-mono text-slate-400 break-all">{extractedData.networkPath}</div>
                  </div>
                )}

                {/* Botões */}
                <div className="flex gap-3 pt-4">
                  <button
                    onClick={() => { setShowPrintModal(false); setExtractedData(null); }}
                    className="flex-1 bg-slate-800 hover:bg-slate-700 font-black py-4 rounded-2xl transition-all border border-slate-700 uppercase text-xs tracking-widest"
                  >
                    Cancelar
                  </button>
                  <button
                    onClick={handleCreateFromPrint}
                    className="flex-1 bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-500 hover:to-blue-500 font-black py-4 rounded-2xl shadow-xl active:scale-95 transition-all text-white border border-purple-400/30 uppercase text-xs tracking-widest"
                  >
                    Criar OS
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      )}
    </Layout>
  );
};

export default Dashboard;
