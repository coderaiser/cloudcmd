import {test} from 'supertape';
import {toContent} from './value.js';

const raw = ['config'];

test('cloudcmd: server: markup: value: toContent: script: raw data: </script> breakout', (t) => {
    const data = {
        config: `{"name":"</script><script>alert(document.cookie)</script>"}`,
    };
    
    const content = toContent('config', {data, raw}, true);
    
    t.notMatch(content, '</script>', 'should not let raw script data close the enclosing <script> tag');
    t.end();
});

test('cloudcmd: server: markup: value: toContent: script: raw data: is still valid once decoded', (t) => {
    const data = {
        config: `{"name":"</script><script>alert(document.cookie)</script>"}`,
    };
    
    const content = toContent('config', {data, raw}, true);
    const parsed = JSON.parse(content);
    
    t.equal(parsed.name, '</script><script>alert(document.cookie)</script>', 'should preserve the original value once parsed as JSON');
    t.end();
});

test('cloudcmd: server: markup: value: toContent: script: raw data: no special chars: unchanged', (t) => {
    const data = {
        config: `{"a":1}`,
    };
    
    const content = toContent('config', {data, raw}, true);
    
    t.equal(content, `{"a":1}`, 'should not change content when there is nothing to escape');
    t.end();
});

test('cloudcmd: server: markup: value: toContent: markup: not raw: escaped', (t) => {
    const data = {
        title: '<b>x</b>',
    };
    
    const content = toContent('title', {data, raw: []}, false);
    
    t.notMatch(content, '<b>', 'should escape markup for non-raw data');
    t.end();
});
