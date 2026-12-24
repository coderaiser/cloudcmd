import {join} from 'node:path';
import {readFileSync} from 'node:fs';
import {test, stub} from 'supertape';
import {tryCatch} from 'try-catch';
import {serveOnce} from 'serve-once';
import {putout} from 'putout';
import {userMenu, _resolveCwd} from './user-menu.js';

const __dirname = import.meta.dirname;

const {request} = serveOnce(userMenu);
const userMenuPath = join(__dirname, '..', '.cloudcmd.menu.js');

const fixtureDir = new URL('fixture-user-menu', import.meta.url).pathname;
const fixtureMoveName = join(fixtureDir, 'io-mv.js');
const fixtureMoveFixName = join(fixtureDir, 'io-mv-fix.js');
const fixtureCopyName = join(fixtureDir, 'io-cp.js');
const fixtureCopyFixName = join(fixtureDir, 'io-cp-fix.js');

const fixtureMove = readFileSync(fixtureMoveName, 'utf8');
const fixtureMoveFix = readFileSync(fixtureMoveFixName, 'utf8');
const fixtureCopy = readFileSync(fixtureCopyName, 'utf8');
const fixtureCopyFix = readFileSync(fixtureCopyFixName, 'utf8');

test('cloudcmd: user menu', async (t) => {
    const config = stub().returns('');
    const userMenuFile = getUserMenuFile();
    
    const options = {
        config,
        menuName: '.cloudcmd.menu.js',
    };
    
    const {body} = await request.get(`/api/v1/user-menu?dir=${__dirname}`, {
        options,
    });
    
    t.equal(userMenuFile, body);
    t.end();
});

test('cloudcmd: user menu: io.mv', async (t) => {
    const config = stub().returns('');
    const readFile = stub().returns(fixtureMove);
    
    const options = {
        menuName: '.cloudcmd.menu.js',
        readFile,
        config,
    };
    
    const {request} = serveOnce(userMenu);
    
    const {body} = await request.get(`/api/v1/user-menu?dir=${__dirname}`, {
        options,
    });
    
    t.equal(body, fixtureMoveFix);
    t.end();
});

test('cloudcmd: user menu: _resolveCwd: rejects traversal beyond root', (t) => {
    const [e] = tryCatch(_resolveCwd, '/../../../../../../etc', '/home/user/root');
    
    t.match(e.message, 'beyond root', 'should reject the escape');
    t.end();
});

test('cloudcmd: user menu: _resolveCwd: unconfined root passes dir through', (t) => {
    const result = _resolveCwd('/tmp/some/dir', '');
    
    t.equal(result, '/tmp/some/dir', 'should not jail when root is empty');
    t.end();
});

test('cloudcmd: user menu: traversal beyond root falls back to default menu', async (t) => {
    const config = stub().returns(__dirname);
    const userMenuFile = getUserMenuFile();
    
    const options = {
        menuName: '.cloudcmd.menu.js',
        config,
    };
    
    const {request} = serveOnce(userMenu);
    
    // the project root (one level up from __dirname) really does contain a
    // .cloudcmd.menu.js, so an unjailed `join(root, dir)` would have climbed
    // straight to it instead of staying confined to the configured root
    const {body} = await request.get(`/api/v1/user-menu?dir=/../../../../../../..`, {
        options,
    });
    
    t.notEqual(body, userMenuFile, 'should not read the project menu outside the configured root');
    t.end();
});

test('cloudcmd: user menu: default menu', async (t) => {
    const config = stub().returns('');
    const options = {
        menuName: '111.cloudcmd.menu.js',
        config,
    };
    
    const {request} = serveOnce(userMenu);
    
    const {body} = await request.get(`/api/v1/user-menu?dir=abcd`, {
        options,
    });
    
    t.match(body, 'module.exports');
    t.end();
});

test('cloudcmd: user menu: io.cp', async (t) => {
    const config = stub().returns('');
    const readFile = stub().returns(fixtureCopy);
    
    const options = {
        menuName: '.cloudcmd.menu.js',
        readFile,
        config,
    };
    
    const {request} = serveOnce(userMenu);
    
    const {body} = await request.get(`/api/v1/user-menu?dir=${__dirname}`, {
        options,
    });
    
    t.equal(body, fixtureCopyFix);
    t.end();
});

test('cloudcmd: user menu: broken file', async (t) => {
    const readFile = stub().returns('sdfsdf /; s');
    const options = {
        menuName: '.cloudcmd.menu.js',
        readFile,
    };
    
    const {request} = serveOnce(userMenu);
    
    const {body} = await request.get(`/api/v1/user-menu/default`, {
        options,
    });
    
    const expected = 'SyntaxError: Unexpected token (1:8)';
    
    t.equal(body, expected);
    t.end();
});

function getUserMenuFile() {
    const userMenuFile = readFileSync(userMenuPath, 'utf8');
    const {code} = putout(userMenuFile, {
        rules: {
            'nodejs/convert-esm-to-commonjs': 'on',
        },
        plugins: ['nodejs'],
    });
    
    return code;
}

const failWith = (message, code) => stub(() => {
    throw Object.assign(Error(message), {
        code,
    });
});

test('cloudcmd: user menu: read error', async (t) => {
    const options = {
        menuName: '.cloudcmd.menu.js',
        readFile: failWith('access denied', 'EACCES'),
        config: stub().returns(''),
    };
    
    const {request} = serveOnce(userMenu);
    
    const {status} = await request.get(`/api/v1/user-menu?dir=${__dirname}`, {
        options,
    });
    
    t.equal(status, 404);
    t.end();
});

test('cloudcmd: user menu: parse error: code frame', async (t) => {
    const options = {
        menuName: '.cloudcmd.menu.js',
        readFile: stub().returns('sdfsdf /; s'),
        config: stub().returns(''),
    };
    
    const {request} = serveOnce(userMenu);
    
    const {body} = await request.get(`/api/v1/user-menu?dir=${__dirname}`, {
        options,
    });
    
    t.match(body, `e.code = 'frame'`);
    t.end();
});

test('cloudcmd: user menu: not GET', async (t) => {
    const options = {
        menuName: '.cloudcmd.menu.js',
        config: stub(),
    };
    
    const {request} = serveOnce(userMenu);
    
    const {status} = await request.put(`/api/v1/user-menu`, {
        options,
    });
    
    t.equal(status, 404);
    t.end();
});

test('cloudcmd: user menu: wrong prefix', async (t) => {
    const options = {
        menuName: '.cloudcmd.menu.js',
        config: stub(),
    };
    
    const {request} = serveOnce(userMenu);
    
    const {status} = await request.get(`/hello`, {
        options,
    });
    
    t.equal(status, 404);
    t.end();
});

test('cloudcmd: user menu: find error', async (t) => {
    const options = {
        menuName: '.cloudcmd.menu.js',
        config: stub().returns(''),
        findUp: failWith('access denied', 'EACCES'),
    };
    
    const {request} = serveOnce(userMenu);
    
    const {body} = await request.get(`/api/v1/user-menu?dir=${__dirname}`, {
        options,
    });
    
    t.equal(body, 'access denied');
    t.end();
});

test('cloudcmd: user menu: no menu file: default', async (t) => {
    const readFile = stub((name) => {
        if (name.endsWith('static/user-menu.js'))
            return 'export default {}';
        
        throw Object.assign(Error('no file'), {
            code: 'ENOENT',
        });
    });
    
    const options = {
        menuName: '.cloudcmd.menu.js',
        config: stub().returns(''),
        readFile,
    };
    
    const {request} = serveOnce(userMenu);
    
    const {body} = await request.get(`/api/v1/user-menu?dir=${__dirname}`, {
        options,
    });
    
    t.match(body, 'module.exports');
    t.end();
});
