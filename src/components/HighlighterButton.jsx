import React from 'react';

export const HighlighterButton = ({ color, active, onClick, className }) => (
    <button
        onClick={onClick}
        className={`group relative flex flex-col items-center transition-all duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${active ? '-translate-y-7 scale-110 z-10 drop-shadow-md' : 'translate-y-0 hover:-translate-y-2'} ${className}`}
        style={{ width: '28px', height: '40px', marginBottom: '-4px' }}
        title={active ? "Selected" : "Select Highlighter"}
    >
        <svg viewBox="0 0 28 300" className="w-full h-[300px] overflow-visible">
            <path d="M 2 20 L 26 20 L 26 400 L 2 400 Z" fill={color} stroke="rgba(0,0,0,0.1)" strokeWidth="1" />
            <rect x="1" y="20" width="26" height="3" fill="rgba(0,0,0,0.2)" />
            <path d="M 4 20 L 4 8 L 24 2 L 24 20 Z" fill={color} fillOpacity="0.8" />
        </svg>
    </button>
);
