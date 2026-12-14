import _fs from 'node:fs';
import {tryToCatch} from 'try-to-catch';
import {
    read as _read,
    write as _write,
    remove as _remove,
    readStat as _readStat,
} from 'redzip';

const {assign} = Object;
const isString = (a) => typeof a === 'string';

const FALLBACK_CODES = [
    'ENOTDIR',
    'EXDEV',
];

const fold = (a) => a
    .normalize('NFC')
    .toLowerCase();

const isCaseOnly = (a, b) => a !== b && fold(a) === fold(b);

export const renameFile = async (from, to, options = {}, overrides = {}) => {
    const {
        overwrite = false,
        fs = _fs,
    } = options;
    
    const {
        rename = fs.promises.rename,
        read = _read,
        write = _write,
        remove = _remove,
        readStat = _readStat,
    } = overrides;
    
    validate({
        from,
        to,
    });
    
    if (from === to)
        return;
    
    const [renameError] = await tryToCatch(rename, from, to);
    
    if (!renameError)
        return;
    
    if (!FALLBACK_CODES.includes(renameError.code))
        throw renameError;
    
    if (isCaseOnly(from, to))
        throw createError('ENOTSUP', 'case-only rename is not supported inside archives, images and remote mounts, rename via a temporary name', from, to);
    
    const stat = await readStat(from);
    
    if (stat.isDirectory())
        throw createError('ENOTSUP', 'directory rename is not supported inside archives, images and remote mounts', from, to);
    
    const [statError] = await tryToCatch(readStat, to);
    const exists = !statError;
    
    if (statError && statError.code !== 'ENOENT')
        throw statError;
    
    if (exists && !overwrite)
        throw createError('EEXIST', 'file already exists', from, to);
    
    const {mode, date} = stat;
    const stream = await read(from);
    
    const [writeError] = await tryToCatch(write, to, stream, {
        mode,
        date,
    });
    
    if (writeError) {
        if (!exists)
            await tryToCatch(remove, to);
        
        throw writeError;
    }
    
    const [removeError] = await tryToCatch(remove, from);
    
    if (removeError)
        throw assign(Error(`${removeError.message}; copy kept at '${to}'`), {
            code: removeError.code,
        });
};

function validate({from, to}) {
    if (!isString(from) || !isString(to))
        throw Error('path should be string!');
}

function createError(code, text, from, to) {
    const error = Error(`${code}: ${text}, rename '${from}' -> '${to}'`);
    
    return assign(error, {
        code,
        path: from,
        dest: to,
    });
}
