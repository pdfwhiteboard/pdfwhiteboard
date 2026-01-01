import { rotatePoint } from './math';

export const getBoundingBox = (p) => {
    if (p.type === 'pen' || p.type === 'highlighter' || p.type === 'eraser-stroke') {
        if (!p.points || p.points.length === 0) return { x: 0, y: 0, w: 0, h: 0 };
        const xs = p.points.map(pt => pt.x);
        const ys = p.points.map(pt => pt.y);
        const minX = Math.min(...xs);
        const maxX = Math.max(...xs);
        const minY = Math.min(...ys);
        const maxY = Math.max(...ys);
        return { x: minX + (p.x || 0), y: minY + (p.y || 0), w: maxX - minX, h: maxY - minY };
    } else if (p.type === 'line') {
        if (!p.start || !p.end) return { x: 0, y: 0, w: 0, h: 0 };
        const minX = Math.min(p.start.x, p.end.x);
        const minY = Math.min(p.start.y, p.end.y);
        return { x: minX + (p.x || 0), y: minY + (p.y || 0), w: Math.abs(p.start.x - p.end.x), h: Math.abs(p.start.y - p.end.y) };
    } else if (p.type === 'text') {
        return { x: p.x, y: p.y, w: p.w || 100, h: p.h || 30 };
    }
    return { x: p.x, y: p.y, w: p.w, h: p.h };
};

export const drawSinglePath = (ctx, p) => {
    // Check for image reloading if img object missing (e.g. from JSON load)
    if (p.type === 'image' && !p.img && p.src) {
        const img = new Image();
        img.src = p.src;
        p.img = img;
    }

    ctx.save();

    if (p.rotation) {
        // Re-calculate bounds for rotation center
        let b = getBoundingBox(p);
        const cx = b.x + b.w / 2;
        const cy = b.y + b.h / 2;
        ctx.translate(cx, cy);
        ctx.rotate(p.rotation);
        ctx.translate(-cx, -cy);
    }

    ctx.strokeStyle = p.color;
    ctx.fillStyle = p.color;
    ctx.lineWidth = p.size ? p.size : 3;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.globalAlpha = 1;

    if (['rect', 'circle', 'iso-triangle', 'diamond', 'triangle', 'star', 'arrow'].includes(p.type)) {
        ctx.beginPath();
        const { x, y, w, h } = p;
        if (p.type === 'rect') ctx.rect(x, y, w, h);
        else if (p.type === 'circle') ctx.ellipse(x + w / 2, y + h / 2, Math.abs(w) / 2, Math.abs(h) / 2, 0, 0, 2 * Math.PI);
        else if (p.type === 'diamond') { ctx.moveTo(x + w / 2, y); ctx.lineTo(x + w, y + h / 2); ctx.lineTo(x + w / 2, y + h); ctx.lineTo(x, y + h / 2); ctx.closePath(); }
        else if (p.type === 'iso-triangle') { ctx.moveTo(x + w / 2, y); ctx.lineTo(x + w, y + h); ctx.lineTo(x, y + h); ctx.closePath(); }
        else if (p.type === 'triangle') { ctx.moveTo(x, y); ctx.lineTo(x, y + h); ctx.lineTo(x + w, y + h); ctx.closePath(); }
        else if (p.type === 'star') {
            const cx = x + w / 2; const cy = y + h / 2; const R = Math.min(Math.abs(w), Math.abs(h)) / 2; const r = R / 2;
            ctx.moveTo(cx, cy - R);
            for (let i = 0; i < 5; i++) {
                const ang = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
                const ang2 = ang + Math.PI / 5;
                ctx.lineTo(cx + Math.cos(ang) * R, cy + Math.sin(ang) * R);
                ctx.lineTo(cx + Math.cos(ang2) * r, cy + Math.sin(ang2) * r);
            }
            ctx.closePath();
        }
        else if (p.type === 'arrow') {
            const cx = x + w / 2; const cy = y + h / 2;
            // Draw block arrow pointing right by default, then stretching
            // Actually, easier to draw a line with a head for dragging? 
            // Shape tool usually draws a block shape. Let's draw a block arrow.
            // Points: Tail start, Tail end, Head base, Head tip
            // Simple Block Arrow pointing Right

            // Define relative points
            ctx.moveTo(x, y + h * 0.35); // Tail Top Left
            ctx.lineTo(x + w * 0.6, y + h * 0.35); // Tail Top Right (Join)
            ctx.lineTo(x + w * 0.6, y); // Head Top Base
            ctx.lineTo(x + w, y + h * 0.5); // Head Tip
            ctx.lineTo(x + w * 0.6, y + h); // Head Bottom Base
            ctx.lineTo(x + w * 0.6, y + h * 0.65); // Tail Bottom Right (Join)
            ctx.lineTo(x, y + h * 0.65); // Tail Bottom Left
            ctx.closePath();
        }
        ctx.globalAlpha = 0.05; ctx.fill(); ctx.globalAlpha = 1; ctx.stroke();
    }
    else if (p.type === 'image' && p.img) {
        try { ctx.drawImage(p.img, p.x, p.y, p.w, p.h); } catch (e) { }
    } else if (p.type === 'pen' || p.type === 'highlighter' || p.type === 'eraser-stroke') {
        // APPLY MOVE OFFSET HERE
        ctx.translate(p.x || 0, p.y || 0);

        ctx.beginPath();

        if (p.type === 'highlighter') { ctx.globalAlpha = 0.4; ctx.lineWidth = p.size || 20; }
        else if (p.type === 'eraser-stroke') {
            ctx.globalCompositeOperation = 'destination-out';
            ctx.lineWidth = p.size || 30;
            ctx.strokeStyle = 'rgba(0,0,0,1)';
        }

        if (p.points && p.points.length > 0) {
            // Ink Smoothing Logic (Quadratic Curves)
            if (p.points.length < 3) {
                ctx.moveTo(p.points[0].x, p.points[0].y);
                p.points.forEach(pt => ctx.lineTo(pt.x, pt.y));
            } else {
                ctx.moveTo(p.points[0].x, p.points[0].y);
                for (let i = 1; i < p.points.length - 2; i++) {
                    const xc = (p.points[i].x + p.points[i + 1].x) / 2;
                    const yc = (p.points[i].y + p.points[i + 1].y) / 2;
                    ctx.quadraticCurveTo(p.points[i].x, p.points[i].y, xc, yc);
                }
                // For the last 2 points
                ctx.quadraticCurveTo(
                    p.points[p.points.length - 2].x,
                    p.points[p.points.length - 2].y,
                    p.points[p.points.length - 1].x,
                    p.points[p.points.length - 1].y
                );
            }
        }

        ctx.stroke();

        // Reset composite if it was changed
        if (p.type === 'eraser-stroke') {
            ctx.globalCompositeOperation = 'source-over';
        }

    } else if (p.type === 'line') {
        if (!p.start || !p.end) { ctx.restore(); return; }
        // APPLY MOVE OFFSET HERE
        ctx.translate(p.x || 0, p.y || 0);

        ctx.beginPath(); ctx.moveTo(p.start.x, p.start.y); ctx.lineTo(p.end.x, p.end.y); ctx.stroke();
    } else if (p.type === 'mask') {
        if (!p.revealed) { ctx.fillStyle = p.color || '#94a3b8'; ctx.fillRect(p.x, p.y, p.w, p.h); }
    } else if (p.type === 'text') {
        const fontSize = p.size || 24;
        let fontStr = `${fontSize}px "JetBrains Mono", monospace`;
        if (p.bold) fontStr = `bold ${fontStr}`;
        if (p.italic) fontStr = `italic ${fontStr}`;
        ctx.font = fontStr;
        ctx.textBaseline = 'top'; ctx.fillStyle = p.color; ctx.fillText(p.text, p.x, p.y);
        if (p.underline) {
            const m = ctx.measureText(p.text);
            ctx.beginPath(); ctx.moveTo(p.x, p.y + fontSize); ctx.lineTo(p.x + m.width, p.y + fontSize); ctx.lineWidth = fontSize / 15; ctx.stroke();
        }
    }
    ctx.restore();
};

export const drawPathsToContext = (ctx, pathList) => {
    pathList.forEach(p => {
        if (p.type === 'eraser-stroke') return;
        drawSinglePath(ctx, p);
    });
};
