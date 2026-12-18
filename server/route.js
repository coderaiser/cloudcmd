import {extname} from 'node:path';
import * as _win32 from 'win32';
import * as ponse from 'ponse';
import {rendy} from 'rendy';
import format from 'format-io';
import currify from 'currify';
import {tryToCatch} from 'try-to-catch';
import {tryCatch} from 'try-catch';
import {pipe} from 'pipe-io';
import {contentType} from 'mime-types';
import * as CloudFunc from '#common/cloudfunc';
import root from './root.js';
import {getPublicConfig} from './config.js';
import prefixer from './prefixer.js';
import Template from './template.js';
import {getColumns} from './columns.js';
import {getThemes} from './theme.js';
import {render} from './markup/render.js';

const {stringify} = JSON;
const {FS} = CloudFunc;

const DOWNLOAD_ONLY_EXTENSIONS = new Set([
    '.html',
    '.htm',
    '.xhtml',
    '.xht',
    '.svg',
    '.svgz',
    '.xml',
    '.js',
    '.mjs',
    '.cjs',
]);

const isDownloadOnly = (ext) => DOWNLOAD_ONLY_EXTENSIONS.has(ext.toLowerCase());

const sendIndex = (params, data) => {
    const ponseParams = {
        ...params,
        name: 'index.html',
    };
    
    ponse.send(data, ponseParams);
};

const getPrefix = (config) => prefixer(config('prefix'));

/**
 * routing of server queries
 */
export default currify((config, options, request, response, next) => {
    const name = ponse.getPathName(request);
    const isFS = RegExp(`^/$|^${FS}`).test(name);
    
    if (!isFS)
        return next();
    
    route({
        config,
        options,
        request,
        response,
    }).catch(next);
});

async function route({config, options, request, response}) {
    const name = ponse.getPathName(request);
    const gzip = true;
    
    const p = {
        request,
        response,
        gzip,
        name,
    };
    
    config('prefix', prefixer(request.baseUrl));
    
    const rootName = name.replace(CloudFunc.FS, '') || '/';
    const [resolveError, fullPath] = tryCatch(root.resolve, rootName, config('root'));
    
    if (resolveError)
        return ponse.sendError(resolveError, p);
    
    const {html, win32 = _win32} = options;
    
    const [error, stream] = await tryToCatch(win32.read, fullPath, {
        root: config('root'),
    });
    
    if (error)
        return ponse.sendError(error, p);
    
    if (stream.type === 'directory') {
        const {files} = stream;
        
        return sendIndex(p, buildIndex(config, html, {
            files,
            path: format.addSlashToEnd(rootName),
        }));
    }
    
    const {contentLength} = stream;
    const ext = extname(fullPath);
    
    response.setHeader('Content-Length', contentLength);
    response.setHeader('Content-Type', contentType(ext));
    response.setHeader('X-Content-Type-Options', 'nosniff');
    
    if (isDownloadOnly(ext))
        response.setHeader('Content-Disposition', 'attachment');
    
    await pipe([stream, response]);
}

/**
 * additional processing of index file
 */
function indexProcessing(config, options) {
    const oneFilePanel = config('oneFilePanel');
    const {panel} = options;
    
    const left = rendy(Template.panel, {
        side: 'left',
        content: panel,
        className: !oneFilePanel ? '' : 'panel-single',
    });
    
    let right = '';
    
    if (!oneFilePanel)
        right = rendy(Template.panel, {
            side: 'right',
            content: panel,
            className: '',
        });
    
    const publicConfig = getPublicConfig(config);
    
    return render(publicConfig, options.data, {
        fm: left + right,
        prefix: getPrefix(config),
        config: stringify(publicConfig),
        columns: getColumns()[config('columns')],
        themes: getThemes()[config('theme')],
    });
}

function buildIndex(config, html, data) {
    const panel = CloudFunc.buildFromJSON({
        data,
        prefix: getPrefix(config),
        template: Template,
        showDotFiles: config('showDotFiles'),
    });
    
    return indexProcessing(config, {
        panel,
        data: html,
    });
}
