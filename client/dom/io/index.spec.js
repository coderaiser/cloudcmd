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

test('client: dom: io: patch', (t) => {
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
    
    io.patch('/a', 'b');
    
    globalThis.CloudCmd = CloudCmd;
    globalThis.XMLHttpRequest = XMLHttpRequest;
    
    t.calledWith(open, ['PATCH', '/fs/a', true]);
    t.end();
});

test('client: dom: io: write', (t) => {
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
    
    io.write('/a', 'b');
    
    globalThis.CloudCmd = CloudCmd;
    globalThis.XMLHttpRequest = XMLHttpRequest;
    
    t.calledWith(open, ['PUT', '/fs/a', true]);
    t.end();
});

test('client: dom: io: read', (t) => {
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
    
    io.read('/a');
    
    globalThis.CloudCmd = CloudCmd;
    globalThis.XMLHttpRequest = XMLHttpRequest;
    
    t.calledWith(open, ['GET', '/fs/a', true]);
    t.end();
});

test('client: dom: io: copy', (t) => {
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
    
    io.copy('/a', '/b', []);
    
    globalThis.CloudCmd = CloudCmd;
    globalThis.XMLHttpRequest = XMLHttpRequest;
    
    t.calledWith(open, ['PUT', '/copy', true]);
    t.end();
});

test('client: dom: io: pack', (t) => {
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
    
    io.pack({});
    
    globalThis.CloudCmd = CloudCmd;
    globalThis.XMLHttpRequest = XMLHttpRequest;
    
    t.calledWith(open, ['PUT', '/pack', true]);
    t.end();
});

test('client: dom: io: extract', (t) => {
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
    
    io.extract({});
    
    globalThis.CloudCmd = CloudCmd;
    globalThis.XMLHttpRequest = XMLHttpRequest;
    
    t.calledWith(open, ['PUT', '/extract', true]);
    t.end();
});

test('client: dom: io: move', (t) => {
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
    
    io.move('/a', '/b', []);
    
    globalThis.CloudCmd = CloudCmd;
    globalThis.XMLHttpRequest = XMLHttpRequest;
    
    t.calledWith(open, ['PUT', '/move', true]);
    t.end();
});

test('client: dom: io: rename', (t) => {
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
    
    io.rename('/a', '/b');
    
    globalThis.CloudCmd = CloudCmd;
    globalThis.XMLHttpRequest = XMLHttpRequest;
    
    t.calledWith(open, ['PUT', '/rename', true]);
    t.end();
});

test('client: dom: io: Config.read', (t) => {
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
    
    io.Config.read();
    
    globalThis.CloudCmd = CloudCmd;
    globalThis.XMLHttpRequest = XMLHttpRequest;
    
    t.calledWith(open, ['GET', '/config', true]);
    t.end();
});

test('client: dom: io: Config.write', (t) => {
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
    
    io.Config.write({});
    
    globalThis.CloudCmd = CloudCmd;
    globalThis.XMLHttpRequest = XMLHttpRequest;
    
    t.calledWith(open, ['PATCH', '/config', true]);
    t.end();
});

test('client: dom: io: Markdown.read', (t) => {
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
    
    io.Markdown.read('/a');
    
    globalThis.CloudCmd = CloudCmd;
    globalThis.XMLHttpRequest = XMLHttpRequest;
    
    t.calledWith(open, ['GET', '/markdown/a', true]);
    t.end();
});

test('client: dom: io: Markdown.render', (t) => {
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
    
    io.Markdown.render('a');
    
    globalThis.CloudCmd = CloudCmd;
    globalThis.XMLHttpRequest = XMLHttpRequest;
    
    t.calledWith(open, ['PUT', '/markdown', true]);
    t.end();
});
