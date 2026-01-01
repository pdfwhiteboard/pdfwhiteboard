import React from 'react';

export const MarkerButton = ({ color, active, onClick }) => (
    <button
        onClick={onClick}
        className={`group relative flex flex-col items-center transition-all duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${active ? '-translate-y-7 scale-110 z-10 drop-shadow-md' : 'translate-y-0 hover:-translate-y-2'}`}
        style={{ width: '26px', height: '40px', marginBottom: '-4px' }}
        title={active ? "Selected (Click again for colors)" : "Select Color"}
    >
        <svg viewBox="0 0 24 300" className="w-full h-[300px] overflow-visible">
            <path d="M 4 24 L 20 24 L 20 400 L 4 400 Z" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1" />
            <rect x="4" y="50" width="16" height="30" fill={color} />
            <path d="M 3 24 L 3 21 C 3 14 21 14 21 21 L 21 24 Z" fill="#94a3b8" />
            <path d="M 7 16 L 12 4 L 17 16 Z" fill={color} />
        </svg>
    </button>
);
