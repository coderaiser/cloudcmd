import {globSync} from 'node:fs';
import {test} from 'supertape';
import madrun from '../.madrun.js';

const getStringWithoutQuotes = (a) => a.slice(1, -1);

test('cloudcmd: madrun: test: runs test directory', (t) => {
    const [, command] = madrun.test();
    const patterns = command
        .match(/'[^']+'/g)
        .map(getStringWithoutQuotes);
    
    const files = globSync(patterns);
    
    t.match(files.join(), 'test/static.js');
    t.end();
});
