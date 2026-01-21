
import React, { useEffect } from 'react';
import { HashRouter, Routes, Route } from 'react-router-dom';
import Dashboard from './views/Dashboard';
import OSDetail from './views/OSDetail';
import Settings from './views/Settings';
import { storageService } from './services/storageService';

const App: React.FC = () => {
  useEffect(() => {
    // Initialize DB on startup
    storageService.init().catch(err => console.error("DB Init failed", err));
  }, []);

  return (
    <HashRouter>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/os/:id" element={<OSDetail />} />
        <Route path="/settings" element={<Settings />} />
      </Routes>
    </HashRouter>
  );
};

export default App;
