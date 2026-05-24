import React from 'react';
import { Send, Sun, Moon } from 'lucide-react';

function Header({ theme, toggleTheme }) {
  return (
    <header className="app-header">
      <div className="logo-container">
        <div className="logo-icon">
          <Send size={24} color="white" />
        </div>
        <h1 className="logo-text">SwiftShare</h1>
      </div>
      {toggleTheme && (
        <button 
          onClick={toggleTheme}
          style={{
            background: 'transparent',
            border: 'none',
            color: 'var(--text-secondary)',
            cursor: 'pointer',
            padding: '8px',
            borderRadius: '50%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            transition: 'background 0.2s, color 0.2s'
          }}
          onMouseEnter={(e) => e.currentTarget.style.background = 'var(--surface-border)'}
          onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
        >
          {theme === 'light' ? <Moon size={20} /> : <Sun size={20} />}
        </button>
      )}
    </header>
  );
}

export default Header;
