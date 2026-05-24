import React from 'react';
import { Info, Wifi, Smartphone, Zap } from 'lucide-react';

function InfoGuide() {
  return (
    <div className="info-guide">
      <h3 className="info-header">
        <Info size={18} />
        Quick Guide & Speed Tips
      </h3>
      
      <div className="guide-steps">
        <div className="guide-step">
          <div className="step-icon-wrapper"><Smartphone size={16} /></div>
          <p><strong>1. Connect:</strong> Scan the QR code with your phone's camera to open the portal.</p>
        </div>
        <div className="guide-step">
          <div className="step-icon-wrapper"><Wifi size={16} /></div>
          <p><strong>2. Max Speed:</strong> Ensure both devices are on the <strong>same 5GHz Wi-Fi</strong>. (Turn off VPNs if transfers fail).</p>
        </div>
        <div className="guide-step">
          <div className="step-icon-wrapper"><Zap size={16} /></div>
          <p><strong>3. Transfer:</strong> Files upload directly over your router. Speeds can reach 50+ MB/s!</p>
        </div>
      </div>
    </div>
  );
}

export default InfoGuide;
