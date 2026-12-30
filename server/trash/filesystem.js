import {readFile, stat} from 'node:fs/promises';

export const deviceOf = async (path) => (await stat(path)).dev;

const unescape = (path) => path.replace(/\\([0-7]{3})/g, (a, code) => String.fromCharCode(Number.parseInt(code, 8)));

export function parseMountInfo(text) {
    const mounts = [];
    
    for (const line of text.split('\n')) {
        const mountPoint = line
            .trim()
            .split(' ')[4];
        
        if (mountPoint)
            mounts.push(unescape(mountPoint));
    }
    
    return mounts;
}

export async function readMountPoints() {
    return parseMountInfo(await readFile('/proc/self/mountinfo', 'utf8'));
}
