import {pullout} from 'pullout';
import {getPathName} from 'ponse';
import {apiURL} from '#common/cloudfunc';
import {MAX_BODY_SIZE} from '../limits.js';
import {trashError} from './index.js';

const route = `${apiURL}/trash`;

const errors = {
    EINVAL: [
        400,
        'Invalid trash request',
    ],
    EACCES: [403, 'Access denied'],
    EPERM: [403, 'Access denied'],
    ENOENT: [
        404,
        'Trash entry or destination not found',
    ],
    EEXIST: [
        409,
        'The destination already exists',
    ],
    EBUSY: [
        409,
        'Trash entry is already in use',
    ],
    EXDEV: [
        409,
        'Cannot move across filesystems',
    ],
    EPARTIAL: [
        409,
        'Transfer stopped. A partial target may remain. The trash entry was retained.',
    ],
    ENOTRASH: [
        500,
        'Cannot create a trash folder on this filesystem',
    ],
    ENOTSUP: [
        422,
        'This file type is not supported',
    ],
};

function send(res, status, data) {
    res.statusCode = status;
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify(data));
}

async function readBody(req) {
    const data = await pullout(req, 'string', {
        limit: MAX_BODY_SIZE,
    });
    
    let value;
    
    try {
        value = JSON.parse(data);
    } catch {
        throw trashError('EINVAL', 'Expected a JSON object');
    }
    
    if (!value || typeof value !== 'object' || Array.isArray(value))
        throw trashError('EINVAL', 'Expected a JSON object');
    
    return value;
}

export const trashHttp = (trash) => async (req, res, next) => {
    const path = getPathName(req);
    
    if (path !== route && path !== route + '/copy' && path !== route + '/restore')
        return next();
    
    try {
        if (path === route && req.method === 'GET')
            return send(res, 200, await trash.list());
        
        if (path !== route && req.method === 'POST') {
            if (!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type'] || ''))
                return send(res, 415, {
                    error: 'Expected application/json',
                });
            
            const {id, to} = await readBody(req);
            const entry = path.endsWith('/copy') ? await trash.copy(id, to) : await trash.restore(id);
            
            return send(res, 200, entry);
        }
        
        res.setHeader('Allow', path === route ? 'GET' : 'POST');
        send(res, 405, {
            error: 'Method not allowed',
        });
    } catch(error) {
        const [status, message] = errors[error.code] || [500, 'Trash operation failed'];
        
        send(res, status, {
            error: message,
        });
    }
};
