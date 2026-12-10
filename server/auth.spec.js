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
