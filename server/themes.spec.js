import fs from 'node:fs';
import test from 'supertape';
import {getThemes, isDev} from './theme.js';

const __dirname = import.meta.dirname;

test('themes: dev', (t) => {
    const themes = getThemes({
        isDev: true,
    });
    
    const css = fs.readFileSync(`${__dirname}/../css/themes/dark.css`, 'utf8');
    const result = themes.dark.includes(css);
    
    t.ok(result);
    t.end();
});

test('themes: no args', (t) => {
    const currentIsDev = isDev();
    isDev(true);
    const themes = getThemes();
    
    const css = fs.readFileSync(`${__dirname}/../css/themes/light.css`, 'utf8');
    isDev(currentIsDev);
    
    t.match(themes.light, css);
    t.end();
});

test('themes: production', (t) => {
    const themes = getThemes({
        isDev: false,
    });
    
    t.ok(themes.dark, 'should have dark theme');
    t.end();
});

test('themes: production: light', (t) => {
    const themes = getThemes({
        isDev: false,
    });
    
    t.ok(themes.light, 'should have light theme');
    t.end();
});
