import path from 'node:path';
import {tmpdir} from 'node:os';
import {
    mkdirSync,
    mkdtempSync,
    rmSync,
    symlinkSync,
    writeFileSync,
} from 'node:fs';
import {test} from 'supertape';
import {serveOnce} from 'serve-once';
import {cloudcmd} from '#server/cloudcmd';

const __dirname = import.meta.dirname;
const fixtureDir = path.join(__dirname, '..', 'test', 'fixture');

const defaultConfig = {
    auth: false,
};

const {request} = serveOnce(cloudcmd, {
    config: defaultConfig,
});

const options = {
    config: {
        root: fixtureDir,
    },
};

const requestOptions = {
    options,
    headers: {
        connection: 'close',
    },
};

test('cloudcmd: route: security: html file is not sniffable', async (t) => {
    const {headers} = await request.get('/fs/evil.html', requestOptions);
    
    t.equal(headers.get('x-content-type-options'), 'nosniff', 'should set X-Content-Type-Options: nosniff');
    t.end();
}, {
    timeout: 10_000,
});

test('cloudcmd: route: security: html file is forced to download', async (t) => {
    const {headers} = await request.get('/fs/evil.html', requestOptions);
    
    t.match(headers.get('content-disposition'), 'attachment', 'should force download of html files served from fs');
    t.end();
}, {
    timeout: 10_000,
});

test('cloudcmd: route: security: svg file is not sniffable', async (t) => {
    const {headers} = await request.get('/fs/evil.svg', requestOptions);
    
    t.equal(headers.get('x-content-type-options'), 'nosniff', 'should set X-Content-Type-Options: nosniff for svg');
    t.end();
}, {
    timeout: 10_000,
});

test('cloudcmd: route: security: svg file is forced to download', async (t) => {
    const {headers} = await request.get('/fs/evil.svg', requestOptions);
    
    t.match(headers.get('content-disposition'), 'attachment', 'should force download of svg files served from fs');
    t.end();
}, {
    timeout: 10_000,
});

test('cloudcmd: route: security: plain text file is not forced to download', async (t) => {
    const {headers} = await request.get('/fs/a.txt', requestOptions);
    
    t.notOk(headers.get('content-disposition'), 'should not force download of harmless text files');
    t.end();
});

test('cloudcmd: route: security: shtml file is forced to download', async (t) => {
    const {headers} = await request.get('/fs/evil.shtml', requestOptions);
    
    t.match(headers.get('content-disposition'), 'attachment', 'should force download of shtml files served from fs');
    t.end();
});

test('cloudcmd: route: security: xsl file is forced to download', async (t) => {
    const {headers} = await request.get('/fs/evil.xsl', requestOptions);
    
    t.match(headers.get('content-disposition'), 'attachment', 'should force download of xsl files served from fs');
    t.end();
});

test('cloudcmd: route: security: xsd file is forced to download', async (t) => {
    const {headers} = await request.get('/fs/evil.xsd', requestOptions);
    
    t.match(headers.get('content-disposition'), 'attachment', 'should force download of xsd files served from fs');
    t.end();
});

test('cloudcmd: route: security: rng file is forced to download', async (t) => {
    const {headers} = await request.get('/fs/evil.rng', requestOptions);
    
    t.match(headers.get('content-disposition'), 'attachment', 'should force download of rng files served from fs');
    t.end();
});

test('cloudcmd: route: security: file is sandboxed', async (t) => {
    const {headers} = await request.get('/fs/a.txt', requestOptions);
    
    t.equal(headers.get('content-security-policy'), 'sandbox', 'should not run scripts in cloudcmd origin');
    t.end();
});

test('cloudcmd: route: security: pdf file is not sandboxed', async (t) => {
    const {headers} = await request.get('/fs/a.pdf', requestOptions);
    
    t.notOk(headers.get('content-security-policy'), 'should keep built-in pdf viewer working');
    t.end();
});

const createEscape = () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'cloudcmd-escape-'));
    const served = path.join(dir, 'served');
    
    mkdirSync(served);
    writeFileSync(path.join(dir, 'secret.txt'), 'secret');
    symlinkSync('../secret.txt', path.join(served, 'escape.txt'));
    
    return {
        served,
        remove: () => rmSync(dir, {
            recursive: true,
        }),
    };
};

test('cloudcmd: route: security: /fs/escape.txt: symlink beyond root', async (t) => {
    const {served, remove} = createEscape();
    const {status} = await request.get('/fs/escape.txt', {
        options: {
            config: {
                root: served,
            },
        },
        headers: {
            connection: 'close',
        },
    });
    
    remove();
    
    t.equal(status, 404);
    t.end();
}, {
    timeout: 10_000,
});

test('cloudcmd: route: security: /api/v1/fs/escape.txt: symlink beyond root', async (t) => {
    const {served, remove} = createEscape();
    const {status} = await request.get('/api/v1/fs/escape.txt', {
        options: {
            config: {
                root: served,
            },
        },
        headers: {
            connection: 'close',
        },
    });
    
    remove();
    
    t.equal(status, 404);
    t.end();
}, {
    timeout: 10_000,
});

test('cloudcmd: route: security: /edward/api/v1/fs/escape.txt: symlink beyond root', async (t) => {
    const {served, remove} = createEscape();
    const {status} = await request.get('/edward/api/v1/fs/escape.txt', {
        options: {
            config: {
                root: served,
            },
        },
        headers: {
            connection: 'close',
        },
    });
    
    remove();
    
    t.equal(status, 404);
    t.end();
}, {
    timeout: 10_000,
});
