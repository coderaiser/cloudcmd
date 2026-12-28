import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {
    mkdirSync,
    mkdtempSync,
    rmSync,
    symlinkSync,
    writeFileSync,
} from 'node:fs';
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

const createTree = () => {
    const dir = mkdtempSync(join(tmpdir(), 'cloudcmd-root-'));
    const served = join(dir, 'served');
    const outside = join(dir, 'outside');
    
    mkdirSync(served);
    mkdirSync(outside);
    writeFileSync(join(outside, 'secret.txt'), 'secret');
    writeFileSync(join(served, 'inside.txt'), 'inside');
    symlinkSync('../outside/secret.txt', join(served, 'escape.txt'));
    symlinkSync(outside, join(served, 'escape-dir'));
    symlinkSync(join(outside, 'new.txt'), join(served, 'dangling.txt'));
    symlinkSync('inside.txt', join(served, 'alias.txt'));
    symlinkSync(served, join(dir, 'root-link'));
    
    return {
        served,
        rootLink: join(dir, 'root-link'),
        remove: () => rmSync(dir, {
            recursive: true,
        }),
    };
};

test('cloudcmd: root: resolve: symlink to file beyond root throws', (t) => {
    const {served, remove} = createTree();
    const [e] = tryCatch(root.resolve, '/escape.txt', served);
    
    remove();
    
    t.match(e.message, 'beyond root');
    t.end();
});

test('cloudcmd: root: resolve: file in symlinked directory beyond root throws', (t) => {
    const {served, remove} = createTree();
    const [e] = tryCatch(root.resolve, '/escape-dir/secret.txt', served);
    
    remove();
    
    t.match(e.message, 'beyond root');
    t.end();
});

test('cloudcmd: root: resolve: dangling symlink beyond root throws', (t) => {
    const {served, remove} = createTree();
    const [e] = tryCatch(root.resolve, '/dangling.txt', served);
    
    remove();
    
    t.match(e.message, 'beyond root');
    t.end();
});

test('cloudcmd: root: resolve: symlink inside root', (t) => {
    const {served, remove} = createTree();
    const result = root.resolve('/alias.txt', served);
    
    remove();
    
    t.equal(result, join(served, 'alias.txt'));
    t.end();
});

test('cloudcmd: root: resolve: root is a symlink', (t) => {
    const {rootLink, remove} = createTree();
    const result = root.resolve('/inside.txt', rootLink);
    
    remove();
    
    t.equal(result, join(rootLink, 'inside.txt'));
    t.end();
});
