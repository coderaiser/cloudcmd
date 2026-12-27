import {Buffer} from 'node:buffer';
import criton from 'criton';
import {test, stub} from 'supertape';
import auth from './auth.js';

const createReq = (url) => ({
    originalUrl: url,
    url,
});

test('cloudcmd: auth: no auth configured: should call next', (t) => {
    const config = stub().returns(false);
    const req = createReq('/json/config.json');
    const res = {};
    const next = stub();
    
    auth(config)(req, res, next);
    
    t.ok(next.called, 'should call next');
    t.end();
});

test('cloudcmd: auth: public url: should still require authentication', (t) => {
    const config = (name) => ({
        auth: true,
        username: 'root',
        password: 'secret',
    }[name]);
    
    const req = {
        originalUrl: '/public/manifest.json',
        url: '/public/manifest.json',
        headers: {},
    };
    
    const res = {
        statusCode: 200,
        setHeader: stub(),
        writeHead: stub(),
        end: stub(),
    };
    
    const next = stub();
    
    auth(config)(req, res, next);
    
    t.notCalled(next, 'should not call next without credentials');
    t.end();
});

test('cloudcmd: auth: traversal under /public/: should still require authentication', (t) => {
    const config = (name) => ({
        auth: true,
        username: 'root',
        password: 'secret',
    }[name]);
    
    const req = {
        originalUrl: '/public/../json/config.json',
        url: '/public/../json/config.json',
        headers: {},
    };
    
    const res = {
        statusCode: 200,
        setHeader: stub(),
        writeHead: stub(),
        end: stub(),
    };
    
    const next = stub();
    
    auth(config)(req, res, next);
    
    t.notCalled(next, 'should not call next without credentials');
    t.end();
});

const basicHeader = (name, pass) => {
    const encodedString = Buffer
        .from(`${name}:${pass}`)
        .toString('base64');
    
    return `Basic ${encodedString}`;
};

const createAuthConfig = () => (name) => ({
    auth: true,
    username: 'root',
    password: criton('secret', 'sha512WithRSAEncryption'),
    algo: 'sha512WithRSAEncryption',
}[name]);

const createRes = () => ({
    statusCode: 200,
    setHeader: stub(),
    writeHead: stub(),
    end: stub(),
});

const attempt = (middle, password) => {
    const req = {
        originalUrl: '/api/v1/config',
        url: '/api/v1/config',
        headers: {
            authorization: basicHeader('root', password),
        },
    };
    
    const res = createRes();
    const next = stub();
    
    middle(req, res, next);
    
    return {
        res,
        next,
    };
};

test('cloudcmd: auth: right password: should call next', (t) => {
    const middle = auth(createAuthConfig());
    const {next} = attempt(middle, 'secret');
    
    t.ok(next.called);
    t.end();
});

test('cloudcmd: auth: too many failures: should not call next', (t) => {
    const middle = auth(createAuthConfig(), {
        maxFailures: 3,
        windowMs: 60_000,
    });
    
    attempt(middle, 'wrong0');
    attempt(middle, 'wrong1');
    attempt(middle, 'wrong2');
    
    const {next} = attempt(middle, 'wrong3');
    
    t.notCalled(next, 'should not call next');
    t.end();
});

test('cloudcmd: auth: too many failures: right password should not be accepted while locked', (t) => {
    const middle = auth(createAuthConfig(), {
        maxFailures: 3,
        windowMs: 60_000,
    });
    
    attempt(middle, 'wrong0');
    attempt(middle, 'wrong1');
    attempt(middle, 'wrong2');
    
    const {next} = attempt(middle, 'secret');
    
    t.notCalled(next, 'locked state must not be an oracle for the right password');
    t.end();
});

test('cloudcmd: auth: too many failures: should set Retry-After', (t) => {
    const middle = auth(createAuthConfig(), {
        maxFailures: 1,
        windowMs: 60_000,
    });
    
    attempt(middle, 'wrong');
    const {res} = attempt(middle, 'wrong');
    
    t.calledWith(res.setHeader, ['Retry-After', 60]);
    t.end();
});

test('cloudcmd: auth: failures are counted regardless of source address', (t) => {
    const middle = auth(createAuthConfig(), {
        maxFailures: 3,
        windowMs: 60_000,
    });
    
    middle({
        originalUrl: '/api/v1/config',
        url: '/api/v1/config',
        ip: '10.0.0.0',
        headers: {
            'authorization': basicHeader('root', 'wrong0'),
            'x-forwarded-for': '10.0.0.0',
        },
    }, createRes(), stub());
    
    middle({
        originalUrl: '/api/v1/config',
        url: '/api/v1/config',
        ip: '10.0.0.1',
        headers: {
            'authorization': basicHeader('root', 'wrong1'),
            'x-forwarded-for': '10.0.0.1',
        },
    }, createRes(), stub());
    
    middle({
        originalUrl: '/api/v1/config',
        url: '/api/v1/config',
        ip: '10.0.0.2',
        headers: {
            'authorization': basicHeader('root', 'wrong2'),
            'x-forwarded-for': '10.0.0.2',
        },
    }, createRes(), stub());
    
    const {res} = attempt(middle, 'wrong');
    
    t.equal(res.statusCode, 429);
    t.end();
});

test('cloudcmd: auth: failures expire after the window', (t) => {
    let time = 0;
    
    const middle = auth(createAuthConfig(), {
        maxFailures: 2,
        windowMs: 1000,
        now: () => time,
    });
    
    attempt(middle, 'wrong1');
    attempt(middle, 'wrong2');
    
    time = 1001;
    
    const {next} = attempt(middle, 'secret');
    
    t.ok(next.called);
    t.end();
});

test('cloudcmd: auth: request without credentials: should not count as failure', (t) => {
    const middle = auth(createAuthConfig(), {
        maxFailures: 2,
        windowMs: 60_000,
    });
    
    middle({
        originalUrl: '/',
        url: '/',
        headers: {},
    }, createRes(), stub());
    
    middle({
        originalUrl: '/',
        url: '/',
        headers: {},
    }, createRes(), stub());
    
    middle({
        originalUrl: '/',
        url: '/',
        headers: {},
    }, createRes(), stub());
    
    middle({
        originalUrl: '/',
        url: '/',
        headers: {},
    }, createRes(), stub());
    
    middle({
        originalUrl: '/',
        url: '/',
        headers: {},
    }, createRes(), stub());
    
    const {next} = attempt(middle, 'secret');
    
    t.ok(next.called);
    t.end();
});

test('cloudcmd: auth: too many failures: should answer 429', (t) => {
    const middle = auth(createAuthConfig(), {
        maxFailures: 1,
        windowMs: 60_000,
    });
    
    attempt(middle, 'wrong');
    const {res} = attempt(middle, 'wrong');
    
    t.equal(res.statusCode, 429);
    t.end();
});
