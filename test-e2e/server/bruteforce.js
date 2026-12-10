import process from 'node:process';
import {spawn} from 'node:child_process';
import {Buffer} from 'node:buffer';
import {test} from 'supertape';

const basic = (name, pass) => {
    const credentials = Buffer
        .from(`${name}:${pass}`)
        .toString('base64');
    
    return `Basic ${credentials}`;
};

test('cloudcmd: server: bruteforce: rotating x-forwarded-for: should be locked out', async (t) => {
    const PORT = 3002;
    const child = await run(PORT);
    
    let status;
    
    for (let i = 0; i < 30; i++) {
        ({status} = await fetch(`http://localhost:${PORT}/api/v1/config`, {
            headers: {
                'Authorization': basic('op', `guess${i}`),
                'X-Forwarded-For': `10.0.${i >> 8}.${i & 255}`,
            },
        }));
    }
    
    child.kill();
    
    t.equal(status, 429);
    t.end();
});

test('cloudcmd: server: bruteforce: socket.io handshakes: should be locked out', async (t) => {
    const PORT = 3003;
    const child = await run(PORT);
    const url = `http://localhost:${PORT}/socket.io/?EIO=4&transport=polling`;
    
    for (let i = 0; i < 30; i++)
        await fetch(url, {
            headers: {
                Authorization: basic('op', `guess${i}`),
            },
        });
    
    const {status} = await fetch(url, {
        headers: {
            Authorization: basic('op', 'secret'),
        },
    });
    
    child.kill();
    
    t.equal(status, 429);
    t.end();
});

function run(port) {
    return new Promise((resolve, reject) => {
        const child = spawn(new URL('../../bin/cloudcmd.js', import.meta.url).pathname, [
            '--auth',
            '--username',
            'op',
            '--password',
            'secret',
        ], {
            env: {
                ...process.env,
                PORT: port,
            },
            stdio: ['ignore', 'pipe', 'pipe'],
        });
        
        child.stdout.on('data', (a) => {
            if (a.toString().includes('url'))
                resolve(child);
        });
        
        child.on('error', reject);
    });
}
