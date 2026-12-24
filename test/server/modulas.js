import {createRequire} from 'node:module';
import {join} from 'node:path';
import {serveOnce} from 'serve-once';
import {test, stub} from 'supertape';
import {cloudcmd} from '#server/cloudcmd';
import modulas from '../../server/modulas.js';

const __dirname = import.meta.dirname;
const require = createRequire(import.meta.url);
const cloudcmdPath = join(__dirname, '..', '..');
const modulesPath = join(cloudcmdPath, 'json', 'modules.json');
const localModules = require(modulesPath);

const {request} = serveOnce(cloudcmd, {
    config: {
        auth: false,
    },
});

test('cloudcmd: modules: merge', async (t) => {
    const modules = {
        data: {
            FilePicker: {
                key: 'hello',
            },
        },
    };
    
    const options = {
        modules,
    };
    
    const expected = {
        ...localModules,
        ...modules,
    };
    
    const {body} = await request.get(`/json/modules.json`, {
        type: 'json',
        options,
    });
    
    t.deepEqual(body, expected);
    t.end();
});

test('cloudcmd: modules: wrong route', async (t) => {
    const modules = {
        hello: 'world',
    };
    
    const options = {
        modules,
    };
    
    const expected = {
        ...localModules,
        ...modules,
    };
    
    const {body} = await request.get(`/package.json`, {
        type: 'json',
        options,
    });
    
    t.notDeepEqual(body, expected, 'should not be equal');
    t.end();
});

test('cloudcmd: modules: no', (t) => {
    const fn = modulas();
    const url = '/json/modules.json';
    const send = stub();
    
    fn({url}, {
        send,
    });
    
    t.calledWith(send, [localModules], 'should have been called with modules');
    t.end();
});
