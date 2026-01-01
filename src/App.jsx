import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import { jsPDF } from 'jspdf';
import { distToSegment, rotatePoint } from './utils/math';
import { getBoundingBox, drawPathsToContext } from './utils/drawing';
import * as Icons from './components/Icons';
import { ToolButton } from './components/ToolButton';
import { MarkerButton } from './components/MarkerButton';
import { HighlighterButton } from './components/HighlighterButton';
import { EraserPencil } from './components/EraserPencil';
import { SlidePreview } from './components/SlidePreview';

// Vite special import for worker
import pdfWorker from 'pdfjs-dist/build/pdf.worker?url';
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;

// Initial Dimensions (will be dynamic inside App)
const BASE_WIDTH = 816;
const BASE_HEIGHT = 1056;

const App = () => {
  const canvasRef = useRef(null);
  const containerRef = useRef(null);
  const inputRef = useRef(null);
  const fileInputRef = useRef(null);
  const ignoreClickRef = useRef(false);
  const menuLockRef = useRef(false);

  // Scratch canvas for ink isolation
  const scratchCanvasRef = useRef(document.createElement('canvas'));

  const [activeSlide, setActiveSlide] = useState(0);
  const activeSlideRef = useRef(activeSlide);

  const [slides, setSlides] = useState(() => {
    try {
      const saved = localStorage.getItem('pythagorean_studio_data');
      return saved ? JSON.parse(saved).slides : { 0: [] };
    } catch (e) {
      console.error('Failed to load slides', e);
      return { 0: [] };
    }
  });
  const [redoStacks, setRedoStacks] = useState({ 0: [] });
  const [maxSlideIndex, setMaxSlideIndex] = useState(() => {
    try {
      const saved = localStorage.getItem('pythagorean_studio_data');
      return saved ? JSON.parse(saved).maxSlideIndex : 0;
    } catch (e) {
      return 0;
    }
  });

  // Toast state
  const [toast, setToast] = useState(null);
  const [showSidebar, setShowSidebar] = useState(true);

  const [tool, setTool] = useState('pen');
  const [color, setColor] = useState('#1e293b');
  const [highlighterColor, setHighlighterColor] = useState('#facc15');
  const [showHighlighterMenu, setShowHighlighterMenu] = useState(false);
  const [showSizeMenu, setShowSizeMenu] = useState(false);

  // New Feature States
  const [orientation, setOrientation] = useState('portrait');
  const [windowSize, setWindowSize] = useState({ width: window.innerWidth, height: window.innerHeight });

  // Update window size on resize
  useEffect(() => {
    const handleResize = () => setWindowSize({ width: window.innerWidth, height: window.innerHeight });
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Calculate page dimensions based on orientation
  const getPageDimensions = () => {
    if (orientation === 'window') {
      const sidebarWidth = showSidebar ? 176 : 0;
      const toolbarHeight = 72;
      const topBarHeight = 56;
      const padding = 16;
      return {
        width: Math.max(800, windowSize.width - sidebarWidth - padding * 2),
        height: Math.max(600, windowSize.height - toolbarHeight - topBarHeight - padding * 2)
      };
    }
    return {
      width: orientation === 'landscape' ? BASE_HEIGHT : BASE_WIDTH,
      height: orientation === 'landscape' ? BASE_WIDTH : BASE_HEIGHT
    };
  };

  const { width: PAGE_WIDTH, height: PAGE_HEIGHT } = getPageDimensions();

  // Pinch Zoom
  const pinchRef = useRef({ active: false, startDist: 0, startScale: 1 });

  // Undo/Redo
  const [undoStack, setUndoStack] = useState({ 0: [] });
  const pushUndo = () => {
    const currentPaths = slides[activeSlide] || [];
    setUndoStack(prev => ({
      ...prev,
      [activeSlide]: [...(prev[activeSlide] || []).slice(-19), currentPaths]
    }));
    setRedoStacks(prev => ({ ...prev, [activeSlide]: [] }));
  };
  const handleUndo = () => {
    const stack = undoStack[activeSlide] || [];
    if (stack.length === 0) return;
    const currentPaths = slides[activeSlide] || [];
    const previousState = stack[stack.length - 1];
    setRedoStacks(prev => ({ ...prev, [activeSlide]: [...(prev[activeSlide] || []), currentPaths] }));
    setUndoStack(prev => ({ ...prev, [activeSlide]: stack.slice(0, -1) }));
    setSlides(prev => ({ ...prev, [activeSlide]: previousState }));
  };
  const handleRedo = () => {
    const stack = redoStacks[activeSlide] || [];
    if (stack.length === 0) return;
    const currentPaths = slides[activeSlide] || [];
    const nextState = stack[stack.length - 1];
    setUndoStack(prev => ({ ...prev, [activeSlide]: [...(prev[activeSlide] || []), currentPaths] }));
    setRedoStacks(prev => ({ ...prev, [activeSlide]: stack.slice(0, -1) }));
    setSlides(prev => ({ ...prev, [activeSlide]: nextState }));
  };

  // Animation States
  const [animationMode, setAnimationMode] = useState('off'); // 'off', 'edit', 'play'
  const [playStep, setPlayStep] = useState(0);

  // Separate Sizing States
  const [toolSizes, setToolSizes] = useState({ pen: 2, highlighter: 20, eraser: 40, line: 2, shapes: 2 });

  const getToolCategory = (t) => {
    if (t === 'pen') return 'pen';
    if (t === 'highlighter') return 'highlighter';
    if (t === 'line') return 'line';
    if (['triangle', 'rect', 'circle', 'iso-triangle', 'diamond', 'mask'].includes(t)) return 'shapes';
    return 'pen'; // Fallback
  };

  const strokeSize = toolSizes[getToolCategory(tool)] || 2;

  const getActiveColor = () => {
    if (tool === 'highlighter') return highlighterColor;
    if (tool === 'eraser' || tool === 'select') return '#475569'; // slate-600
    return color;
  };


  const [textSize, setTextSize] = useState(24);
  const [grid, setGrid] = useState(true);
  const [fingerEraser, setFingerEraser] = useState(false);

  // Eraser State
  const [eraserMode, setEraserMode] = useState('standard');
  const [eraserSize, setEraserSize] = useState(40);
  const [showEraserMenu, setShowEraserMenu] = useState(false);

  // New Menu States
  const [showToolsMenu, setShowToolsMenu] = useState(false);
  const [showBgMenu, setShowBgMenu] = useState(false);

  // Click Outside to Close Menus
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (showSizeMenu && !e.target.closest('.size-menu-cutoff')) {
        setShowSizeMenu(false);
      }
      if (showToolsMenu && !e.target.closest('.tools-menu-cutoff')) {
        setShowToolsMenu(false);
      }
      if (showEraserMenu && !e.target.closest('.eraser-menu-cutoff')) {
        setShowEraserMenu(false);
      }
    };
    if (showSizeMenu || showToolsMenu || showEraserMenu) window.addEventListener('pointerdown', handleClickOutside);
    return () => window.removeEventListener('pointerdown', handleClickOutside);
  }, [showSizeMenu, showToolsMenu, showEraserMenu]);


  const [contextMenu, setContextMenu] = useState(null);
  const [dragActive, setDragActive] = useState(false);
  const [textInput, setTextInput] = useState(null);



  // Palette State
  const [palette, setPalette] = useState(['#1e293b', '#ef4444', '#3b82f6', '#10b981']);
  const [activeColorPicker, setActiveColorPicker] = useState(null); // Index of the palette slot currently picking a color

  // Current stamp state
  const [currentStamp, setCurrentStamp] = useState(null);
  const cursorRef = useRef(null);

  // Angle State for Rotating
  const [rotatingId, setRotatingId] = useState(null);

  const [isDrawing, setIsDrawing] = useState(false);
  const [currentPath, setCurrentPath] = useState(null);
  const [selectedIds, setSelectedIds] = useState([]);
  const [selectionRect, setSelectionRect] = useState(null);

  // New Features State
  // New Features State
  const [scale, setScale] = useState(1);
  const [zoomInput, setZoomInput] = useState(100);

  // Sync zoomInput when scale changes via other means (buttons, pinch)
  useEffect(() => {
    if (document.activeElement?.type !== 'number') {
      setZoomInput(Math.round(scale * 100));
    }
  }, [scale]);

  const [showMetrics, setShowMetrics] = useState(false);


  const [bgType, setBgType] = useState('grid');
  const [bgColor, setBgColor] = useState('#ffffff');
  const [laserPoints, setLaserPoints] = useState([]);
  const [screenShade, setScreenShade] = useState(null);
  const [clipboard, setClipboard] = useState([]);
  const [pageContextMenu, setPageContextMenu] = useState(null); // {x, y, pageIndex}
  const [pageClipboard, setPageClipboard] = useState(null); // Copied page data

  const dragRef = useRef({ startX: 0, startY: 0, active: false, moved: false, handle: null, initialPos: {} });
  const longPressTimer = useRef(null);

  const pathsRef = useRef([]);
  const paths = slides[activeSlide] || [];
  pathsRef.current = paths;

  const FULL_COLORS = [
    '#ffffff', '#e2e8f0', '#94a3b8', '#475569', '#1e293b',
    '#ef4444', '#f97316', '#f59e0b', '#eab308', '#84cc16',
    '#22c55e', '#10b981', '#14b8a6', '#06b6d4', '#3b82f6',
    '#6366f1', '#a855f7', '#d946ef', '#ec4899', '#f43f5e'
  ];
  const HIGHLIGHTER_PALETTE = ['#facc15', '#4ade80', '#60a5fa', '#f472b6', '#c084fc', '#fb923c'];
  const STROKE_PRESETS = [2, 4, 8, 12];
  const TEXT_PRESETS = [12, 24, 48, 72];
  const ERASER_PRESETS = [20, 40, 60, 100];

  // Update active slide ref whenever activeSlide changes
  useEffect(() => { activeSlideRef.current = activeSlide; }, [activeSlide]);

  // --- Auto Save ---
  useEffect(() => {
    const timeout = setTimeout(() => {
      const data = { slides, maxSlideIndex };
      localStorage.setItem('pythagorean_studio_data', JSON.stringify(data));
    }, 1000);
    return () => clearTimeout(timeout);
  }, [slides, maxSlideIndex]);

  // --- Laser Decay Loop ---
  useEffect(() => {
    if (tool === 'laser') {
      let anim;
      const loop = () => {
        setLaserPoints(prev => {
          const now = Date.now();
          return prev.filter(p => now - p.time < 1000); // 1s tail
        });
        anim = requestAnimationFrame(loop);
      };
      loop();
      return () => cancelAnimationFrame(anim);
    } else {
      setLaserPoints([]);
    }
  }, [tool]);



  // --- Remote Clicker / Keyboard Navigation Support ---
  useEffect(() => {
    if (animationMode !== 'play') return;

    const handleRemoteClicker = (e) => {
      const nextKeys = ['ArrowRight', 'ArrowDown', 'PageDown', ' ', 'Enter'];
      const prevKeys = ['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace'];

      if (nextKeys.includes(e.key)) {
        e.preventDefault();
        const maxOrder = Math.max(0, ...pathsRef.current.map(p => p.animationOrder || 0));
        setPlayStep(prev => Math.min(maxOrder, prev + 1));
      } else if (prevKeys.includes(e.key)) {
        e.preventDefault();
        setPlayStep(prev => Math.max(0, prev - 1));
      }
    };

    window.addEventListener('keydown', handleRemoteClicker);
    return () => window.removeEventListener('keydown', handleRemoteClicker);
  }, [animationMode, paths]);

  // --- Copy / Paste Support ---
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

      if (e.ctrlKey || e.metaKey) {
        if (e.key === 'c') {
          const toCopy = paths.filter(p => selectedIds.includes(p.id));
          if (toCopy.length > 0) {
            setClipboard(toCopy);
            showToast("Copied to clipboard");
          }
        } else if (e.key === 'v') {
          if (clipboard.length > 0) {
            setPathsState(prev => {
              const newPaths = clipboard.map(item => ({
                ...item,
                id: Date.now() + Math.random(),
                x: (item.x || 0) + 20,
                y: (item.y || 0) + 20,
                groupId: undefined // Ungroup on paste
              }));
              const newIds = newPaths.map(p => p.id);
              setTimeout(() => setSelectedIds(newIds), 10);
              return [...prev, ...newPaths];
            });
            showToast("Pasted");
          }
        } else if (e.key === 'z') {
          if (e.shiftKey) { e.preventDefault(); handleRedo(); }
          else { e.preventDefault(); handleUndo(); }
        } else if (e.key === 'y') {
          e.preventDefault(); handleRedo();
        }
      } else if (e.key === 'Backspace' || e.key === 'Delete') {
        const toDelete = paths.filter(p => selectedIds.includes(p.id) && !p.locked);
        if (paths.some(p => selectedIds.includes(p.id) && p.locked)) { showToast("Locked items cannot be deleted"); }
        if (toDelete.length > 0) {
          pushUndo();
          setPathsState(prev => prev.filter(p => !selectedIds.includes(p.id) || p.locked));
          setSelectedIds([]);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedIds, paths, clipboard, activeSlide, undoStack, redoStacks]);

  // --- Image Paste Handler ---
  useEffect(() => {
    const handlePaste = (e) => {
      const items = e.clipboardData?.items;
      if (!items) return;

      for (let i = 0; i < items.length; i++) {
        if (items[i].type.startsWith('image/')) {
          e.preventDefault();
          const blob = items[i].getAsFile();
          const reader = new FileReader();
          reader.onload = (event) => {
            const img = new Image();
            img.onload = () => {
              // Add image to canvas center
              const centerX = PAGE_WIDTH / 2 - img.width / 2;
              const centerY = PAGE_HEIGHT / 2 - img.height / 2;
              const newPath = {
                id: Date.now() + Math.random(),
                type: 'image',
                x: centerX,
                y: centerY,
                w: img.width,
                h: img.height,
                src: event.target.result,
                img: img
              };
              pushUndo();
              setPathsState(prev => [...prev, newPath]);
              setSelectedIds([newPath.id]);
              showToast("Image pasted");
            };
            img.src = event.target.result;
          };
          reader.readAsDataURL(blob);
          break;
        }
      }
    };
    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, []); // Empty deps - handler uses current refs

  // --- Pinch to Zoom ---
  const handleTouchStart = (e) => {
    if (e.touches.length === 2) {
      pinchRef.current.active = true;
      const d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
      pinchRef.current.startDist = d;
      pinchRef.current.startScale = scale;
    }
  };

  const handleTouchMove = (e) => {
    if (e.touches.length === 2 && pinchRef.current.active) {
      const d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
      const ratio = d / pinchRef.current.startDist;
      setScale(Math.min(3, Math.max(0.1, pinchRef.current.startScale * ratio)));
    }
  };

  const handleTouchEnd = () => { pinchRef.current.active = false; };



  const setPathsState = (action) => {
    setSlides(prev => {
      const targetSlide = activeSlideRef.current;
      const current = prev[targetSlide] || [];
      const next = typeof action === 'function' ? action(current) : action;
      return { ...prev, [targetSlide]: next };
    });
  };

  const setRedoStackState = (action) => {
    setRedoStacks(prev => {
      const current = prev[activeSlide] || [];
      const next = typeof action === 'function' ? action(current) : action;
      return { ...prev, [activeSlide]: next };
    });
  };

  const isHit = (p, x, y) => {
    // Implementation TODO
    if (p.type === 'eraser-stroke') return false;

    let testX = x, testY = y;
    if (p.rotation) {
      const bounds = getBoundingBox(p);
      const cx = bounds.x + bounds.w / 2;
      const cy = bounds.y + bounds.h / 2;
      const rotated = rotatePoint(x, y, cx, cy, -p.rotation);
      testX = rotated.x;
      testY = rotated.y;
    }

    if (['triangle', 'rect', 'circle', 'iso-triangle', 'diamond', 'mask', 'image', 'star', 'arrow'].includes(p.type)) {
      const bx = Math.min(p.x, p.x + (p.w || 0));
      const bw = Math.abs(p.w || 0);
      const by = Math.min(p.y, p.y + (p.h || 0));
      const bh = Math.abs(p.h || 0);
      return (testX >= bx && testX <= bx + bw && testY >= by && testY <= by + bh);
    }
    if (p.type === 'text') {
      const tw = p.w || 100; const th = (p.size || 24) * 1.5;
      return (testX >= p.x && testX <= p.x + tw && testY >= p.y && testY <= p.y + th);
    }
    const threshold = 10;
    if (p.type === 'pen' || p.type === 'highlighter' || p.type === 'eraser-stroke') {
      if (!p.points) return false;
      const ox = p.x || 0; const oy = p.y || 0;
      if (p.points.length === 1) {
        const p0 = { x: p.points[0].x + ox, y: p.points[0].y + oy };
        return Math.hypot(p0.x - testX, p0.y - testY) < threshold;
      }
      for (let i = 0; i < p.points.length - 1; i++) {
        const p1 = { x: p.points[i].x + ox, y: p.points[i].y + oy };
        const p2 = { x: p.points[i + 1].x + ox, y: p.points[i + 1].y + oy };
        if (distToSegment({ x: testX, y: testY }, p1, p2) < threshold) return true;
      }
      return false;
    }
    if (p.type === 'line') {
      if (!p.start || !p.end) return false;
      const ox = p.x || 0; const oy = p.y || 0;
      const p1 = { x: p.start.x + ox, y: p.start.y + oy };
      const p2 = { x: p.end.x + ox, y: p.end.y + oy };
      return distToSegment({ x: testX, y: testY }, p1, p2) < threshold;
    }
    return false;
  };

  const getPos = (e) => {
    const rect = canvasRef.current.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    return {
      x: (clientX - rect.left) / scale,
      y: (clientY - rect.top) / scale
    };
  };

  // --- Menu Closers ---
  const resetMenus = useCallback(() => {
    setShowMenu(false); setShowInsertMenu(false); setShowHighlighterMenu(false);
    setShowSizeMenu(false); setShowEraserMenu(false); setShowToolsMenu(false);
    setShowStickerMenu(false); setShowBgMenu(false); setActiveColorPicker(null);
    setContextMenu(null);
  }, []);

  // --- Menu Closers ---
  useEffect(() => {
    const closeMenu = (e) => {
      // Don't close if clicking on context menus themselves
      if (e.target.closest('.context-menu') || e.target.closest('.page-context-menu')) return;
      // Close context menus if clicking anywhere else
      setContextMenu(null);
      setPageContextMenu(null);
      // Close other menus if not clicking on popover containers
      if (!e.target.closest('.popover-container') && !e.target.closest('.popover-trigger')) {
        setShowHighlighterMenu(false);
        setShowSizeMenu(false); setShowEraserMenu(false); setShowToolsMenu(false);
        setActiveColorPicker(null);
      }
    };
    window.addEventListener('pointerdown', closeMenu);
    return () => window.removeEventListener('pointerdown', closeMenu);
  }, []);

  // Helper functions
  const eraseInk = (x, y, radius) => {
    setPathsState(prevPaths => {
      const newPaths = [];
      let changed = false;
      prevPaths.forEach(p => {
        if (!['pen', 'highlighter'].includes(p.type) || !p.points) { newPaths.push(p); return; }
        const b = getBoundingBox(p);
        const buff = radius + (p.size || 5);
        if (x < b.x - buff || x > b.x + b.w + buff || y < b.y - buff || y > b.y + b.h + buff) { newPaths.push(p); return; }

        let currentSegment = [];
        let hasSplit = false;
        let strokeChanged = false;
        const ox = p.x || 0; const oy = p.y || 0;

        p.points.forEach(pt => {
          const absX = pt.x + ox; const absY = pt.y + oy;
          if (Math.hypot(absX - x, absY - y) > radius) { currentSegment.push(pt); }
          else {
            if (currentSegment.length > 0) {
              if (currentSegment.length > 1) { newPaths.push({ ...p, id: Date.now() + Math.random(), points: currentSegment }); }
              currentSegment = [];
            }
            hasSplit = true; strokeChanged = true;
          }
        });

        if (currentSegment.length > 0) {
          if (!strokeChanged) { newPaths.push(p); }
          else if (currentSegment.length > 1) { newPaths.push({ ...p, id: Date.now() + Math.random(), points: currentSegment }); }
        }
        if (strokeChanged) changed = true;
      });
      return changed ? newPaths : prevPaths;
    });
  };

  const commitText = () => {
    if (!textInput) return;
    if (textInput.value.trim() !== '') {
      const ctx = canvasRef.current.getContext('2d');
      const fSize = textInput.size || textSize;
      ctx.font = `bold ${fSize}px "JetBrains Mono", monospace`;
      const m = ctx.measureText(textInput.value);

      setPathsState(prev => {
        const filtered = prev.filter(p => p.id !== textInput.id);
        return [...filtered, {
          id: textInput.id, type: 'text', x: textInput.x + 5, y: textInput.y - 10,
          text: textInput.value, color: color, w: m.width, h: fSize * 1.5,
          size: fSize, bold: textInput.bold, italic: textInput.italic, underline: textInput.underline,
          rotation: 0
        }];
      });
      setRedoStackState([]);
    }

    setTextInput(null);
    // Sticky Text: Keep text tool active
    ignoreClickRef.current = true;
    setTimeout(() => { ignoreClickRef.current = false; }, 200);
  };

  const handleDoubleClick = (e) => {
    const pos = getPos(e);
    const item = paths.slice().reverse().find(p => isHit(p, pos.x, pos.y));
    if (item && item.type === 'text' && tool === 'select') {
      setTextInput({
        id: item.id, x: item.x - 5, y: item.y + 10, value: item.text,
        size: item.size, bold: item.bold, italic: item.italic, underline: item.underline
      });
      setSelectedIds([]);
    }
  };

  const startDrawing = (e) => {
    const pos = getPos(e);
    const clientX = e.clientX;
    const clientY = e.clientY;

    if (e.button === 2) return; // Block right-click ink

    // Check if any menu is open - if so, close it and DON'T draw
    const anyMenuOpen = activeColorPicker !== null || showHighlighterMenu || showEraserMenu ||
      showSizeMenu || showToolsMenu || contextMenu;

    if (anyMenuOpen) {
      // Close all menus
      setActiveColorPicker(null);
      setShowHighlighterMenu(false);
      setShowEraserMenu(false);
      setShowSizeMenu(false);
      setShowToolsMenu(false);
      setContextMenu(null);
      return; // Don't draw - just close the menu
    }

    if (animationMode === 'play') {
      const maxOrder = Math.max(0, ...paths.map(p => p.animationOrder || 0));
      if (playStep < maxOrder) setPlayStep(prev => prev + 1);
      return;
    }

    if (animationMode === 'edit') {
      const i = paths.slice().reverse().find(p => isHit(p, pos.x, pos.y));
      if (i) {
        dragRef.current = { startX: pos.x, startY: pos.y, active: true, moved: false, mode: 'tap_animation', initialPos: {} };
        setIsDrawing(true);
      } else {
        dragRef.current = { startX: pos.x, startY: pos.y, active: true, moved: false, mode: 'box_animation', initialPos: {} };
        setIsDrawing(true);
        setSelectionRect({ x: pos.x, y: pos.y, w: 0, h: 0 });
      }
      return;
    }

    if (textInput && !e.target.closest('.text-toolbar')) { commitText(); return; }
    if (ignoreClickRef.current) return;

    let currentTool = tool;
    if (fingerEraser && e.pointerType === 'touch') currentTool = 'eraser';
    if (tool === 'laser') { setIsDrawing(true); return; }

    longPressTimer.current = setTimeout(() => {
      longPressTimer.current = null;
      if (dragRef.current.moved) return;
      setIsDrawing(false);
      setCurrentPath(null);
      dragRef.current.active = false;
      const rect = canvasRef.current.getBoundingClientRect();

      // Hit testing needs SCALED CANVAS coords
      const canvasX = (clientX - rect.left) / scale;
      const canvasY = (clientY - rect.top) / scale;
      const i = paths.slice().reverse().find(p => isHit(p, canvasX, canvasY));

      menuLockRef.current = true;
      // Menu needs SCREEN coords
      const menuW = 200; const menuH = 300;
      const x = Math.min(clientX, window.innerWidth - menuW);
      const y = Math.min(clientY, window.innerHeight - menuH);
      let menuState = { x, y, id: null };
      if (i) {
        let targetIds = [i.id];
        if (i.groupId) targetIds = paths.filter(p => p.groupId === i.groupId).map(p => p.id);
        if (!selectedIds.includes(i.id)) setSelectedIds(targetIds);
        menuState.id = i.id;
      }
      setContextMenu(menuState);
    }, 500);

    // Capture state for Undo before starting operation
    if (!['hand', 'laser'].includes(tool)) pushUndo();

    setIsDrawing(true);
    dragRef.current = { startX: pos.x, startY: pos.y, active: true, moved: false, initialPos: {} };

    if (currentTool === 'select') {
      if (selectedIds.length === 1) {
        const item = paths.find(p => p.id === selectedIds[0]);
        if (item) {
          const b = getBoundingBox(item);
          const cx = b.x + b.w / 2; const cy = b.y + b.h / 2;
          const handlePos = rotatePoint(cx, b.y - 25, cx, cy, item.rotation || 0);
          if (Math.hypot(pos.x - handlePos.x, pos.y - handlePos.y) < 20) {
            dragRef.current = { ...dragRef.current, mode: 'rotate', cx, cy, startRot: item.rotation || 0, startAngle: Math.atan2(pos.y - cy, pos.x - cx) };
            setRotatingId(item.id);
            return;
          }
          if (!['pen', 'highlighter', 'eraser-stroke'].includes(item.type)) {
            const corners = [{ id: 'tl', x: b.x, y: b.y }, { id: 'tr', x: b.x + b.w, y: b.y }, { id: 'bl', x: b.x, y: b.y + b.h }, { id: 'br', x: b.x + b.w, y: b.y + b.h }];
            for (let c of corners) {
              const rotC = rotatePoint(c.x, c.y, cx, cy, item.rotation || 0);
              if (Math.hypot(pos.x - rotC.x, pos.y - rotC.y) < 20) {
                dragRef.current = { ...dragRef.current, mode: 'resize', handle: c.id, initialPos: { [item.id]: { ...item, x: item.x || 0, y: item.y || 0, w: item.w, h: item.h } } };
                return;
              }
            }
          }
        }
      }
      const clickedItem = paths.slice().reverse().find(p => isHit(p, pos.x, pos.y));
      if (clickedItem) {
        let newSelection = selectedIds;
        if (!selectedIds.includes(clickedItem.id)) { newSelection = [clickedItem.id]; setSelectedIds(newSelection); }
        if (clickedItem.groupId) {
          const groupIds = paths.filter(p => p.groupId === clickedItem.groupId).map(p => p.id);
          if (!groupIds.every(id => selectedIds.includes(id))) setSelectedIds(groupIds);
          newSelection = groupIds;
        }

        if (clickedItem.locked) {
          dragRef.current.mode = 'none';
          return;
        }

        dragRef.current.mode = 'move';
        newSelection.forEach(id => {
          const item = paths.find(p => p.id === id);
          if (item && !item.locked) dragRef.current.initialPos[id] = { ...item, x: item.x || 0, y: item.y || 0, w: item.w, h: item.h };
        });
        return;
      }
      setSelectedIds([]); dragRef.current.mode = 'box'; setSelectionRect({ x: pos.x, y: pos.y, w: 0, h: 0 });
      setSelectedIds([]); dragRef.current.mode = 'box'; setSelectionRect({ x: pos.x, y: pos.y, w: 0, h: 0 });
    }
    else if (currentTool === 'pen') setCurrentPath({ id: Date.now(), type: 'pen', points: [pos], color, size: toolSizes.pen });
    else if (currentTool === 'highlighter') setCurrentPath({ id: Date.now(), type: 'highlighter', points: [pos], color: highlighterColor, size: toolSizes.highlighter });
    else if (currentTool === 'line') setCurrentPath({ id: Date.now(), type: 'line', start: pos, end: pos, color, size: toolSizes.line || 2 });
    else if (['triangle', 'rect', 'circle', 'iso-triangle', 'diamond', 'mask', 'star', 'arrow'].includes(currentTool)) {
      let w = pos.x - dragRef.current.startX; let h = pos.y - dragRef.current.startY;
      if (e.ctrlKey || e.metaKey) { const max = Math.max(Math.abs(w), Math.abs(h)); w = Math.sign(w) * max; h = Math.sign(h) * max; }
      setCurrentPath({ id: Date.now(), type: currentTool, x: pos.x, y: pos.y, w, h, color, size: toolSizes.shapes || 2 });
    }
    else if (currentTool === 'text') {
      // Check if we clicked an existing text item
      const hitText = paths.slice().reverse().find(p => p.type === 'text' && isHit(p, pos.x, pos.y));
      if (hitText) {
        setTextInput({ x: hitText.x, y: hitText.y, value: hitText.text, id: hitText.id, size: hitText.size || textSize, color: hitText.color, bold: hitText.bold, italic: hitText.italic, underline: hitText.underline });
        setPathsState(prev => prev.filter(p => p.id !== hitText.id));
        setIsDrawing(false);
        return;
      }
      setTextInput({ x: pos.x, y: pos.y, value: '', id: Date.now(), size: textSize, bold: false, italic: false, underline: false });
      setIsDrawing(false);
    }
    else if (currentTool === 'eraser') {
      if (eraserMode === 'standard') eraseInk(pos.x, pos.y, eraserSize / 2);
      else setPathsState(prev => prev.filter(p => !isHit(p, pos.x, pos.y)));
    }
  };

  const draw = (e) => {
    const pos = getPos(e);
    if (tool === 'eraser' && eraserMode === 'standard' && cursorRef.current) {
      cursorRef.current.style.transform = `translate(${pos.x}px, ${pos.y}px)`;
    }

    if (animationMode === 'play') return;
    if (tool === 'laser' && isDrawing) { setLaserPoints(prev => [...prev, { x: pos.x, y: pos.y, time: Date.now() }]); return; }
    if (!isDrawing) return;
    let currentTool = tool;
    if (fingerEraser && e.pointerType === 'touch') currentTool = 'eraser';
    if (Math.abs(pos.x - dragRef.current.startX) > 3) dragRef.current.moved = true;
    if (longPressTimer.current && dragRef.current.moved) { clearTimeout(longPressTimer.current); longPressTimer.current = null; }

    if (dragRef.current.mode === 'box_animation') {
      const w = pos.x - dragRef.current.startX; const h = pos.y - dragRef.current.startY;
      setSelectionRect({ x: w < 0 ? pos.x : dragRef.current.startX, y: h < 0 ? pos.y : dragRef.current.startY, w: Math.abs(w), h: Math.abs(h) });
      return;
    }

    if (currentTool === 'select') {
      if (dragRef.current.mode === 'rotate') {
        const currentAngle = Math.atan2(pos.y - dragRef.current.cy, pos.x - dragRef.current.cx);
        const delta = currentAngle - dragRef.current.startAngle;
        const newRot = dragRef.current.startRot + delta;
        setPathsState(prev => prev.map(p => p.id === selectedIds[0] ? { ...p, rotation: newRot } : p));
        return;
      }
      if (dragRef.current.mode === 'box') {
        const w = pos.x - dragRef.current.startX; const h = pos.y - dragRef.current.startY;
        setSelectionRect({ x: w < 0 ? pos.x : dragRef.current.startX, y: h < 0 ? pos.y : dragRef.current.startY, w: Math.abs(w), h: Math.abs(h) });
        return;
      }
      const dx = pos.x - dragRef.current.startX; const dy = pos.y - dragRef.current.startY;
      setPathsState(prev => prev.map(p => {
        if (!selectedIds.includes(p.id)) return p;
        const init = dragRef.current.initialPos[p.id];
        if (!init) return p;
        if (dragRef.current.mode === 'move') { return { ...p, x: (init.x || 0) + dx, y: (init.y || 0) + dy }; }
        else if (dragRef.current.mode === 'resize') {
          let newX = init.x, newY = init.y, newW = init.w, newH = init.h;
          const handle = dragRef.current.handle;
          if (handle === 'br') { newW = init.w + dx; newH = init.h + dy; }
          else if (handle === 'bl') { newX = init.x + dx; newW = init.w - dx; newH = init.h + dy; }
          else if (handle === 'tr') { newY = init.y + dy; newW = init.w + dx; newH = init.h - dy; }
          else if (handle === 'tl') { newX = init.x + dx; newY = init.y + dy; newW = init.w - dx; newH = init.h - dy; }

          if (e.ctrlKey || e.metaKey) {
            const ratio = init.w / init.h;
            if (Math.abs(newW / init.w) > Math.abs(newH / init.h)) { newH = newW / ratio; } else { newW = newH * ratio; }
            if (handle.includes('l')) { newX = (init.x + init.w) - newW; }
            if (handle.includes('t')) { newY = (init.y + init.h) - newH; }
          }
          return { ...p, x: newX, y: newY, w: newW, h: newH };
        }
        return p;
      }));
      return;
    }

    if (currentTool === 'pen' || currentTool === 'highlighter' || (currentTool === 'eraser' && eraserMode === 'standard')) {
      if (currentTool === 'eraser') eraseInk(pos.x, pos.y, eraserSize / 2);
      else setCurrentPath(prev => { if (!prev || !prev.points) return prev; return { ...prev, points: [...prev.points, pos] }; });
    }
    else if (currentTool === 'line') {
      let endPos = pos;
      if (e.ctrlKey || e.metaKey) endPos = { x: Math.round(pos.x / 40) * 40, y: Math.round(pos.y / 40) * 40 };
      setCurrentPath(prev => ({ ...prev, end: endPos }));
    }
    else if (['triangle', 'rect', 'circle', 'iso-triangle', 'diamond', 'mask', 'star', 'arrow'].includes(currentTool)) {
      let w = pos.x - dragRef.current.startX; let h = pos.y - dragRef.current.startY;
      if (e.ctrlKey || e.metaKey) { const max = Math.max(Math.abs(w), Math.abs(h)); w = Math.sign(w) * max; h = Math.sign(h) * max; }
      setCurrentPath(prev => ({ ...prev, w, h }));
    }
    else if (currentTool === 'eraser' && eraserMode === 'object') {
      setPathsState(prev => prev.filter(p => !isHit(p, pos.x, pos.y)));
    }
  };

  const stopDrawing = (e) => {
    if (longPressTimer.current) { clearTimeout(longPressTimer.current); longPressTimer.current = null; }

    // --- 1. Animation Mode Logic ---
    if (animationMode !== 'off') {
      setIsDrawing(false);
      if (animationMode === 'edit') {
        // A. Tap to Toggle Animation Order
        if (dragRef.current.mode === 'tap_animation' && !dragRef.current.moved) {
          const i = paths.slice().reverse().find(p => isHit(p, dragRef.current.startX, dragRef.current.startY));
          if (i) {
            setPathsState(prev => prev.map(p => {
              const isTarget = p.id === i.id || (i.groupId && p.groupId === i.groupId);
              if (isTarget) {
                if (p.animationOrder) return { ...p, animationOrder: undefined };
                const maxOrder = Math.max(0, ...prev.map(px => px.animationOrder || 0));
                return { ...p, animationOrder: maxOrder + 1 };
              }
              return p;
            }));
          }
        }
        // B. Box Selection for Animation
        else if (dragRef.current.mode === 'box_animation' && dragRef.current.moved) {
          if (!selectionRect) { setIsDrawing(false); return; }
          const { x, y, w, h } = selectionRect;
          setSelectionRect(null);

          const hits = paths.filter(p => {
            let px = p.x || 0; let py = p.y || 0; let pw = p.w; let ph = p.h;
            if (p.type === 'pen' || p.type === 'highlighter' || p.type === 'eraser-stroke') {
              if (!p.points || p.points.length === 0) return false;
              const xs = p.points.map(pt => pt.x); const ys = p.points.map(pt => pt.y);
              px = Math.min(...xs) + (p.x || 0); py = Math.min(...ys) + (p.y || 0);
              pw = Math.max(...xs) - Math.min(...xs); ph = Math.max(...ys) - Math.min(...ys);
            } else if (p.type === 'line') {
              if (!p.start || !p.end) return false;
              px = Math.min(p.start.x, p.end.x); py = Math.min(p.start.y, p.end.y);
              pw = Math.abs(p.start.x - p.end.x); ph = Math.abs(p.start.y - p.end.y);
            }
            // Check intersection with selection box
            if (x < px + (pw || 0) && x + w > px && y < py + (ph || 0) && y + h > py) return true;
            return false;
          });

          if (hits.length > 0) {
            const maxOrder = Math.max(0, ...paths.map(p => p.animationOrder || 0));
            setPathsState(prev => prev.map(p => {
              if (hits.find(h => h.id === p.id)) {
                return { ...p, animationOrder: maxOrder + 1 };
              }
              return p;
            }));
          }
        }
      }
      // CRITICAL: Reset drag state to prevent stale firing on hover/leave
      dragRef.current = { startX: 0, startY: 0, active: false, moved: false, mode: null, initialPos: {} };
      return;
    }

    // --- 2. Normal Mode Logic ---
    if (!isDrawing) return;
    setIsDrawing(false);
    setRotatingId(null);

    if (tool === 'select') {
      if (dragRef.current.mode === 'box') {
        if (!selectionRect) { setIsDrawing(false); return; }
        const { x, y, w, h } = selectionRect;
        const hits = paths.filter(p => {
          let px = p.x || 0; let py = p.y || 0; let pw = p.w; let ph = p.h;
          if (p.type === 'pen' || p.type === 'highlighter' || p.type === 'eraser-stroke') {
            if (!p.points || p.points.length === 0) return false;
            const xs = p.points.map(pt => pt.x); const ys = p.points.map(pt => pt.y);
            px = Math.min(...xs) + (p.x || 0); py = Math.min(...ys) + (p.y || 0);
            pw = Math.max(...xs) - Math.min(...xs); ph = Math.max(...ys) - Math.min(...ys);
          } else if (p.type === 'line') {
            if (!p.start || !p.end) return false;
            px = Math.min(p.start.x, p.end.x) + (p.x || 0); py = Math.min(p.start.y, p.end.y) + (p.y || 0);
            pw = Math.abs(p.start.x - p.end.x); ph = Math.abs(p.start.y - p.end.y);
          }
          const cx = px + (pw || 0) / 2; const cy = py + (ph || 0) / 2;
          return (cx >= x && cx <= x + w && cy >= y && cy <= y + h);
        });
        let newSelection = [];
        hits.forEach(hit => {
          if (!newSelection.includes(hit.id)) newSelection.push(hit.id);
          if (hit.groupId) {
            const groupMembers = paths.filter(p => p.groupId === hit.groupId).map(p => p.id);
            groupMembers.forEach(gid => { if (!newSelection.includes(gid)) newSelection.push(gid); });
          }
        });
        setSelectedIds(newSelection);
        setSelectionRect(null);
      }
      else if (!dragRef.current.moved && selectedIds.length === 1) {
        setPathsState(prev => prev.map(p => {
          if (p.id === selectedIds[0] && p.type === 'mask') return { ...p, revealed: !p.revealed };
          return p;
        }));
      }
    }

    if (currentPath) {
      if (['triangle', 'rect', 'circle', 'iso-triangle', 'diamond', 'mask'].includes(currentPath.type) && Math.abs(currentPath.w) < 5) { setCurrentPath(null); return; }
      setPathsState(prev => [...prev, currentPath]);
      setRedoStackState([]);
      setCurrentPath(null);
    }
  };

  // Redraw loop
  const redraw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    let visiblePaths = paths;
    if (animationMode === 'play') {
      visiblePaths = paths.filter(p => {
        const order = p.animationOrder || 0;
        return order === 0 || order <= playStep;
      });
    }

    visiblePaths = visiblePaths.filter(p => !textInput || p.id !== textInput.id);
    if (currentPath) visiblePaths.push(currentPath);

    drawPathsToContext(ctx, visiblePaths);

    // Edit overlays
    if (animationMode === 'edit') {
      if (selectionRect) {
        ctx.save();
        ctx.fillStyle = 'rgba(59, 130, 246, 0.1)';
        ctx.strokeStyle = '#3b82f6';
        ctx.lineWidth = 1;
        ctx.setLineDash([5, 5]);
        ctx.fillRect(selectionRect.x, selectionRect.y, selectionRect.w, selectionRect.h);
        ctx.strokeRect(selectionRect.x, selectionRect.y, selectionRect.w, selectionRect.h);
        ctx.restore();
      }

      paths.forEach(p => {
        if (p.animationOrder > 0) {
          const b = getBoundingBox(p);
          const cx = b.x + b.w / 2;
          const cy = b.y + b.h / 2;

          ctx.save();
          ctx.translate(cx, cy);
          if (p.rotation) ctx.rotate(p.rotation);

          ctx.fillStyle = '#3b82f6';
          ctx.beginPath();
          ctx.arc(0, 0, 16, 0, 2 * Math.PI);
          ctx.fill();

          ctx.fillStyle = 'white';
          ctx.font = 'bold 14px Inter, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(p.animationOrder, 0, 1);

          ctx.restore();
        }
      });
    }

    if (animationMode === 'off') {
      [...paths, currentPath].forEach(p => {
        if (!p || !selectedIds.includes(p.id)) return;

        ctx.save();
        let b = getBoundingBox(p);
        const cx = b.x + b.w / 2;
        const cy = b.y + b.h / 2;
        if (p.rotation) {
          ctx.translate(cx, cy);
          ctx.rotate(p.rotation);
          ctx.translate(-cx, -cy);
        }
        ctx.strokeStyle = '#3b82f6'; ctx.lineWidth = 1; ctx.setLineDash([5, 5]);
        ctx.strokeRect(b.x, b.y, b.w, b.h);

        if (selectedIds.length === 1 && !['pen', 'highlighter', 'eraser-stroke'].includes(p.type)) {
          const hx = b.x + b.w / 2;
          const hy = b.y - 25;
          ctx.beginPath(); ctx.moveTo(hx, b.y); ctx.lineTo(hx, hy); ctx.stroke();
          ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.beginPath(); ctx.arc(hx, hy, 5, 0, 2 * Math.PI); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#3b82f6';
          const hS = 10;
          ctx.fillRect(b.x - hS / 2, b.y - hS / 2, hS, hS);
          ctx.fillRect(b.x + b.w - hS / 2, b.y - hS / 2, hS, hS);
          ctx.fillRect(b.x - hS / 2, b.y + b.h - hS / 2, hS, hS);
          ctx.fillRect(b.x + b.w - hS / 2, b.y + b.h - hS / 2, hS, hS);
        }
        ctx.restore();
      });
    }

    if (laserPoints.length > 0) {
      ctx.save();
      ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.shadowBlur = 10; ctx.shadowColor = 'red';
      const now = Date.now();
      for (let i = 0; i < laserPoints.length - 1; i++) {
        const p1 = laserPoints[i]; const p2 = laserPoints[i + 1];
        const age = now - p1.time;
        const opacity = 1 - (age / 1000);
        if (opacity > 0) {
          ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y);
          ctx.strokeStyle = `rgba(255, 0, 0, ${opacity})`; ctx.lineWidth = 4; ctx.stroke();
        }
      }
      ctx.restore();
    }



    if (selectionRect && animationMode === 'off') {
      ctx.save(); ctx.fillStyle = 'rgba(59, 130, 246, 0.1)'; ctx.strokeStyle = '#3b82f6'; ctx.lineWidth = 1;
      ctx.fillRect(selectionRect.x, selectionRect.y, selectionRect.w, selectionRect.h);
      ctx.strokeRect(selectionRect.x, selectionRect.y, selectionRect.w, selectionRect.h);
      ctx.restore();
    }
  }, [paths, currentPath, grid, selectedIds, tool, selectionRect, laserPoints, textInput, eraserMode, animationMode, playStep]);

  useEffect(() => { requestAnimationFrame(redraw); }, [redraw]);

  // Helpers
  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const getCursor = () => {
    if (animationMode === 'play') return 'cursor-default';
    if (animationMode === 'edit') return 'cursor-crosshair';
    if (tool === 'select') return 'cursor-default';
    if (tool === 'text') return 'cursor-text';
    if (tool === 'laser') return 'cursor-laser';
    return 'cursor-crosshair';
  };

  // ... Event handlers implementation needed ...

  // Menu handlers
  const exportPDF = async () => {
    // For window mode, export to landscape letter; otherwise use actual dimensions
    const exportW = orientation === 'window' ? BASE_HEIGHT : PAGE_WIDTH;
    const exportH = orientation === 'window' ? BASE_WIDTH : PAGE_HEIGHT;
    const doc = new jsPDF({ orientation: orientation === 'landscape' || orientation === 'window' ? 'l' : 'p', unit: 'px', format: [exportW, exportH] });
    const totalSlides = maxSlideIndex + 1;

    for (let i = 0; i < totalSlides; i++) {
      if (i > 0) doc.addPage();
      const tempCanvas = document.createElement('canvas');
      tempCanvas.width = exportW; tempCanvas.height = exportH;
      const tCtx = tempCanvas.getContext('2d');

      if (bgColor === '#ffffff') tCtx.fillStyle = '#ffffff';
      else if (bgColor === '#333333') tCtx.fillStyle = '#333333';
      else tCtx.fillStyle = '#fdf6e3';
      tCtx.fillRect(0, 0, exportW, exportH);

      if (bgType === 'grid') {
        tCtx.strokeStyle = bgColor === '#333333' ? '#444' : '#f1f5f9'; tCtx.lineWidth = 1; tCtx.beginPath();
        for (let x = 0; x <= exportW; x += 40) { tCtx.moveTo(x, 0); tCtx.lineTo(x, exportH); }
        for (let y = 0; y <= exportH; y += 40) { tCtx.moveTo(0, y); tCtx.lineTo(exportW, y); }
        tCtx.stroke();
      } else if (bgType === 'lined') {
        tCtx.strokeStyle = '#cbd5e1'; tCtx.lineWidth = 1; tCtx.beginPath();
        for (let y = 40; y <= exportH; y += 40) { tCtx.moveTo(0, y); tCtx.lineTo(exportW, y); }
        tCtx.stroke();
        tCtx.strokeStyle = '#fca5a5'; tCtx.beginPath(); tCtx.moveTo(60, 0); tCtx.lineTo(60, exportH); tCtx.stroke();
      } else if (bgType === 'dots') {
        tCtx.fillStyle = '#cbd5e1';
        for (let x = 20; x < exportW; x += 40) { for (let y = 20; y < exportH; y += 40) { tCtx.fillRect(x, y, 2, 2); } }
      }

      // Draw ink - scale if window mode
      const inkCanvas = document.createElement('canvas');
      inkCanvas.width = PAGE_WIDTH; inkCanvas.height = PAGE_HEIGHT;
      const iCtx = inkCanvas.getContext('2d');
      const slidePaths = slides[i] || [];
      drawPathsToContext(iCtx, slidePaths);

      // Scale content to fit export dimensions if in window mode
      if (orientation === 'window') {
        const scaleX = exportW / PAGE_WIDTH;
        const scaleY = exportH / PAGE_HEIGHT;
        const fitScale = Math.min(scaleX, scaleY);
        const offsetX = (exportW - PAGE_WIDTH * fitScale) / 2;
        const offsetY = (exportH - PAGE_HEIGHT * fitScale) / 2;
        tCtx.drawImage(inkCanvas, offsetX, offsetY, PAGE_WIDTH * fitScale, PAGE_HEIGHT * fitScale);
      } else {
        tCtx.drawImage(inkCanvas, 0, 0);
      }

      const imgData = tempCanvas.toDataURL('image/png');
      doc.addImage(imgData, 'PNG', 0, 0, exportW, exportH);
    }

    const appData = { slides, maxSlideIndex, activeSlide };
    const jsonStr = JSON.stringify(appData);
    const separator = "%%%STUDIO_WHITEBOARD_DATA%%%";
    const pdfBytes = doc.output('arraybuffer');
    const encoder = new TextEncoder();
    const dataBytes = encoder.encode(separator + jsonStr);
    const combined = new Uint8Array(pdfBytes.byteLength + dataBytes.byteLength);
    combined.set(new Uint8Array(pdfBytes), 0);
    combined.set(dataBytes, pdfBytes.byteLength);

    const blob = new Blob([combined], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a'); link.href = url; link.download = 'whiteboard_editable.pdf'; link.click();
  };
  const handlePrint = async () => {
    const slideKeys = Object.keys(slides).map(Number).sort((a, b) => a - b);
    if (slideKeys.length === 0) {
      showToast("No slides to print");
      return;
    }

    const doc = new jsPDF({ orientation: orientation === 'landscape' ? 'l' : 'p', unit: 'px', format: [PAGE_WIDTH, PAGE_HEIGHT] });

    for (let idx = 0; idx < slideKeys.length; idx++) {
      const slideKey = slideKeys[idx];
      if (idx > 0) doc.addPage();
      const tempCanvas = document.createElement('canvas');
      tempCanvas.width = PAGE_WIDTH; tempCanvas.height = PAGE_HEIGHT;
      const tCtx = tempCanvas.getContext('2d');

      // Background color
      tCtx.fillStyle = bgColor;
      tCtx.fillRect(0, 0, PAGE_WIDTH, PAGE_HEIGHT);

      // Background pattern
      if (bgType === 'grid') {
        tCtx.strokeStyle = bgColor === '#333333' ? '#444' : '#f1f5f9'; tCtx.lineWidth = 1; tCtx.beginPath();
        for (let x = 0; x <= PAGE_WIDTH; x += 40) { tCtx.moveTo(x, 0); tCtx.lineTo(x, PAGE_HEIGHT); }
        for (let y = 0; y <= PAGE_HEIGHT; y += 40) { tCtx.moveTo(0, y); tCtx.lineTo(PAGE_WIDTH, y); }
        tCtx.stroke();
      } else if (bgType === 'lined') {
        tCtx.strokeStyle = '#cbd5e1'; tCtx.lineWidth = 1; tCtx.beginPath();
        for (let y = 40; y <= PAGE_HEIGHT; y += 40) { tCtx.moveTo(0, y); tCtx.lineTo(PAGE_WIDTH, y); }
        tCtx.stroke();
        tCtx.strokeStyle = '#fca5a5'; tCtx.beginPath(); tCtx.moveTo(60, 0); tCtx.lineTo(60, PAGE_HEIGHT); tCtx.stroke();
      }

      // Draw ink
      const inkCanvas = document.createElement('canvas');
      inkCanvas.width = PAGE_WIDTH; inkCanvas.height = PAGE_HEIGHT;
      const iCtx = inkCanvas.getContext('2d');
      const slidePaths = slides[slideKey] || [];
      drawPathsToContext(iCtx, slidePaths);
      tCtx.drawImage(inkCanvas, 0, 0);

      const imgData = tempCanvas.toDataURL('image/png');
      doc.addImage(imgData, 'PNG', 0, 0, PAGE_WIDTH, PAGE_HEIGHT);
    }

    // Open PDF in new window for printing
    const pdfBlob = doc.output('blob');
    const blobUrl = URL.createObjectURL(pdfBlob);
    const printWindow = window.open(blobUrl, '_blank');
    if (printWindow) {
      printWindow.onload = () => {
        printWindow.focus();
        printWindow.print();
      };
    } else {
      showToast("Popup blocked - please allow popups to print");
    }
  };
  const importFile = (file) => {
    if (file.name.endsWith('.json')) {
      const r = new FileReader();
      r.onload = (e) => {
        try {
          const d = JSON.parse(e.target.result);
          if (d.slides) {
            const hydration = {};
            Object.keys(d.slides).forEach(k => {
              hydration[k] = d.slides[k].map(p => (p.type === 'image' && p.src) ? { ...p, img: (() => { const i = new Image(); i.src = p.src; return i; })() } : p);
            });
            setSlides(hydration);
            setMaxSlideIndex(d.maxSlideIndex || 0);
            setActiveSlide(d.activeSlide || 0);
            setRedoStacks({});
          }
        } catch (err) { alert("Error loading project"); }
      };
      r.readAsText(file);
    } else if (file.type.startsWith('image/')) {
      const r = new FileReader();
      r.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          const w = Math.min(img.width, 500);
          const h = img.height * (w / img.width);
          const newImg = { id: Date.now(), type: 'image', img, x: 50, y: 50, w, h };
          setPathsState(p => [...p, newImg]);
          setSelectedIds([newImg.id]);
          setTool('select');
        };
        img.src = e.target.result;
      };
      r.readAsDataURL(file);
    } else if (file.type === 'application/pdf') {
      const reader = new FileReader();
      reader.onload = async (e) => {
        const buffer = e.target.result;
        try {
          const decoder = new TextDecoder();
          const text = decoder.decode(buffer);
          const separator = "%%%STUDIO_WHITEBOARD_DATA%%%";
          const splitIdx = text.lastIndexOf(separator);

          if (splitIdx !== -1) {
            const jsonStr = text.substring(splitIdx + separator.length);
            const d = JSON.parse(jsonStr);
            if (d.slides) {
              const hydration = {};
              Object.keys(d.slides).forEach(k => { hydration[k] = d.slides[k].map(p => (p.type === 'image' && p.src) ? { ...p, img: (() => { const i = new Image(); i.src = p.src; return i; })() } : p); });
              setSlides(hydration); setMaxSlideIndex(d.maxSlideIndex || 0); setActiveSlide(d.activeSlide || 0); setRedoStacks({});
              showToast("Editable PDF Loaded!");
              return;
            }
          }
        } catch (err) { console.error(err); }

        const pdf = await pdfjsLib.getDocument(buffer).promise;
        let newSlides = { ...slides }; let cIdx = maxSlideIndex; let sCursor = activeSlide;
        for (let i = 1; i <= pdf.numPages; i++) {
          const page = await pdf.getPage(i);
          const viewport = page.getViewport({ scale: 3 });
          const cvs = document.createElement('canvas'); cvs.width = viewport.width; cvs.height = viewport.height;
          await page.render({ canvasContext: cvs.getContext('2d'), viewport }).promise;
          const imgData = cvs.toDataURL();
          const w = Math.min(viewport.width / 3, PAGE_WIDTH - 40);
          const h = (viewport.height / 3) * (w / (viewport.width / 3));
          const pImg = { id: Date.now() + i, type: 'image', x: 20, y: 20, w, h, src: imgData, img: (() => { const x = new Image(); x.src = imgData; return x; })() };
          if (i === 1) newSlides[sCursor] = [...(newSlides[sCursor] || []), pImg]; else { cIdx++; newSlides[cIdx] = [pImg]; }
        }
        setSlides(newSlides); setMaxSlideIndex(cIdx);
        showToast("PDF Background Imported");
      };
      reader.readAsArrayBuffer(file);
    }
  };

  const handleDragStart = (e, index) => {
    e.dataTransfer.setData('slideIndex', index);
  };

  const handleDragOver = (e) => {
    e.preventDefault();
  };

  const handleDrop = (e, targetIndex) => {
    e.preventDefault();
    const sourceIndex = parseInt(e.dataTransfer.getData('slideIndex'));
    if (sourceIndex === targetIndex) return;

    const newSlides = { ...slides };
    const sourceSlide = newSlides[sourceIndex];
    const targetSlide = newSlides[targetIndex];

    // Swap logic or insert logic? User asked for reorder.
    // Let's do a simple swap for now, or re-keying.
    // Re-keying is safer to preserve order if we just list keys.
    // But our keys are indices. So we need to shift values.

    // Convert to array
    const indices = Object.keys(slides).map(Number).sort((a, b) => a - b);
    const slideArray = indices.map(i => slides[i]);

    // Move
    const [moved] = slideArray.splice(indices.indexOf(sourceIndex), 1);
    slideArray.splice(indices.indexOf(targetIndex), 0, moved);

    // Re-assign to object
    const finalSlides = {};
    slideArray.forEach((s, i) => { finalSlides[i] = s; });

    setSlides(finalSlides);
    // Update max index if needed? Max index is just unique ID generator usually, but here it tracks pages. 
    // Actually MaxIndex seems to be just the highest ID used. 
    // Let's keep MaxIndex as is, just re-assign contents.

    // Fix active slide
    if (activeSlide === sourceIndex) setActiveSlide(targetIndex);
  };

  const addSlide = () => {
    const newIndex = maxSlideIndex + 1;
    setMaxSlideIndex(newIndex);
    setSlides(prev => ({ ...prev, [newIndex]: [] }));
    setActiveSlide(newIndex);
  };

  const deleteSlide = (index) => {
    const newSlides = { ...slides };
    delete newSlides[index];
    if (Object.keys(newSlides).length === 0) {
      newSlides[0] = [];
    }
    setSlides(newSlides);
    if (activeSlide === index) {
      setActiveSlide(Number(Object.keys(newSlides)[0]));
    }
  };

  const duplicatePage = (index) => {
    const pageToDuplicate = slides[index] || [];
    // Deep copy the paths with new IDs
    const duplicatedPaths = pageToDuplicate.map(p => ({
      ...p,
      id: Date.now() + Math.random(),
      groupId: undefined
    }));

    // Get sorted keys and find position of source page
    const sortedKeys = Object.keys(slides).map(Number).sort((a, b) => a - b);
    const sourcePosition = sortedKeys.indexOf(index);

    // Build new slides object with inserted page
    const newSlides = {};
    let newMaxIndex = 0;
    sortedKeys.forEach((key, pos) => {
      const newKey = pos; // Renumber starting from 0
      newSlides[newKey] = slides[key];
      newMaxIndex = Math.max(newMaxIndex, newKey);

      // Insert duplicate after the source
      if (key === index) {
        const insertKey = pos + 1;
        newSlides[insertKey] = duplicatedPaths;
        newMaxIndex = Math.max(newMaxIndex, insertKey);
      }
    });

    // Renumber all keys properly (shift keys after insertion)
    const finalSlides = {};
    let keyCounter = 0;
    sortedKeys.forEach(key => {
      finalSlides[keyCounter] = slides[key];
      keyCounter++;
      if (key === index) {
        finalSlides[keyCounter] = duplicatedPaths;
        keyCounter++;
      }
    });

    const newActiveSlide = sourcePosition + 1;
    setMaxSlideIndex(keyCounter - 1);
    setSlides(finalSlides);
    setActiveSlide(newActiveSlide);
    showToast("Page duplicated");
    setPageContextMenu(null);
  };

  const copyPage = (index) => {
    const pageToCopy = slides[index] || [];
    setPageClipboard(JSON.parse(JSON.stringify(pageToCopy))); // Deep copy
    showToast("Page copied");
    setPageContextMenu(null);
  };

  const pastePage = () => {
    if (!pageClipboard) {
      showToast("No page in clipboard");
      return;
    }
    const newIndex = maxSlideIndex + 1;
    // Paste with new IDs
    const pastedPaths = pageClipboard.map(p => ({
      ...p,
      id: Date.now() + Math.random(),
      groupId: undefined
    }));
    setMaxSlideIndex(newIndex);
    setSlides(prev => ({ ...prev, [newIndex]: pastedPaths }));
    setActiveSlide(newIndex);
    showToast("Page pasted");
    setPageContextMenu(null);
  };

  const saveProject = () => {
    const appData = { slides, maxSlideIndex, activeSlide };
    const blob = new Blob([JSON.stringify(appData)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a'); link.href = url; link.download = 'whiteboard_project.json'; link.click();
  };


  // UI Render
  return (
    <div className="flex h-full w-full relative bg-slate-200 overflow-hidden"
      onContextMenu={(e) => {
        e.preventDefault();
        const menuW = 200; const menuH = 300;
        const x = Math.min(e.clientX, window.innerWidth - menuW);
        const y = Math.min(e.clientY, window.innerHeight - menuH);
        setContextMenu({ x, y });
      }}
      onDragOver={(e) => { e.preventDefault(); setDragActive(true) }}
      onDragLeave={() => setDragActive(false)}
      onDrop={(e) => { e.preventDefault(); setDragActive(false); if (e.dataTransfer.files[0]) importFile(e.dataTransfer.files[0]); }}
    >
      <input type="file" ref={fileInputRef} onChange={(e) => { if (e.target.files[0]) importFile(e.target.files[0]); e.target.value = null; }} className="hidden" />

      {/* Custom Context Menu */}
      {contextMenu && (
        <div
          className="fixed bg-white rounded-lg shadow-xl border border-slate-200 py-1 z-[100] min-w-[180px] animate-in fade-in zoom-in-95 duration-100 flex flex-col gap-0.5 context-menu"
          style={{ top: contextMenu.y, left: contextMenu.x }}
        >
          {/* Layer Controls */}
          <button onClick={() => { setPathsState(prev => { const moving = prev.filter(p => selectedIds.includes(p.id)); const keeping = prev.filter(p => !selectedIds.includes(p.id)); return [...keeping, ...moving]; }); setContextMenu(null); }} className="w-full text-left px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 hover:text-indigo-600 flex items-center gap-2">
            <Icons.Layers className="w-4 h-4" /> To Front
          </button>
          <button onClick={() => { setPathsState(prev => { const moving = prev.filter(p => selectedIds.includes(p.id)); const keeping = prev.filter(p => !selectedIds.includes(p.id)); return [...moving, ...keeping]; }); setContextMenu(null); }} className="w-full text-left px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 hover:text-indigo-600 flex items-center gap-2">
            <Icons.Layers className="w-4 h-4 opacity-50" /> To Back
          </button>
          <div className="h-px bg-slate-100 my-1"></div>

          {/* Clipboard */}
          <button onClick={() => {
            const toCopy = paths.filter(p => selectedIds.includes(p.id));
            if (toCopy.length > 0) { setClipboard(toCopy); showToast("Copied"); }
            setContextMenu(null);
          }} className="w-full text-left px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 hover:text-indigo-600 flex items-center gap-2">
            <Icons.Save className="w-4 h-4" /> Copy
          </button>
          <button onClick={() => {
            if (clipboard.length > 0) {
              setPathsState(prev => {
                const newPaths = clipboard.map(item => ({
                  ...item, id: Date.now() + Math.random(), x: (item.x || 0) + 20, y: (item.y || 0) + 20, groupId: undefined
                }));
                const newIds = newPaths.map(p => p.id);
                setTimeout(() => setSelectedIds(newIds), 10);
                return [...prev, ...newPaths];
              });
              showToast("Pasted");
            }
            setContextMenu(null);
          }} className={`w-full text-left px-4 py-2 text-sm flex items-center gap-2 ${clipboard.length === 0 ? 'text-slate-300 cursor-not-allowed' : 'text-slate-700 hover:bg-slate-50 hover:text-indigo-600'}`}>
            <Icons.Paste className="w-4 h-4" /> Paste
          </button>
          <button onClick={async () => {
            try {
              const clipboardItems = await navigator.clipboard.read();
              for (const item of clipboardItems) {
                for (const type of item.types) {
                  if (type.startsWith('image/')) {
                    const blob = await item.getType(type);
                    const reader = new FileReader();
                    reader.onload = (event) => {
                      const img = new Image();
                      img.onload = () => {
                        const centerX = PAGE_WIDTH / 2 - img.width / 2;
                        const centerY = PAGE_HEIGHT / 2 - img.height / 2;
                        const newPath = {
                          id: Date.now() + Math.random(),
                          type: 'image',
                          x: centerX,
                          y: centerY,
                          w: img.width,
                          h: img.height,
                          src: event.target.result,
                          img: img
                        };
                        pushUndo();
                        setPathsState(prev => [...prev, newPath]);
                        setSelectedIds([newPath.id]);
                        showToast("Image pasted");
                      };
                      img.src = event.target.result;
                    };
                    reader.readAsDataURL(blob);
                    setContextMenu(null);
                    return;
                  }
                }
              }
              showToast("No image in clipboard");
            } catch (err) {
              showToast("Clipboard access denied");
            }
            setContextMenu(null);
          }} className="w-full text-left px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 hover:text-indigo-600 flex items-center gap-2">
            <Icons.Plus className="w-4 h-4" /> Paste Image
          </button>

          {/* Grouping */}
          {selectedIds.length > 1 && (
            <>
              <div className="h-px bg-slate-100 my-1"></div>
              <button onClick={() => { if (selectedIds.length < 2) return; const groupId = Date.now().toString(); setPathsState(prev => prev.map(p => selectedIds.includes(p.id) ? { ...p, groupId } : p)); setContextMenu(null); }} className="w-full text-left px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 hover:text-indigo-600 flex items-center gap-2"><Icons.Group className="w-4 h-4" /> Group</button>
            </>
          )}
          {selectedIds.some(id => paths.find(p => p.id === id)?.groupId) && (
            <button onClick={() => { setPathsState(prev => prev.map(p => selectedIds.includes(p.id) ? { ...p, groupId: undefined } : p)); setContextMenu(null); }} className="w-full text-left px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 hover:text-indigo-600 flex items-center gap-2"><Icons.Ungroup className="w-4 h-4" /> Ungroup</button>
          )}

          <div className="h-px bg-slate-100 my-1"></div>

          {/* Delete */}
          <button onClick={() => {
            const newPaths = paths.filter(p => !selectedIds.includes(p.id));
            setPathsState(newPaths);
            setSelectedIds([]);
            setContextMenu(null);
          }} className="w-full text-left px-4 py-2 text-sm text-red-600 hover:bg-red-50 flex items-center gap-2">
            <Icons.Trash className="w-4 h-4" /> Delete
          </button>
        </div>
      )}

      {/* Page Context Menu */}
      {pageContextMenu && (
        <div
          className="fixed bg-white rounded-lg shadow-xl border border-slate-200 py-1 z-[100] min-w-[160px] animate-in fade-in zoom-in-95 duration-100 flex flex-col gap-0.5 page-context-menu"
          style={{ top: pageContextMenu.y, left: pageContextMenu.x }}
          onPointerDown={(e) => e.stopPropagation()}
        >
          <button onClick={() => duplicatePage(pageContextMenu.pageIndex)} className="w-full text-left px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 hover:text-indigo-600 flex items-center gap-2">
            <Icons.Copy className="w-4 h-4" /> Duplicate
          </button>
          <div className="h-px bg-slate-100 my-1"></div>
          <button onClick={() => { deleteSlide(pageContextMenu.pageIndex); setPageContextMenu(null); }} className="w-full text-left px-4 py-2 text-sm text-red-600 hover:bg-red-50 flex items-center gap-2">
            <Icons.Trash className="w-4 h-4" /> Delete Page
          </button>
        </div>
      )}

      {/* Sidebar logic... */}
      {/* Sidebar */}
      {showSidebar && (
        <div className="w-44 bg-slate-100 border-r border-slate-200 flex flex-col z-40 transition-all select-none shrink-0 h-full">
          <div className="p-4 border-b border-slate-200 flex justify-between items-center bg-white">
            <h2 className="font-bold text-slate-700 flex gap-2 items-center"><Icons.Folder className="w-5 h-5 text-indigo-500" /> Pages</h2>
            <button onClick={() => setShowSidebar(false)} className="text-slate-400 hover:text-slate-600"><Icons.ChevronLeft className="w-5 h-5" /></button>
          </div>
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {Object.keys(slides).map(Number).sort((a, b) => a - b).map((idx, realIndex) => (
              <div
                key={idx}
                draggable
                onDragStart={(e) => handleDragStart(e, idx)}
                onDragOver={handleDragOver}
                onDrop={(e) => handleDrop(e, idx)}
                onClick={() => setActiveSlide(idx)}
                onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); setPageContextMenu({ x: e.clientX, y: e.clientY, pageIndex: idx }); }}
                onPointerDown={(e) => {
                  const timer = setTimeout(() => {
                    e.preventDefault();
                    const menuW = 160; const menuH = 100;
                    const x = Math.min(e.clientX, window.innerWidth - menuW);
                    const y = Math.min(e.clientY, window.innerHeight - menuH);
                    setPageContextMenu({ x, y, pageIndex: idx });
                  }, 500);
                  e.target.dataset.longPressTimer = timer;
                }}
                onPointerUp={(e) => { clearTimeout(Number(e.target.dataset.longPressTimer)); }}
                onPointerLeave={(e) => { clearTimeout(Number(e.target.dataset.longPressTimer)); }}
                className={`relative w-full rounded-sm border-2 transition-all cursor-pointer bg-white shadow-sm hover:shadow-md group ${activeSlide === idx ? 'border-indigo-600 ring-2 ring-indigo-100' : 'border-slate-200 hover:border-indigo-300'}`}
                style={{ aspectRatio: orientation === 'landscape' ? '1056/816' : '816/1056' }}
              >
                <div className="w-full h-full relative overflow-hidden text-xs flex justify-center items-center text-slate-300 bg-slate-50">
                  <SlidePreview paths={slides[idx] || []} bgType="blank" bgColor={bgColor} orientation={orientation} />
                </div>
                <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity bg-white/90 rounded-md shadow-sm border border-slate-200 flex overflow-hidden">
                  <button onClick={(e) => { e.stopPropagation(); deleteSlide(idx); }} className="p-1.5 hover:bg-red-50 text-slate-500 hover:text-red-500"><Icons.Trash className="w-4 h-4" /></button>
                </div>
                <div className="absolute bottom-2 left-2 text-[10px] font-bold text-slate-400 bg-white/80 px-1.5 rounded">{realIndex + 1}</div>
              </div>
            ))}
            <button onClick={addSlide} className="w-full py-3 rounded-lg border-2 border-dashed border-slate-300 text-slate-400 hover:border-indigo-400 hover:text-indigo-500 hover:bg-indigo-50 transition-all flex flex-col items-center gap-1">
              <Icons.Plus className="w-6 h-6" />
              <span className="text-xs font-bold">New Page</span>
            </button>
          </div>
        </div>
      )}

      {/* Animation Mode Banner - Centered relative to canvas (offset when sidebar open) */}
      {animationMode !== 'off' && (
        <div
          className="absolute top-20 left-1/2 -translate-x-1/2 z-50 pointer-events-none transition-all duration-300 ease-in-out"
          style={{ marginLeft: showSidebar ? '5.5rem' : '0' }}
        >
          <div className="glass-panel px-4 py-2 rounded-full shadow-lg flex items-center gap-4 animate-in fade-in slide-in-from-top-4 pointer-events-auto">

            {/* Indicator / Title */}
            <div className="flex items-center gap-3 border-r border-slate-200 pr-4">
              <div className={`w-2 h-2 rounded-full ${animationMode === 'play' ? 'bg-green-500 animate-pulse' : 'bg-indigo-500'}`}></div>
              <span className="text-sm font-bold text-slate-700">
                {animationMode === 'play' ? 'PLAYING' : 'ANIMATION MODE'}
              </span>
              {animationMode === 'edit' && (
                <span className="bg-slate-100 text-slate-500 px-2 py-0.5 rounded text-xs font-bold">
                  {[...paths].filter(p => p.animationOrder).length} STEPS
                </span>
              )}
            </div>

            {/* Controls */}
            {animationMode === 'edit' ? (
              <>
                <button onClick={() => { setAnimationMode('play'); setPlayStep(0); }} className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold transition-colors shadow-sm">
                  <Icons.Play className="w-3 h-3" /> Play
                </button>
                <button onClick={() => { if (confirm("Clear all animations?")) setPathsState(prev => prev.map(p => ({ ...p, animationOrder: null }))); }} className="flex items-center gap-1.5 px-3 py-1.5 hover:bg-red-50 text-red-500 rounded-lg text-xs font-bold transition-colors">
                  <Icons.Trash className="w-3 h-3" /> Clear
                </button>
              </>
            ) : (
              <div className="flex items-center gap-2">
                <button onClick={() => setPlayStep(Math.max(0, playStep - 1))} className="p-1.5 hover:bg-slate-100 rounded-full text-slate-600"><Icons.ChevronLeft className="w-4 h-4" /></button>
                <span className="text-xs font-bold text-slate-600 min-w-[60px] text-center">
                  {(() => {
                    const max = Math.max(0, ...paths.map(p => p.animationOrder || 0));
                    return `STEP ${playStep} / ${max}`;
                  })()}
                </span>
                <button onClick={() => { const max = Math.max(0, ...paths.map(p => p.animationOrder || 0)); setPlayStep(Math.min(max, playStep + 1)); }} className="p-1.5 hover:bg-slate-100 rounded-full text-slate-600"><Icons.ChevronRight className="w-4 h-4" /></button>
                <div className="w-px h-4 bg-slate-200 mx-2"></div>
                <button onClick={() => setAnimationMode('edit')} className="flex items-center gap-1.5 px-3 py-1.5 hover:bg-slate-100 text-slate-600 rounded-lg text-xs font-bold transition-colors">
                  <Icons.Target className="w-3 h-3" /> Edit
                </button>
              </div>
            )}

            {/* Exit */}
            <div className="pl-4 border-l border-slate-200">
              <button onClick={() => setAnimationMode('off')} className="p-1.5 hover:bg-slate-100 rounded-full text-slate-400 hover:text-slate-600">
                <Icons.X className="w-4 h-4" />
              </button>
            </div>

          </div>
        </div>
      )}

      {!showSidebar && (
        <button onClick={() => setShowSidebar(true)} className="absolute left-4 top-4 z-40 p-2 bg-white rounded-lg shadow-md border border-slate-200 text-slate-600 hover:text-indigo-600"><Icons.Menu className="w-6 h-6" /></button>
      )}

      {/* Top Bar for SAVE / OPEN / PRINT */}
      <div className="absolute top-4 right-4 z-50 flex gap-2">
        <button onClick={handlePrint} className="bg-white/90 backdrop-blur-sm border border-slate-200 p-2 rounded-lg text-slate-600 hover:text-indigo-600 hover:border-indigo-300 shadow-sm transition-all" title="Print Slides">
          <Icons.Printer className="w-5 h-5" />
        </button>
        <button onClick={() => { if (!document.fullscreenElement) document.documentElement.requestFullscreen(); else if (document.exitFullscreen) document.exitFullscreen(); }} className="bg-white/90 backdrop-blur-sm border border-slate-200 p-2 rounded-lg text-slate-600 hover:text-indigo-600 hover:border-indigo-300 shadow-sm transition-all" title="Toggle Full Screen">
          <Icons.Maximize className="w-5 h-5" />
        </button>
        {/* Open */}
        <button onClick={() => fileInputRef.current.click()} className="flex items-center gap-2 px-3 py-2 bg-white rounded-lg shadow-sm border border-slate-200 text-slate-700 hover:bg-slate-50 font-medium text-sm transition-all"><Icons.Folder className="w-4 h-4 text-indigo-500" /> Open</button>
        <button onClick={exportPDF} className="flex items-center gap-2 px-3 py-2 bg-gradient-to-br from-indigo-500 to-violet-600 border-none rounded-lg shadow-md text-white hover:bg-indigo-700 font-medium text-sm transition-all"><Icons.Save className="w-4 h-4" /> Save</button>
      </div>


      {/* Canvas - Scrollable Container */}
      <div className="flex-1 relative h-full overflow-auto bg-slate-200/50 flex pb-8">
        <div className="m-auto p-2 flex items-center justify-center" style={{ minWidth: (PAGE_WIDTH * scale) + 16, minHeight: (PAGE_HEIGHT * scale) + 16 }}>
          <div ref={containerRef} className="page-canvas relative shadow-2xl rounded-sm transition-transform duration-200 origin-center" style={{ width: PAGE_WIDTH, height: PAGE_HEIGHT, transform: `scale(${scale})` }}>
            <div className="absolute inset-0 pointer-events-none" style={{
              display: 'block',
              width: '100%', height: '100%',
              backgroundColor: bgColor,
              backgroundSize: bgType === 'lined' ? '100% 40px' : '40px 40px',
              backgroundImage:
                bgType === 'grid' ? `linear-gradient(${bgColor === '#333333' ? '#444' : '#f1f5f9'} 1px, transparent 1px), linear-gradient(90deg, ${bgColor === '#333333' ? '#444' : '#f1f5f9'} 1px, transparent 1px)` :
                  bgType === 'lined' ? `linear-gradient(${bgColor === '#333333' ? '#444' : '#cbd5e1'} 1px, transparent 1px)` :
                    'none'
            }} >
              {bgType === 'lined' && <div className="h-full w-px border-r-2 border-red-300 absolute left-16 top-0 bottom-0"></div>}
            </div>

            <canvas ref={canvasRef} height={PAGE_HEIGHT} width={PAGE_WIDTH}
              onPointerDown={startDrawing}
              onPointerMove={draw}
              onPointerUp={stopDrawing}
              onPointerLeave={stopDrawing}
              onDoubleClick={handleDoubleClick}
              onContextMenu={(e) => e.preventDefault()}
              className={`block touch-none relative z-10 ${tool === 'eraser' && eraserMode === 'standard' ? 'cursor-none' : getCursor()}`}
              style={{ background: 'transparent' }}
            />
            {/* Eraser Cursor */}
            <div ref={cursorRef} className="pointer-events-none absolute border-2 border-slate-600 bg-white/20 rounded-full z-20 transition-none"
              style={{
                width: eraserSize, height: eraserSize,
                display: tool === 'eraser' && eraserMode === 'standard' ? 'block' : 'none',
                top: -eraserSize / 2, left: -eraserSize / 2,
              }}
            ></div>
            {screenShade && (
              <div className="absolute left-0 right-0 bg-slate-800/95 z-30" style={{ height: screenShade, bottom: 0, top: 'auto', maxHeight: PAGE_HEIGHT }}>
                <div className="absolute top-0 w-full h-8 flex justify-center items-center cursor-ns-resize hover:bg-slate-500/20" onPointerDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  const startY = e.clientY;
                  const startH = screenShade;
                  const move = (ev) => setScreenShade(Math.min(PAGE_HEIGHT, Math.max(50, startH + (startY - ev.clientY))));
                  const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); };
                  window.addEventListener('pointermove', move);
                  window.addEventListener('pointerup', up);
                }}>
                  <div className="w-12 h-1 bg-slate-300 rounded-full"></div>
                </div>
                <button onClick={() => setScreenShade(null)} className="absolute bottom-4 right-4 text-white hover:text-red-300"><Icons.X className="w-6 h-6" /></button>
              </div>
            )}

            {textInput && (
              <div className="absolute z-20 flex flex-col items-start gap-1" style={{ left: textInput.x, top: textInput.y - 52 }}>
                <div className="glass-panel px-2 py-1 rounded-lg flex gap-2 text-slate-600 text-toolbar" onMouseDown={e => e.stopPropagation()}>
                  <button onClick={() => setTextInput(p => ({ ...p, bold: !p.bold }))} className={`p-1 rounded ${textInput.bold ? 'bg-indigo-100 text-indigo-700' : ''}`}><Icons.Bold className="w-3 h-3" /></button>
                  <button onClick={() => setTextInput(p => ({ ...p, italic: !p.italic }))} className={`p-1 rounded ${textInput.italic ? 'bg-indigo-100 text-indigo-700' : ''}`}><Icons.Italic className="w-3 h-3" /></button>
                  <button onClick={() => setTextInput(p => ({ ...p, underline: !p.underline }))} className={`p-1 rounded ${textInput.underline ? 'bg-indigo-100 text-indigo-700' : ''}`}><Icons.Underline className="w-3 h-3" /></button>
                </div>
                <input ref={inputRef} value={textInput.value} onChange={(e) => setTextInput({ ...textInput, value: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && commitText()} onClick={(e) => e.stopPropagation()} onMouseDown={(e) => e.stopPropagation()} className="bg-transparent border border-indigo-500 rounded px-1 py-0 shadow-lg outline-none text-slate-800"
                  style={{
                    color: color,
                    fontSize: (textInput.size || textSize) + 'px',
                    fontFamily: '"JetBrains Mono", monospace',
                    fontWeight: textInput.bold ? 'bold' : 'normal',
                    fontStyle: textInput.italic ? 'italic' : 'normal',
                    textDecoration: textInput.underline ? 'underline' : 'none'
                  }}
                />
              </div>
            )}

          </div>
        </div>
      </div>

      {/* Toolbar */}
      <div className="fixed bottom-0 left-0 w-full toolbar-dock flex justify-center items-center py-2 z-50">
        <div className="flex gap-2 px-4 items-center self-center h-full">


          {/* 1. Select */}
          <ToolButton active={tool === 'select'} icon={Icons.Pointer} onClick={() => { setTool('select'); setAnimationMode('off'); }} title="Select" />
          <div className="h-6 w-px bg-slate-200 mx-1"></div>

          {/* Undo / Redo */}
          <div className="flex gap-1 mr-2 px-2 border-r border-slate-200">
            <button onClick={handleUndo} className="p-2 hover:bg-slate-100 rounded-lg text-slate-500 disabled:opacity-30" disabled={!undoStack[activeSlide]?.length} title="Undo (Ctrl+Z)"><Icons.Undo className="w-5 h-5" /></button>
            <button onClick={handleRedo} className="p-2 hover:bg-slate-100 rounded-lg text-slate-500 disabled:opacity-30" disabled={!redoStacks[activeSlide]?.length} title="Redo (Ctrl+Y)"><Icons.Redo className="w-5 h-5" /></button>
          </div>

          {/* 2. Markers */}
          <div className="flex gap-2 items-end relative" style={{ height: '42px' }}>
            {palette.map((c, i) => (
              <div key={i} className="relative group popover-container">
                <MarkerButton color={c} active={color === c && tool === 'pen'}
                  onClick={() => {
                    setAnimationMode('off'); setShowHighlighterMenu(false);
                    if (color === c && tool === 'pen') {
                      setActiveColorPicker(activeColorPicker === i ? null : i);
                    } else {
                      setColor(c); setTool('pen'); setActiveColorPicker(null);
                    }
                  }}
                />
                {activeColorPicker === i && (
                  <div className="absolute bottom-16 left-1/2 -translate-x-1/2 glass-panel p-2 rounded-xl grid grid-cols-4 gap-1 shadow-xl animate-in fade-in slide-in-from-bottom-2 z-50 w-32">
                    {FULL_COLORS.map(fc => (
                      <button key={fc} onClick={() => {
                        const newP = [...palette]; newP[i] = fc; setPalette(newP); setColor(fc); setActiveColorPicker(null);
                      }} className="w-6 h-6 rounded-full border border-slate-100 shadow-sm" style={{ backgroundColor: fc }}></button>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* 3. Highlighter */}
          <div className="relative group popover-container">
            <HighlighterButton color={highlighterColor} active={tool === 'highlighter'} onClick={() => {
              setAnimationMode('off');
              if (tool === 'highlighter') setShowHighlighterMenu(!showHighlighterMenu); else setTool('highlighter');
            }} />
            {showHighlighterMenu && (
              <div className="absolute bottom-16 left-1/2 -translate-x-1/2 glass-panel p-2 rounded-xl flex gap-2 shadow-xl animate-in fade-in slide-in-from-bottom-2 z-50">
                {HIGHLIGHTER_PALETTE.map(hc => (
                  <button key={hc} onClick={() => { setHighlighterColor(hc); setShowHighlighterMenu(false) }} className="w-6 h-6 rounded-full border border-slate-100 shadow-sm opacity-60 hover:opacity-100 transition-opacity" style={{ backgroundColor: hc }}></button>
                ))}
              </div>
            )}
          </div>

          <div className="h-6 w-px bg-slate-200 mx-1"></div>

          {/* 4. Eraser */}
          {/* 4. Eraser */}
          <div className="relative eraser-menu-cutoff">
            <EraserPencil active={tool === 'eraser'} onClick={() => { setAnimationMode('off'); tool === 'eraser' ? setShowEraserMenu(!showEraserMenu) : setTool('eraser'); }} mode={eraserMode} />
            {showEraserMenu && (
              <div className="absolute bottom-16 left-1/2 -translate-x-1/2 glass-panel p-2 rounded-xl flex flex-col gap-2 shadow-xl animate-in fade-in slide-in-from-bottom-2 z-50 w-48">
                <button onClick={() => { setEraserMode('standard'); setShowEraserMenu(false) }} className={`p-2 rounded-lg text-xs font-bold text-center ${eraserMode === 'standard' ? 'bg-indigo-100 text-indigo-600' : 'hover:bg-slate-100'}`}>Standard Eraser</button>
                <button onClick={() => { setEraserMode('object'); setShowEraserMenu(false) }} className={`p-2 rounded-lg text-xs font-bold text-center ${eraserMode === 'object' ? 'bg-indigo-100 text-indigo-600' : 'hover:bg-slate-100'}`}>Stroke Eraser</button>
                <div className="h-px bg-slate-100"></div>
                {eraserMode === 'standard' && (
                  <div className="px-2 pb-2">
                    <div className="text-[10px] text-slate-400 font-bold mb-1 uppercase">Eraser Size</div>
                    <input type="range" min="10" max="200" value={eraserSize} onChange={(e) => setEraserSize(Number(e.target.value))} className="w-full" />
                  </div>
                )}
                <div className="h-px bg-slate-100"></div>
                <button onClick={() => { setPathsState([]); setShowEraserMenu(false) }} className="p-2 rounded-lg text-xs font-bold text-center text-red-500 hover:bg-red-50 flex items-center justify-center gap-2"><Icons.Trash className="w-3 h-3" /> Clear Page</button>
              </div>
            )}
          </div>

          {/* 5. Stroke Size */}
          <div className="relative size-menu-cutoff mx-1">
            <button onClick={() => setShowSizeMenu(!showSizeMenu)} className="glass-panel w-10 h-10 rounded-full flex items-center justify-center text-slate-600 shadow-sm hover:scale-105 active:scale-95 transition-all bg-slate-50 border-slate-200">
              <div className="rounded-full transition-colors duration-200" style={{ backgroundColor: getActiveColor(), width: Math.min(28, Math.max(4, strokeSize)), height: Math.min(28, Math.max(4, strokeSize)), opacity: tool === 'highlighter' ? 0.6 : 1 }}></div>
            </button>
            {showSizeMenu && (
              <div className="absolute bottom-14 left-1/2 -translate-x-1/2 glass-panel p-4 rounded-xl shadow-xl animate-in fade-in slide-in-from-bottom-2 w-16 flex flex-col items-center gap-4 z-50">
                <input
                  type="range"
                  min="2"
                  max={tool === 'highlighter' ? "80" : "45"}
                  value={strokeSize}
                  onChange={(e) => {
                    const val = parseInt(e.target.value);
                    setToolSizes(prev => ({ ...prev, [getToolCategory(tool)]: val }));
                  }}
                  className="h-32 -rotate-90 w-32 origin-center translate-y-8"
                />
                <div className="h-8"></div>
                <div className="text-center font-bold text-slate-500 text-xs">{strokeSize}px</div>
              </div>
            )}
          </div>
          <div className="h-6 w-px bg-slate-200 mx-1"></div>


          {/* 6. Text */}
          <ToolButton active={tool === 'text'} icon={Icons.Type} onClick={() => { setTool('text'); setAnimationMode('off'); }} title="Text" />

          {/* 7. Laser */}
          <ToolButton active={tool === 'laser'} icon={Icons.Laser} onClick={() => { setTool('laser'); setAnimationMode('off'); }} title="Laser" className="text-red-500" />

          <div className="h-6 w-px bg-slate-200 mx-1"></div>

          {/* 8. Plus (Menu) */}
          <div className="relative group tools-menu-cutoff popover-container">
            <button onClick={() => setShowToolsMenu(!showToolsMenu)} className={`p-2 hover:bg-slate-100 rounded-lg text-slate-600 ${showToolsMenu ? 'bg-indigo-50 text-indigo-600' : ''}`}><Icons.Plus className="w-6 h-6" /></button>
            {showToolsMenu && (
              <div className="absolute bottom-16 left-1/2 -translate-x-1/2 glass-panel p-3 rounded-xl shadow-xl animate-in fade-in slide-in-from-bottom-2 popover-container w-80 z-50">
                <div className="text-xs font-bold text-slate-400 mb-2 uppercase tracking-wider">Shapes</div>
                <div className="grid grid-cols-4 gap-2 mb-4">
                  <button onClick={() => { setTool('line'); setShowToolsMenu(false); setAnimationMode('off'); }} title="Line" className="p-2 hover:bg-slate-100 rounded text-slate-600"><Icons.Line className="w-6 h-6" /></button>
                  <button onClick={() => { setTool('rect'); setShowToolsMenu(false); setAnimationMode('off'); }} title="Rectangle" className="p-2 hover:bg-slate-100 rounded text-slate-600"><Icons.Square className="w-6 h-6" /></button>
                  <button onClick={() => { setTool('circle'); setShowToolsMenu(false); setAnimationMode('off'); }} title="Circle" className="p-2 hover:bg-slate-100 rounded text-slate-600"><Icons.CircleIcon className="w-6 h-6" /></button>
                  <button onClick={() => { setTool('triangle'); setShowToolsMenu(false); setAnimationMode('off'); }} title="Triangle" className="p-2 hover:bg-slate-100 rounded text-slate-600"><Icons.Triangle className="w-6 h-6" /></button>
                  <button onClick={() => { setTool('iso-triangle'); setShowToolsMenu(false); setAnimationMode('off'); }} title="Isosceles Triangle" className="p-2 hover:bg-slate-100 rounded text-slate-600"><Icons.Isosceles className="w-6 h-6" /></button>
                  <button onClick={() => { setTool('diamond'); setShowToolsMenu(false); setAnimationMode('off'); }} title="Diamond" className="p-2 hover:bg-slate-100 rounded text-slate-600"><Icons.Diamond className="w-6 h-6" /></button>
                  <button onClick={() => { setTool('arrow'); setShowToolsMenu(false); setAnimationMode('off'); }} title="Arrow" className="p-2 hover:bg-slate-100 rounded text-slate-600"><Icons.Arrow className="w-6 h-6" /></button>
                  <button onClick={() => { setTool('star'); setShowToolsMenu(false); setAnimationMode('off'); }} title="Star" className="p-2 hover:bg-slate-100 rounded text-slate-600"><Icons.Star className="w-6 h-6" /></button>

                </div>
                <div className="h-px bg-slate-100 my-2"></div>
                <div className="text-xs font-bold text-slate-400 mb-2 uppercase tracking-wider">Background</div>
                <div className="flex gap-2 mb-2 w-full justify-between">
                  <div className="flex gap-1 bg-slate-50 p-1 rounded-lg border border-slate-200">
                    <button onClick={() => setBgType('grid')} title="Graph Paper" className={`p-1.5 rounded ${bgType === 'grid' ? 'bg-white shadow-sm text-indigo-600' : 'text-slate-400 hover:text-slate-600'}`}><Icons.Grid className="w-5 h-5" /></button>
                    <button onClick={() => setBgType('lined')} title="Lined Paper" className={`p-1.5 rounded ${bgType === 'lined' ? 'bg-white shadow-sm text-indigo-600' : 'text-slate-400 hover:text-slate-600'}`}><Icons.FileText className="w-5 h-5" /></button>
                    <button onClick={() => setBgType('blank')} title="Plain Paper" className={`p-1.5 rounded ${bgType === 'blank' ? 'bg-white shadow-sm text-indigo-600' : 'text-slate-400 hover:text-slate-600'}`}><Icons.Square className="w-5 h-5" /></button>
                  </div>
                  <div className="flex gap-1 bg-slate-50 p-1 rounded-lg border border-slate-200 ml-2">
                    <button onClick={() => setOrientation('portrait')} title="Portrait" className={`p-1.5 rounded ${orientation === 'portrait' ? 'bg-white shadow-sm text-indigo-600' : 'text-slate-400 hover:text-slate-600'}`}><Icons.Smartphone className="w-5 h-5" /></button>
                    <button onClick={() => setOrientation('landscape')} title="Landscape" className={`p-1.5 rounded ${orientation === 'landscape' ? 'bg-white shadow-sm text-indigo-600' : 'text-slate-400 hover:text-slate-600'}`}><Icons.Smartphone className="w-5 h-5 rotate-90" /></button>
                    <button onClick={() => { setOrientation('window'); setScale(1); }} title="Full Screen" className={`p-1.5 rounded ${orientation === 'window' ? 'bg-white shadow-sm text-indigo-600' : 'text-slate-400 hover:text-slate-600'}`}><Icons.Maximize className="w-5 h-5" /></button>
                  </div>
                  <div className="flex gap-1 items-center flex-wrap justify-end">
                    {['#ffffff', '#fdf6e3', '#333333', '#000000'].map(c => <button key={c} onClick={() => setBgColor(c)} className={`w-6 h-6 rounded-full border border-slate-200 ${bgColor === c ? 'ring-2 ring-indigo-500 scale-110' : 'hover:scale-110 transition-transform'}`} style={{ backgroundColor: c }}></button>)}
                  </div>
                </div>
                <div className="h-px bg-slate-100 my-2"></div>
                <div className="flex gap-2">
                  <button onClick={() => { setTool('mask'); setShowToolsMenu(false); setAnimationMode('off'); }} className="flex-1 py-2 px-3 hover:bg-slate-100 rounded text-left text-sm font-medium text-slate-700 flex items-center gap-2"><Icons.HideReveal className="w-4 h-4" /> Hide & Reveal</button>
                  <button onClick={() => { setScreenShade(300); setShowToolsMenu(false); }} className="flex-1 py-2 px-3 hover:bg-slate-100 rounded text-left text-sm font-medium text-slate-700 flex items-center gap-2"><Icons.ScreenShade className="w-4 h-4" /> Screen Shade</button>
                </div>
              </div>
            )}
          </div>

          <div className="h-6 w-px bg-slate-200 mx-1"></div>

          {/* 9. Hand */}
          <ToolButton active={fingerEraser} icon={Icons.Hand} onClick={() => { setFingerEraser(!fingerEraser); setAnimationMode('off'); }} title="Touch Erase" color={fingerEraser ? 'bg-red-100 text-red-600' : ''} />

          {/* 10. Animation */}
          <button
            onClick={() => {
              if (animationMode === 'off') { setAnimationMode('edit'); showToast("Click objects to animate them"); }
              else setAnimationMode('off');
            }}
            className={`flex flex-col items-center justify-center w-10 h-10 rounded-lg transition-all ${animationMode !== 'off' ? 'bg-indigo-100 text-indigo-600' : 'text-slate-500 hover:bg-slate-100'}`}
            title="Animation Mode"
          >
            <Icons.Film className="w-5 h-5" />
          </button>



        </div>

      </div>

      {/* Zoom Controls (Bottom Right) */}
      <div className="fixed right-4 bottom-3 z-[100] flex items-center gap-2">
        <div className="glass-panel p-1 rounded-lg flex items-center gap-1 shadow-sm border-slate-200">
          <button onClick={() => setScale(prev => Math.max(0.1, Math.round((prev - 0.1) * 10) / 10))} className="p-1 hover:bg-slate-100 rounded text-slate-500"><Icons.Line className="w-4 h-4" /></button>
          <input
            type="number"
            value={zoomInput}
            onChange={(e) => setZoomInput(e.target.value)}
            onBlur={() => {
              let val = parseInt(zoomInput);
              if (isNaN(val)) val = Math.round(scale * 100);
              val = Math.max(10, Math.min(500, val));
              setScale(val / 100);
              setZoomInput(val);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.target.blur();
              }
            }}
            className="w-12 text-center text-xs font-bold text-slate-600 bg-transparent outline-none border-b border-transparent focus:border-indigo-500 transition-colors"
          />
          <span className="text-xs text-slate-400 font-medium -ml-1 pr-1">%</span>
          <button onClick={() => setScale(prev => Math.min(5, Math.round((prev + 0.1) * 10) / 10))} className="p-1 hover:bg-slate-100 rounded text-slate-500"><Icons.Plus className="w-4 h-4" /></button>
          <button onClick={() => {
            // Calculate available space more accurately
            const sidebarWidth = showSidebar ? 176 : 0; // w-44 = 11rem = 176px
            const toolbarHeight = 72; // Bottom toolbar ~72px
            const topBarHeight = 56; // Top buttons area
            const padding = 8; // Canvas container padding (p-2 = 8px each side)

            const availW = window.innerWidth - sidebarWidth - (padding * 2);
            const availH = window.innerHeight - toolbarHeight - topBarHeight - (padding * 2);

            const scaleW = availW / PAGE_WIDTH;
            const scaleH = availH / PAGE_HEIGHT;
            const fitScale = Math.min(scaleW, scaleH) * 0.95; // 95% to ensure some breathing room

            setScale(Math.min(3, Math.max(0.1, fitScale)));

            // Scroll to top-left to ensure canvas is visible
            setTimeout(() => {
              const scrollContainer = containerRef.current?.parentElement?.parentElement;
              if (scrollContainer) scrollContainer.scrollTo({ top: 0, left: 0, behavior: 'smooth' });
            }, 10);
          }} className="p-1 hover:bg-slate-100 rounded text-slate-500 text-xs px-2">Fit</button>
        </div>
      </div>
    </div>


  );
};

export default App;

