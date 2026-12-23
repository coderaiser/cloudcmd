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

const byExtension = [
    ['/hello.pdf', 'pdf'],
    ['/hello.png', 'image'],
    ['/hello.JPEG', 'image'],
    ['/hello.mp3', 'media'],
    ['/hello.mp4', 'media'],
    ['/hello.html', 'html'],
    ['/hello.md', 'markdown'],
    ['/hello.txt', undefined],
];

for (const [path, type] of byExtension) {
    test(`cloudcmd: client: view: types: getType: ${path}`, async (t) => {
        const result = await getType(path);
        
        t.equal(result, type);
        t.end();
    });
}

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
