import {test} from 'supertape';
import * as Dialog from '#dom/dialog';

const noop = () => {};
const name = '<img src=x onerror=alert(1)>.txt';
const escaped = '&lt;img src=x onerror=alert(1)&gt;.txt';

const render = (fn, ...args) => {
    const {document} = globalThis;
    let html = '';
    
    globalThis.document = {
        createElement: () => ({
            set innerHTML(value) {
                html = value;
            },
            setAttribute: noop,
            querySelector: () => null,
            addEventListener: noop,
        }),
        body: {
            appendChild: noop,
        },
    };
    
    fn(...args);
    globalThis.document = document;
    
    return html;
};

test('cloudcmd: dialog: alert: escape message', (t) => {
    const result = render(Dialog.alert, name);
    
    t.match(result, escaped);
    t.end();
});

test('cloudcmd: dialog: alert: noFiles', (t) => {
    const result = render(Dialog.alert.noFiles);
    
    t.match(result, 'No files selected!');
    t.end();
});

test('cloudcmd: dialog: alert: Error', (t) => {
    const result = render(Dialog.alert, Error(name));
    
    t.match(result, escaped);
    t.end();
});

test('cloudcmd: dialog: confirm: escape message', (t) => {
    const result = render(Dialog.confirm, `Do you want to save changes to ${name}?`);
    
    t.match(result, escaped);
    t.end();
});

test('cloudcmd: dialog: prompt: escape message', (t) => {
    const result = render(Dialog.prompt, `Copy "${name}" to`, '/tmp');
    
    t.match(result, '&lt;img');
    t.end();
});

test('cloudcmd: dialog: progress: escape message', (t) => {
    const result = render(Dialog.progress, `copy ${name}`);
    
    t.match(result, escaped);
    t.end();
});
