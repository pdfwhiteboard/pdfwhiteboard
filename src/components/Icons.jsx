import React from 'react';

const IconWrapper = ({ children, className, ...props }) => (
    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>{children}</svg>
);

export const ChevronLeft = (p) => <IconWrapper {...p}><path d="m15 18-6-6 6-6" /></IconWrapper>;
export const ChevronRight = (p) => <IconWrapper {...p}><path d="m9 18 6-6-6-6" /></IconWrapper>;
export const Pen = (p) => <IconWrapper {...p}><path d="m12 19 7-7 3 3-7 7-3-3z" /><path d="m18 13-1.5-7.5L2 2l3.5 14.5L13 18l5-5z" /><path d="m2 2 7.586 7.586" /><circle cx="11" cy="11" r="2" /></IconWrapper>;
export const Highlighter = (p) => <IconWrapper {...p}><path d="m9 11-6 6v3h9l3-3" /><path d="m22 12-4.6 4.6a2 2 0 0 1-2.8 0l-5.2-5.2a2 2 0 0 1 0-2.8L14 4" /></IconWrapper>;
export const Type = (p) => <IconWrapper {...p}><polyline points="4 7 4 4 20 4 20 7" /><line x1="9" x2="15" y1="20" y2="20" /><line x1="12" x2="12" y1="4" y2="20" /></IconWrapper>;
export const Eraser = (p) => <IconWrapper {...p}><path d="m7 21-4.3-4.3c-1-1-1-2.5 0-3.4l9.6-9.6c1-1 2.5-1 3.4 0l5.6 5.6c1 1 1 2.5 0 3.4L13 21" /><path d="M22 21H7" /><path d="m5 11 9 9" /></IconWrapper>;
export const Trash = (p) => <IconWrapper {...p}><path d="M3 6h18" /><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" /><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" /><line x1="10" x2="10" y1="11" y2="17" /><line x1="14" x2="14" y1="11" y2="17" /></IconWrapper>;
export const Grid = (p) => <IconWrapper {...p}><rect x="3" y="3" width="18" height="18" rx="2" /><path d="M3 9h18" /><path d="M3 15h18" /><path d="M9 3v18" /><path d="M15 3v18" /></IconWrapper>;
export const Download = (p) => <IconWrapper {...p}><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" x2="12" y1="15" y2="3" /></IconWrapper>;
export const Undo = (p) => <IconWrapper {...p}><path d="M3 7v6h6" /><path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13" /></IconWrapper>;
export const Redo = (p) => <IconWrapper {...p}><path d="M21 7v6h-6" /><path d="M3 17a9 9 0 0 1 9-9 9 9 0 0 1 6 2.3L21 13" /></IconWrapper>;
export const Pointer = (p) => <IconWrapper {...p}><path d="m3 3 7.07 16.97 2.51-7.39 7.39-2.51L3 3z" /><path d="m13 13 6 6" /></IconWrapper>;
export const Shapes = (p) => <IconWrapper {...p}><path d="M8.3 10a.7.7 0 0 1-.626-1.079l1.45-2.296a.7.7 0 0 1 1.152 0l1.45 2.296A.7.7 0 0 1 11.1 10H8.3z" /><rect x="3" y="14" width="7" height="7" rx="1" /><circle cx="17.5" cy="17.5" r="3.5" /><circle cx="17.5" cy="6.5" r="3.5" /></IconWrapper>;
export const Triangle = (p) => <IconWrapper {...p}><path d="M4 20h16L4 4v16z" /></IconWrapper>;
export const Isosceles = (p) => <IconWrapper {...p}><path d="M12 3L2 21h20L12 3z" /></IconWrapper>;
export const Mask = (p) => <IconWrapper {...p}><rect x="3" y="3" width="18" height="18" rx="2" /><path d="M9 3v18" /><path d="M15 3v18" /><path d="M3 9h18" /><path d="M3 15h18" /></IconWrapper>;
export const Menu = (p) => <IconWrapper {...p}><line x1="4" x2="20" y1="12" y2="12" /><line x1="4" x2="20" y1="6" y2="6" /><line x1="4" x2="20" y1="18" y2="18" /></IconWrapper>;
export const X = (p) => <IconWrapper {...p}><path d="M18 6 6 18" /><path d="m6 6 12 12" /></IconWrapper>;
export const Line = (p) => <IconWrapper {...p}><path d="M5 12h14" /></IconWrapper>;
export const Layers = (p) => <IconWrapper {...p}><polygon points="12 2 2 7 12 12 22 7 12 2" /><polyline points="2 17 12 22 22 17" /><polyline points="2 12 12 17 22 12" /></IconWrapper>;
export const Font = (p) => <IconWrapper {...p}><path d="M19 21h-2" /><path d="M5 21H3" /><path d="m5 21 9-18" /><path d="m19 21-9-18" /><line x1="8" x2="16" y1="13" y2="13" /></IconWrapper>;
export const Save = (p) => <IconWrapper {...p}><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" /><polyline points="17 21 17 13 7 13 7 21" /><polyline points="7 3 7 8 15 8" /></IconWrapper>;
export const Folder = (p) => <IconWrapper {...p}><path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z" /></IconWrapper>;
export const Plus = (p) => <IconWrapper {...p}><path d="M5 12h14" /><path d="M12 5v14" /></IconWrapper>;
export const Hand = (p) => <IconWrapper {...p}><path d="M18 11V6a2 2 0 0 0-2-2v0a2 2 0 0 0-2 2v0" /><path d="M14 10V4a2 2 0 0 0-2-2v0a2 2 0 0 0-2 2v2" /><path d="M10 10.5V6a2 2 0 0 0-2-2v0a2 2 0 0 0-2 2v8" /><path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15" /></IconWrapper>;
export const Square = (p) => <IconWrapper {...p}><rect width="18" height="18" x="3" y="3" rx="2" /></IconWrapper>;
export const CircleIcon = (p) => <IconWrapper {...p}><circle cx="12" cy="12" r="10" /></IconWrapper>;
export const Diamond = (p) => <IconWrapper {...p}><path d="M2.7 10.3a2.41 2.41 0 0 0 0 3.41l7.59 7.59a2.41 2.41 0 0 0 3.41 0l7.59-7.59a2.41 2.41 0 0 0 0-3.41l-7.59-7.59a2.41 2.41 0 0 0-3.41 0Z" /></IconWrapper>;
export const StrokeEraser = (p) => <IconWrapper {...p}><path d="M20 20H7L3 16C2 15 2 13 3 12L13 2L22 11L20 20Z" /><line x1="18" x2="18" y1="18" y2="13" /></IconWrapper>;
export const Ruler = (p) => <IconWrapper {...p}><path d="M2 12h20" /></IconWrapper>;
export const Laser = (p) => <IconWrapper {...p}><circle cx="12" cy="12" r="6" /><line x1="12" x2="12" y1="2" y2="6" /><line x1="12" x2="12" y1="18" y2="22" /><line x1="6" x2="2" y1="12" y2="12" /><line x1="22" x2="18" y1="12" y2="12" /></IconWrapper>;
export const Star = (p) => <IconWrapper {...p}><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" /></IconWrapper>;
export const Arrow = (p) => <IconWrapper {...p}><line x1="5" y1="12" x2="19" y2="12" /><polyline points="12 5 19 12 12 19" /></IconWrapper>;
export const Toolbox = (p) => <IconWrapper {...p}><path d="M2 7h20v13a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7z" /><path d="M14 7v-2a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2" /></IconWrapper>;
export const Bold = (p) => <IconWrapper {...p}><path d="M14 12a4 4 0 0 0 0-8H6v8" /><path d="M15 20a4 4 0 0 0 0-8H6v8Z" /></IconWrapper>;
export const Italic = (p) => <IconWrapper {...p}><line x1="19" x2="10" y1="4" y2="4" /><line x1="14" x2="5" y1="20" y2="20" /><line x1="15" x2="9" y1="4" y2="20" /></IconWrapper>;
export const Underline = (p) => <IconWrapper {...p}><path d="M6 4v6a6 6 0 0 0 12 0V4" /><line x1="4" x2="20" y1="20" y2="20" /></IconWrapper>;
export const Group = (p) => <IconWrapper {...p}><rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" /><rect x="14" y="14" width="7" height="7" /><rect x="3" y="14" width="7" height="7" /></IconWrapper>;
export const Ungroup = (p) => <IconWrapper {...p}><rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" /><rect x="14" y="14" width="7" height="7" /><rect x="3" y="14" width="7" height="7" /><line x1="10" x2="14" y1="6" y2="6" /><line x1="10" x2="14" y1="18" y2="18" /><line x1="6" x2="6" y1="10" y2="14" /><line x1="18" x2="18" y1="10" y2="14" /></IconWrapper>;
export const Paste = (p) => <IconWrapper {...p}><rect width="8" height="4" x="8" y="2" rx="1" ry="1" /><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" /></IconWrapper>;
export const Calculator = (p) => <IconWrapper {...p}><rect width="16" height="20" x="4" y="2" rx="2" /><line x1="8" x2="16" y1="6" y2="6" /><line x1="16" x2="16" y1="14" y2="18" /><path d="M16 10h.01" /><path d="M12 10h.01" /><path d="M8 10h.01" /><path d="M12 14h.01" /><path d="M8 14h.01" /><path d="M12 18h.01" /><path d="M8 18h.01" /></IconWrapper>;
export const Party = (p) => <IconWrapper {...p}><path d="m5 8 6 6" /><path d="m4 14 6-6 2-3" /><path d="M2 5h12" /><path d="M7 2v8" /><path d="m22 22-5-10-5 10" /><path d="M14 18h6" /></IconWrapper>;
export const Film = (p) => <IconWrapper {...p}><rect width="18" height="18" x="3" y="3" rx="2" /><path d="M7 3v18" /><path d="M3 7.5h4" /><path d="M3 12h18" /><path d="M3 16.5h4" /><path d="M17 3v18" /><path d="M17 7.5h4" /><path d="M17 16.5h4" /></IconWrapper>;
export const Play = (p) => <IconWrapper {...p}><polygon points="5 3 19 12 5 21 5 3" /></IconWrapper>;
export const PlayCircle = (p) => <IconWrapper {...p}><circle cx="12" cy="12" r="10" /><polygon points="10 8 16 12 10 16 10 8" /></IconWrapper>;
export const Stop = (p) => <IconWrapper {...p}><rect x="6" y="6" width="12" height="12" /></IconWrapper>;
export const Target = (p) => <IconWrapper {...p}><circle cx="12" cy="12" r="10" /><circle cx="12" cy="12" r="6" /><circle cx="12" cy="12" r="2" /></IconWrapper>;
export const Printer = (p) => <IconWrapper {...p}><polyline points="6 9 6 2 18 2 18 9" /><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" /><rect width="12" height="8" x="6" y="14" /></IconWrapper>;
export const FileText = (p) => <IconWrapper {...p}><path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z" /><polyline points="14 2 14 8 20 8" /><line x1="16" x2="8" y1="13" y2="13" /><line x1="16" x2="8" y1="17" y2="17" /><line x1="10" x2="8" y1="9" y2="9" /></IconWrapper>;
export const Maximize = (p) => <IconWrapper {...p}><polyline points="15 3 21 3 21 9" /><polyline points="9 21 3 21 3 15" /><line x1="21" x2="14" y1="3" y2="10" /><line x1="3" x2="10" y1="21" y2="14" /></IconWrapper>;

// --- Missing Icons ---
export const Lock = (p) => <IconWrapper {...p}><rect x="3" y="11" width="18" height="11" rx="2" ry="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" /></IconWrapper>;
export const Unlock = (p) => <IconWrapper {...p}><rect x="3" y="11" width="18" height="11" rx="2" ry="2" /><path d="M7 11V7a5 5 0 0 1 9.9-1" /></IconWrapper>;
export const Smartphone = (p) => <IconWrapper {...p}><rect x="5" y="2" width="14" height="20" rx="2" ry="2" /><line x1="12" x2="12" y1="18" y2="18" /></IconWrapper>;
export const HideReveal = (p) => <IconWrapper {...p}><path d="M9.88 9.88a3 3 0 1 0 4.24 4.24" /><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68" /><path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7c4.07 0 7.68-2.38 9.2-5.5" /><line x1="2" x2="22" y1="2" y2="22" /></IconWrapper>;
export const ScreenShade = (p) => <IconWrapper {...p}><path d="M3 3h18" /><path d="M21 3v10H3V3" /><line x1="12" x2="12" y1="13" y2="19" /><circle cx="12" cy="19" r="2" /></IconWrapper>;
export const Copy = (p) => <IconWrapper {...p}><rect width="14" height="14" x="8" y="8" rx="2" ry="2" /><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" /></IconWrapper>;