import {test} from 'supertape';
import {serveOnce} from 'serve-once';
import {cloudcmd} from '#server/cloudcmd';

const {request} = serveOnce(cloudcmd, {
    config: {
        auth: false,
        root: import.meta.dirname,
    },
});

const PAYLOAD = '%3Csvg%20onload=alert(1)%3E.html';

const check = async (t, url) => {
    const {headers} = await request.get(url);
    const result = [
        headers.get('content-type'),
        headers.get('x-content-type-options'),
    ];
    
    const expected = [
        'text/plain; charset=utf-8',
        'nosniff',
    ];
    
    t.deepEqual(result, expected);
};

test('cloudcmd: safe errors: rest', async (t) => {
    await check(t, `/api/v1/fs/${PAYLOAD}`);
    t.end();
});

test('cloudcmd: safe errors: fs', async (t) => {
    await check(t, `/fs/${PAYLOAD}`);
    t.end();
});

test('cloudcmd: safe errors: static', async (t) => {
    await check(t, `/${PAYLOAD}`);
    t.end();
});
