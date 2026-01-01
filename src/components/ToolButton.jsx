import React from 'react';

export const ToolButton = ({ active, icon: Icon, onClick, title, color, className }) => (
    <button
        onClick={onClick}
        title={title}
        className={`p-2 rounded-lg transition-all duration-200 flex items-center justify-center ${active ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'} ${color ? color : ''} ${className || ''}`}
    >
        <Icon className="w-5 h-5" />
    </button>
);
