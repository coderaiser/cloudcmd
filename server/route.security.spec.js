import path, {dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {test} from 'supertape';
import {serveOnce} from 'serve-once';
import {cloudcmd} from '#server/cloudcmd';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const fixtureDir = path.join(__dirname, '..', 'test', 'fixture');

const defaultConfig = {
    auth: false,
    dropbox: false,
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
