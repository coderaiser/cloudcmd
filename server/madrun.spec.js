import {globSync} from 'node:fs';
import {test} from 'supertape';
import madrun from '../.madrun.js';

test('cloudcmd: madrun: test: runs test directory', (t) => {
    const [, command] = madrun.test();
    const patterns = command.match(/'[^']+'/g).map((a) => a.slice(1, -1));
    const files = globSync(patterns);
    
    t.match(files.join(), 'test/static.js');
    t.end();
});
