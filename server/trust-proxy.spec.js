import {test} from 'supertape';
import {getTrustProxy} from './trust-proxy.js';

test('cloudcmd: trust-proxy: default: should be disabled', (t) => {
    const result = getTrustProxy({});
    
    t.notOk(result);
    t.end();
});

test('cloudcmd: trust-proxy: empty: should be disabled', (t) => {
    const result = getTrustProxy({
        CLOUDCMD_TRUST_PROXY: '',
    });
    
    t.notOk(result);
    t.end();
});

test('cloudcmd: trust-proxy: "false": should be disabled', (t) => {
    const result = getTrustProxy({
        CLOUDCMD_TRUST_PROXY: 'false',
    });
    
    t.notOk(result);
    t.end();
});

test('cloudcmd: trust-proxy: "0": should be disabled', (t) => {
    const result = getTrustProxy({
        CLOUDCMD_TRUST_PROXY: '0',
    });
    
    t.notOk(result);
    t.end();
});

test('cloudcmd: trust-proxy: number: should be hop count', (t) => {
    const result = getTrustProxy({
        CLOUDCMD_TRUST_PROXY: '1',
    });
    
    const expected = 1;
    
    t.equal(result, expected);
    t.end();
});

test('cloudcmd: trust-proxy: "true": should not trust every hop', (t) => {
    const result = getTrustProxy({
        CLOUDCMD_TRUST_PROXY: 'true',
    });
    
    const expected = 1;
    
    t.equal(result, expected);
    t.end();
});

test('cloudcmd: trust-proxy: subnet name or cidr: should pass through', (t) => {
    const result = getTrustProxy({
        CLOUDCMD_TRUST_PROXY: 'loopback, 10.0.0.0/8',
    });
    
    const expected = 'loopback, 10.0.0.0/8';
    
    t.equal(result, expected);
    t.end();
});
