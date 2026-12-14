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
    
    await _rename('/root', 'from', 'to', fs, callback);
    
    t.calledWith(fs.promises.rename, ['/root/from', '/root/to']);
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
    
    await _rename('/root', 'from', 'to', fs, callback);
    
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
    
    await _rename('/root', 'from', 'to', fs, callback);
    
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

const unsafeNames = [
    '../outside/secret.txt',
    '..',
    '.',
    '',
    'a/b',
    'a\\b',
    '/etc/passwd',
    'a\0b',
];

for (const unsafe of unsafeNames) {
    test(`rest: onPUT: move: should reject unsafe name ${JSON.stringify(unsafe)}`, async (t) => {
        const moveFiles = stub();
        const callback = stub();
        
        await _onPUT({
            name: '/move',
            body: JSON.stringify({
                from: '/source/nested',
                to: '/',
                names: [unsafe],
            }),
            config: () => '/root',
            moveFiles,
        }, callback);
        
        t.notCalled(moveFiles, 'should not move files');
        t.end();
    });
}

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
        config: () => '/root',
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
        config: () => '/root',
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
        config: () => '/root',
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
        config: () => '/root',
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
        config: () => '/root',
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
