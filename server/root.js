import path from 'node:path';
import {readlinkSync, realpathSync} from 'node:fs';
import mellow from 'mellow';
import {tryCatch} from 'try-catch';

const MISSING = [
    'ENOENT',
    'ENOTDIR',
];

const rootFn = (dir, root, {webToWin = mellow.webToWin} = {}) => {
    return webToWin(dir, root || '/');
};

const isInside = (name, dir) => {
    const sep = dir.endsWith(path.sep) ? '' : path.sep;
    
    return name === dir || name.startsWith(dir + sep);
};

const canonicalize = (name) => {
    const [error, real] = tryCatch(realpathSync, name);
    
    if (!error)
        return real;
    
    if (!MISSING.includes(error.code))
        throw error;
    
    const parent = path.dirname(name);
    
    if (parent === name)
        return name;
    
    const realParent = canonicalize(parent);
    const [linkError, target] = tryCatch(readlinkSync, name);
    
    if (!linkError)
        return canonicalize(path.resolve(realParent, target));
    
    return path.join(realParent, path.basename(name));
};

rootFn.resolve = (dir, rootDir) => {
    const normalizedRoot = path.normalize(rootDir || '/');
    const resolved = rootFn(dir, normalizedRoot);
    const beyond = Error(`Path ${resolved} beyond root ${normalizedRoot}!`);
    
    if (!isInside(resolved, normalizedRoot))
        throw beyond;
    
    if (!isInside(canonicalize(resolved), canonicalize(normalizedRoot)))
        throw beyond;
    
    return resolved;
};

export default rootFn;
