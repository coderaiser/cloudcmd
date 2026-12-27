import {spawnSync} from 'node:child_process';
import {
    mkdtempDisposableSync,
    writeFileSync,
} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import process from 'node:process';
import {test} from 'supertape';
import info from '../package.json' with {
    type: 'json',
};

const cliPath = new URL('cloudcmd.js', import.meta.url).pathname;

test('cloudcmd: bin: cli: -h', (t) => {
    const {stdout} = spawnSync(cliPath, ['-h'], {
        encoding: 'utf8',
    });
    
    t.match(stdout, `Options`);
    t.end();
});

test('cloudcmd: bin: cli: -v', (t) => {
    const {version} = info;
    const {stdout} = spawnSync(cliPath, ['-v'], {
        encoding: 'utf8',
    });
    
    t.match(stdout, `v${version}`);
    t.end();
});

const readConfig = (args, env = {}) => {
    using home = mkdtempDisposableSync(join(tmpdir(), 'cloudcmd-'));
    
    const {stdout} = spawnSync(cliPath, [
        ...args,
        '--show-config',
        '--no-server',
    ], {
        encoding: 'utf8',
        env: {
            ...process.env,
            ...env,
            HOME: home.path,
        },
    });
    
    return stdout;
};

test('cloudcmd: bin: cli: --packer', (t) => {
    const stdout = readConfig(['--packer', 'zip']);
    
    t.match(stdout, /packer\s+\| zip/);
    t.end();
});

test('cloudcmd: bin: cli: --no-zip', (t) => {
    const stdout = readConfig(['--no-zip']);
    
    t.match(stdout, /zip\s+\| false/);
    t.end();
});

test('cloudcmd: bin: cli: env: CLOUDCMD_KEYS_PANEL=false', (t) => {
    const stdout = readConfig([], {
        CLOUDCMD_KEYS_PANEL: 'false',
    });
    
    t.match(stdout, /keysPanel\s+\| false/);
    t.end();
});

test('cloudcmd: bin: cli: --engine: default', (t) => {
    const stdout = readConfig([]);
    
    t.match(stdout, /engine\s+\| rendy/);
    t.end();
});

test('cloudcmd: bin: cli: --engine putout', (t) => {
    const stdout = readConfig(['--engine', 'putout']);
    
    t.match(stdout, /engine\s+\| putout/);
    t.end();
});

test('cloudcmd: bin: cli: env: CLOUDCMD_ENGINE=putout', (t) => {
    const stdout = readConfig([], {
        CLOUDCMD_ENGINE: 'putout',
    });
    
    t.match(stdout, /engine\s+\| putout/);
    t.end();
});

test('cloudcmd: bin: cli: --password', (t) => {
    const stdout = readConfig(['--password', 'hello']);
    
    t.match(stdout, /password\s+\| \w{20}/);
    t.end();
});

test('cloudcmd: bin: cli: --root: --log', (t) => {
    const stdout = readConfig(['--root', tmpdir(), '--log']);
    
    t.match(stdout, `root: ${tmpdir()}`);
    t.end();
});

test('cloudcmd: bin: cli: --port hello: exit', (t) => {
    const {status} = spawnSync(cliPath, ['--port', 'hello', '--no-server'], {
        encoding: 'utf8',
    });
    
    t.notEqual(status, 0);
    t.end();
});

test('cloudcmd: bin: cli: --hello: exit', (t) => {
    const {status} = spawnSync(cliPath, ['--hello', '--no-server'], {
        encoding: 'utf8',
    });
    
    t.notEqual(status, 0);
    t.end();
});

test('cloudcmd: bin: cli: --config', (t) => {
    using dir = mkdtempDisposableSync(join(tmpdir(), 'cloudcmd-config-'));
    const path = join(dir.path, 'config.json');
    
    writeFileSync(path, '{"editor": "deepword"}');
    const stdout = readConfig(['--config', path]);
    
    t.match(stdout, /editor\s+\| deepword/);
    t.end();
});
