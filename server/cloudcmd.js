import path, {join} from 'node:path';
import process from 'node:process';
import fs from 'node:fs';
import {fullstore} from 'fullstore';
import currify from 'currify';
import apart from 'apart';
import * as ponse from 'ponse';
import * as restafaryModule from 'restafary';
import {konsole} from 'console-io';
import {edward} from 'edward';
import {dword} from 'dword';
import {deepword} from 'deepword';
import {qword} from 'qword';
import {nomine} from 'nomine';
import {fileop} from '@cloudcmd/fileop';
import * as cloudfunc from '#common/cloudfunc';
import authentication from './auth.js';
import {createConfig, configPath} from './config.js';
import modulas from './modulas.js';
import {userMenu} from './user-menu.js';
import rest from './rest/index.js';
import route from './route.js';
import confine from './confine.js';
import safeErrors from './safe-errors.js';
import * as validate from './validate.js';
import prefixer from './prefixer.js';
import terminal from './terminal.js';
import {distributeExport} from './distribute/export.js';
import {createDepStore} from './depstore.js';
import {createTrash} from './trash/index.js';
import {trashHttp} from './trash/http.js';
import {trashOperator} from './trash/operator.js';

const __dirname = import.meta.dirname;
const {assign} = Object;
const DIR = `${__dirname}/`;
const DIR_ROOT = join(DIR, '..');

const isDev = fullstore(process.env.NODE_ENV === 'development');

const getIndexPath = () => path.join(DIR_ROOT, 'tmpl', 'index.hbs');
const html = fs.readFileSync(getIndexPath(), 'utf8');

const initAuth = currify(_initAuth);
const notEmpty = (a) => a;
const clean = (a) => a.filter(notEmpty);

const isUndefined = (a) => typeof a === 'undefined';
const isFn = (a) => typeof a === 'function';

export default cloudcmd;

export function cloudcmd(params) {
    const p = params || {};
    const options = p.config || {};
    
    const config = p.configManager || createConfig({
        configPath,
    });
    
    const {modules} = p;
    const keys = Object.keys(options);
    
    for (const name of keys) {
        let value = options[name];
        
        if (/root/.test(name))
            validate.root(value);
        
        if (/editor|packer|themes|menu|engine/.test(name))
            validate[name](value);
        
        if (/prefix/.test(name))
            value = prefixer(value);
        
        config(name, value);
    }
    
    config('console', defaultValue(config, 'console', options));
    config('configDialog', defaultValue(config, 'configDialog', options));
    
    const prefixSocket = prefixer(options.prefixSocket);
    const trash = config('trash') && initTrash(config);
    
    if (p.socket)
        listen({
            prefixSocket,
            config,
            socket: p.socket,
            trash,
        });
    
    return cloudcmdMiddle({
        modules,
        config,
        trash,
    });
}

const depStore = createDepStore();

function initTrash(config) {
    if (!restafaryModule.supportsRemoveHook)
        throw Error('Trash requires a restafary version with the custom remove hook');
    
    return createTrash({
        root: config('root'),
        trashPath: config('trashPath'),
        perFilesystem: config('trashPerFilesystem'),
        publicPath: DIR_ROOT,
    });
}

export const createConfigManager = createConfig;
export {
    configPath,
};

export const _getIndexPath = getIndexPath;

function defaultValue(config, name, options) {
    const value = options[name];
    const previous = config(name);
    
    if (isUndefined(value))
        return previous;
    
    return value;
}

export const _getPrefix = getPrefix;

function getPrefix(prefix) {
    if (isFn(prefix))
        return prefix() || '';
    
    return prefix || '';
}

export function _initAuth(config, accept, reject, username, password) {
    if (!config('auth'))
        return accept();
    
    const isName = username === config('username');
    const isPass = password === config('password');
    
    if (isName && isPass)
        return accept();
    
    reject();
}

function listen({prefixSocket, socket, config, trash}) {
    const root = apart(config, 'root');
    const auth = initAuth(config);
    
    socket.engine.use(authentication(config));
    
    prefixSocket = getPrefix(prefixSocket);
    config.listen(socket, auth);
    
    edward.listen(socket, {
        root,
        auth,
        prefixSocket: `${prefixSocket}/edward`,
    });
    
    dword.listen(socket, {
        root,
        auth,
        prefixSocket: `${prefixSocket}/dword`,
    });
    
    qword.listen(socket, {
        root,
        auth,
        prefixSocket: `${prefixSocket}/qword`,
    });
    
    deepword.listen(socket, {
        root,
        auth,
        prefixSocket: `${prefixSocket}/deepword`,
    });
    
    config('console') && konsole.listen(socket, {
        auth,
        prefixSocket: `${prefixSocket}/console`,
    });
    
    fileop.listen(socket, {
        root,
        auth,
        prefix: `${prefixSocket}/fileop`,
        ...trash && {
            remy: trashOperator(trash.remove),
        },
    });
    
    config('terminal') && terminal(config).listen(socket, {
        auth,
        prefix: `${prefixSocket}/gritty`,
        command: config('terminalCommand'),
        autoRestart: config('terminalAutoRestart'),
    });
    
    distributeExport(config, socket);
}

function cutPrefix(prefix, req, next) {
    req.url = req.url.replace(prefix, '') || '/';
    next();
}

function cloudcmdMiddle({modules, config, trash}) {
    const online = apart(config, 'online');
    const cache = false;
    const diff = apart(config, 'diff');
    const zip = apart(config, 'zip');
    const root = apart(config, 'root');
    
    const ponseStatic = ponse.createStatic({
        cache,
        root: DIR_ROOT,
    });
    
    const prefix = prefixer(config('prefix'));
    
    const funcs = clean([
        safeErrors,
        prefix && ((req, res, next) => {
            if (!req.url.startsWith(prefix))
                return next();
            
            cutPrefix(prefix, req, next);
        }),
        authentication(config),
        confine(config),
        config('console') && konsole({
            online,
        }),
        config('terminal') && terminal(config, {}),
        edward({
            root,
            online,
            diff,
            zip,
        }),
        dword({
            root,
            online,
            diff,
            zip,
        }),
        qword({
            root,
            online,
            diff,
            zip,
        }),
        deepword({
            root,
            online,
            diff,
            zip,
        }),
        fileop(),
        setUrl,
        setSW,
        logout,
        nomine({
            root: root(),
        }),
        config.middle,
        trash && trashHttp(trash),
        modules && modulas(modules),
        restafaryModule.restafary({
            prefix: cloudfunc.apiURL + '/fs',
            root,
            ...trash && {
                remove: trash.remove,
            },
        }),
        userMenu({
            menuName: '.cloudcmd.menu.js',
            config,
        }),
        rest({
            config,
            fs: depStore('fs'),
            moveFiles: depStore('moveFiles'),
        }),
        route(config, {
            html,
            win32: depStore('win32'),
        }),
        ponseStatic,
    ]);
    
    return funcs;
}

function logout(req, res, next) {
    if (req.url !== '/logout')
        return next();
    
    res.sendStatus(401);
}

export const _isDev = isDev;
export const _replaceDist = replaceDist;

function replaceDist(url) {
    if (!isDev())
        return url;
    
    return url.replace(/^\/dist\//, '/dist-dev/');
}

function setUrl(req, res, next) {
    if (/^\/cloudcmd\.js(\.map)?$/.test(req.url))
        req.url = `/dist${req.url}`;
    
    req.url = replaceDist(req.url);
    
    next();
}

function setSW(req, res, next) {
    const {url} = req;
    const isSW = /^\/sw\.[mc]?js(\.map)?$/.test(url);
    
    if (isSW) {
        const url = req.url.replace(/[cm]js/, 'js');
        req.url = replaceDist(`/dist${url}`);
    }
    
    next();
}

assign(cloudcmd, {
    depStore,
    createConfigManager,
});
