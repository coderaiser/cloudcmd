import {test} from 'supertape';
import * as entity from '#common/entity';

test('cloudcmd: entity: encode', (t) => {
    const result = entity.encode('<hello> ');
    const expected = '&lt;hello&gt; ';
    
    t.equal(result, expected, 'should encode entity');
    t.end();
});

test('cloudcmd: entity: {{}}', (t) => {
    const result = entity.encode('{{}}');
    const expected = '&lcub;&lcub;&rcub;&rcub;';
    
    t.equal(result, expected, 'should encode entity');
    t.end();
});

test('cloudcmd: entity: decode', (t) => {
    const result = entity.decode('&lt;hello&gt; ');
    const expected = '<hello> ';
    
    t.equal(result, expected, 'should decode entity');
    t.end();
});

test('cloudcmd: entity: encode quote', (t) => {
    const result = entity.encode('"hello"');
    const expected = '&quot;hello&quot;';
    
    t.equal(result, expected, 'should encode entity');
    t.end();
});

test('cloudcmd: entity: encode ampersand', (t) => {
    const result = entity.encode('Tom & Jerry');
    const expected = 'Tom &amp; Jerry';
    
    t.equal(result, expected, 'should encode entity');
    t.end();
});

test('cloudcmd: entity: encode single quote', (t) => {
    const result = entity.encode(`it's`);
    const expected = 'it&#39;s';
    
    t.equal(result, expected, 'should encode entity');
    t.end();
});

test('cloudcmd: entity: encode pre-encoded entity does not resurrect on decode', (t) => {
    const encoded = entity.encode('&lt;img src=1 onerror=alert(1)&gt;');
    const decoded = entity.decode(encoded);
    
    t.equal(decoded, '&lt;img src=1 onerror=alert(1)&gt;', 'should round-trip without turning into a live tag');
    t.end();
});

test('cloudcmd: entity: encode/decode round trip for literal entity-like text', (t) => {
    const str = '&lt;hello&gt;';
    const result = entity.decode(entity.encode(str));
    
    t.equal(result, str, 'should round trip');
    t.end();
});
