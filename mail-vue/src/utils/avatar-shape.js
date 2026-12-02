const SAMPLE_SIZE = 48;
const DEFAULT_FRAME = Object.freeze({
    kind: 'badge',
    bg: '#ffffff',
    padding: '5px',
    scale: 1,
    fit: 'contain'
});

const shapeCache = new Map();
let sharedCanvas = null;
let sharedCtx = null;

function getSampleContext() {
    if (typeof document === 'undefined') return null;
    if (!sharedCanvas) {
        sharedCanvas = document.createElement('canvas');
        sharedCanvas.width = SAMPLE_SIZE;
        sharedCanvas.height = SAMPLE_SIZE;
        sharedCtx = sharedCanvas.getContext('2d', { willReadFrequently: true });
    }
    return sharedCtx;
}

function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
}

function colorDist(r1, g1, b1, r2, g2, b2) {
    const dr = r1 - r2;
    const dg = g1 - g2;
    const db = b1 - b2;
    return Math.sqrt(dr * dr + dg * dg + db * db);
}

function luma(r, g, b) {
    return 0.299 * r + 0.587 * g + 0.114 * b;
}

function samplePatch(data, fx, fy) {
    const cx = clamp(Math.round(fx), 0, SAMPLE_SIZE - 1);
    const cy = clamp(Math.round(fy), 0, SAMPLE_SIZE - 1);
    let r = 0;
    let g = 0;
    let b = 0;
    let a = 0;
    let opaqueCount = 0;
    let total = 0;

    for (let dy = -1; dy <= 1; dy++) {
        const y = clamp(cy + dy, 0, SAMPLE_SIZE - 1);
        for (let dx = -1; dx <= 1; dx++) {
            const x = clamp(cx + dx, 0, SAMPLE_SIZE - 1);
            const idx = (y * SAMPLE_SIZE + x) * 4;
            const pa = data[idx + 3];
            a += pa;
            total++;
            if (pa >= 120) {
                r += data[idx];
                g += data[idx + 1];
                b += data[idx + 2];
                opaqueCount++;
            }
        }
    }

    return {
        r: opaqueCount ? r / opaqueCount : 0,
        g: opaqueCount ? g / opaqueCount : 0,
        b: opaqueCount ? b / opaqueCount : 0,
        a: total ? a / total : 0
    };
}

/**
 * Verify that all 4 sides of the square's perimeter are genuinely one flat solid background color.
 * Photos, illustrations, and textured/gradient icons fail this check even if their 4 corners happen
 * to share a similar tint — preventing them from ever being shrunk into an inscribed square.
 */
function hasFlatSolidPerimeter(data, minX, maxX, minY, maxY, bgR, bgG, bgB) {
    const bw = maxX - minX + 1;
    const bh = maxY - minY + 1;
    if (bw < 10 || bh < 10) return false;

    // Inspect both outer rim (inset 1) and slightly deeper rim (inset 3) along the middle 64% of each edge
    // so even an illustration with a thin solid outer frame is correctly rejected as non-flat.
    const insets = [1, 3];
    const xStart = Math.round(minX + bw * 0.18);
    const xEnd = Math.round(maxX - bw * 0.18);
    const yStart = Math.round(minY + bh * 0.18);
    const yEnd = Math.round(maxY - bh * 0.18);

    const checkLine = (coords) => {
        let total = 0;
        let matching = 0;
        for (const [x, y] of coords) {
            const idx = (y * SAMPLE_SIZE + x) * 4;
            const a = data[idx + 3];
            if (a < 140) continue;
            total++;
            if (colorDist(data[idx], data[idx + 1], data[idx + 2], bgR, bgG, bgB) <= 26) {
                matching++;
            }
        }
        return total >= 4 && matching / total >= 0.9;
    };

    for (const inset of insets) {
        const topY = clamp(minY + inset, 0, SAMPLE_SIZE - 1);
        const botY = clamp(maxY - inset, 0, SAMPLE_SIZE - 1);
        const leftX = clamp(minX + inset, 0, SAMPLE_SIZE - 1);
        const rightX = clamp(maxX - inset, 0, SAMPLE_SIZE - 1);

        const top = [];
        const bottom = [];
        for (let x = xStart; x <= xEnd; x++) {
            top.push([x, topY]);
            bottom.push([x, botY]);
        }

        const left = [];
        const right = [];
        for (let y = yStart; y <= yEnd; y++) {
            left.push([leftX, y]);
            right.push([rightX, y]);
        }

        // Every single one of the 4 sides must be flat solid background color
        if (!checkLine(top) || !checkLine(bottom) || !checkLine(left) || !checkLine(right)) {
            return false;
        }
    }

    return true;
}

export function getCachedAvatarFrame(domain) {
    if (!domain) return null;
    return shapeCache.get(domain) || null;
}

export function analyzeAvatarShape(img, domain) {
    if (domain && shapeCache.has(domain)) {
        return shapeCache.get(domain);
    }

    const fallback = DEFAULT_FRAME;
    if (!img || !img.naturalWidth || !img.naturalHeight) {
        return fallback;
    }

    const ctx = getSampleContext();
    if (!ctx) return fallback;

    try {
        ctx.clearRect(0, 0, SAMPLE_SIZE, SAMPLE_SIZE);

        // Draw aspect-ratio-preserved (contain) into the 48x48 sample grid
        const nw = img.naturalWidth;
        const nh = img.naturalHeight;
        const ratio = Math.min(SAMPLE_SIZE / nw, SAMPLE_SIZE / nh);
        const dw = nw * ratio;
        const dh = nh * ratio;
        const ox = (SAMPLE_SIZE - dw) / 2;
        const oy = (SAMPLE_SIZE - dh) / 2;
        ctx.drawImage(img, ox, oy, dw, dh);

        const data = ctx.getImageData(0, 0, SAMPLE_SIZE, SAMPLE_SIZE).data;

        // 1. Locate opaque bounding box
        let minX = SAMPLE_SIZE;
        let minY = SAMPLE_SIZE;
        let maxX = -1;
        let maxY = -1;
        let opaqueTotal = 0;
        let lumaSum = 0;

        for (let y = 0; y < SAMPLE_SIZE; y++) {
            for (let x = 0; x < SAMPLE_SIZE; x++) {
                const idx = (y * SAMPLE_SIZE + x) * 4;
                const a = data[idx + 3];
                if (a >= 32) {
                    if (x < minX) minX = x;
                    if (x > maxX) maxX = x;
                    if (y < minY) minY = y;
                    if (y > maxY) maxY = y;
                    opaqueTotal++;
                    lumaSum += luma(data[idx], data[idx + 1], data[idx + 2]);
                }
            }
        }

        if (maxX < minX || maxY < minY || opaqueTotal < 16) {
            if (domain) shapeCache.set(domain, fallback);
            return fallback;
        }

        const bw = maxX - minX + 1;
        const bh = maxY - minY + 1;
        const aspect = Math.max(bw, bh) / Math.max(1, Math.min(bw, bh));
        const cx = (minX + maxX) / 2;
        const cy = (minY + maxY) / 2;
        const half = Math.max(bw, bh) / 2;
        const canvasCenter = (SAMPLE_SIZE - 1) / 2;
        const canvasRadius = SAMPLE_SIZE / 2;

        // Wide wordmark / banner logos on transparent background: keep clean centered badge
        if (aspect > 1.38) {
            const avgLuma = lumaSum / opaqueTotal;
            const frame = {
                kind: 'badge',
                bg: avgLuma > 218 ? '#1E293B' : '#ffffff',
                padding: '6px',
                scale: 1,
                fit: 'contain'
            };
            if (domain) shapeCache.set(domain, frame);
            return frame;
        }

        // 2. Sample 4 diagonal points at 0.76 * half from center:
        //    sqrt(0.76^2 + 0.76^2) = 1.075 > 1.0 -> strictly outside any inscribed circle,
        //    yet strictly inside squares and rounded squares (even up to ~32% corner radius).
        const diagOffset = half * 0.76;
        const diagSamples = [
            samplePatch(data, cx - diagOffset, cy - diagOffset),
            samplePatch(data, cx + diagOffset, cy - diagOffset),
            samplePatch(data, cx - diagOffset, cy + diagOffset),
            samplePatch(data, cx + diagOffset, cy + diagOffset)
        ];
        const opaqueDiags = diagSamples.filter(s => s.a >= 165);

        // Case A: Already circular or transparent-background symbol (corners outside circle are transparent)
        if (opaqueDiags.length <= 2) {
            let inCircleTotal = 0;
            let inCircleOpaque = 0;
            let ringLumaSum = 0;
            let ringCount = 0;
            const rInner = half * 0.62;
            const rLimit = half * 0.94;

            for (let y = minY; y <= maxY; y++) {
                for (let x = minX; x <= maxX; x++) {
                    const dist = Math.hypot(x - cx, y - cy);
                    if (dist <= rLimit) {
                        inCircleTotal++;
                        const idx = (y * SAMPLE_SIZE + x) * 4;
                        if (data[idx + 3] >= 100) {
                            inCircleOpaque++;
                            if (dist >= rInner) {
                                ringLumaSum += luma(data[idx], data[idx + 1], data[idx + 2]);
                                ringCount++;
                            }
                        }
                    }
                }
            }

            const cardinalOffset = half * 0.84;
            const cardinalOpaque = [
                samplePatch(data, cx, cy - cardinalOffset),
                samplePatch(data, cx, cy + cardinalOffset),
                samplePatch(data, cx - cardinalOffset, cy),
                samplePatch(data, cx + cardinalOffset, cy)
            ].filter(s => s.a >= 140).length;

            const circleFillRatio = inCircleTotal ? inCircleOpaque / inCircleTotal : 0;
            const isFullCircle = circleFillRatio >= 0.62 && cardinalOpaque >= 3;

            let frame;
            if (isFullCircle) {
                const fillScale = clamp(SAMPLE_SIZE / Math.max(bw, bh), 1, 1.24);
                const outerLuma = ringCount ? ringLumaSum / ringCount : lumaSum / opaqueTotal;
                if (outerLuma < 52) {
                    // Very dark circular mark (e.g., GitHub black octocat): keep subtle white halo for dark mode contrast
                    frame = {
                        kind: 'circle-dark',
                        bg: '#ffffff',
                        padding: '1.5px',
                        scale: Number((fillScale * 0.96).toFixed(3)),
                        fit: 'contain'
                    };
                } else {
                    // Colorful or light circular mark: render edge-to-edge as a native circle
                    frame = {
                        kind: 'circle',
                        bg: 'transparent',
                        padding: '0px',
                        scale: Number(fillScale.toFixed(3)),
                        fit: 'contain'
                    };
                }
            } else {
                // Freeform transparent symbol (e.g., Resend 'R', Apple, Vercel)
                const avgLuma = lumaSum / opaqueTotal;
                frame = {
                    kind: 'badge',
                    bg: avgLuma > 218 ? '#1E293B' : '#ffffff',
                    padding: '6px',
                    scale: 1,
                    fit: 'contain'
                };
            }

            if (domain) shapeCache.set(domain, frame);
            return frame;
        }

        // Case B: Square or rounded-square icon (3+ opaque diagonal corners)
        const avgR = opaqueDiags.reduce((sum, s) => sum + s.r, 0) / opaqueDiags.length;
        const avgG = opaqueDiags.reduce((sum, s) => sum + s.g, 0) / opaqueDiags.length;
        const avgB = opaqueDiags.reduce((sum, s) => sum + s.b, 0) / opaqueDiags.length;
        const maxCornerSpread = Math.max(
            ...opaqueDiags.map(s => colorDist(s.r, s.g, s.b, avgR, avgG, avgB))
        );

        // Require BOTH tight corner uniformity AND genuinely flat 4-sided solid perimeter
        // so full-bleed photos/illustrations ALWAYS cover-crop seamlessly into the circle instead of shrinking into a box.
        const isTrulyFlatSolidBg =
            opaqueDiags.length === 4 &&
            maxCornerSpread <= 28 &&
            hasFlatSolidPerimeter(data, minX, maxX, minY, maxY, avgR, avgG, avgB);

        const extremeCornerAlpha = Math.min(
            data[3],
            data[(SAMPLE_SIZE - 1) * 4 + 3],
            data[(SAMPLE_SIZE - 1) * SAMPLE_SIZE * 4 + 3],
            data[(SAMPLE_SIZE * SAMPLE_SIZE - 1) * 4 + 3]
        );
        const hasOuterTransparency =
            extremeCornerAlpha < 230 || minX > 0 || minY > 0 || maxX < SAMPLE_SIZE - 1 || maxY < SAMPLE_SIZE - 1;

        let frame;
        if (isTrulyFlatSolidBg) {
            const isNearWhite = avgR > 236 && avgG > 236 && avgB > 236;
            const bgCss = isNearWhite
                ? '#ffffff'
                : `rgb(${Math.round(avgR)}, ${Math.round(avgG)}, ${Math.round(avgB)})`;

            // Measure foreground logo's maximum radial extent from center (ignoring 2px outer anti-aliasing rim)
            let maxFgR = 0;
            let fgPixels = 0;
            const scanMinX = Math.min(maxX, minX + 2);
            const scanMaxX = Math.max(minX, maxX - 2);
            const scanMinY = Math.min(maxY, minY + 2);
            const scanMaxY = Math.max(minY, maxY - 2);
            for (let y = scanMinY; y <= scanMaxY; y++) {
                for (let x = scanMinX; x <= scanMaxX; x++) {
                    const idx = (y * SAMPLE_SIZE + x) * 4;
                    if (data[idx + 3] < 90) continue;
                    const d = colorDist(data[idx], data[idx + 1], data[idx + 2], avgR, avgG, avgB);
                    if (d > 34) {
                        fgPixels++;
                        const rad = Math.hypot(x - canvasCenter, y - canvasCenter);
                        if (rad > maxFgR) maxFgR = rad;
                    }
                }
            }

            const fgRatio = fgPixels >= 8 ? maxFgR / canvasRadius : 0.72;

            let scale = 1.02;
            if (isNearWhite) {
                scale = fgRatio > 0.78 ? clamp(0.76 / fgRatio, 0.72, 0.96) : 0.94;
            } else if (fgRatio > 0.82) {
                scale = clamp(0.78 / fgRatio, 0.72, 0.96);
            } else if (hasOuterTransparency && fgRatio <= 0.74) {
                scale = clamp(0.78 / Math.max(fgRatio, 0.56), 1.05, 1.18);
            } else {
                scale = hasOuterTransparency ? 1.06 : 1.02;
            }

            frame = {
                kind: 'square-solid',
                bg: bgCss,
                padding: '0px',
                scale: Number(scale.toFixed(3)),
                fit: 'contain'
            };
        } else {
            // Full-bleed photo, illustration, gradient, or complex square -> always fill circle edge-to-edge
            const coverScale = clamp(SAMPLE_SIZE / Math.max(1, Math.min(bw, bh)), 1.03, 1.24);
            frame = {
                kind: 'square-cover',
                bg: 'transparent',
                padding: '0px',
                scale: Number(coverScale.toFixed(3)),
                fit: 'cover'
            };
        }

        if (domain) shapeCache.set(domain, frame);
        return frame;
    } catch {
        if (domain) shapeCache.set(domain, fallback);
        return fallback;
    }
}
