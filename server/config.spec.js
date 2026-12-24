import {createRequire} from 'node:module';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {
    mkdtemp,
    readFile,
    rm,
    writeFile,
} from 'node:fs/promises';
import {test, stub} from 'supertape';
import {apiURL} from '#common/cloudfunc';
import {
    createConfig,
    _cryptoPass,
    _connectionHandler,
} from './config.js';
import {connect} from '../test/before.js';

const require = createRequire(import.meta.url);
const fixture = require('./config.fixture.json');

const config = createConfig();

test('config: manage', (t) => {
    t.equal(undefined, config(), 'should return "undefined"');
    t.end();
});

test('config: manage: get', async (t) => {
    const editor = 'deepword';
    const configManager = createConfig();
    
    const {done} = await connect({
        config: {
            editor,
        },
        configManager,
    });
    
    done();
    
    t.equal(configManager('editor'), editor, 'should get config');
    t.end();
});

test('config: manage: get: config', async (t) => {
    const editor = 'deepword';
    const conf = {
        editor,
    };
    
    const {done} = await connect({
        config: conf,
    });
    
    config('editor', 'dword');
    done();
    
    t.equal('dword', config('editor'), 'should set config');
    t.end();
});

test('config: manage: get: *', (t) => {
    const data = config('*');
    const keys = Object.keys(data);
    
    t.ok(keys.length > 1, 'should return config data');
    t.end();
});

test('config: cryptoPass: no password', (t) => {
    const json = {
        hello: 'world',
    };
    
    const config = createConfig();
    const result = _cryptoPass(config, json);
    
    t.deepEqual(result, [config, json], 'should not change json');
    t.end();
});

test('config: cryptoPass', (t) => {
    const json = {
        password: 'hello',
    };
    
    const {password} = fixture;
    
    const expected = {
        password,
    };
    
    const config = createConfig();
    const result = _cryptoPass(config, json);
    
    t.deepEqual(result, [config, expected], 'should crypt password');
    t.end();
});

test('config: middle: no', (t) => {
    const {middle} = config;
    const next = stub();
    const res = null;
    const url = `${apiURL}/config`;
    const method = 'POST';
    
    const req = {
        url,
        method,
    };
    
    middle(req, res, next);
    
    t.calledWithNoArgs(next, 'should call next');
    t.end();
});

const getMessageListener = (manage) => {
    const listeners = {};
    const socket = {
        emit: stub(),
        send: stub(),
        on: (name, fn) => {
            listeners[name] = fn;
        },
    };
    
    _connectionHandler(manage, socket);
    
    return {
        socket,
        message: listeners.message,
    };
};

const emitMessage = (payload) => {
    const manage = createConfig();
    const {socket, message} = getMessageListener(manage);
    
    message(payload);
    
    return socket;
};

const wrongType = [
    'err',
    'Error: Wrong data type!',
];

test('config: connection: message: null', (t) => {
    const socket = emitMessage(null);
    
    t.calledWith(socket.emit, wrongType, 'should emit error');
    t.end();
});

test('config: connection: message: array', (t) => {
    const socket = emitMessage([]);
    
    t.calledWith(socket.emit, wrongType, 'should emit error');
    t.end();
});

test('config: connection: message: string', (t) => {
    const socket = emitMessage('hello');
    
    t.calledWith(socket.emit, wrongType, 'should emit error');
    t.end();
});

test('config: connection: message: number', (t) => {
    const socket = emitMessage(5);
    
    t.calledWith(socket.emit, wrongType, 'should emit error');
    t.end();
});

test('config: connection: message: boolean', (t) => {
    const socket = emitMessage(true);
    
    t.calledWith(socket.emit, wrongType, 'should emit error');
    t.end();
});

test('config: patch: too large', async (t) => {
    const {port, done} = await connect({
        configManager: createConfig(),
    });
    
    const body = JSON.stringify({
        name: 'a'.repeat(1024 ** 2 + 1),
    });
    
    const response = await fetch(`http://127.0.0.1:${port}/api/v1/config`, {
        method: 'PATCH',
        body,
    });
    
    const result = await response.text();
    
    await done();
    
    t.equal(result, 'stream is larger than 1048576 bytes!');
    t.end();
});

const createConfigFile = async (data) => {
    const dir = await mkdtemp(join(tmpdir(), 'cloudcmd-config-'));
    const configPath = join(dir, 'config.json');
    
    await writeFile(configPath, data);
    
    return {
        dir,
        configPath,
    };
};

test('config: read and write file', async (t) => {
    const {dir, configPath} = await createConfigFile('{"editor": "deepword"}');
    const manage = createConfig({
        configPath,
    });
    
    manage('editor', 'dword');
    await manage.write();
    
    const data = await readFile(configPath, 'utf8');
    await rm(dir, {
        recursive: true,
    });
    
    const {editor} = JSON.parse(data);
    
    t.equal(editor, 'dword');
    t.end();
});

test('config: subscribe', (t) => {
    const manage = createConfig();
    const fn = stub();
    
    manage.subscribe(fn);
    manage('editor', 'dword');
    
    t.calledWith(fn, ['editor', 'dword']);
    t.end();
});

test('config: unsubscribe', (t) => {
    const manage = createConfig();
    const fn = stub();
    
    manage.subscribe(fn);
    manage.unsubscribe(fn);
    manage('editor', 'dword');
    
    t.notCalled(fn);
    t.end();
});

test('config: listen: no config dialog', (t) => {
    const manage = createConfig();
    const socket = {
        of: stub(),
    };
    
    manage('configDialog', false);
    manage.listen(socket);
    
    t.notCalled(socket.of);
    t.end();
});

const connectSocket = (manage, auth) => {
    const listeners = {};
    const socket = {
        emit: stub(),
        on: (name, fn) => {
            listeners[name] = fn;
        },
    };
    
    const io = {
        of: () => ({
            on: (name, fn) => fn(socket),
        }),
    };
    
    manage.listen(io, auth);
    
    return {
        socket,
        listeners,
    };
};

test('config: listen: no auth: sends config', (t) => {
    const manage = createConfig();
    manage('auth', false);
    
    const {socket} = connectSocket(manage);
    
    t.calledWith(socket.emit, ['config', manage('*')]);
    t.end();
});

test('config: listen: auth: reject', (t) => {
    const manage = createConfig();
    manage('auth', true);
    
    const auth = (accept, reject) => reject;
    const {socket, listeners} = connectSocket(manage, auth);
    
    listeners.auth();
    
    t.calledWith(socket.emit, ['reject']);
    t.end();
});

test('config: connection: message: write error', async (t) => {
    const manage = createConfig();
    
    manage.write = stub().returns(Promise.reject(Error('no space')));
    
    const {socket, message} = getMessageListener(manage);
    
    message({
        editor: 'dword',
    });
    
    await new Promise(setImmediate);
    
    t.calledWith(socket.emit, ['err', 'no space']);
    t.end();
});

test('config: connection: message: success', async (t) => {
    const manage = createConfig();
    const {socket, message} = getMessageListener(manage);
    
    const json = {
        editor: 'dword',
    };
    
    message(json);
    await new Promise(setImmediate);
    
    t.calledWith(socket.send, [json]);
    t.end();
});

test('config: middle: patch: disabled', async (t) => {
    const manage = createConfig();
    manage('configDialog', false);
    
    const send = stub();
    const status = stub().returns({
        send,
    });
    
    await manage.middle({
        url: `${apiURL}/config`,
        method: 'PATCH',
    }, {
        status,
    }, stub());
    
    t.calledWith(send, ['Config is disabled']);
    t.end();
});

test('config: patch: success', async (t) => {
    const manage = createConfig();
    const {port, done} = await connect({
        configManager: manage,
    });
    
    const response = await fetch(`http://127.0.0.1:${port}/api/v1/config`, {
        method: 'PATCH',
        body: JSON.stringify({
            editor: 'dword',
        }),
    });
    
    const result = await response.text();
    
    await done();
    
    t.equal(result, 'config: ok("editor")');
    t.end();
});

test('config: middle: get', async (t) => {
    const {port, done} = await connect({
        configManager: createConfig(),
    });
    
    const response = await fetch(`http://127.0.0.1:${port}/api/v1/config`);
    const {auth} = await response.json();
    
    await done();
    const result = typeof auth;
    const expected = 'boolean';
    
    t.equal(result, expected);
    t.end();
});
