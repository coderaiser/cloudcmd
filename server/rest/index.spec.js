import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {setTimeout} from 'node:timers/promises';
import {
    mkdir,
    mkdtemp,
    readFile,
    rm,
    writeFile,
} from 'node:fs/promises';
import {test, stub} from 'supertape';
import {tryToCatch} from 'try-to-catch';
import {serveOnce} from 'serve-once';
import {cloudcmd} from '#server/cloudcmd';
import {
    _formatMsg,
    _getWin32RootMsg,
    _isRootWin32,
    _isRootAll,
    _onPUT,
    _UserError,
    _getPackReg,
    _getCMD,
    _rename,
    _getPacker,
} from './index.js';

test('rest: formatMsg', (t) => {
    const result = _formatMsg('hello', 'world');
    
    t.equal(result, 'hello: ok("world")', 'should be equal');
    t.end();
});

test('rest: formatMsg: json', (t) => {
    const result = _formatMsg('hello', {
        name: 'world',
    });
    
    t.equal(result, 'hello: ok("{"name":"world"}")', 'should parse json');
    t.end();
});

test('rest: getWin32RootMsg', (t) => {
    const {message} = _getWin32RootMsg();
    
    t.equal(message, 'Could not copy from/to root on windows!', 'should return error');
    t.end();
});

test('rest: isRootWin32', (t) => {
    const result = _isRootWin32('/', '/');
    
    t.notOk(result, 'should equal');
    t.end();
});

test('rest: isRootAll', (t) => {
    const result = _isRootAll('/', ['/', '/h']);
    
    t.notOk(result, 'should equal');
    t.end();
});

test('rest: onPUT: no args', async (t) => {
    const [e] = await tryToCatch(_onPUT, {});
    
    t.equal(e.message, 'name should be a string!', 'should throw when no args');
    t.end();
});

test('rest: onPUT: no body', async (t) => {
    const [e] = await tryToCatch(_onPUT, {
        name: 'hello',
    });
    
    t.equal(e.message, 'body should be a string!', 'should throw when no body');
    t.end();
});

test('rest: onPUT: no callback', async (t) => {
    const [e] = await tryToCatch(_onPUT, {
        name: 'hello',
        body: 'world',
    });
    
    t.equal(e.message, 'callback should be a function!', 'should throw when no callback');
    t.end();
});

test('rest: UserError: message', (t) => {
    const result = _UserError('hello');
    
    t.equal(result.message, 'hello', 'should set message');
    t.end();
});

test('rest: UserError: code', (t) => {
    const result = _UserError('hello');
    
    t.equal(result.code, 'EUSER', 'should set code');
    t.end();
});

test('rest: getPackReg: zip', (t) => {
    const result = _getPackReg('zip');
    
    t.match('file.zip', result, 'should match .zip');
    t.end();
});

test('rest: getPackReg: tar', (t) => {
    const result = _getPackReg('tar');
    
    t.match('file.tar.gz', result, 'should match .tar.gz');
    t.end();
});

test('rest: getCMD: with slash', (t) => {
    const result = _getCMD('/move');
    
    t.equal(result, 'move', 'should strip leading slash');
    t.end();
});

test('rest: getCMD: no slash', (t) => {
    const result = _getCMD('move');
    
    t.equal(result, 'move', 'should return as is');
    t.end();
});

test('rest: rename: no from', (t) => {
    const callback = stub();
    
    _rename('/', null, 'to', null, callback);
    
    const msg = '"from" should be filled';
    
    t.calledWith(callback, [
        _UserError(msg),
    ], 'should return UserError');
    t.end();
});

test('rest: rename: no to', (t) => {
    const callback = stub();
    
    _rename('/', 'from', null, null, callback);
    
    const msg = '"to" should be filled';
    
    t.calledWith(callback, [
        _UserError(msg),
    ], 'should return UserError');
    t.end();
});

test('rest: rename: success: fs.promises.rename', async (t) => {
    const callback = stub();
    const fs = {
        promises: {
            rename: stub(
                stub().resolves(),
            ),
        },
    };
    
    await _rename('/cloudcmd-root', 'from', 'to', fs, callback);
    
    t.calledWith(fs.promises.rename, [
        '/cloudcmd-root/from',
        '/cloudcmd-root/to',
    ]);
    t.end();
});

test('rest: rename: success: callback', async (t) => {
    const callback = stub();
    const fs = {
        promises: {
            rename: stub(
                stub().resolves(),
            ),
        },
    };
    
    await _rename('/cloudcmd-root', 'from', 'to', fs, callback);
    
    const msg = _formatMsg('rename', {
        from: 'from',
        to: 'to',
    });
    
    t.calledWith(callback, [null, msg]);
    t.end();
});

test('rest: rename: error', async (t) => {
    const error = Error('x');
    const callback = stub();
    
    const fs = {
        promises: {
            rename: stub(
                stub().rejects(error),
            ),
        },
    };
    
    await _rename('/cloudcmd-root', 'from', 'to', fs, callback);
    
    const msg = _formatMsg('rename', {
        from: 'from',
        to: 'to',
    });
    
    t.calledWith(callback, [error, msg]);
    t.end();
});

test('rest: getPacker: extract', (t) => {
    const result = _getPacker('extract', 'zip');
    
    t.equal(typeof result, 'function', 'should return function');
    t.end();
});

test('rest: getPacker: pack zip', (t) => {
    const result = _getPacker('pack', 'zip');
    
    t.equal(typeof result, 'function', 'should return function');
    t.end();
});

test('rest: getPacker: pack tar', (t) => {
    const result = _getPacker('pack', 'tar');
    
    t.equal(typeof result, 'function', 'should return function');
    t.end();
});

test('rest: onPUT: move: should reject unsafe name "../outside/secret.txt"', async (t) => {
    const moveFiles = stub();
    const callback = stub();
    
    await _onPUT({
        name: '/move',
        body: JSON.stringify({
            from: '/source/nested',
            to: '/',
            names: ['../outside/secret.txt'],
        }),
        config: () => '/cloudcmd-root',
        moveFiles,
    }, callback);
    
    t.notCalled(moveFiles, 'should not move files');
    t.end();
});

test('rest: onPUT: move: should reject unsafe name ".."', async (t) => {
    const moveFiles = stub();
    const callback = stub();
    
    await _onPUT({
        name: '/move',
        body: JSON.stringify({
            from: '/source/nested',
            to: '/',
            names: ['..'],
        }),
        config: () => '/cloudcmd-root',
        moveFiles,
    }, callback);
    
    t.notCalled(moveFiles, 'should not move files');
    t.end();
});

test('rest: onPUT: move: should reject unsafe name "."', async (t) => {
    const moveFiles = stub();
    const callback = stub();
    
    await _onPUT({
        name: '/move',
        body: JSON.stringify({
            from: '/source/nested',
            to: '/',
            names: ['.'],
        }),
        config: () => '/cloudcmd-root',
        moveFiles,
    }, callback);
    
    t.notCalled(moveFiles, 'should not move files');
    t.end();
});

test('rest: onPUT: move: should reject unsafe name ""', async (t) => {
    const moveFiles = stub();
    const callback = stub();
    
    await _onPUT({
        name: '/move',
        body: JSON.stringify({
            from: '/source/nested',
            to: '/',
            names: [''],
        }),
        config: () => '/cloudcmd-root',
        moveFiles,
    }, callback);
    
    t.notCalled(moveFiles, 'should not move files');
    t.end();
});

test('rest: onPUT: move: should reject unsafe name "a/b"', async (t) => {
    const moveFiles = stub();
    const callback = stub();
    
    await _onPUT({
        name: '/move',
        body: JSON.stringify({
            from: '/source/nested',
            to: '/',
            names: ['a/b'],
        }),
        config: () => '/cloudcmd-root',
        moveFiles,
    }, callback);
    
    t.notCalled(moveFiles, 'should not move files');
    t.end();
});

test('rest: onPUT: move: should reject unsafe name "a\\\\b"', async (t) => {
    const moveFiles = stub();
    const callback = stub();
    
    await _onPUT({
        name: '/move',
        body: JSON.stringify({
            from: '/source/nested',
            to: '/',
            names: ['a\\b'],
        }),
        config: () => '/cloudcmd-root',
        moveFiles,
    }, callback);
    
    t.notCalled(moveFiles, 'should not move files');
    t.end();
});

test('rest: onPUT: move: should reject unsafe name "/etc/passwd"', async (t) => {
    const moveFiles = stub();
    const callback = stub();
    
    await _onPUT({
        name: '/move',
        body: JSON.stringify({
            from: '/source/nested',
            to: '/',
            names: ['/etc/passwd'],
        }),
        config: () => '/cloudcmd-root',
        moveFiles,
    }, callback);
    
    t.notCalled(moveFiles, 'should not move files');
    t.end();
});

test('rest: onPUT: move: should reject unsafe name "a\\u0000b"', async (t) => {
    const moveFiles = stub();
    const callback = stub();
    
    await _onPUT({
        name: '/move',
        body: JSON.stringify({
            from: '/source/nested',
            to: '/',
            names: ['a\0b'],
        }),
        config: () => '/cloudcmd-root',
        moveFiles,
    }, callback);
    
    t.notCalled(moveFiles, 'should not move files');
    t.end();
});

test('rest: onPUT: move: should reject non-array names', async (t) => {
    const moveFiles = stub();
    const callback = stub();
    
    await _onPUT({
        name: '/move',
        body: JSON.stringify({
            from: '/a',
            to: '/b',
            names: '../x',
        }),
        config: () => '/cloudcmd-root',
        moveFiles,
    }, callback);
    
    t.notCalled(moveFiles, 'should not move files');
    t.end();
});

test('rest: onPUT: move: should pass safe names', async (t) => {
    const emitter = {
        on: () => emitter,
    };
    
    const moveFiles = stub().returns(emitter);
    const callback = stub();
    
    await _onPUT({
        name: '/move',
        body: JSON.stringify({
            from: '/a',
            to: '/b',
            names: ['file.txt', '..hidden', 'my file'],
        }),
        config: () => '/cloudcmd-root',
        moveFiles,
    }, callback);
    
    t.ok(moveFiles.called, 'should move files');
    t.end();
});

test('rest: onPUT: copy: should reject unsafe name', async (t) => {
    const callback = stub();
    
    await _onPUT({
        name: '/copy',
        body: JSON.stringify({
            from: '/a',
            to: '/b',
            names: ['../x'],
        }),
        config: () => '/cloudcmd-root',
    }, callback);
    
    const [error] = callback.args[0];
    
    t.ok(error, 'should call callback with error');
    t.end();
});

const {request} = serveOnce(cloudcmd, {
    config: {
        auth: false,
    },
    configManager: cloudcmd.createConfigManager(),
});

test('rest: onPUT: pack: should reject unsafe name', async (t) => {
    const callback = stub();
    
    await _onPUT({
        name: '/pack',
        body: JSON.stringify({
            from: '/a',
            to: '/a.zip',
            names: ['../../outside/secret.txt'],
        }),
        config: () => '/cloudcmd-root',
    }, callback);
    
    const [error] = callback.args[0];
    
    t.ok(error, 'should call callback with error');
    t.end();
});

test('rest: onPUT: pack: should reject non-array names', async (t) => {
    const callback = stub();
    
    await _onPUT({
        name: '/pack',
        body: JSON.stringify({
            from: '/a',
            to: '/a.zip',
            names: '../../outside/secret.txt',
        }),
        config: () => '/cloudcmd-root',
    }, callback);
    
    const [error] = callback.args[0];
    
    t.ok(error, 'should call callback with error');
    t.end();
});

test('cloudcmd: rest: put: too large', async (t) => {
    const body = JSON.stringify({
        names: [
            'a'.repeat(1024 ** 2 + 1),
        ],
    });
    
    const {body: result} = await request.put('/api/v1/copy', {
        body,
    });
    
    t.equal(result, 'stream is larger than 1048576 bytes!');
    t.end();
});

const put = (name, body, overrides = {}) => {
    const {
        root = '/',
        packer = 'tar',
    } = overrides;
    
    return new Promise((resolve) => {
        const values = {
            root,
            packer,
        };
        
        const config = (key) => values[key];
        
        _onPUT({
            name,
            config,
            body: JSON.stringify(body),
        }, (error, data) => {
            resolve({
                error,
                data,
            });
        });
    });
};

const createDir = async () => {
    const dir = await mkdtemp(join(tmpdir(), 'cloudcmd-rest-'));
    await writeFile(join(dir, 'hello.txt'), 'hello');
    await mkdir(join(dir, 'to'));
    
    return dir;
};

test('rest: onPUT: /move: "from" should be filled', async (t) => {
    const {error} = await put('/move', {
        to: '/',
    });
    
    t.equal(error.message, '"from" should be filled');
    t.end();
});

test('rest: onPUT: /move: "to" should be filled', async (t) => {
    const {error} = await put('/move', {
        from: '/',
    });
    
    t.equal(error.message, '"to" should be filled');
    t.end();
});

test('rest: onPUT: /rename: "from" should be filled', async (t) => {
    const {error} = await put('/rename', {
        to: '/',
    });
    
    t.equal(error.message, '"from" should be filled');
    t.end();
});

test('rest: onPUT: /rename: "to" should be filled', async (t) => {
    const {error} = await put('/rename', {
        from: '/',
    });
    
    t.equal(error.message, '"to" should be filled');
    t.end();
});

test('rest: onPUT: /copy: no from', async (t) => {
    const {error} = await put('/copy', {});
    
    t.equal(error, '{}');
    t.end();
});

test('rest: onPUT: /pack: no from', async (t) => {
    const {error} = await put('/pack', {});
    
    t.equal(error, '{}');
    t.end();
});

test('rest: onPUT: /extract: no from', async (t) => {
    const {error} = await put('/extract', {});
    
    t.equal(error, '{}');
    t.end();
});

test('rest: onPUT: /move: beyond root: /../.. -> /', async (t) => {
    const {error} = await put('/move', {
        from: '/../..',
        to: '/',
        names: [],
    }, {
        root: '/tmp/cloudcmd-root',
    });
    
    t.match(error.message, 'beyond root');
    t.end();
});

test('rest: onPUT: /move: beyond root: / -> /../..', async (t) => {
    const {error} = await put('/move', {
        from: '/',
        to: '/../..',
        names: [],
    }, {
        root: '/tmp/cloudcmd-root',
    });
    
    t.match(error.message, 'beyond root');
    t.end();
});

test('rest: onPUT: /copy: beyond root: /../.. -> /', async (t) => {
    const {error} = await put('/copy', {
        from: '/../..',
        to: '/',
        names: [],
    }, {
        root: '/tmp/cloudcmd-root',
    });
    
    t.match(error.message, 'beyond root');
    t.end();
});

test('rest: onPUT: /copy: beyond root: / -> /../..', async (t) => {
    const {error} = await put('/copy', {
        from: '/',
        to: '/../..',
        names: [],
    }, {
        root: '/tmp/cloudcmd-root',
    });
    
    t.match(error.message, 'beyond root');
    t.end();
});

test('rest: onPUT: /rename: beyond root: /../.. -> /a', async (t) => {
    const {error} = await put('/rename', {
        from: '/../..',
        to: '/a',
    }, {
        root: '/tmp/cloudcmd-root',
    });
    
    t.match(error.message, 'beyond root');
    t.end();
});

test('rest: onPUT: /rename: beyond root: /a -> /../..', async (t) => {
    const {error} = await put('/rename', {
        from: '/a',
        to: '/../..',
    }, {
        root: '/tmp/cloudcmd-root',
    });
    
    t.match(error.message, 'beyond root');
    t.end();
});

test('rest: onPUT: /pack: beyond root: /../.. -> /a', async (t) => {
    const {error} = await put('/pack', {
        from: '/../..',
        to: '/a',
    }, {
        root: '/tmp/cloudcmd-root',
    });
    
    t.match(error.message, 'beyond root');
    t.end();
});

test('rest: onPUT: /pack: beyond root: /a -> /../..', async (t) => {
    const {error} = await put('/pack', {
        from: '/a',
        to: '/../..',
    }, {
        root: '/tmp/cloudcmd-root',
    });
    
    t.match(error.message, 'beyond root');
    t.end();
});

test('rest: onPUT: /extract: beyond root: /../.. -> undefined', async (t) => {
    const {error} = await put('/extract', {
        from: '/../..',
    }, {
        root: '/tmp/cloudcmd-root',
    });
    
    t.match(error.message, 'beyond root');
    t.end();
});

test('rest: onPUT: /extract: beyond root: /a -> /../..', async (t) => {
    const {error} = await put('/extract', {
        from: '/a',
        to: '/../..',
    }, {
        root: '/tmp/cloudcmd-root',
    });
    
    t.match(error.message, 'beyond root');
    t.end();
});

test('rest: onPUT: unknown command', async (t) => {
    const {error} = await put('/hello', {});
    
    t.notOk(error);
    t.end();
});

test('rest: onPUT: copy', async (t) => {
    const dir = await createDir();
    
    await put('/copy', {
        from: dir,
        to: join(dir, 'to'),
        names: ['hello.txt'],
    });
    
    const result = await readFile(join(dir, 'to', 'hello.txt'), 'utf8');
    
    await rm(dir, {
        recursive: true,
    });
    
    t.equal(result, 'hello');
    t.end();
});

test('rest: onPUT: pack and extract: zip', async (t) => {
    const dir = await createDir();
    const to = join(dir, 'hello.zip');
    const out = join(dir, 'to');
    
    await put('/pack', {
        from: dir,
        to,
        names: ['hello.txt'],
    }, {
        packer: 'zip',
    });
    
    await put('/extract', {
        from: to,
        to: out,
    }, {
        packer: 'zip',
    });
    
    const result = await readFile(join(out, 'hello.txt'), 'utf8');
    
    await rm(dir, {
        recursive: true,
    });
    
    t.equal(result, 'hello');
    t.end();
});

test('rest: onPUT: pack and extract: tar', async (t) => {
    const dir = await createDir();
    const to = join(dir, 'hello.tar.gz');
    const out = join(dir, 'to');
    
    await put('/pack', {
        from: dir,
        to,
        names: ['hello.txt'],
    }, {
        packer: 'tar',
    });
    
    await put('/extract', {
        from: to,
        to: out,
    }, {
        packer: 'tar',
    });
    
    const result = await readFile(join(out, 'hello.txt'), 'utf8');
    
    await rm(dir, {
        recursive: true,
    });
    
    t.equal(result, 'hello');
    t.end();
});

test('cloudcmd: rest: get: info', async (t) => {
    const {status} = await request.get('/api/v1');
    
    t.equal(status, 200);
    t.end();
});

test('cloudcmd: rest: get: not found', async (t) => {
    const {status} = await request.get('/api/v1/hello');
    
    t.equal(status, 404);
    t.end();
});

test('cloudcmd: rest: get: markdown', async (t) => {
    const {body} = await request.get('/api/v1/markdown/HELP.md', {
        options: {
            config: {
                root: new URL('../..', import.meta.url).pathname,
            },
        },
    });
    
    t.match(body, '<h1');
    t.end();
});

test('cloudcmd: rest: get: pack: zip', async (t) => {
    const dir = await createDir();
    const {status} = await request.get(`/api/v1/pack${join(dir, 'hello.txt.zip')}`, {
        options: {
            config: {
                packer: 'zip',
                root: '/',
            },
        },
    });
    
    await rm(dir, {
        recursive: true,
    });
    
    t.equal(status, 200);
    t.end();
});

test('cloudcmd: rest: get: pack: tar', async (t) => {
    const dir = await createDir();
    const {status} = await request.get(`/api/v1/pack${join(dir, 'hello.txt.tar.gz')}`, {
        options: {
            config: {
                packer: 'tar',
                root: '/',
            },
        },
    });
    
    await rm(dir, {
        recursive: true,
    });
    
    t.equal(status, 200);
    t.end();
});

test('cloudcmd: rest: get: pack: beyond root', async (t) => {
    const {body} = await request.get('/api/v1/pack/..%2F..%2Fetc', {
        options: {
            config: {
                root: '/tmp',
            },
        },
    });
    
    t.match(body, 'beyond root');
    t.end();
});

test('rest: onPUT: extract names: ""', async (t) => {
    const {error} = await put('/copy', {
        from: '/a',
        to: '/b',
        names: [''],
    });
    
    t.match(error.message, 'without path separators');
    t.end();
});

test('rest: onPUT: extract names: "."', async (t) => {
    const {error} = await put('/copy', {
        from: '/a',
        to: '/b',
        names: ['.'],
    });
    
    t.match(error.message, 'without path separators');
    t.end();
});

test('rest: onPUT: extract names: ".."', async (t) => {
    const {error} = await put('/copy', {
        from: '/a',
        to: '/b',
        names: ['..'],
    });
    
    t.match(error.message, 'without path separators');
    t.end();
});

test('rest: onPUT: extract names: "a/b"', async (t) => {
    const {error} = await put('/copy', {
        from: '/a',
        to: '/b',
        names: ['a/b'],
    });
    
    t.match(error.message, 'without path separators');
    t.end();
});

test('rest: onPUT: pack: without names', async (t) => {
    const dir = await createDir();
    const to = join(dir, 'hello.tar.gz');
    
    await put('/pack', {
        from: join(dir, 'hello.txt'),
        to,
    });
    
    const [error] = await tryToCatch(readFile, to);
    
    await rm(dir, {
        recursive: true,
    });
    
    t.notOk(error);
    t.end();
});

test('rest: onPUT: extract: without to', async (t) => {
    const dir = await createDir();
    const to = join(dir, 'to.tar.gz');
    
    await put('/pack', {
        from: join(dir, 'hello.txt'),
        to,
    });
    await rm(join(dir, 'to'), {
        recursive: true,
    });
    await put('/extract', {
        from: to,
    });
    
    const result = await readFile(join(dir, 'to', 'hello.txt'), 'utf8');
    
    await rm(dir, {
        recursive: true,
    });
    
    t.equal(result, 'hello');
    t.end();
});

test('cloudcmd: rest: put: rename', async (t) => {
    const dir = await createDir();
    const {status} = await request.put('/api/v1/rename', {
        body: {
            from: join(dir, 'hello.txt'),
            to: join(dir, 'world.txt'),
        },
        options: {
            config: {
                root: '/',
            },
        },
    });
    
    await rm(dir, {
        recursive: true,
    });
    
    t.equal(status, 200);
    t.end();
});

test('cloudcmd: rest: copy: error: responds once', async (t) => {
    const {request} = serveOnce(cloudcmd, {
        config: {
            auth: false,
            packer: 'zip',
            root: new URL('../../test', import.meta.url).pathname,
        },
    });
    
    const {status} = await request.put('/api/v1/copy', {
        body: {
            from: '/fixture',
            to: '/fixture',
            names: ['not-found', 'not-found-too'],
        },
    });
    
    await setTimeout(100);
    
    t.equal(status, 404);
    t.end();
});

test('cloudcmd: rest: move: error: responds once', async (t) => {
    const {request} = serveOnce(cloudcmd, {
        config: {
            auth: false,
            packer: 'zip',
            root: new URL('../../test', import.meta.url).pathname,
        },
    });
    
    const {status} = await request.put('/api/v1/move', {
        body: {
            from: '/fixture',
            to: '/fixture/a.txt',
            names: ['not-found', 'not-found-too'],
        },
    });
    
    await setTimeout(100);
    
    t.equal(status, 404);
    t.end();
});

test('cloudcmd: rest: pack: error: responds once', async (t) => {
    const {request} = serveOnce(cloudcmd, {
        config: {
            auth: false,
            packer: 'zip',
            root: new URL('../../test', import.meta.url).pathname,
        },
    });
    
    const {status} = await request.put('/api/v1/pack', {
        body: {
            from: '/fixture',
            to: '/fixture/not-found/a.zip',
            names: ['not-found'],
        },
    });
    
    await setTimeout(100);
    
    t.equal(status, 404);
    t.end();
});
