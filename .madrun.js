import {run, cutEnv} from 'madrun';
import {defineEnv} from 'supertape/env';

const env = {
    NODE_OPTIONS: '--localstorage-file /tmp/cloudcmd-localstorage',
};

const testEnv = defineEnv({
    timeout: 7000,
    css: true,
}, {
    env,
});

const buildEnv = {
    NODE_ENV: 'production',
};

export default {
    'start': () => 'node bin/cloudcmd.js',
    'start:dev': async () => await run('start', null, {
        NODE_ENV: 'development',
    }),
    'build:start': () => run(['build:client', 'start']),
    'build:start:dev': () => run([
        'build:client:dev',
        'start:dev',
    ]),
    'lint:all': () => run('lint:progress'),
    'lint': () => 'redlint fix; putout .',
    'lint:progress': () => run('lint', '-f progress'),
    'watch:lint': () => 'nodemon -w client -w server -w test -w common -w .rspack -x "putout -s"',
    'fresh:lint': () => run('lint', '--fresh'),
    'lint:fresh': () => run('lint', '--fresh'),
    'fix:lint': async () => `putout --fix . && redlint fix`,
    'lint:ai': () => 'ningen client common server bin test',
    'fix:lint:ai': () => run('lint:ai', '--fix'),
    'lint:stream': () => run('lint', '-f stream'),
    'test': () => [testEnv, `tape '{test}/**/*.js' '{bin,client,static,common,server}/**/*.spec.js' -f fail`],
    'test:e2e': () => `tape 'test-e2e/server/**/*.js'`,
    'test:e2e:menu': () => 'playwright test --project=menu',
    'test:e2e:client': () => 'playwright test',
    'test:client': () => `tape 'test/client/**/*.js'`,
    'test:server': () => `tape 'test/**/*.js' 'server/**/*.spec.js' 'common/**/*.spec.js'`,
    'wisdom': async () => await run(['lint:all', 'build', 'test'], null, {
        CI: 1,
    }),
    'wisdom:type': () => 'bin/release.js',
    'coverage': async () => [testEnv, `c8 ${await cutEnv('test')}`],
    'coverage:report': () => 'c8 report --reporter=lcov',
    'report': () => 'c8 report --reporter=lcov',
    '6to5': () => [buildEnv, 'rspack build --config rspack.config.js'],
    '6to5:client': () => run('6to5', '--mode production'),
    '6to5:client:dev': async () => await run('6to5', '--mode development', {
        NODE_ENV: 'development',
    }),
    'pre6to5:client': () => 'rimraf dist',
    'pre6to5:client:dev': () => 'rimraf dist-dev',
    'watch:client': () => run('6to5:client', '--watch'),
    'watch:client:dev': () => run('6to5:client:dev', '--watch'),
    'watch:server': () => 'nodemon bin/cloudcmd.js',
    'watch:test': async () => [testEnv, `nodemon -w client -w server -w test -w common -x ${await cutEnv('test')}`],
    'watch:test:client': async () => `nodemon -w client -w test/client -x ${await run('test:client')}`,
    'watch:test:server': async () => `nodemon -w client -w test/client -x ${await run('test:server')}`,
    'watch:coverage': async () => [testEnv, `nodemon -w server -w test -w common -x ${await cutEnv('coverage')}`],
    'watch:fix:lint': async () => `nodemon -w client -w server -w test -w common -x '${await run('fix:lint')}'`,
    'build': async () => run('6to5:*'),
    'build:dev': async () => run('build:client:dev'),
    'build:client': () => run('6to5:client'),
    'build:client:dev': () => run('6to5:client:dev'),
    'heroku-postbuild': () => run('6to5:client'),
};
