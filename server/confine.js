import * as ponse from 'ponse';
import currify from 'currify';
import {tryCatch} from 'try-catch';
import root from './root.js';

const FS_API = /^(?:\/(?:edward|dword|qword|deepword))?\/api\/v1\/fs(?=\/|$)/;

export default currify((config, request, response, next) => {
    const name = ponse.getPathName(request);
    
    if (!FS_API.test(name))
        return next();
    
    const [error] = tryCatch(root.resolve, name.replace(FS_API, '') || '/', config('root'));
    
    if (error)
        return ponse.sendError(error, {
            name,
            request,
            response,
        });
    
    next();
});
