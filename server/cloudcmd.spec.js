import path, {dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import net from 'node:net';
import {serveOnce} from 'serve-once';
import {test, stub} from 'supertape';
import cloudcmd, {
    _isDev,
    _replaceDist,
    createConfigManager,
    _getPrefix,
    _initAuth,
    _getIndexPath,
} from '#server/cloudcmd';
import {connect} from '../test/before.js';

const noop = () => {};

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const {request} = serveOnce(cloudcmd, {
    config: {
        auth: false,
        dropbox: false,
    },
});

test('cloudcmd: defaults: config', (t) => {
    const configManager = createConfigManager();
    
    configManager('configDialog', false);
    
    cloudcmd({
        configManager,
    });
    
    t.notOk(configManager('configDialog'), 'should not override config with defaults');
    t.end();
});

test('cloudcmd: defaults: console', (t) => {
    const configManager = createConfigManager();
    configManager('console', false);
    
    cloudcmd({
        configManager,
    });
    
    t.notOk(configManager('console'), 'should not override config with defaults');
    t.end();
});

test('cloudcmd: getPrefix', (t) => {
    const value = 'hello';
    const result = _getPrefix(value);
    
    t.equal(result, value);
    t.end();
});

test('cloudcmd: getPrefix: function', (t) => {
    const value = 'hello';
    const fn = () => value;
    const result = _getPrefix(fn);
    
    t.equal(result, value);
    t.end();
});

test('cloudcmd: getPrefix: function: empty', (t) => {
    const value = null;
    const fn = () => value;
    const result = _getPrefix(fn);
    
    t.equal(result, '');
    t.end();
});

test('cloudcmd: replaceDist', (t) => {
    const currentIsDev = _isDev();
    
    _isDev(true);
    const url = '/dist/hello';
    const result = _replaceDist(url);
    const expected = '/dist-dev/hello';
    
    _isDev(currentIsDev);
    
    t.equal(result, expected);
    t.end();
});

test('cloudcmd: replaceDist: !isDev', (t) => {
    const url = '/dist/hello';
    
    const currentIsDev = _isDev();
    _isDev(false);
    const result = _replaceDist(url);
    
    _isDev(currentIsDev);
    
    t.equal(result, url);
    t.end();
});

test('cloudcmd: auth: reject', (t) => {
    const accept = stub();
    const reject = stub();
    
    const config = createConfigManager();
    
    const username = 'root';
    const password = 'toor';
    
    config('auth', true);
    config('username', username);
    config('password', password);
    
    _initAuth(config, accept, reject, username, 'abc');
    
    t.ok(reject.called, 'should reject');
    t.end();
});

test('cloudcmd: auth: accept', (t) => {
    const accept = stub();
    const reject = stub();
    
    const username = 'root';
    const password = 'toor';
    const auth = true;
    
    const config = createConfigManager();
    config('username', username);
    config('password', password);
    config('auth', auth);
    
    _initAuth(config, accept, reject, username, password);
    
    t.ok(accept.called, 'should accept');
    t.end();
});

test('cloudcmd: auth: accept: no auth', (t) => {
    const accept = stub();
    const reject = stub();
    
    const auth = false;
    const username = 'root';
    const password = 'toor';
    
    const config = createConfigManager();
    config('username', username);
    config('password', password);
    config('auth', auth);
    
    _initAuth(config, accept, reject, username, password);
    
    t.ok(accept.called, 'should accept');
    t.end();
});

test('cloudcmd: getIndexPath', (t) => {
    const result = _getIndexPath();
    const expected = path.join(__dirname, '..', 'tmpl', 'index.hbs');
    
    t.equal(result, expected);
    t.end();
});

test('cloudcmd: sw', async (t) => {
    const {status} = await request.get('/sw.mjs');
    
    t.equal(status, 200, 'should return sw');
    t.end();
});

test('cloudcmd: no params', (t) => {
    const middle = cloudcmd();
    
    t.ok(Array.isArray(middle), 'should return middleware list when no params passed');
    t.end();
});

test('cloudcmd: listen: terminal', async (t) => {
    const {done} = await connect({
        config: {
            terminal: true,
        },
    });
    
    await done();
    
    t.pass('should listen with terminal enabled');
    t.end();
});

test('cloudcmd: middle: dropbox', async (t) => {
    const {port, done} = await connect({
        config: {
            dropbox: true,
            dropboxToken: 'hello',
        },
    });
    
    const response = await fetch(`http://localhost:${port}/api/v1/dropbox/nonexistent`);
    
    await done();
    
    t.ok(response.status, 'should mount dropbox route');
    t.end();
});

test('cloudcmd: logout', async (t) => {
    const {status} = await request.get('/logout');
    
    t.equal(status, 401, 'should return 401 for /logout');
    t.end();
});

test('cloudcmd: modules', (t) => {
    const middle = cloudcmd({
        modules: {
            hello: noop,
        },
    });
    
    t.ok(Array.isArray(middle), 'should return middleware list with modules');
    t.end();
});

test('cloudcmd: setUrl: cloudcmd.js', async (t) => {
    const {status} = await request.get('/cloudcmd.js');
    
    t.equal(status, 200, 'should serve cloudcmd.js');
    t.end();
});

test('cloudcmd: prefix: serve cloudcmd.js', async (t) => {
    const {request} = serveOnce(cloudcmd, {
        config: {
            auth: false,
            prefix: '/cmd',
        },
    });
    
    const {status} = await request.get('/cmd/cloudcmd.js');
    
    t.equal(status, 200, 'should serve cloudcmd.js under prefix');
    t.end();
});

test('cloudcmd: prefix: serve edward.js', async (t) => {
    const {request} = serveOnce(cloudcmd, {
        config: {
            auth: false,
            prefix: '/cmd',
            editor: 'edward',
        },
    });
    
    const {status} = await request.get('/cmd/edward/edward.js');
    
    t.equal(status, 200, 'should serve edward.js under prefix');
    t.end();
});

const {request: requestAuth} = serveOnce(cloudcmd, {
    config: {
        auth: true,
        username: 'root',
        password: 'secret',
        dropbox: false,
        console: true,
        terminal: false,
    },
});

test('cloudcmd: auth: should require authentication before editor and console routes', async (t) => {
    const urls = [
        '/edward/edward.js',
        '/edward/edit.json',
        '/dword/dword.js',
        '/deepword/deepword.js',
        '/console/console.js',
        '/fileop/fileop.js',
    ];
    
    const statuses = [];
    
    for (const url of urls) {
        const {status} = await requestAuth.get(url);
        statuses.push([url, status]);
    }
    
    const expected = [];
    
    for (const url of urls) {
        expected.push([url, 401]);
    }
    
    t.deepEqual(statuses, expected);
    t.end();
});

test('cloudcmd: auth: edward: fs api: should require authentication', async (t) => {
    const {status: read} = await requestAuth.get('/edward/api/v1/fs/package.json');
    const {status: list} = await requestAuth.get('/edward/api/v1/fs/');
    const {status: write} = await requestAuth.put('/edward/api/v1/fs/pwned.txt', 'HACKED');
    const result = [read, list, write];
    const expected = [401, 401, 401];
    
    t.deepEqual(result, expected);
    t.end();
});

test('cloudcmd: auth: dword: fs api: should require authentication', async (t) => {
    const {status: read} = await requestAuth.get('/dword/api/v1/fs/package.json');
    const {status: list} = await requestAuth.get('/dword/api/v1/fs/');
    const {status: write} = await requestAuth.put('/dword/api/v1/fs/pwned.txt', 'HACKED');
    const result = [read, list, write];
    const expected = [401, 401, 401];
    
    t.deepEqual(result, expected);
    t.end();
});

test('cloudcmd: auth: qword: fs api: should require authentication', async (t) => {
    const {status: read} = await requestAuth.get('/qword/api/v1/fs/package.json');
    const {status: list} = await requestAuth.get('/qword/api/v1/fs/');
    const {status: write} = await requestAuth.put('/qword/api/v1/fs/pwned.txt', 'HACKED');
    const result = [read, list, write];
    const expected = [401, 401, 401];
    
    t.deepEqual(result, expected);
    t.end();
});

test('cloudcmd: auth: deepword: fs api: should require authentication', async (t) => {
    const {status: read} = await requestAuth.get('/deepword/api/v1/fs/package.json');
    const {status: list} = await requestAuth.get('/deepword/api/v1/fs/');
    const {status: write} = await requestAuth.put('/deepword/api/v1/fs/pwned.txt', 'HACKED');
    const result = [read, list, write];
    const expected = [401, 401, 401];
    
    t.deepEqual(result, expected);
    t.end();
});

function rawRequest(port, path) {
    return new Promise((resolve, reject) => {
        const socket = net.connect(port, '127.0.0.1', () => {
            socket.write(`GET ${path} HTTP/1.1\r\nHost: localhost\r\nConnection: close\r\n\r\n`);
        });
        
        let data = '';
        
        socket.on('data', (chunk) => {
            data += chunk;
        });
        
        socket.on('error', reject);
        
        socket.on('end', () => {
            const [statusLine, ...rest] = data.split('\r\n\r\n');
            const [, status] = /HTTP\/1\.1 (\d+)/.exec(statusLine) || [];
            
            resolve({
                status: Number(status),
                body: rest.join('\r\n\r\n'),
            });
        });
    });
}

test('cloudcmd: auth: public bypass: should not leak config.json via traversal', async (t) => {
    const {port, done} = await connect({
        config: {
            auth: true,
            username: 'root',
            password: 'secret',
            dropbox: false,
        },
    });
    
    const {status} = await rawRequest(port, '/public/../json/config.json');
    
    await done();
    
    t.equal(status, 401, 'should require authentication');
    t.end();
});

test('cloudcmd: auth: public bypass: should not leak config.json via encoded traversal', async (t) => {
    const {port, done} = await connect({
        config: {
            auth: true,
            username: 'root',
            password: 'secret',
            dropbox: false,
        },
    });
    
    const {status} = await rawRequest(port, '/public/%2e%2e/json/config.json');
    
    await done();
    
    t.equal(status, 401, 'should require authentication');
    t.end();
});
