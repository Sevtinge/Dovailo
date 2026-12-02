// Zero-dependency ZIP reader (Stored + Deflate via native DecompressionStream)
// and ZIP writer (Stored with standard CRC32) for browser-side theme packaging.

const textDecoder = new TextDecoder('utf-8');
const textEncoder = new TextEncoder();

const CRC32_TABLE = (() => {
    const table = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
        let c = i;
        for (let k = 0; k < 8; k++) {
            c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
        }
        table[i] = c >>> 0;
    }
    return table;
})();

function crc32(bytes) {
    let crc = 0xFFFFFFFF;
    for (let i = 0; i < bytes.length; i++) {
        crc = CRC32_TABLE[(crc ^ bytes[i]) & 0xFF] ^ (crc >>> 8);
    }
    return (crc ^ 0xFFFFFFFF) >>> 0;
}

async function inflateRaw(compressedBytes) {
    if (typeof DecompressionStream === 'undefined') {
        throw new Error('当前浏览器不支持原生 ZIP 解压 (DecompressionStream)，请升级浏览器或使用未压缩 ZIP');
    }
    const ds = new DecompressionStream('deflate-raw');
    const writer = ds.writable.getWriter();
    writer.write(compressedBytes);
    writer.close();
    const out = await new Response(ds.readable).arrayBuffer();
    return new Uint8Array(out);
}

function findEocdOffset(view) {
    const minOffset = Math.max(0, view.byteLength - 65557);
    for (let i = view.byteLength - 22; i >= minOffset; i--) {
        if (view.getUint32(i, true) === 0x06054b50) {
            return i;
        }
    }
    return -1;
}

/**
 * Parse a .zip ArrayBuffer into flat entries.
 * Automatically ignores __MACOSX / hidden dot-files and strips a single common root folder if present.
 */
export async function parseZipArchive(arrayBuffer) {
    const bytes = new Uint8Array(arrayBuffer);
    const view = new DataView(arrayBuffer);

    const eocdOffset = findEocdOffset(view);
    if (eocdOffset < 0) {
        throw new Error('无效的 .dtp 主题包文件（底层须为标准 ZIP 格式）');
    }

    const totalEntries = view.getUint16(eocdOffset + 10, true);
    const centralDirOffset = view.getUint32(eocdOffset + 16, true);

    const rawEntries = [];
    let cursor = centralDirOffset;

    for (let i = 0; i < totalEntries; i++) {
        if (cursor + 46 > view.byteLength || view.getUint32(cursor, true) !== 0x02014b50) {
            throw new Error('ZIP 中央目录损坏');
        }
        const compressionMethod = view.getUint16(cursor + 10, true);
        const compressedSize = view.getUint32(cursor + 20, true);
        const fileNameLen = view.getUint16(cursor + 28, true);
        const extraLen = view.getUint16(cursor + 30, true);
        const commentLen = view.getUint16(cursor + 32, true);
        const localHeaderOffset = view.getUint32(cursor + 42, true);

        const nameBytes = bytes.subarray(cursor + 46, cursor + 46 + fileNameLen);
        const rawName = textDecoder.decode(nameBytes).replace(/\\/g, '/');

        cursor += 46 + fileNameLen + extraLen + commentLen;

        if (!rawName || rawName.endsWith('/')) continue;
        if (rawName.startsWith('__MACOSX/') || rawName.includes('/__MACOSX/')) continue;
        const baseName = rawName.split('/').pop() || '';
        if (baseName.startsWith('.') || baseName === 'Thumbs.db') continue;

        if (localHeaderOffset + 30 > view.byteLength || view.getUint32(localHeaderOffset, true) !== 0x04034b50) {
            throw new Error(`ZIP 文件头损坏: ${rawName}`);
        }
        const localNameLen = view.getUint16(localHeaderOffset + 26, true);
        const localExtraLen = view.getUint16(localHeaderOffset + 28, true);
        const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
        const compressedSlice = bytes.subarray(dataStart, dataStart + compressedSize);

        let contentBytes;
        if (compressionMethod === 0) {
            contentBytes = compressedSlice.slice();
        } else if (compressionMethod === 8) {
            contentBytes = await inflateRaw(compressedSlice);
        } else {
            throw new Error(`暂不支持的 ZIP 压缩算法 (${compressionMethod}): ${rawName}`);
        }

        rawEntries.push({
            path: rawName.replace(/^\.\//, ''),
            bytes: contentBytes,
            size: contentBytes.byteLength
        });
    }

    if (rawEntries.length === 0) {
        throw new Error('ZIP 压缩包中没有可用文件');
    }

    // Strip a single top-level wrapper folder when theme.json lives one level deep
    const hasRootManifest = rawEntries.some(e => e.path === 'theme.json');
    if (!hasRootManifest) {
        const firstSegments = new Set(rawEntries.map(e => e.path.split('/')[0]));
        if (firstSegments.size === 1) {
            const prefix = `${[...firstSegments][0]}/`;
            if (rawEntries.every(e => e.path.startsWith(prefix))) {
                for (const entry of rawEntries) {
                    entry.path = entry.path.slice(prefix.length);
                }
            }
        }
    }

    return rawEntries;
}

/**
 * Create a standard Stored .zip Blob from [{ path, content }]
 */
export function createZipBlob(files) {
    const localParts = [];
    const centralParts = [];
    let offset = 0;

    for (const file of files) {
        const nameBytes = textEncoder.encode(file.path);
        const dataBytes = typeof file.content === 'string'
            ? textEncoder.encode(file.content)
            : (file.content instanceof Uint8Array ? file.content : new Uint8Array(file.content));
        const checksum = crc32(dataBytes);
        const size = dataBytes.byteLength;

        const localHeader = new ArrayBuffer(30 + nameBytes.length);
        const lv = new DataView(localHeader);
        lv.setUint32(0, 0x04034b50, true);
        lv.setUint16(4, 20, true); // version needed
        lv.setUint16(6, 0x0800, true); // UTF-8 flag
        lv.setUint16(8, 0, true); // stored
        lv.setUint16(10, 0, true);
        lv.setUint16(12, 0, true);
        lv.setUint32(14, checksum, true);
        lv.setUint32(18, size, true);
        lv.setUint32(22, size, true);
        lv.setUint16(26, nameBytes.length, true);
        lv.setUint16(28, 0, true);
        new Uint8Array(localHeader, 30).set(nameBytes);

        localParts.push(new Uint8Array(localHeader), dataBytes);

        const centralHeader = new ArrayBuffer(46 + nameBytes.length);
        const cv = new DataView(centralHeader);
        cv.setUint32(0, 0x02014b50, true);
        cv.setUint16(4, 20, true);
        cv.setUint16(6, 20, true);
        cv.setUint16(8, 0x0800, true);
        cv.setUint16(10, 0, true);
        cv.setUint16(12, 0, true);
        cv.setUint16(14, 0, true);
        cv.setUint32(16, checksum, true);
        cv.setUint32(20, size, true);
        cv.setUint32(24, size, true);
        cv.setUint16(28, nameBytes.length, true);
        cv.setUint16(30, 0, true);
        cv.setUint16(32, 0, true);
        cv.setUint16(34, 0, true);
        cv.setUint16(36, 0, true);
        cv.setUint32(38, 0, true);
        cv.setUint32(42, offset, true);
        new Uint8Array(centralHeader, 46).set(nameBytes);

        centralParts.push(new Uint8Array(centralHeader));
        offset += localHeader.byteLength + size;
    }

    const centralSize = centralParts.reduce((sum, p) => sum + p.byteLength, 0);
    const eocd = new ArrayBuffer(22);
    const ev = new DataView(eocd);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(4, 0, true);
    ev.setUint16(6, 0, true);
    ev.setUint16(8, files.length, true);
    ev.setUint16(10, files.length, true);
    ev.setUint32(12, centralSize, true);
    ev.setUint32(16, offset, true);
    ev.setUint16(20, 0, true);

    return new Blob([...localParts, ...centralParts, new Uint8Array(eocd)], {
        type: 'application/octet-stream'
    });
}
