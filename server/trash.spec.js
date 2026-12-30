import {once} from 'node:events';
import {createServer} from 'node:http';
import process from 'node:process';
import {join, sep} from 'node:path';
import {tmpdir} from 'node:os';
import {
    chmod,
    mkdir,
    mkdtempDisposable,
    readdir,
    readFile,
    realpath,
    rmdir,
    symlink,
    writeFile,
} from 'node:fs/promises';
import {tryToCatch} from 'try-to-catch';
import {Server} from 'socket.io';
import {io} from 'socket.io-client';
import express from 'express';
import {test, stub} from 'supertape';
import * as restafary from 'restafary';
import {montag} from 'montag';
import cloudcmd, {
    createConfigManager,
} from './cloudcmd.js';
import {createTrash} from './trash/index.js';
import {parseMountInfo} from './trash/filesystem.js';

async function withTrash(run) {
    await using fixture = await mkdtempDisposable(join(await realpath(tmpdir()), 'cloudcmd-trash-'));
    const root = join(fixture.path, 'files');
    const trashPath = join(fixture.path, 'trash');
    
    await mkdir(root);
    await mkdir(trashPath, {
        mode: 0o700,
    });
    await mkdir(join(root, 'a'));
    await mkdir(join(root, 'b'));
    await writeFile(join(root, 'a', 'test.txt'), 'first');
    await writeFile(join(root, 'b', 'test.txt'), 'second');
    
    const options = {
        root,
        trashPath,
    };
    
    await run({
        root,
        trashPath,
        trash: createTrash(options),
        options,
    });
}

test('trash: retains distinct IDs and deletion times for equal names after reopening', async (t) => {
    await withTrash(async ({options, root, trash}) => {
        await trash.remove(join(root, 'a', 'test.txt'));
        await trash.remove(join(root, 'b'), ['test.txt']);
        
        const [first, second] = await createTrash(options).list();
        const result = {
            paths: [first.path, second.path].sort(),
            distinct: first.id !== second.id,
            newestFirst: Date.parse(first.deletedAt) >= Date.parse(second.deletedAt),
        };
        
        const expected = {
            paths: ['/a/test.txt', '/b/test.txt'],
            distinct: true,
            newestFirst: true,
        };
        
        t.deepEqual(result, expected);
    });
    
    t.end();
});

test('trash: copies a directory and restores it without consuming the copy', async (t) => {
    await withTrash(async ({root, trash}) => {
        await mkdir(join(root, 'out'));
        await trash.remove(join(root, 'a'));
        const [entry] = await trash.list();
        await trash.copy(entry.id, '/out');
        const afterCopy = await trash.list();
        await trash.restore(entry.id);
        const result = {
            copy: await readFile(join(root, 'out', 'a', 'test.txt'), 'utf8'),
            restored: await readFile(join(root, 'a', 'test.txt'), 'utf8'),
            afterCopy,
            afterRestore: await trash.list(),
        };
        
        const expected = {
            copy: 'first',
            restored: 'first',
            afterCopy: [entry],
            afterRestore: [],
        };
        
        t.deepEqual(result, expected);
    });
    
    t.end();
});

test('trash: restore and copy leave the entry and existing targets intact on a conflict', async (t) => {
    await withTrash(async ({root, trash}) => {
        const target = join(root, 'a', 'test.txt');
        await trash.remove(target);
        const [entry] = await trash.list();
        await writeFile(target, 'new');
        const [restoreError] = await tryToCatch(trash.restore, entry.id);
        const [copyError] = await tryToCatch(trash.copy, entry.id, '/b');
        
        const result = {
            errors: [restoreError.code, copyError.code],
            original: await readFile(target, 'utf8'),
            copyTarget: await readFile(join(root, 'b', 'test.txt'), 'utf8'),
            list: await trash.list(),
        };
        
        const expected = {
            errors: ['EEXIST', 'EEXIST'],
            original: 'new',
            copyTarget: 'second',
            list: [entry],
        };
        
        t.deepEqual(result, expected);
    });
    
    t.end();
});

test('trash: rejects a directory link escaping the root', async (t) => {
    await withTrash(async ({root, trashPath, trash}) => {
        const outside = join(trashPath, 'outside.txt');
        await writeFile(outside, 'outside');
        await symlink(trashPath, join(root, 'alias'), 'junction');
        const [removeError] = await tryToCatch(trash.remove, join(root, 'alias', 'outside.txt'));
        await trash.remove(join(root, 'a', 'test.txt'));
        const [entry] = await trash.list();
        const [copyError] = await tryToCatch(trash.copy, entry.id, '/alias');
        const result = [removeError.code, copyError.code, await readFile(outside, 'utf8')];
        
        const expected = [
            'EACCES',
            'EACCES',
            'outside',
        ];
        
        t.deepEqual(result, expected);
    });
    
    t.end();
});

test('trash: a missing original directory leaves the entry available for copy', async (t) => {
    await withTrash(async ({root, trash}) => {
        await trash.remove(join(root, 'a', 'test.txt'));
        const [entry] = await trash.list();
        await rmdir(join(root, 'a'));
        const [error] = await tryToCatch(trash.restore, entry.id);
        await trash.copy(entry.id, '/');
        const result = {
            code: error.code,
            copy: await readFile(join(root, 'test.txt'), 'utf8'),
            remaining: await trash.list(),
        };
        
        const expected = {
            code: 'ENOENT',
            copy: 'first',
            remaining: [entry],
        };
        
        t.deepEqual(result, expected);
    });
    
    t.end();
});

const {getuid} = process;
const trashName = `.Trash-${getuid ? getuid() : 'user'}`;
const idWithPrefix = /^[a-f\d]{10}~item-[a-z\d]{6,}$/i;

async function withFilesystems(run, overrides = {}) {
    await using fixture = await mkdtempDisposable(join(await realpath(tmpdir()), 'cloudcmd-trash-fs-'));
    const root = join(fixture.path, 'files');
    const trashPath = join(fixture.path, 'trash');
    const disk = join(root, 'disk');
    
    await mkdir(root);
    await mkdir(trashPath, {
        mode: 0o700,
    });
    await mkdir(join(root, 'a'));
    await mkdir(disk);
    await mkdir(join(disk, 'sub'));
    await writeFile(join(root, 'a', 'test.txt'), 'first');
    await writeFile(join(disk, 'sub', 'test.txt'), 'disk');
    
    const deviceOf = async (path) => path === disk || path.startsWith(disk + sep) ? 2 : 1;
    const options = {
        root,
        trashPath,
        perFilesystem: true,
        deviceOf,
        mountPoints: stub().resolves(['/proc', root, disk]),
        ...overrides,
    };
    
    await run({
        root,
        trashPath,
        disk,
        options,
        trash: createTrash(options),
    });
}

test('trash: parseMountInfo returns the mount points and decodes escaped characters', (t) => {
    const result = parseMountInfo(montag`
        381 379 252:38 / /mnt/data rw,relatime shared:144 - ext4 /dev/mapper/disk--2 rw
        382 379 252:39 / /mnt/my\\040disk rw,relatime shared:145 - ext4 /dev/sdb rw
    
    `);
    
    const expected = [
        '/mnt/data',
        '/mnt/my disk',
    ];
    
    t.deepEqual(result, expected);
    t.end();
});

test('trash: a file on another filesystem goes to the trash folder of that filesystem', async (t) => {
    await withFilesystems(async ({disk, trash}) => {
        await trash.remove(join(disk, 'sub', 'test.txt'));
        const [entry] = await trash.list();
        
        const result = {
            left: await readdir(join(disk, 'sub')),
            folders: (await readdir(disk)).sort(),
            path: entry.path,
            filesystem: entry.filesystem,
            prefixed: idWithPrefix.test(entry.id),
        };
        
        const expected = {
            left: [],
            folders: [trashName, 'sub'].sort(),
            path: '/disk/sub/test.txt',
            filesystem: '/disk',
            prefixed: true,
        };
        
        t.deepEqual(result, expected);
    });
    
    t.end();
});

test('trash: a file on the filesystem of the trash path stays in the trash path', async (t) => {
    await withFilesystems(async ({root, disk, trashPath, trash}) => {
        await trash.remove(join(root, 'a', 'test.txt'));
        const [entry] = await trash.list();
        
        const result = {
            stored: (await readdir(trashPath)).length,
            diskFolders: await readdir(disk),
            filesystem: entry.filesystem,
            plainId: /^item-[a-z\d]{6,}$/i.test(entry.id),
        };
        
        const expected = {
            stored: 1,
            diskFolders: ['sub'],
            filesystem: undefined,
            plainId: true,
        };
        
        t.deepEqual(result, expected);
    });
    
    t.end();
});

test('trash: without the setting every delete goes to the trash path', async (t) => {
    await withFilesystems(async ({disk, trashPath, trash}) => {
        await trash.remove(join(disk, 'sub', 'test.txt'));
        
        const result = {
            stored: (await readdir(trashPath)).length,
            diskFolders: await readdir(disk),
        };
        
        const expected = {
            stored: 1,
            diskFolders: ['sub'],
        };
        
        t.deepEqual(result, expected);
    }, {
        perFilesystem: false,
    });
    
    t.end();
});

test('trash: lists both trash folders and restores entries of each', async (t) => {
    await withFilesystems(async ({root, disk, trash}) => {
        await trash.remove(join(root, 'a', 'test.txt'));
        await trash.remove(join(disk, 'sub'), ['test.txt']);
        const entries = await trash.list();
        
        for (const {id} of entries)
            await trash.restore(id);
        
        const result = {
            paths: entries
                .map(({path}) => path)
                .sort(),
            first: await readFile(join(root, 'a', 'test.txt'), 'utf8'),
            second: await readFile(join(disk, 'sub', 'test.txt'), 'utf8'),
            left: await trash.list(),
        };
        
        const expected = {
            paths: ['/a/test.txt', '/disk/sub/test.txt'],
            first: 'first',
            second: 'disk',
            left: [],
        };
        
        t.deepEqual(result, expected);
    });
    
    t.end();
});

test('trash: copies an entry of another filesystem and keeps it', async (t) => {
    await withFilesystems(async ({root, trash}) => {
        await trash.remove(join(root, 'disk', 'sub', 'test.txt'));
        const [entry] = await trash.list();
        
        await mkdir(join(root, 'out'));
        await trash.copy(entry.id, '/out');
        
        const result = {
            copy: await readFile(join(root, 'out', 'test.txt'), 'utf8'),
            kept: await trash.list(),
        };
        
        const expected = {
            copy: 'disk',
            kept: [entry],
        };
        
        t.deepEqual(result, expected);
    });
    
    t.end();
});

test('trash: a mount point of the same filesystem as the trash path needs no folder of its own', async (t) => {
    await withFilesystems(async ({disk, trashPath, trash}) => {
        await trash.remove(join(disk, 'sub', 'test.txt'));
        
        const result = {
            stored: (await readdir(trashPath)).length,
            diskFolders: await readdir(disk),
        };
        
        const expected = {
            stored: 1,
            diskFolders: ['sub'],
        };
        
        t.deepEqual(result, expected);
    }, {
        deviceOf: stub().resolves(1),
    });
    
    t.end();
});

test('trash: a link in place of the trash folder is refused and the file stays', async (t) => {
    await withFilesystems(async ({disk, trashPath, trash}) => {
        await symlink(trashPath, join(disk, trashName), 'junction');
        const [error] = await tryToCatch(trash.remove, join(disk, 'sub', 'test.txt'));
        
        const result = {
            code: error.code,
            kept: await readFile(join(disk, 'sub', 'test.txt'), 'utf8'),
            stored: await readdir(trashPath),
        };
        
        const expected = {
            code: 'EACCES',
            kept: 'disk',
            stored: [],
        };
        
        t.deepEqual(result, expected);
    });
    
    t.end();
});

test('trash: a file in place of the trash folder is refused and the file stays', async (t) => {
    await withFilesystems(async ({disk, trash}) => {
        await writeFile(join(disk, trashName), 'not a folder');
        const [error] = await tryToCatch(trash.remove, join(disk, 'sub', 'test.txt'));
        
        const result = [error.code, await readFile(join(disk, 'sub', 'test.txt'), 'utf8')];
        
        const expected = [
            'EACCES',
            'disk',
        ];
        
        t.deepEqual(result, expected);
    });
    
    t.end();
});

if (getuid)
    test('trash: a trash folder open to the group is refused', async (t) => {
        await withFilesystems(async ({disk, trash}) => {
            await mkdir(join(disk, trashName), {
                mode: 0o700,
            });
            await chmod(join(disk, trashName), 0o750);
            const [error] = await tryToCatch(trash.remove, join(disk, 'sub', 'test.txt'));
            
            t.equal(error.code, 'EACCES');
        });
        
        t.end();
    });

if (getuid && getuid())
    test('trash: a filesystem that cannot hold a trash folder keeps the file and reports it', async (t) => {
        await withFilesystems(async ({disk, trash}) => {
            await chmod(disk, 0o500);
            const [error] = await tryToCatch(trash.remove, join(disk, 'sub', 'test.txt'));
            
            await chmod(disk, 0o700);
            
            const result = [error.code, await readFile(join(disk, 'sub', 'test.txt'), 'utf8')];
            const expected = [
                'ENOTRASH',
                'disk',
            ];
            
            t.deepEqual(result, expected);
        });
        
        t.end();
    });

test('trash: the trash folder and its content cannot be moved to trash', async (t) => {
    await withFilesystems(async ({disk, trash}) => {
        await trash.remove(join(disk, 'sub', 'test.txt'));
        const [folderError] = await tryToCatch(trash.remove, join(disk, trashName));
        const [item] = await readdir(join(disk, trashName));
        const [itemError] = await tryToCatch(trash.remove, join(disk, trashName), [item]);
        
        const result = [folderError.code, itemError.code];
        const expected = [
            'EPERM',
            'EPERM',
        ];
        
        t.deepEqual(result, expected);
    });
    
    t.end();
});

test('trash: an entry of a filesystem that is no longer listed is not found', async (t) => {
    await withFilesystems(async ({disk, options, trash}) => {
        await trash.remove(join(disk, 'sub', 'test.txt'));
        const [entry] = await trash.list();
        
        const other = createTrash({
            ...options,
            mountPoints: stub().resolves([]),
        });
        
        const [error] = await tryToCatch(other.restore, entry.id);
        
        t.equal(error.code, 'ENOENT');
    });
    
    t.end();
});

test('trash: rejects an ID with a malformed filesystem prefix', async (t) => {
    await withFilesystems(async ({trash}) => {
        const [error] = await tryToCatch(trash.restore, 'zzzzzzzzzz~item-abcdef');
        
        t.equal(error.code, 'EINVAL');
    });
    
    t.end();
});

const config = () => createConfigManager();

const jsonHeaders = {
    'Content-Type': 'application/json',
};

if (!restafary.supportsRemoveHook)
    test('trash: startup rejects a restafary version without the remove hook', (t) => {
        const [error] = tryStartupWithoutHook();
        
        t.match(error.message, 'requires a restafary version with the custom remove hook');
        t.end();
    });
else
    test('trash: HTTP DELETE and the fileop socket use the same trash', async (t) => {
        await withTrash(async ({options, root}) => {
            const app = express();
            const server = createServer(app);
            const socket = new Server(server);
            const manager = config();
            
            const middleware = cloudcmd({
                config: {
                    ...options,
                    trash: true,
                    auth: false,
                    console: false,
                    terminal: false,
                },
                configManager: manager,
                socket,
            });
            
            app.use(middleware);
            server.listen(0, '127.0.0.1');
            await once(server, 'listening');
            const url = `http://127.0.0.1:${server.address().port}`;
            
            try {
                const deleted = await fetch(`${url}/api/v1/fs/a/test.txt`, {
                    method: 'DELETE',
                });
                
                await deleted.text();
                await removeWithSocket(url, '/b', ['test.txt']);
                const listed = await fetch(`${url}/api/v1/trash`);
                const entries = await listed.json();
                const [entry] = entries;
                
                await mkdir(join(root, 'out'));
                const copied = await fetch(`${url}/api/v1/trash/copy`, {
                    method: 'POST',
                    headers: jsonHeaders,
                    body: JSON.stringify({
                        id: entry.id,
                        to: '/out',
                    }),
                });
                
                await copied.text();
                
                const restored = await fetch(`${url}/api/v1/trash/restore`, {
                    method: 'POST',
                    headers: jsonHeaders,
                    body: JSON.stringify({
                        id: entry.id,
                    }),
                });
                
                await restored.text();
                const browserConfig = await (await fetch(`${url}/api/v1/config`)).json();
                
                const patch = await fetch(`${url}/api/v1/config`, {
                    method: 'PATCH',
                    body: JSON.stringify({
                        trash: false,
                        name: 'changed',
                    }),
                });
                
                await patch.text();
                const result = {
                    status: [
                        deleted.status,
                        listed.status,
                        copied.status,
                        restored.status,
                        patch.status,
                    ],
                    paths: entries
                        .map(({path}) => path)
                        .sort(),
                    restored: await readFile(join(root, entry.path.slice(1)), 'utf8'),
                    copied: await readFile(join(root, 'out', 'test.txt'), 'utf8'),
                    trashPathVisible: 'trashPath' in browserConfig,
                    remoteChangeApplied: manager('name') === 'changed' || !manager('trash'),
                };
                
                const expected = {
                    status: [
                        200,
                        200,
                        200,
                        200,
                        404,
                    ],
                    paths: ['/a/test.txt', '/b/test.txt'],
                    restored: entry.path === '/a/test.txt' ? 'first' : 'second',
                    copied: entry.path === '/a/test.txt' ? 'first' : 'second',
                    trashPathVisible: false,
                    remoteChangeApplied: false,
                };
                
                t.deepEqual(result, expected);
            } finally {
                await socket.close();
            }
        });
        
        t.end();
    });

function tryStartupWithoutHook() {
    try {
        cloudcmd({
            config: {
                trash: true,
            },
            configManager: config(),
        });
        return [];
    } catch(error) {
        return [error];
    }
}

async function removeWithSocket(url, directory, names) {
    const client = io(`${url}/fileop`, {
        reconnection: false,
    });
    
    try {
        const accepted = once(client, 'accept');
        await once(client, 'connect');
        client.emit('auth', '', '');
        await accepted;
        const nextId = once(client, 'id');
        
        client.emit('operation', 'remove', directory, names);
        const [id] = await nextId;
        const ended = once(client, `${id}#end`);
        
        const failed = once(client, `${id}#error`).then(([error]) => {
            throw Error(error);
        });
        
        client.emit(`${id}#start`);
        await Promise.race([ended, failed]);
    } finally {
        client.close();
    }
}
