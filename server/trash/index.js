import {createHash} from 'node:crypto';
import {lstatSync, realpathSync} from 'node:fs';
import process from 'node:process';
import {
    lstat,
    mkdir,
    mkdtemp,
    readdir,
    readFile,
    realpath,
    rename,
    rm,
    stat,
    writeFile,
} from 'node:fs/promises';
import {
    basename,
    dirname,
    isAbsolute,
    join,
    relative,
    resolve,
    sep,
} from 'node:path';
import {tryToCatch} from 'try-to-catch';
import {transfer} from './transfer.js';
import {
    deviceOf as defaultDeviceOf,
    readMountPoints,
} from './filesystem.js';

const isUndefined = (a) => typeof a === 'undefined';

const {getuid, platform} = process;
const isWindows = platform === 'win32';
const itemName = /^item-[a-z\d]{6,}$/i;
const entryId = /^(?:([a-f\d]{10})~)?(item-[a-z\d]{6,})$/i;
const isString = (a) => typeof a === 'string';

export function trashError(code, message) {
    return Object.assign(Error(message), {
        code,
    });
}

function contains(dir, file) {
    const path = relative(dir, file);
    return !isAbsolute(path) && path !== '..' && !path.startsWith(`..${sep}`);
}

function overlaps(a, b) {
    return contains(a, b) || contains(b, a);
}

async function saveEntry(dir, from, payload, data) {
    await writeFile(join(dir, 'entry.json'), JSON.stringify(data), {
        flag: 'wx',
        mode: 0o600,
        flush: true,
    });
    await rename(from, payload);
}

function checkName(name) {
    if (!isString(name) || !name || name === '.' || name === '..' || /[/\0]/.test(name))
        throw trashError('EINVAL', 'Invalid file name');
    
    if (isWindows && (/[\\:]/.test(name) || /[. ]$/.test(name)))
        throw trashError('EINVAL', 'Invalid file name');
}

function splitPath(path) {
    if (!isString(path) || !path.startsWith('/'))
        throw trashError('EINVAL', 'Expected a path relative to the file panel root');
    
    const parts = [];
    
    for (const name of path.split('/')) {
        if (!name)
            continue;
        
        checkName(name);
        parts.push(name);
    }
    
    return parts;
}

async function exists(path) {
    const [error] = await tryToCatch(lstat, path);
    
    if (error?.code === 'ENOENT')
        return false;
    
    if (error)
        throw error;
    
    return true;
}

const hashOf = (filesystem) => createHash('sha256')
    .update(filesystem)
    .digest('hex')
    .slice(0, 10);

export function createTrash({root, trashPath, publicPath, perFilesystem = false, deviceOf = defaultDeviceOf, mountPoints = readMountPoints}) {
    if (!isString(trashPath) || !isAbsolute(trashPath))
        throw Error('trashPath must be an absolute path');
    
    if (isWindows && root === '/')
        throw Error('Trash requires a file panel root on one drive');
    
    if (perFilesystem && mountPoints === readMountPoints && platform !== 'linux')
        throw Error('A trash for each filesystem requires Linux');
    
    const rootPath = resolve(root);
    const realRoot = realpathSync(rootPath);
    const realPublic = publicPath && realpathSync(publicPath);
    const storage = realpathSync(trashPath);
    const storageStat = lstatSync(storage);
    
    if (!lstatSync(realRoot).isDirectory() || !storageStat.isDirectory())
        throw Error('The file panel root and trashPath must be directories');
    
    if (overlaps(realRoot, storage) || realPublic && overlaps(realPublic, storage))
        throw Error('trashPath must be separate from the file panel root and the application files');
    
    if (getuid && (storageStat.uid !== getuid() || storageStat.mode & 0o077))
        throw Error('trashPath must be owned by the server user with permissions 0700');
    
    const busy = new Set();
    const trashName = `.Trash-${getuid ? getuid() : 'user'}`;
    let storageDevice;
    
    async function checkStorage() {
        const info = await lstat(storage);
        
        if (!info.isDirectory() || info.dev !== storageStat.dev || info.ino !== storageStat.ino || getuid && (info.uid !== getuid() || info.mode & 0o077))
            throw trashError('EACCES', 'The trash directory has changed');
    }
    
    const main = {
        dir: storage,
        prefix: '',
    };
    
    async function getStorageDevice() {
        if (isUndefined(storageDevice))
            storageDevice = await deviceOf(storage);
        
        return storageDevice;
    }
    
    async function checkDir(dir) {
        const canonical = await realpath(dir);
        
        if (!contains(realRoot, canonical) || !(await stat(canonical)).isDirectory())
            throw trashError('EACCES', 'Directory is outside the file panel root or is not a directory');
        
        return canonical;
    }
    
    async function filesystemStore(mount) {
        const filesystem = '/' + relative(realRoot, mount)
            .split(sep)
            .join('/');
        
        return {
            dir: join(mount, trashName),
            device: await deviceOf(mount),
            filesystem,
            prefix: hashOf(filesystem),
        };
    }
    
    async function checkFilesystemStore(store) {
        const info = await lstat(store.dir);
        
        if (!info.isDirectory() || getuid && (info.uid !== getuid() || info.mode & 0o077) || store.device !== await deviceOf(store.dir))
            throw trashError('EACCES', `The trash folder on ${store.filesystem} is not private to the server user`);
        
        if (realPublic && overlaps(realPublic, store.dir))
            throw trashError('EACCES', 'The trash folder must be separate from the application files');
    }
    
    async function openFilesystemStore(mount) {
        const store = await filesystemStore(mount);
        const [error] = await tryToCatch(checkFilesystemStore, store);
        
        if (error?.code !== 'ENOENT') {
            if (error)
                throw error;
            
            return store;
        }
        
        const [mkdirError] = await tryToCatch(mkdir, store.dir, {
            mode: 0o700,
        });
        
        if (mkdirError && mkdirError.code !== 'EEXIST')
            throw trashError('ENOTRASH', `Cannot create a trash folder on ${store.filesystem}: ${mkdirError.code}`);
        
        await checkFilesystemStore(store);
        
        return store;
    }
    
    async function mountOf(directory) {
        const device = await deviceOf(directory);
        let mount = directory;
        
        while (mount !== realRoot && device === await deviceOf(dirname(mount)))
            mount = dirname(mount);
        
        return mount;
    }
    
    async function locate(directory) {
        if (!perFilesystem || await deviceOf(directory) === await getStorageDevice())
            return main;
        
        return await openFilesystemStore(await mountOf(directory));
    }
    
    async function discover() {
        if (!perFilesystem)
            return [];
        
        const stores = [];
        const seen = new Set();
        const mainDevice = await getStorageDevice();
        
        for (const mount of new Set(await mountPoints())) {
            if (!contains(realRoot, mount))
                continue;
            
            const [error, found] = await tryToCatch(findStore, mount, mainDevice);
            
            if (error || !found || seen.has(found.key))
                continue;
            
            seen.add(found.key);
            stores.push(found.store);
        }
        
        return stores;
    }
    
    async function findStore(mount, mainDevice) {
        const device = await deviceOf(mount);
        
        if (device === mainDevice || mount !== realRoot && device === await deviceOf(dirname(mount)))
            return null;
        
        const store = await filesystemStore(mount);
        
        await checkFilesystemStore(store);
        const {dev, ino} = await lstat(store.dir);
        
        return {
            store,
            key: `${dev}:${ino}`,
        };
    }
    
    async function move(source) {
        await checkStorage();
        const path = resolve(source);
        const base = contains(rootPath, path) ? rootPath : realRoot;
        
        if (!contains(base, path) || !relative(base, path))
            throw trashError('EACCES', 'Cannot move this path to trash');
        
        const name = basename(path);
        checkName(name);
        
        const parent = await checkDir(dirname(path));
        const from = join(parent, name);
        const info = await lstat(from);
        
        if (!info.isFile() && !info.isDirectory() && !info.isSymbolicLink())
            throw trashError('ENOTSUP', 'This file type cannot be moved to trash');
        
        if (perFilesystem && relative(realRoot, from).split(sep).includes(trashName))
            throw trashError('EPERM', 'Cannot move a trash folder or its content to trash');
        
        const store = await locate(parent);
        const dir = await mkdtemp(join(store.dir, 'item-'));
        const payload = join(dir, 'payload');
        
        const data = {
            root: realRoot,
            path: '/' + relative(base, path)
                .split(sep)
                .join('/'),
            deletedAt: new Date().toISOString(),
            type: info.isDirectory() ? 'directory' : info.isSymbolicLink() ? 'link' : 'file',
            size: info.size,
        };
        
        const [error] = await tryToCatch(saveEntry, dir, from, payload, data);
        
        if (error) {
            if (!await exists(payload))
                await tryToCatch(rm, dir, {
                    recursive: true,
                    force: true,
                });
            
            throw error;
        }
    }
    
    async function removeFiles(path, names) {
        if (isUndefined(names))
            return await move(path);
        
        if (!Array.isArray(names))
            throw trashError('EINVAL', 'Expected an array of file names');
        
        for (const name of names)
            checkName(name);
        
        for (const name of names)
            await move(join(path, name));
    }
    
    async function remove(path, names) {
        const [error] = await tryToCatch(removeFiles, path, names);
        
        if (error?.code === 'EXDEV')
            throw trashError('EXDEV', 'Cannot move to trash across filesystems');
        
        if (error?.path)
            throw trashError(error.code, `Could not move to trash (${error.code})`);
        
        if (error)
            throw error;
    }
    
    async function locateEntry(id) {
        const match = isString(id) && entryId.exec(id);
        
        if (!match)
            throw trashError('EINVAL', 'Invalid trash entry ID');
        
        const [, prefix, name] = match;
        
        if (!prefix) {
            await checkStorage();
            return {
                store: main,
                name,
            };
        }
        
        for (const store of await discover()) {
            if (store.prefix === prefix.toLowerCase())
                return {
                    store,
                    name,
                };
        }
        
        throw trashError('ENOENT', 'Trash entry not found');
    }
    
    async function read(store, name) {
        const dir = join(store.dir, name);
        const payload = join(dir, 'payload');
        const info = await lstat(dir);
        
        if (!info.isDirectory() || !await exists(payload))
            throw trashError('ENOENT', 'Trash entry not found');
        
        const record = JSON.parse(await readFile(join(dir, 'entry.json'), 'utf8'));
        
        if (record.root !== realRoot)
            throw trashError('ENOENT', 'Trash entry not found');
        
        const parts = splitPath(record.path);
        const entryName = parts.pop();
        
        checkName(entryName);
        
        if (!isString(record.deletedAt) || !Number.isFinite(Date.parse(record.deletedAt)))
            throw trashError('EIO', 'Invalid trash entry metadata');
        
        const entry = {
            id: store.prefix ? `${store.prefix}~${name}` : name,
            name: entryName,
            path: record.path,
            deletedAt: record.deletedAt,
            type: record.type,
            size: record.size,
            ...store.filesystem && {
                filesystem: store.filesystem,
            },
        };
        
        return {
            dir,
            payload,
            entry,
            parts,
        };
    }
    
    async function listStore(store) {
        const [error, names] = await tryToCatch(readdir, store.dir);
        const result = [];
        
        if (error?.code === 'ENOENT' && store !== main)
            return result;
        
        if (error)
            throw error;
        
        for (const name of names) {
            if (!itemName.test(name))
                continue;
            
            const [readError, data] = await tryToCatch(read, store, name);
            
            if (readError?.code === 'ENOENT')
                continue;
            
            if (readError)
                throw readError;
            
            result.push(data.entry);
        }
        
        return result;
    }
    
    async function list() {
        await checkStorage();
        const result = await listStore(main);
        
        for (const store of await discover())
            result.push(...await listStore(store));
        
        return result.sort((a, b) => b.deletedAt.localeCompare(a.deletedAt) || a.id.localeCompare(b.id));
    }
    
    async function transferEntry(id, to, restore) {
        const {store, name} = await locateEntry(id);
        const {
            dir,
            payload,
            entry,
            parts,
        } = await read(store, name);
        
        const target = restore ? parts : splitPath(to);
        const destinationDir = await checkDir(join(realRoot, ...target));
        const destination = join(destinationDir, entry.name);
        
        if (restore && (await lstat(payload)).dev !== (await stat(destinationDir)).dev)
            throw trashError('EXDEV', 'Cannot restore across filesystems');
        
        await transfer(payload, destination);
        
        if (restore) {
            const retired = join(store.dir, `restored-${name}`);
            await rename(dir, retired);
            await tryToCatch(rm, retired, {
                recursive: true,
                force: true,
            });
        }
        
        return entry;
    }
    
    async function send(id, to, restore = false) {
        if (busy.has(id))
            throw trashError('EBUSY', 'Trash entry is already in use');
        
        busy.add(id);
        const [error, entry] = await tryToCatch(transferEntry, id, to, restore);
        
        busy.delete(id);
        
        if (error)
            throw error;
        
        return entry;
    }
    
    return {
        remove,
        list,
        copy: async (id, to) => await send(id, to),
        restore: async (id) => await send(id, null, true),
    };
}
