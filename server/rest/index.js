import path from 'node:path';
import _fs from 'node:fs';
import process from 'node:process';
import jaguar from 'jaguar';
import {onezip} from 'onezip';
import {inly} from 'inly';
import wraptile from 'wraptile';
import currify from 'currify';
import {pullout} from 'pullout';
import json from 'jonny';
import * as ponse from 'ponse';
import {copymitter} from 'copymitter';
import {moveFiles as _moveFiles} from '@cloudcmd/move-files';
import {tryCatch} from 'try-catch';
import {tryToCatch} from 'try-to-catch';
import * as CloudFunc from '#common/cloudfunc';
import {MAX_BODY_SIZE} from '../limits.js';
import root from '../root.js';
import markdown from '../markdown/index.js';
import info from './info.js';
import {renameFile} from './rename-file.js';

const isUndefined = (a) => typeof a === 'undefined';
const isRootAll = (root, names) => names.some(isRootWin32(root));
const isString = (a) => typeof a === 'string';
const isFn = (a) => typeof a === 'function';
const swap = wraptile((fn, a, b) => fn(b, a));
const isWin32 = process.platform === 'win32';
const {apiURL} = CloudFunc;

const once = (fn) => {
    let called = false;
    
    return (...args) => {
        if (called)
            return;
        
        called = true;
        fn(...args);
    };
};

const UserError = (msg) => {
    const error = Error(msg);
    
    error.code = 'EUSER';
    
    return error;
};

export const _UserError = UserError;

export default currify(({config, fs = _fs, moveFiles = _moveFiles}, request, response, next) => {
    const name = ponse.getPathName(request);
    const regExp = RegExp(`^${apiURL}`);
    const is = regExp.test(name);
    
    if (!is)
        return next();
    
    rest({fs, config, moveFiles}, request, response);
});

function rest({fs, config, moveFiles}, request, response) {
    const name = ponse.getPathName(request);
    const params = {
        request,
        response,
        name: name.replace(apiURL, '') || '/',
    };
    
    sendData(params, {fs, config, moveFiles}, (error, options, data) => {
        params.gzip = !error;
        
        if (!data) {
            data = options;
            options = {};
        }
        
        if (options.name)
            params.name = options.name;
        
        if (!isUndefined(options.gzip))
            params.gzip = options.gzip;
        
        if (options.query)
            params.query = options.query;
        
        if (error?.code)
            return ponse.sendError(error, params);
        
        if (error)
            return ponse.sendError(error, params);
        
        ponse.send(data, params);
    });
}

/**
 * getting data on method and command
 *
 * @param params {name, method, body, request, response}
 * @param config {}
 * @param callback
 */
function sendData(params, {fs, config, moveFiles}, callback) {
    const p = params;
    const isMD = p.name.startsWith('/markdown');
    const rootDir = config('root');
    
    if (isMD)
        return markdown(p.name, rootDir, p.request, callback);
    
    const {method} = p.request;
    
    if (method === 'GET')
        return onGET(params, config, callback);
    
    if (method === 'PUT')
        return pullout(p.request, 'string', {
            limit: MAX_BODY_SIZE,
        })
            .then(async (body) => {
                await onPUT({
                    name: p.name,
                    fs,
                    moveFiles,
                    config,
                    body,
                }, callback);
            })
            .catch(callback);
}

function onGET(params, config, callback) {
    let cmd;
    const p = params;
    const packer = config('packer');
    const prefix = config('prefix');
    const rootDir = config('root');
    
    if (p.name[0] === '/')
        cmd = p.name.replace('/', '');
    
    if (cmd.startsWith('pack')) {
        cmd = cmd.replace(/^pack/, '');
        
        const [error, rooted] = tryCatch(root.resolve, cmd, rootDir);
        
        if (error)
            return callback(error);
        
        streamPack(rooted, p.response, packer);
        
        return;
    }
    
    switch(cmd) {
    case '':
        p.data = json.stringify(info(prefix));
        
        callback(null, {name: 'api.json'}, p.data);
        break;
    
    default:
        callback({
            message: 'Not Found',
        });
        break;
    }
}

function getPackReg(packer) {
    if (packer === 'zip')
        return /\.zip$/;
    
    return /\.tar\.gz$/;
}

export const _getPackReg = getPackReg;

function streamPack(cmd, response, packer) {
    const noop = () => {};
    const filename = cmd.replace(getPackReg(packer), '');
    const dir = path.dirname(filename);
    
    const names = [
        path.basename(filename),
    ];
    
    operation('pack', packer, dir, response, names, noop);
}

function getCMD(cmd) {
    if (cmd[0] === '/')
        return cmd.slice(1);
    
    return cmd;
}

export const _getCMD = getCMD;

const getMoveMsg = (names) => formatMsg('move', names);

const getRenameMsg = (from, to) => {
    const msg = formatMsg('rename', {
        from,
        to,
    });
    
    return msg;
};

export const _onPUT = onPUT;

async function onPUT({name, fs, moveFiles, config, body}, callback) {
    checkPut(name, body, callback);
    
    const cmd = getCMD(name);
    const files = json.parse(body);
    const rootDir = config('root');
    
    switch(cmd) {
    case 'move': {
        const {
            from,
            to,
            names,
        } = files;
        
        if (!from)
            return callback(UserError('"from" should be filled'));
        
        if (!to)
            return callback(UserError('"to" should be filled'));
        
        if (isRootAll(rootDir, [to, from]))
            return callback(getWin32RootMsg());
        
        const errorNames = checkNames(names);
        
        if (errorNames)
            return callback(errorNames);
        
        const msg = getMoveMsg(names);
        const fn = once(swap(callback, msg));
        
        const [errorFrom, fromRooted] = tryCatch(root.resolve, from, rootDir);
        
        if (errorFrom)
            return callback(errorFrom);
        
        const [errorTo, toRooted] = tryCatch(root.resolve, to, rootDir);
        
        if (errorTo)
            return callback(errorTo);
        
        return moveFiles(fromRooted, toRooted, names)
            .on('error', fn)
            .on('end', fn);
    }
    
    case 'rename':
        return await rename(rootDir, files.from, files.to, fs, callback);
    
    case 'copy': {
        if (!files.from || !files.names || !files.to)
            return callback(body);
        
        if (isRootAll(rootDir, [files.to, files.from]))
            return callback(getWin32RootMsg());
        
        const errorNames = checkNames(files.names);
        
        if (errorNames)
            return callback(errorNames);
        
        const [errorFrom, resolvedFrom] = tryCatch(root.resolve, files.from, rootDir);
        
        if (errorFrom)
            return callback(errorFrom);
        
        const [errorTo, resolvedTo] = tryCatch(root.resolve, files.to, rootDir);
        
        if (errorTo)
            return callback(errorTo);
        
        files.from = resolvedFrom;
        files.to = resolvedTo;
        
        copy(files.from, files.to, files.names, (error) => {
            const msg = formatMsg('copy', files.names);
            callback(error, msg);
        });
        break;
    }
    
    case 'pack':
        if (!files.from)
            return callback(body);
        
        if (files.names) {
            const errorNames = checkNames(files.names);
            
            if (errorNames)
                return callback(errorNames);
        }
        
        pack(files.from, files.to, files.names, config, callback);
        break;
    
    case 'extract':
        if (!files.from)
            return callback(body);
        
        extract(files.from, files.to, config, callback);
        
        break;
    
    default:
        callback();
        break;
    }
}

function isSafeName(name) {
    if (!isString(name) || !name)
        return false;
    
    if (name === '.' || name === '..')
        return false;
    
    return !/[/\\\0]/.test(name);
}

function checkNames(names) {
    if (!Array.isArray(names))
        return UserError('"names" should be an array');
    
    if (names.every(isSafeName))
        return null;
    
    return UserError('"names" should contain only file names without path separators');
}

async function rename(rootDir, from, to, fs, callback) {
    if (!from)
        return callback(UserError('"from" should be filled'));
    
    if (!to)
        return callback(UserError('"to" should be filled'));
    
    const msg = getRenameMsg(from, to);
    const fn = swap(callback, msg);
    
    const [errorFrom, fromRooted] = tryCatch(root.resolve, from, rootDir);
    
    if (errorFrom)
        return callback(errorFrom);
    
    const [errorTo, toRooted] = tryCatch(root.resolve, to, rootDir);
    
    if (errorTo)
        return callback(errorTo);
    
    const [error] = await tryToCatch(renameFile, fromRooted, toRooted, {
        overwrite: true,
        fs,
    });
    
    fn(error);
}

export const _rename = rename;

function pack(from, to, names, config, fn) {
    const rootDir = config('root');
    const packer = config('packer');
    
    const [errorFrom, resolvedFrom] = tryCatch(root.resolve, from, rootDir);
    
    if (errorFrom)
        return fn(errorFrom);
    
    const [errorTo, resolvedTo] = tryCatch(root.resolve, to, rootDir);
    
    if (errorTo)
        return fn(errorTo);
    
    from = resolvedFrom;
    to = resolvedTo;
    
    if (!names) {
        names = [
            path.basename(from),
        ];
        
        from = path.dirname(from);
    }
    
    operation('pack', packer, from, to, names, fn);
}

export const _pack = pack;

function extract(from, to, config, fn) {
    const rootDir = config('root');
    
    const [errorFrom, resolvedFrom] = tryCatch(root.resolve, from, rootDir);
    
    if (errorFrom)
        return fn(errorFrom);
    
    from = resolvedFrom;
    
    if (to) {
        const [errorTo, resolvedTo] = tryCatch(root.resolve, to, rootDir);
        
        if (errorTo)
            return fn(errorTo);
        
        to = resolvedTo;
    } else {
        to = from.replace(/\.tar\.gz$/, '');
    }
    
    operation('extract', config('packer'), from, to, fn);
}

export const _extract = extract;

function getPacker(operation, packer) {
    if (operation === 'extract')
        return inly;
    
    if (packer === 'zip')
        return onezip.pack;
    
    return jaguar.pack;
}

export const _getPacker = getPacker;

function operation(op, packer, from, to, names, callback) {
    if (!callback) {
        callback = names;
        names = [
            path.basename(from),
        ];
    }
    
    const fn = once(callback);
    
    const packerFn = getPacker(op, packer);
    const pack = packerFn(from, to, names);
    
    pack.on('error', fn);
    
    const [name] = names;
    pack.on('progress', (count) => {
        process.stdout.write(`\r${op} "${name}": ${count}%`);
    });
    
    pack.on('end', () => {
        process.stdout.write('\n');
        
        const name = path.basename(from);
        const msg = formatMsg(op, name);
        
        fn(null, msg);
    });
}

export const _operation = operation;

function copy(from, to, names, callback) {
    const fn = once(callback);
    
    copymitter(from, to, names)
        .on('error', fn)
        .on('progress', (count) => {
            process.stdout.write(`\r copy ${from} ${to} ${count}%`);
        })
        .on('end', () => {
            process.stdout.write('\n');
            fn();
        });
}

const isRootWin32 = currify((root, path) => {
    const isRoot = path === '/';
    const isConfig = root === '/';
    
    return isWin32 && isRoot && isConfig;
});

export const _isRootWin32 = isRootWin32;
export const _isRootAll = isRootAll;

export const _getWin32RootMsg = getWin32RootMsg;

function getWin32RootMsg() {
    const message = 'Could not copy from/to root on windows!';
    
    return Error(message);
}

function parseData(data) {
    const isObj = typeof data === 'object';
    
    if (!isObj)
        return data;
    
    return json.stringify(data);
}

export const _formatMsg = formatMsg;

function formatMsg(msg, data, status) {
    const value = parseData(data);
    return CloudFunc.formatMsg(msg, value, status);
}

function checkPut(name, body, callback) {
    if (!isString(name))
        throw Error('name should be a string!');
    
    if (!isString(body))
        throw Error('body should be a string!');
    
    if (!isFn(callback))
        throw Error('callback should be a function!');
}
