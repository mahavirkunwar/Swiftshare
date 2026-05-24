import React, { useState, useEffect } from 'react';
import { Laptop, Users } from 'lucide-react';
import io from 'socket.io-client';
import Header from './components/Header';
import UploadZone from './components/UploadZone';
import FileTransferList from './components/FileTransferList';
import InfoGuide from './components/InfoGuide';

// Setup connection
const BACKEND_URL = `http://${window.location.hostname}:4000`;

function App() {
  const [connectionInfo, setConnectionInfo] = useState(null);
  const [files, setFiles] = useState([]);
  const [activeUploads, setActiveUploads] = useState({});
  const [clientsCount, setClientsCount] = useState(0);
  const [isMobile, setIsMobile] = useState(false);
  const [theme, setTheme] = useState(() => localStorage.getItem('theme') || 'dark');

  useEffect(() => {
    localStorage.setItem('theme', theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme(prev => prev === 'dark' ? 'light' : 'dark');
  };

  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth <= 768);
    };
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  useEffect(() => {
    // Fetch QR code info
    fetch(`${BACKEND_URL}/api/info`)
      .then(res => res.json())
      .then(data => setConnectionInfo(data))
      .catch(err => console.error("Failed to fetch info:", err));

    // Fetch history
    fetch(`${BACKEND_URL}/api/history`)
      .then(res => res.json())
      .then(data => {
        if (data.success && data.files) {
          setFiles(data.files);
        } else {
          setFiles([]);
        }
      })
      .catch(err => console.error("Failed to fetch history:", err));

    const socket = io(BACKEND_URL);

    socket.on('files-received', (newFiles) => {
      setFiles(prev => [...newFiles, ...prev]);
    });

    socket.on('files-cleared', () => {
      setFiles([]);
    });

    socket.on('clients-updated', (count) => {
      setClientsCount(count);
    });

    return () => socket.disconnect();
  }, []);

  return (
    <div className={`dashboard-layout ${theme === 'light' ? 'light-theme' : ''}`}>
      {/* SIDEBAR - HIDDEN ON MOBILE */}
      {!isMobile && (
        <aside className="sidebar">
          <Header theme={theme} toggleTheme={toggleTheme} />
          
          <div className="connection-card">
            <div className="connection-header">
              <Laptop size={18} />
              <h3>PC Ready</h3>
            </div>
            
            {connectionInfo ? (
              <div className="qr-section">
                <div className="qr-container-dashboard">
                  <img src={connectionInfo.qrCode} alt="Connect QR Code" />
                </div>
                <div className="ip-badge-dashboard">
                  {connectionInfo.ip}
                </div>
              </div>
            ) : (
              <div className="loading-pulse">Loading...</div>
            )}
            
            <div className="clients-badge-dashboard">
              <Users size={14} />
              <span>{clientsCount} Device(s) Connected</span>
            </div>
          </div>

          <InfoGuide />

          <div className="sync-banner" style={{ marginTop: 'auto', padding: '1rem', background: 'rgba(59, 130, 246, 0.1)', borderRadius: '12px', border: '1px solid rgba(59, 130, 246, 0.2)', textAlign: 'center' }}>
            <h4 style={{ margin: '0 0 0.5rem 0', fontSize: '0.9rem', color: '#bae6fd' }}>Want Full Folder Sync?</h4>
            <p style={{ margin: '0 0 1rem 0', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Get the native app for 2-way background sync.</p>
            <button className="btn-secondary" style={{ width: '100%', justifyContent: 'center' }}>
              Download App
            </button>
          </div>
        </aside>
      )}

      {/* MAIN CONTENT AREA */}
      <main className="main-content">
        {/* If mobile, we still need the header here since sidebar is hidden */}
        {isMobile && <Header theme={theme} toggleTheme={toggleTheme} />}
        
        <div className="content-wrapper">
          <UploadZone 
            isMobile={isMobile} 
            backendUrl={BACKEND_URL} 
            bannerMode={!isMobile} 
            activeUploads={activeUploads}
            setActiveUploads={setActiveUploads}
          />
          <div className="file-list-container">
            <FileTransferList 
              files={files} 
              isMobile={isMobile} 
              backendUrl={BACKEND_URL} 
              activeUploads={activeUploads}
            />
          </div>
        </div>
      </main>
    </div>
  );
}

export default App;
