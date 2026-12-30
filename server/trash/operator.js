import {EventEmitter} from 'node:events';
import {
    basename,
    dirname,
    join,
} from 'node:path';
import {tryToCatch} from 'try-to-catch';

const isUndefined = (a) => typeof a === 'undefined';

function getMessage({code, message}) {
    if (code === 'EXDEV')
        return 'Cannot move to trash across filesystems';
    
    if (code === 'ENOTRASH')
        return message;
    
    return 'Could not move to trash';
}

export const trashOperator = (remove) => (path, names) => {
    if (isUndefined(names)) {
        names = [
            basename(path),
        ];
        path = dirname(path);
    }
    
    const operator = new EventEmitter();
    let index = 0;
    let running = false;
    let paused = false;
    let aborted = false;
    
    async function run() {
        if (running || paused || aborted)
            return;
        
        if (!Array.isArray(names)) {
            names = [];
            paused = true;
            operator.emit('error', {
                code: 'EINVAL',
                path: 'Expected an array of file names',
            });
            
            return;
        }
        
        running = true;
        
        while (index < names.length && !paused && !aborted) {
            const name = names[index++];
            const [error] = await tryToCatch(remove, path, [name]);
            
            if (aborted)
                break;
            
            if (error) {
                paused = true;
                const message = getMessage(error);
                
                operator.emit('error', {code: error.code || 'EIO', path: `${message} (${name})`}, name);
                break;
            }
            
            operator.emit('file', join(path, name));
            operator.emit('progress', Math.floor(index / names.length * 100));
        }
        
        running = false;
        
        if (aborted) {
            operator.emit('abort');
            return;
        }
        
        if (!paused && index === names.length)
            operator.emit('end');
    }
    
    operator.pause = () => {
        paused = true;
    };
    operator.continue = () => {
        paused = false;
        setImmediate(run);
    };
    operator.abort = () => {
        if (aborted)
            return;
        
        aborted = true;
        
        if (!running)
            operator.emit('abort');
    };
    
    setImmediate(run);
    return operator;
};
