import fs from 'node:fs';
import test from 'supertape';
import {getColumns, isDev} from './columns.js';

const __dirname = import.meta.dirname;

test('columns: prod', (t) => {
    const columns = getColumns({
        isDev: false,
    });
    
    t.equal(columns[''], '');
    t.end();
});

test('columns: dev', (t) => {
    const columns = getColumns({
        isDev: true,
    });
    
    const css = fs.readFileSync(`${__dirname}/../css/columns/name-size-date.css`, 'utf8');
    
    t.match(columns['name-size-date'], css);
    t.end();
});

test('columns: no args', (t) => {
    const currentIsDev = isDev();
    isDev(true);
    const columns = getColumns();
    
    const css = fs.readFileSync(`${__dirname}/../css/columns/name-size-date.css`, 'utf8');
    isDev(currentIsDev);
    
    t.match(columns['name-size-date'], css);
    t.end();
});
