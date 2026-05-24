import React, { useState } from 'react';
import { File, Download, FolderOpen, Archive, Trash2, Search, X } from 'lucide-react';
import axios from 'axios';

function FileTransferList({ files, isMobile, backendUrl, activeUploads }) {
  const [isZipping, setIsZipping] = useState(false);
  const [isClearing, setIsClearing] = useState(false);
  const [showClearModal, setShowClearModal] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedImage, setSelectedImage] = useState(null);

  const formatSize = (bytes) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleString('en-US', {
      month: 'numeric',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    });
  };

  const handleOpenDownloads = async () => {
    try {
      await axios.get(`${backendUrl}/api/open-downloads`);
    } catch (err) {
      console.error("Failed to open downloads folder", err);
    }
  };

  const handleDownloadAll = () => {
    setIsZipping(true);
    window.location.href = `${backendUrl}/api/download-all`;
    setTimeout(() => setIsZipping(false), 3000);
  };

  const executeClearHistory = async (deleteFiles) => {
    setIsClearing(true);
    setShowClearModal(false);
    try {
      await axios.delete(`${backendUrl}/api/history?deleteFiles=${deleteFiles}`);
    } catch (err) {
      console.error("Failed to clear history", err);
    } finally {
      setIsClearing(false);
    }
  };

  const activeUploadsList = activeUploads ? Object.values(activeUploads) : [];
  
  // Filter files based on search
  const filteredFiles = files.filter(f => 
    f.originalName.toLowerCase().includes(searchTerm.toLowerCase())
  );
  
  const filteredUploads = activeUploadsList.filter(u => 
    u.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const isImage = (file) => {
    if (file.mimetype && file.mimetype.startsWith('image/')) return true;
    const ext = file.originalName.split('.').pop().toLowerCase();
    return ['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(ext);
  };

  const renderThumbnail = (file) => {
    if (isImage(file)) {
      return (
        <div 
          className="file-thumbnail-container" 
          onClick={() => setSelectedImage(file)}
          style={{ width: '40px', height: '40px', borderRadius: '8px', overflow: 'hidden', cursor: 'pointer', flexShrink: 0, border: '1px solid var(--surface-border)' }}
        >
          <img src={file.downloadUrl} alt={file.originalName} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        </div>
      );
    }
    return (
      <div className="file-icon">
        <File size={20} />
      </div>
    );
  };

  return (
    <div className="file-list-section">
      
      {/* Lightbox Modal */}
      {selectedImage && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.85)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', zIndex: 1000, backdropFilter: 'blur(8px)' }}>
          <div style={{ position: 'absolute', top: '1.5rem', right: '1.5rem', display: 'flex', gap: '1rem' }}>
            <a href={selectedImage.downloadUrl} download={selectedImage.originalName} className="btn-secondary" style={{ background: 'var(--primary)', color: 'white', borderColor: 'transparent' }}>
              <Download size={18} /> Download
            </a>
            <button className="btn-secondary" onClick={() => setSelectedImage(null)} style={{ padding: '0.5rem' }}>
              <X size={20} />
            </button>
          </div>
          <img src={selectedImage.downloadUrl} alt="Preview" style={{ maxWidth: '90%', maxHeight: '80vh', objectFit: 'contain', borderRadius: '8px', boxShadow: '0 20px 50px rgba(0,0,0,0.5)' }} />
          <p style={{ color: 'white', marginTop: '1rem', fontSize: '1.1rem' }}>{selectedImage.originalName}</p>
        </div>
      )}

      {/* Clear History Modal */}
      {showClearModal && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100, backdropFilter: 'blur(4px)' }}>
          <div style={{ background: 'var(--sidebar-bg)', padding: '2rem', borderRadius: '16px', border: '1px solid var(--surface-border)', maxWidth: '400px', width: '90%', boxShadow: '0 10px 30px rgba(0,0,0,0.5)' }}>
            <h3 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#ef4444' }}><Trash2 size={20} /> Clear History</h3>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginBottom: '1.5rem', lineHeight: 1.5 }}>
              How would you like to clear your transfer history?
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              <button className="btn-secondary" style={{ background: 'rgba(239, 68, 68, 0.1)', borderColor: 'rgba(239, 68, 68, 0.3)', color: '#ef4444', justifyContent: 'center' }} onClick={() => executeClearHistory(true)}>
                Permanently Delete Files from PC
              </button>
              <button className="btn-secondary" style={{ justifyContent: 'center' }} onClick={() => executeClearHistory(false)}>
                Just Hide from History (Keep Files)
              </button>
              <button className="btn-secondary" style={{ marginTop: '0.5rem', background: 'transparent', border: 'none', justifyContent: 'center' }} onClick={() => setShowClearModal(false)}>
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="file-list-header">
        <h3>Recent Transfers</h3>
        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
          {files.length > 0 && (
            <button 
              className="btn-danger-icon" 
              onClick={() => setShowClearModal(true)} 
              disabled={isClearing}
              title="Clear History"
              style={{ background: 'transparent', border: '1px solid rgba(239, 68, 68, 0.3)', color: '#ef4444', padding: '0.4rem 0.6rem', borderRadius: '8px', cursor: 'pointer', display: 'flex', alignItems: 'center' }}
            >
              <Trash2 size={16} />
            </button>
          )}

          {!isMobile ? (
            <button className="btn-secondary" onClick={handleOpenDownloads}>
              <FolderOpen size={16} />
              Open Downloads Folder
            </button>
          ) : (
            files.length > 1 && (
              <button className="btn-secondary" onClick={handleDownloadAll} disabled={isZipping}>
                <Archive size={16} />
                {isZipping ? 'Zipping...' : 'Download All'}
              </button>
            )
          )}
        </div>
      </div>

      {(files.length > 0 || activeUploadsList.length > 0) && (
        <div style={{ marginBottom: '1rem', position: 'relative' }}>
          <Search size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)' }} />
          <input 
            type="text" 
            placeholder="Search files..." 
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            style={{ 
              width: '100%', 
              padding: '0.75rem 1rem 0.75rem 2.5rem', 
              background: 'var(--surface)', 
              border: '1px solid var(--surface-border)', 
              borderRadius: '8px',
              color: 'var(--text-primary)',
              fontSize: '0.9rem',
              outline: 'none'
            }}
          />
        </div>
      )}

      {files.length === 0 && activeUploadsList.length === 0 ? (
        <div className="empty-state">
          <p>No files transferred yet</p>
          <span>Drop a file or click to upload</span>
        </div>
      ) : (filteredFiles.length === 0 && filteredUploads.length === 0) ? (
        <div className="empty-state">
          <p>No files match your search</p>
        </div>
      ) : (
        <div className="file-list">
          {/* Active Uploads */}
          {filteredUploads.map((upload, index) => (
            <div key={`upload-${index}`} className="file-item uploading">
              <div className="file-icon uploading-icon">
                <File size={20} />
              </div>
              <div className="file-details">
                <div className="file-name">{upload.name}</div>
                <div className="file-meta">
                  <span>{formatSize(upload.size)}</span>
                  <span>•</span>
                  <span className="speed-text">{upload.speed}</span>
                </div>
                <div className="progress-bar-container">
                  <div className="progress-bar-fill" style={{ width: `${upload.progress}%` }}></div>
                </div>
              </div>
              <div className="upload-percentage">{upload.progress}%</div>
            </div>
          ))}

          {/* Completed Files */}
          {filteredFiles.map((file, index) => (
            <div key={`file-${index}`} className="file-item">
              {renderThumbnail(file)}
              <div className="file-details">
                <div className="file-name" title={file.originalName}>{file.originalName}</div>
                <div className="file-meta">
                  <span>{formatSize(file.size)}</span>
                  <span>•</span>
                  <span>{formatDate(file.timestamp)}</span>
                </div>
              </div>
              <a href={file.downloadUrl} download={file.originalName} className="download-btn" title="Download">
                <Download size={18} />
              </a>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default FileTransferList;
