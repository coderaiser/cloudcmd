import test from 'supertape';
import {createDepStore} from './depstore.js';

test('depstore: returns false without a name', (t) => {
    const store = createDepStore();

    t.equal(store(), false);
    t.equal(store(''), false);
    t.end();
});

test('depstore: reads a missing dependency', (t) => {
    const store = createDepStore();

    t.equal(store('missing'), undefined);
    t.end();
});

test('depstore: stores, reads and replaces dependencies by name', (t) => {
    const store = createDepStore();

    store('first', 1);
    store('second', 2);
    t.equal(store('first'), 1);
    t.equal(store('second'), 2);

    store('first', 3);
    t.equal(store('first'), 3);
    t.equal(store('second'), 2);
    t.end();
});
