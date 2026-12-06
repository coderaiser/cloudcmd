import test from 'supertape';
import {createDepStore} from './depstore.js';

test('depstore: returns false without a name', (t) => {
    const store = createDepStore();
    const result = store();
    
    t.notOk(result);
    t.end();
});

test('depstore: returns false for an empty name', (t) => {
    const store = createDepStore();
    const result = store('');
    
    t.notOk(result);
    t.end();
});

test('depstore: reads a missing dependency', (t) => {
    const store = createDepStore();
    const result = store('missing');
    
    t.notOk(result);
    t.end();
});

test('depstore: stores a dependency by name', (t) => {
    const store = createDepStore();
    
    store('first', 1);
    const result = store('first');
    const expected = 1;
    
    t.equal(result, expected);
    t.end();
});

test('depstore: keeps dependency names isolated', (t) => {
    const store = createDepStore();
    
    store('first', 1);
    store('second', 2);
    
    const result = store('second');
    const expected = 2;
    
    t.equal(result, expected);
    t.end();
});

test('depstore: replaces an existing dependency', (t) => {
    const store = createDepStore();
    
    store('first', 1);
    store('first', 3);
    
    const result = store('first');
    const expected = 3;
    
    t.equal(result, expected);
    t.end();
});

test('depstore: replacing one dependency preserves the others', (t) => {
    const store = createDepStore();
    
    store('first', 1);
    store('second', 2);
    store('first', 3);
    
    const result = store('second');
    const expected = 2;
    
    t.equal(result, expected);
    t.end();
});
