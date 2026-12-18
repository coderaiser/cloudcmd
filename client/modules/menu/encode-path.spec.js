import {test} from 'supertape';
import {encodePath} from './encode-path.js';

test('cloudcmd: client: menu: encodePath: plain', (t) => {
    const result = encodePath('/config.ini');
    const expected = '/config.ini';
    
    t.equal(result, expected);
    t.end();
});

test('cloudcmd: client: menu: encodePath: space', (t) => {
    const result = encodePath('/my file.ini');
    const expected = '/my%20file.ini';
    
    t.equal(result, expected);
    t.end();
});

test('cloudcmd: client: menu: encodePath: hash', (t) => {
    const result = encodePath('/my file #1.ini');
    const expected = '/my%20file%20%231.ini';
    
    t.equal(result, expected);
    t.end();
});

test('cloudcmd: client: menu: encodePath: question mark', (t) => {
    const result = encodePath('/what?.ini');
    const expected = '/what%3F.ini';
    
    t.equal(result, expected);
    t.end();
});

test('cloudcmd: client: menu: encodePath: percent', (t) => {
    const result = encodePath('/100%.ini');
    const expected = '/100%25.ini';
    
    t.equal(result, expected);
    t.end();
});

test('cloudcmd: client: menu: encodePath: non-ascii', (t) => {
    const result = encodePath('/файл.ini');
    const expected = '/%D1%84%D0%B0%D0%B9%D0%BB.ini';
    
    t.equal(result, expected);
    t.end();
});
