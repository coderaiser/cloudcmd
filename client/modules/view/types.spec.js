import {test, stub} from 'supertape';
import {
    isAudio,
    getType,
    _detectType,
} from './types.js';

test('cloudcmd: client: view: types: isAudio', (t) => {
    const result = isAudio('hello.mp3');
    
    t.ok(result);
    t.end();
});

test('cloudcmd: client: view: types: isAudio: flac', (t) => {
    const result = isAudio('hello.flac');
    
    t.ok(result);
    t.end();
});

test('cloudcmd: client: view: types: isAudio: no', (t) => {
    const result = isAudio('hello');
    
    t.notOk(result);
    t.end();
});

test('cloudcmd: client: view: types: detectType', async (t) => {
    const fetch = stub().returns({
        headers: [],
    });
    
    globalThis.fetch = fetch;
    await _detectType('/hello');
    
    const expected = ['/hello', {
        method: 'HEAD',
    }];
    
    t.calledWith(fetch, expected);
    t.end();
});

test('cloudcmd: client: view: types: detectType: found', async (t) => {
    globalThis.fetch = stub().returns({
        headers: [
            ['content-type', 'image/png'],
        ],
    });
    const result = await _detectType('/hello');
    
    t.equal(result, '.png');
    t.end();
});

test('cloudcmd: client: view: types: getType: /hello.pdf', async (t) => {
    const result = await getType('/hello.pdf');
    
    t.equal(result, 'pdf');
    t.end();
});

test('cloudcmd: client: view: types: getType: /hello.png', async (t) => {
    const result = await getType('/hello.png');
    
    t.equal(result, 'image');
    t.end();
});

test('cloudcmd: client: view: types: getType: /hello.JPEG', async (t) => {
    const result = await getType('/hello.JPEG');
    
    t.equal(result, 'image');
    t.end();
});

test('cloudcmd: client: view: types: getType: /hello.mp3', async (t) => {
    const result = await getType('/hello.mp3');
    
    t.equal(result, 'media');
    t.end();
});

test('cloudcmd: client: view: types: getType: /hello.mp4', async (t) => {
    const result = await getType('/hello.mp4');
    
    t.equal(result, 'media');
    t.end();
});

test('cloudcmd: client: view: types: getType: /hello.html', async (t) => {
    const result = await getType('/hello.html');
    
    t.equal(result, 'html');
    t.end();
});

test('cloudcmd: client: view: types: getType: /hello.md', async (t) => {
    const result = await getType('/hello.md');
    
    t.equal(result, 'markdown');
    t.end();
});

test('cloudcmd: client: view: types: getType: /hello.txt', async (t) => {
    const result = await getType('/hello.txt');
    
    t.notOk(result);
    t.end();
});

test('cloudcmd: client: view: types: getType: no extension', async (t) => {
    const {fetch} = globalThis;
    
    globalThis.fetch = stub().returns({
        headers: [
            ['content-type', 'image/png'],
        ],
    });
    
    const result = await getType('/hello');
    
    globalThis.fetch = fetch;
    
    t.equal(result, 'image');
    t.end();
});

test('cloudcmd: client: view: types: detectType: no content type', async (t) => {
    const {fetch} = globalThis;
    
    globalThis.fetch = stub().returns({
        headers: [
            ['server', 'cloudcmd'],
        ],
    });
    
    const result = await _detectType('/hello');
    
    globalThis.fetch = fetch;
    
    t.equal(result, '');
    t.end();
});
