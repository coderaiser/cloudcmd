import {
    copyFile,
    mkdtempDisposable,
    writeFile,
} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {Readable} from 'node:stream';
import {fileURLToPath} from 'node:url';
import {Buffer} from 'node:buffer';
import {test, stub} from 'supertape';
import {tryToCatch} from 'try-to-catch';
import {
    read,
    write,
    readStat,
} from 'redzip';
import {renameFile} from './rename-file.js';

const {assign} = Object;
const fixture = fileURLToPath(new URL('fixture/rename.zip', import.meta.url));

const createError = (code) => assign(Error(code), {
    code,
});

const reject = (code) => stub(
    stub().rejects(createError(code)),
);

const createStat = (overrides) => ({
    mode: 0o644,
    date: 1,
    isDirectory: () => false,
    ...overrides,
});

const readText = async (path) => {
    const stream = await read(path);
    const chunks = [];
    
    for await (const chunk of stream)
        chunks.push(Buffer.from(chunk));
    
    return Buffer
        .concat(chunks)
        .toString();
};

const createTmp = async () => {
    const tmp = await mkdtempDisposable(join(tmpdir(), 'cloudcmd-rename-'));
    const zip = join(tmp.path, 'rename.zip');
    
    await copyFile(fixture, zip);
    
    return assign(tmp, {
        dir: tmp.path,
        zip,
    });
};

test('cloudcmd: rest: rename-file: no from', async (t) => {
    const [error] = await tryToCatch(renameFile, null, 'to');
    
    t.equal(error.message, 'path should be string!');
    t.end();
});

test('cloudcmd: rest: rename-file: no to', async (t) => {
    const [error] = await tryToCatch(renameFile, 'from', null);
    
    t.equal(error.message, 'path should be string!');
    t.end();
});

test('cloudcmd: rest: rename-file: same path', async (t) => {
    const rename = stub();
    
    await renameFile('/a', '/a', {}, {
        rename,
    });
    
    t.notCalled(rename);
    t.end();
});

test('cloudcmd: rest: rename-file: native rename', async (t) => {
    const rename = stub(
        stub().resolves(),
    );
    
    await renameFile('/a', '/b', {}, {
        rename,
    });
    
    t.calledWith(rename, ['/a', '/b']);
    t.end();
});

test('cloudcmd: rest: rename-file: native rename: options.fs', async (t) => {
    const fs = {
        promises: {
            rename: stub(
                stub().resolves(),
            ),
        },
    };
    
    await renameFile('/a', '/b', {
        fs,
    });
    
    t.calledWith(fs.promises.rename, ['/a', '/b']);
    t.end();
});

test('cloudcmd: rest: rename-file: ENOENT is thrown as is', async (t) => {
    const rename = reject('ENOENT');
    const readStat = stub();
    
    const [error] = await tryToCatch(renameFile, '/a', '/b', {}, {
        rename,
        readStat,
    });
    
    const result = {
        code: error.code,
        stat: readStat.called,
    };
    
    const expected = {
        code: 'ENOENT',
        stat: false,
    };
    
    t.deepEqual(result, expected);
    t.end();
});

test('cloudcmd: rest: rename-file: EACCES is thrown as is', async (t) => {
    const rename = reject('EACCES');
    const readStat = stub();
    
    const [error] = await tryToCatch(renameFile, '/a', '/b', {}, {
        rename,
        readStat,
    });
    
    const result = {
        code: error.code,
        stat: readStat.called,
    };
    
    const expected = {
        code: 'EACCES',
        stat: false,
    };
    
    t.deepEqual(result, expected);
    t.end();
});

test('cloudcmd: rest: rename-file: case-only', async (t) => {
    const rename = reject('ENOTDIR');
    const readStat = stub();
    const write = stub();
    const remove = stub();
    
    const [error] = await tryToCatch(renameFile, '/t/hello.zip/Readme.md', '/t/hello.zip/readme.md', {}, {
        rename,
        readStat,
        write,
        remove,
    });
    
    const message = `ENOTSUP: case-only rename is not supported inside archives, images and remote mounts, rename via a temporary name, rename '/t/hello.zip/Readme.md' -> '/t/hello.zip/readme.md'`;
    
    const result = {
        code: error.code,
        message: error.message,
        called: [
            readStat.called,
            write.called,
            remove.called,
        ],
    };
    
    const expected = {
        code: 'ENOTSUP',
        message,
        called: [false, false, false],
    };
    
    t.deepEqual(result, expected);
    t.end();
});

test('cloudcmd: rest: rename-file: case-only: unicode', async (t) => {
    const rename = reject('ENOTDIR');
    
    const [error] = await tryToCatch(renameFile, '/t/hello.zip/Á.txt', '/t/hello.zip/á.txt', {}, {
        rename,
    });
    
    t.equal(error.code, 'ENOTSUP');
    t.end();
});

test('cloudcmd: rest: rename-file: case-only: normalization', async (t) => {
    const rename = reject('ENOTDIR');
    
    const [error] = await tryToCatch(renameFile, '/t/hello.zip/\u00E9.txt', '/t/hello.zip/e\u0301.txt', {}, {
        rename,
    });
    
    t.equal(error.code, 'ENOTSUP');
    t.end();
});

test('cloudcmd: rest: rename-file: EXDEV: different name', async (t) => {
    const rename = reject('EXDEV');
    const events = [];
    
    const readStat = stub(async (path) => {
        if (path === '/b')
            throw createError('ENOENT');
        
        return createStat();
    });
    
    const read = stub(
        stub().resolves('stream'),
    );
    
    const write = stub(async () => events.push('write'));
    const remove = stub(async () => events.push('remove'));
    
    await renameFile('/a', '/b', {}, {
        rename,
        readStat,
        read,
        write,
        remove,
    });
    const result = events;
    
    const expected = [
        'write',
        'remove',
    ];
    
    t.deepEqual(result, expected);
    t.end();
});

test('cloudcmd: rest: rename-file: source not found', async (t) => {
    const rename = reject('ENOTDIR');
    const readStat = reject('ENOENT');
    
    const [error] = await tryToCatch(renameFile, '/a', '/b', {}, {
        rename,
        readStat,
    });
    
    t.equal(error.code, 'ENOENT');
    t.end();
});

test('cloudcmd: rest: rename-file: directory', async (t) => {
    const rename = reject('ENOTDIR');
    const readStat = stub(async () => createStat({
        isDirectory: () => true,
    }));
    
    const write = stub();
    
    const [error] = await tryToCatch(renameFile, '/a', '/b', {}, {
        rename,
        readStat,
        write,
    });
    
    const message = `ENOTSUP: directory rename is not supported inside archives, images and remote mounts, rename '/a' -> '/b'`;
    
    const result = {
        code: error.code,
        message: error.message,
        written: write.called,
    };
    
    const expected = {
        code: 'ENOTSUP',
        message,
        written: false,
    };
    
    t.deepEqual(result, expected);
    t.end();
});

test('cloudcmd: rest: rename-file: target exists', async (t) => {
    const rename = reject('ENOTDIR');
    const readStat = stub(async () => createStat());
    const write = stub();
    const remove = stub();
    
    const [error] = await tryToCatch(renameFile, '/a', '/b', {}, {
        rename,
        readStat,
        write,
        remove,
    });
    
    const result = {
        code: error.code,
        written: write.called,
        removed: remove.called,
    };
    
    const expected = {
        code: 'EEXIST',
        written: false,
        removed: false,
    };
    
    t.deepEqual(result, expected);
    t.end();
});

test('cloudcmd: rest: rename-file: target exists: overwrite', async (t) => {
    const rename = reject('ENOTDIR');
    const readStat = stub(async () => createStat());
    
    const read = stub(
        stub().resolves('stream'),
    );
    
    const write = stub(
        stub().resolves(),
    );
    
    const remove = stub(
        stub().resolves(),
    );
    
    await renameFile('/a', '/b', {
        overwrite: true,
    }, {
        rename,
        readStat,
        read,
        write,
        remove,
    });
    
    t.calledWith(remove, ['/a']);
    t.end();
});

test('cloudcmd: rest: rename-file: target stat error', async (t) => {
    const rename = reject('ENOTDIR');
    const readStat = stub(async (path) => {
        if (path === '/b')
            throw createError('EACCES');
        
        return createStat();
    });
    
    const write = stub();
    
    const [error] = await tryToCatch(renameFile, '/a', '/b', {}, {
        rename,
        readStat,
        write,
    });
    
    const result = {
        code: error.code,
        written: write.called,
    };
    
    const expected = {
        code: 'EACCES',
        written: false,
    };
    
    t.deepEqual(result, expected);
    t.end();
});

test('cloudcmd: rest: rename-file: write args', async (t) => {
    const rename = reject('ENOTDIR');
    const stream = {};
    
    const readStat = stub(async (path) => {
        if (path === '/b')
            throw createError('ENOENT');
        
        return createStat({
            mode: 0o755,
            date: 5,
        });
    });
    
    const read = stub(
        stub().resolves(stream),
    );
    
    const write = stub(
        stub().resolves(),
    );
    
    const remove = stub(
        stub().resolves(),
    );
    
    await renameFile('/a', '/b', {}, {
        rename,
        readStat,
        read,
        write,
        remove,
    });
    const args = ['/b', stream, {
        mode: 0o755,
        date: 5,
    }];
    
    t.calledWith(write, args);
    t.end();
});

test('cloudcmd: rest: rename-file: read error', async (t) => {
    const rename = reject('ENOTDIR');
    const readStat = stub(async (path) => {
        if (path === '/b')
            throw createError('ENOENT');
        
        return createStat();
    });
    
    const read = reject('EACCES');
    const write = stub();
    const remove = stub();
    
    const [error] = await tryToCatch(renameFile, '/a', '/b', {}, {
        rename,
        readStat,
        read,
        write,
        remove,
    });
    
    const result = {
        code: error.code,
        written: write.called,
        removed: remove.called,
    };
    
    const expected = {
        code: 'EACCES',
        written: false,
        removed: false,
    };
    
    t.deepEqual(result, expected);
    t.end();
});

test('cloudcmd: rest: rename-file: write error: target removed', async (t) => {
    const rename = reject('ENOTDIR');
    const readStat = stub(async (path) => {
        if (path === '/b')
            throw createError('ENOENT');
        
        return createStat();
    });
    
    const read = stub(
        stub().resolves('stream'),
    );
    
    const write = reject('EIO');
    
    const remove = stub(
        stub().resolves(),
    );
    
    const [error] = await tryToCatch(renameFile, '/a', '/b', {}, {
        rename,
        readStat,
        read,
        write,
        remove,
    });
    
    const result = {
        code: error.code,
        removed: remove.args,
    };
    
    const expected = {
        code: 'EIO',
        removed: [
            ['/b'],
        ],
    };
    
    t.deepEqual(result, expected);
    t.end();
});

test('cloudcmd: rest: rename-file: write error: existing target kept', async (t) => {
    const rename = reject('ENOTDIR');
    const readStat = stub(async () => createStat());
    
    const read = stub(
        stub().resolves('stream'),
    );
    
    const write = reject('EIO');
    
    const remove = stub(
        stub().resolves(),
    );
    
    const [error] = await tryToCatch(renameFile, '/a', '/b', {
        overwrite: true,
    }, {
        rename,
        readStat,
        read,
        write,
        remove,
    });
    
    const result = {
        code: error.code,
        removed: remove.called,
    };
    
    const expected = {
        code: 'EIO',
        removed: false,
    };
    
    t.deepEqual(result, expected);
    t.end();
});

test('cloudcmd: rest: rename-file: remove error', async (t) => {
    const rename = reject('ENOTDIR');
    const readStat = stub(async (path) => {
        if (path === '/b')
            throw createError('ENOENT');
        
        return createStat();
    });
    
    const read = stub(
        stub().resolves('stream'),
    );
    
    const write = stub(
        stub().resolves(),
    );
    
    const remove = reject('EPERM');
    
    const [error] = await tryToCatch(renameFile, '/a', '/b', {}, {
        rename,
        readStat,
        read,
        write,
        remove,
    });
    
    const result = {
        code: error.code,
        message: error.message,
    };
    
    const expected = {
        code: 'EPERM',
        message: `EPERM; copy kept at '/b'`,
    };
    
    t.deepEqual(result, expected);
    t.end();
});

test('cloudcmd: rest: rename-file: integration: local', async (t) => {
    await using tmp = await createTmp();
    const from = join(tmp.dir, 'a.txt');
    
    await writeFile(from, 'hello');
    await renameFile(from, join(tmp.dir, 'b.txt'));
    
    const [error] = await tryToCatch(readStat, from);
    const target = await readText(join(tmp.dir, 'b.txt'));
    
    const result = {
        source: error.code,
        target,
    };
    
    const expected = {
        source: 'ENOENT',
        target: 'hello',
    };
    
    t.deepEqual(result, expected);
    t.end();
});

test('cloudcmd: rest: rename-file: integration: local: case-only', async (t) => {
    await using tmp = await createTmp();
    
    await writeFile(join(tmp.dir, 'A.txt'), 'hello');
    await renameFile(join(tmp.dir, 'A.txt'), join(tmp.dir, 'a.txt'));
    
    const result = await readText(join(tmp.dir, 'a.txt'));
    
    t.equal(result, 'hello');
    t.end();
});

test('cloudcmd: rest: rename-file: integration: zip', async (t) => {
    await using tmp = await createTmp();
    
    await write(join(tmp.zip, 'a.txt'), Readable.from('hello'));
    await renameFile(join(tmp.zip, 'a.txt'), join(tmp.zip, 'b.txt'));
    
    const [error] = await tryToCatch(readStat, join(tmp.zip, 'a.txt'));
    const target = await readText(join(tmp.zip, 'b.txt'));
    
    const result = {
        source: error.code,
        target,
    };
    
    const expected = {
        source: 'ENOENT',
        target: 'hello',
    };
    
    t.deepEqual(result, expected);
    t.end();
});

test('cloudcmd: rest: rename-file: integration: local to zip', async (t) => {
    await using tmp = await createTmp();
    const from = join(tmp.dir, 'local.txt');
    
    await writeFile(from, 'hello');
    await renameFile(from, join(tmp.zip, 'moved.txt'));
    
    const [error] = await tryToCatch(readStat, from);
    const target = await readText(join(tmp.zip, 'moved.txt'));
    
    const result = {
        source: error.code,
        target,
    };
    
    const expected = {
        source: 'ENOENT',
        target: 'hello',
    };
    
    t.deepEqual(result, expected);
    t.end();
});

test('cloudcmd: rest: rename-file: integration: zip to local', async (t) => {
    await using tmp = await createTmp();
    const to = join(tmp.dir, 'out.txt');
    
    await write(join(tmp.zip, 'a.txt'), Readable.from('hello'));
    await renameFile(join(tmp.zip, 'a.txt'), to);
    
    const [error] = await tryToCatch(readStat, join(tmp.zip, 'a.txt'));
    const target = await readText(to);
    
    const result = {
        source: error.code,
        target,
    };
    
    const expected = {
        source: 'ENOENT',
        target: 'hello',
    };
    
    t.deepEqual(result, expected);
    t.end();
});

test('cloudcmd: rest: rename-file: integration: zip: case-only', async (t) => {
    await using tmp = await createTmp();
    
    await write(join(tmp.zip, 'Readme.md'), Readable.from('hello'));
    
    const [error] = await tryToCatch(renameFile, join(tmp.zip, 'Readme.md'), join(tmp.zip, 'readme.md'));
    const source = await readText(join(tmp.zip, 'Readme.md'));
    
    const result = {
        code: error.code,
        source,
    };
    
    const expected = {
        code: 'ENOTSUP',
        source: 'hello',
    };
    
    t.deepEqual(result, expected);
    t.end();
});

test('cloudcmd: rest: rename-file: integration: dropbox: case-only', async (t) => {
    await using tmp = await createTmp();
    const mount = join(tmp.dir, 'work.dropbox');
    
    await writeFile(mount, '{"token":"fake-token"}');
    
    const [error] = await tryToCatch(renameFile, join(mount, 'Readme.md'), join(mount, 'readme.md'));
    
    t.equal(error.code, 'ENOTSUP');
    t.end();
});

test('cloudcmd: rest: rename-file: integration: zip: target exists', async (t) => {
    await using tmp = await createTmp();
    
    await write(join(tmp.zip, 'a.txt'), Readable.from('a'));
    await write(join(tmp.zip, 'b.txt'), Readable.from('b'));
    
    const [error] = await tryToCatch(renameFile, join(tmp.zip, 'a.txt'), join(tmp.zip, 'b.txt'));
    
    t.equal(error.code, 'EEXIST');
    t.end();
});

test('cloudcmd: rest: rename-file: integration: zip: overwrite', async (t) => {
    await using tmp = await createTmp();
    
    await write(join(tmp.zip, 'a.txt'), Readable.from('a'));
    await write(join(tmp.zip, 'b.txt'), Readable.from('b'));
    await renameFile(join(tmp.zip, 'a.txt'), join(tmp.zip, 'b.txt'), {
        overwrite: true,
    });
    
    const result = await readText(join(tmp.zip, 'b.txt'));
    
    t.equal(result, 'a');
    t.end();
});

test('cloudcmd: rest: rename-file: integration: zip: no source', async (t) => {
    await using tmp = await createTmp();
    
    const [error] = await tryToCatch(renameFile, join(tmp.zip, 'nope.txt'), join(tmp.zip, 'b.txt'));
    
    t.equal(error.code, 'ENOENT');
    t.end();
});
