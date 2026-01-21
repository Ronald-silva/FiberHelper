
import React from 'react';
import { storageService } from '../services/storageService';
import Layout from '../components/Layout';
import { APP_VERSION } from '../constants';

const Settings: React.FC = () => {
  const clearData = async () => {
    if (confirm("Deseja apagar TODOS os dados? Esta ação é irreversível.")) {
      const db = await storageService.getDB();
      const transaction = db.transaction('orders', 'readwrite');
      transaction.objectStore('orders').clear();
      transaction.oncomplete = () => {
        alert("Dados apagados com sucesso.");
        window.location.reload();
      };
    }
  };

  const exportData = async () => {
    const orders = await storageService.getAllOrders();
    const dataStr = JSON.stringify(orders, null, 2);
    const blob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fiberhelper-report-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
  };

  return (
    <Layout title="Configurações" showBack>
      <div className="space-y-6">
        <div className="bg-slate-800 rounded-2xl p-6 border border-slate-700">
          <h3 className="text-lg font-bold mb-4">Relatórios e Backup</h3>
          <div className="space-y-3">
            <button 
              onClick={exportData}
              className="w-full bg-slate-700 hover:bg-slate-600 text-white font-bold py-3 rounded-xl flex items-center justify-center gap-2 transition-all"
            >
              Exportar JSON de Hoje
            </button>
            <button 
              className="w-full bg-slate-700 hover:bg-slate-600 text-white font-bold py-3 rounded-xl flex items-center justify-center gap-2 transition-all"
            >
              Exportar CSV
            </button>
          </div>
        </div>

        <div className="bg-slate-800 rounded-2xl p-6 border border-slate-700">
          <h3 className="text-lg font-bold mb-4 text-red-400">Zona de Perigo</h3>
          <button 
            onClick={clearData}
            className="w-full bg-red-900/20 text-red-500 hover:bg-red-900/40 font-bold py-3 rounded-xl border border-red-900/30 transition-all"
          >
            Limpar Banco de Dados
          </button>
        </div>

        <div className="text-center pt-10">
          <div className="text-slate-600 font-bold text-xs uppercase tracking-widest">FiberHelper Ronald</div>
          <div className="text-slate-500 text-[10px] mt-1">Versão {APP_VERSION}</div>
          <div className="text-slate-700 text-[9px] mt-4 max-w-[200px] mx-auto">
            Desenvolvido para agilizar o fluxo de campo dos técnicos Alares.
          </div>
        </div>
      </div>
    </Layout>
  );
};

export default Settings;
