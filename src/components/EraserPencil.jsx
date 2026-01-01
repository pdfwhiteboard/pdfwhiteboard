import React from 'react';

export const EraserPencil = ({ active, onClick, mode, className }) => (
    <button
        onClick={onClick}
        className={`group relative flex flex-col items-center transition-all duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${active ? '-translate-y-7 scale-110 z-10 drop-shadow-md' : 'translate-y-0 hover:-translate-y-2'} ${className}`}
        style={{ width: '26px', height: '40px', marginBottom: '-8px' }}
        title="Eraser (Click again for options)"
    >
        <svg viewBox="0 0 24 300" className="w-full h-[300px] overflow-visible">
            <path d="M 4 14 L 20 14 L 20 400 L 4 400 Z" fill="#fcd34d" stroke="#f59e0b" strokeWidth="0.5" />
            <rect x="3" y="14" width="18" height="8" fill="#94a3b8" />
            <rect x="3" y="16" width="18" height="2" fill="#64748b" fillOpacity="0.3" />
            <rect x="3" y="19" width="18" height="2" fill="#64748b" fillOpacity="0.3" />
            <path d="M 4 14 L 4 6 A 4 4 0 0 1 20 6 L 20 14 Z" fill="#fca5a5" />
            {mode === 'object' && <path d="M 8 30 L 16 38 M 16 30 L 8 38" stroke="rgba(0,0,0,0.4)" strokeWidth="2" />}
        </svg>
    </button>
);
