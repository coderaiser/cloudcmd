import {test, stub} from 'supertape';
import * as io from './index.js';

test('client: dom: io', (t) => {
    const sendRequest = stub();
    
    io.createDirectory('/hello', {
        sendRequest,
    });
    
    const expected = {
        imgPosition: {
            top: true,
        },
        method: 'PUT',
        url: '/fs/hello?dir',
    };
    
    t.calledWith(sendRequest, [expected]);
    t.end();
});

test('client: dom: io: remove: no files', async (t) => {
    const sendRequest = stub();
    
    await io.remove('/hello', null, {
        sendRequest,
    });
    
    const expected = {
        imgPosition: {
            top: false,
        },
        method: 'DELETE',
        url: '/fs/hello',
    };
    
    t.calledWith(sendRequest, [expected]);
    t.end();
});

test('client: dom: io: remove: files', async (t) => {
    const sendRequest = stub();
    const files = ['world'];
    
    await io.remove('/hello', files, {
        sendRequest,
    });
    
    const expected = {
        imgPosition: {
            top: true,
        },
        data: ['world'],
        method: 'DELETE',
        url: '/fs/hello?files',
    };
    
    t.calledWith(sendRequest, [expected]);
    t.end();
});

const requests = [
    [
        'patch',
        ['/a', 'b'],
        'PATCH',
        '/fs/a',
    ],
    [
        'write',
        ['/a', 'b'],
        'PUT',
        '/fs/a',
    ],
    [
        'read',
        ['/a'],
        'GET',
        '/fs/a',
    ],
    [
        'copy',
        [
            '/a',
            '/b',
            [],
        ],
        'PUT',
        '/copy',
    ],
    [
        'pack',
        [{ }],
        'PUT',
        '/pack',
    ],
    [
        'extract',
        [{ }],
        'PUT',
        '/extract',
    ],
    [
        'move',
        [
            '/a',
            '/b',
            [],
        ],
        'PUT',
        '/move',
    ],
    [
        'rename',
        ['/a', '/b'],
        'PUT',
        '/rename',
    ],
    [
        'Config.read',
        [],
        'GET',
        '/config',
    ],
    [
        'Config.write',
        [{ }],
        'PATCH',
        '/config',
    ],
    [
        'Markdown.read',
        ['/a'],
        'GET',
        '/markdown/a',
    ],
    [
        'Markdown.render',
        ['a'],
        'PUT',
        '/markdown',
    ],
];

for (const [name, args, method, url] of requests) {
    test(`client: dom: io: ${name}`, (t) => {
        const {CloudCmd, XMLHttpRequest} = globalThis;
        const open = stub();
        
        globalThis.CloudCmd = {
            prefixURL: '',
        };
        
        globalThis.XMLHttpRequest = class {
            open = open;
            send = stub();
            setRequestHeader = stub();
        };
        
        let fn = io;
        
        for (const key of name.split('.')) {
            fn = fn[key];
        }
        
        fn(...args);
        
        globalThis.CloudCmd = CloudCmd;
        globalThis.XMLHttpRequest = XMLHttpRequest;
        
        t.calledWith(open, [method, url, true]);
        t.end();
    });
}
