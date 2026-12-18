import {constants} from 'node:fs';
import {join} from 'node:path';
import {
    chmod,
    copyFile,
    lstat,
    mkdir,
    readdir,
    readlink,
    symlink,
    utimes,
} from 'node:fs/promises';

export async function transfer(from, to) {
    const info = await lstat(from);
    
    if (info.isSymbolicLink())
        return await symlink(await readlink(from), to);
    
    if (info.isFile()) {
        await copyFile(from, to, constants.COPYFILE_EXCL);
        return await utimes(to, info.atime, info.mtime);
    }
    
    if (!info.isDirectory())
        throw Error('This file type cannot be copied from trash');
    
    await mkdir(to, {
        mode: 0o700,
    });
    
    try {
        for (const name of await readdir(from))
            await transfer(join(from, name), join(to, name));
        
        await chmod(to, info.mode);
        await utimes(to, info.atime, info.mtime);
    } catch(error) {
        throw Object.assign(Error('Transfer stopped. A partial target may remain. The trash entry was retained.', {
            cause: error,
        }), {
            code: 'EPARTIAL',
        });
    }
}
