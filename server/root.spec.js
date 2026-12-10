import {test, stub} from 'supertape';
import {tryCatch} from 'try-catch';
import root from './root.js';

test('cloudcmd: root: mellow', (t) => {
    const webToWin = stub();
    
    const dir = 'hello';
    const dirRoot = '/';
    
    root(dir, '', {
        webToWin,
    });
    
    t.calledWith(webToWin, [dir, dirRoot], 'should call mellow');
    t.end();
});

test('cloudcmd: root: resolve: empty root defaults to /', (t) => {
    const result = root.resolve('/home/x', '');
    
    t.equal(result, '/home/x', 'should treat empty root as /');
    t.end();
});

test('cloudcmd: root: resolve: traversal beyond root throws', (t) => {
    const [e] = tryCatch(root.resolve, '/x/../../etc/passwd', '/home');
    
    t.match(e.message, 'beyond root', 'should throw');
    t.end();
});
