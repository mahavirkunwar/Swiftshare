import React, { useState, useRef } from 'react';
import { UploadCloud, Smartphone, Settings } from 'lucide-react';
import axios from 'axios';

function UploadZone({ isMobile, backendUrl, bannerMode, activeUploads, setActiveUploads }) {
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef(null);

  const handleDragOver = (e) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = async (e) => {
    e.preventDefault();
    setIsDragging(false);
    
    const items = e.dataTransfer.items;
    if (items && items.length > 0) {
      const files = [];
      
      // Helper function to recursively read directory entries
      const readEntry = async (entry, path = '') => {
        if (entry.isFile) {
          return new Promise((resolve) => {
            entry.file(file => {
              // Attach relative path to file object for later
              Object.defineProperty(file, 'customPath', {
                value: path + file.name
              });
              files.push(file);
              resolve();
            });
          });
        } else if (entry.isDirectory) {
          const dirReader = entry.createReader();
          const newPath = path + entry.name + '/';
          return new Promise((resolve) => {
            dirReader.readEntries(async (entries) => {
              const promises = entries.map(e => readEntry(e, newPath));
              await Promise.all(promises);
              resolve();
            });
          });
        }
      };

      const promises = [];
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (item.webkitGetAsEntry) {
          const entry = item.webkitGetAsEntry();
          if (entry) promises.push(readEntry(entry));
        }
      }
      
      await Promise.all(promises);
      
      if (files.length > 0) {
        processFiles(files);
      }
    } else if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      // Fallback for older browsers
      processFiles(e.dataTransfer.files);
    }
  };

  const handleFileSelect = (e) => {
    if (e.target.files && e.target.files.length > 0) {
      const filesArray = Array.from(e.target.files);
      // Ensure webkitRelativePath is mapped if it exists
      filesArray.forEach(file => {
        if (file.webkitRelativePath) {
          Object.defineProperty(file, 'customPath', {
            value: file.webkitRelativePath
          });
        }
      });
      processFiles(filesArray);
    }
  };

  const formatSpeed = (bytesPerSec) => {
    if (bytesPerSec < 1024) return bytesPerSec.toFixed(0) + ' B/s';
    if (bytesPerSec < 1024 * 1024) return (bytesPerSec / 1024).toFixed(1) + ' KB/s';
    return (bytesPerSec / (1024 * 1024)).toFixed(1) + ' MB/s';
  };

  const processFiles = (fileList) => {
    const filesArray = Array.from(fileList);
    
    // Initialize tracking state
    const newUploads = {};
    filesArray.forEach(f => {
      // Use customPath to display folder structure if available
      const displayName = f.customPath || f.name;
      newUploads[f.name] = { 
        progress: 0, 
        speed: 'Calculating...', 
        status: 'uploading',
        name: displayName,
        size: f.size
      };
    });
    setActiveUploads(prev => ({ ...prev, ...newUploads }));

    // Send paths mapping alongside files
    const pathsMap = {};
    filesArray.forEach(f => {
      if (f.customPath) {
        pathsMap[f.name] = f.customPath;
      }
    });

    // Parallel uploads
    filesArray.forEach(file => uploadSingleFile(file, pathsMap));

    // Reset input so same file can be selected again
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const uploadSingleFile = async (file, pathsMap) => {
    // If we are on PC and the file has an absolute path (Electron feature)
    if (!isMobile && file.path) {
      try {
        await axios.post(`${backendUrl}/api/share-local`, {
          name: file.customPath || file.name, // Pass the full relative path if we have it
          path: file.path,
          size: file.size,
          type: file.type
        });
        
        setActiveUploads(prev => {
          const updated = { ...prev };
          delete updated[file.name];
          return updated;
        });
        
        return; // Skip normal upload
      } catch (err) {
        console.error("Failed to share local file", err);
      }
    }

    const formData = new FormData();
    formData.append('overwrite', 'true'); // Always overwrite
    
    // Crucial: Append paths BEFORE files so Multer's destination function can read it first!
    if (Object.keys(pathsMap).length > 0) {
      formData.append('paths', JSON.stringify(pathsMap));
    }
    
    formData.append('files', file);

    let prevLoaded = 0;
    let prevTime = Date.now();

    try {
      await axios.post(`${backendUrl}/api/upload`, formData, {
        onUploadProgress: (progressEvent) => {
          const { loaded, total } = progressEvent;
          const percentage = Math.round((loaded * 100) / total);
          
          const currentTime = Date.now();
          const timeDiff = (currentTime - prevTime) / 1000;
          
          setActiveUploads(prev => {
            let speedStr = prev[file.name]?.speed || 'Calculating...';
            
            if (timeDiff > 0.5) {
              const bytesLoaded = loaded - prevLoaded;
              const speed = bytesLoaded / timeDiff;
              speedStr = formatSpeed(speed);
              prevLoaded = loaded;
              prevTime = currentTime;
            }

            return {
              ...prev,
              [file.name]: { ...prev[file.name], progress: percentage, speed: speedStr, status: 'uploading' }
            };
          });
        }
      });
      
      // Remove from active uploads immediately on success 
      // (it will be added to the main list via socket)
      setActiveUploads(prev => {
        const updated = { ...prev };
        delete updated[file.name];
        return updated;
      });

    } catch (err) {
      console.error(`Failed to upload ${file.name}`, err);
      setActiveUploads(prev => ({
        ...prev,
        [file.name]: { ...prev[file.name], speed: 'Failed', status: 'failed' }
      }));
    }
  };

  return (
    <div className="dropzone-panel">
      <div className="dropzone-header">
        <h2>
          <UploadCloud size={20} />
          Send from {isMobile ? 'Phone' : 'PC'}
        </h2>
      </div>

      <div 
        className={`drop-area ${isDragging ? 'drag-active' : ''} ${bannerMode ? 'banner-mode' : ''}`}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current.click()}
      >
        <UploadCloud size={bannerMode ? 40 : 48} className="cloud-icon" style={{ color: 'var(--primary)', marginBottom: bannerMode ? '0' : '1rem' }} />
        <div className="upload-text">
          <h3>Drag & Drop Files Here</h3>
          <p>or click to browse your {isMobile ? 'device' : 'computer'}</p>
        </div>
      </div>

      <input 
        type="file" 
        multiple 
        ref={fileInputRef} 
        onChange={handleFileSelect} 
        style={{ display: 'none' }}
      />
    </div>
  );
}

export default UploadZone;
