import React, { useRef, useEffect } from 'react';
import { drawPathsToContext } from '../utils/drawing';

const PAGE_WIDTH = 816;
const PAGE_HEIGHT = 1056;

export const SlidePreview = ({ paths, bgType, bgColor, orientation = 'portrait' }) => {
    const canvasRef = useRef(null);

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');

        // Swap dimensions for landscape
        const width = orientation === 'landscape' ? PAGE_HEIGHT : PAGE_WIDTH;
        const height = orientation === 'landscape' ? PAGE_WIDTH : PAGE_HEIGHT;

        // Update canvas size
        canvas.width = width;
        canvas.height = height;

        // Clear and Setup
        ctx.clearRect(0, 0, width, height);

        // Background
        ctx.fillStyle = bgColor || '#ffffff';
        ctx.fillRect(0, 0, width, height);

        // Background (Solid Color Only, No Grid/Lines for Preview)
        ctx.fillStyle = bgColor || '#ffffff';
        ctx.fillRect(0, 0, width, height);

        // Grid/Lined drawing logic removed for previews as requested

        // Draw content at 1:1 scale on a full-size canvas
        // CSS will shrink it down to thumbnail size
        if (paths && paths.length > 0) {
            drawPathsToContext(ctx, paths);
        }

    }, [paths, bgType, bgColor, orientation]);

    return (
        <canvas
            ref={canvasRef}
            className="w-full h-full object-contain pointer-events-none"
        />
    );
};
