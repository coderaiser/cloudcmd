import {readFileSync} from 'node:fs';
import autoGlobals from 'auto-globals';
import {stub} from '@cloudcmd/stub';
import {test as tape} from 'supertape';
import {
    init,
    _show,
    _listener,
    _onOverlayClick,
    _initConfig,
    _viewHtml,
    _Config,
    _createIframe,
} from './index.js';

const test = autoGlobals(tape);

test('cloudcmd: client: view: initConfig', (t) => {
    let config;
    let i = 0;
    
    const afterClose = () => ++i;
    const options = {
        afterClose,
    };
    
    config = _initConfig(options);
    config.afterClose();
    
    config = _initConfig(options);
    config.afterClose();
    
    t.equal(i, 2, 'should not change default config');
    t.end();
});

test('cloudcmd: client: view: initConfig: no options', (t) => {
    const config = _initConfig();
    const result = typeof config;
    const expected = 'object';
    
    t.equal(result, expected);
    t.end();
});

test('cloudcmd: client: view: html', (t) => {
    const open = stub();
    const modal = {
        open,
    };
    
    const src = '/hello.html';
    
    _viewHtml(src, {
        modal,
    });
    
    const [first] = open.args;
    const [arg] = first;
    const result = first;
    const expected = [arg, _Config];
    
    t.deepEqual(result, expected);
    t.end();
});

test('cloudcmd: client: view: createIframe', (t) => {
    const addEventListener = stub();
    const el = {
        addEventListener,
    };
    
    const createElement = stub().returns(el);
    const src = '/hello.html';
    
    _createIframe(src, {
        createElement,
    });
    
    const expected = {
        src,
        height: '100%',
        width: '100%',
    };
    
    t.calledWith(createElement, ['iframe', expected]);
    t.end();
});

test('cloudcmd: client: view: createIframe: returns', (t) => {
    const addEventListener = stub();
    const el = {
        addEventListener,
    };
    
    const createElement = stub().returns(el);
    
    const src = '/hello.html';
    const result = _createIframe(src, {
        createElement,
    });
    
    t.equal(result, el);
    t.end();
});

const getModal = () => ({
    open: stub(),
    close: stub(),
});

const getOverrides = (overrides = {}) => ({
    CloudCmd: {
        prefixURL: '',
        config: stub().returns(true),
        Markdown: {
            show: stub(),
        },
    },
    Info: {
        path: '/hello.txt',
        name: 'hello.txt',
        files: [],
        getData: stub().returns([null, 'data']),
    },
    events: {
        addKey: stub(),
        rmKey: stub(),
        add: stub(),
    },
    images: {
        hide: stub(),
        show: {
            load: stub(),
        },
    },
    modal: getModal(),
    createElement: stub().returns({
        append: stub(),
        addEventListener: stub(),
    }),
    createTextNode: stub(),
    ...overrides,
});

test('cloudcmd: client: view: beforeShow', (t) => {
    const unsetBind = stub();
    
    _Config.beforeShow({
        images: {
            hide: stub(),
        },
        Key: {
            unsetBind,
        },
    });
    
    t.calledOnce(unsetBind);
    t.end();
});

test('cloudcmd: client: view: beforeClose', (t) => {
    const setBind = stub();
    
    _Config.beforeClose({
        events: {
            rmKey: stub(),
        },
        Key: {
            setBind,
        },
    });
    
    t.calledOnce(setBind);
    t.end();
});

test('cloudcmd: client: view: init', async (t) => {
    const overrides = getOverrides({
        css: stub(),
    });
    
    await init(overrides);
    
    t.calledTwice(overrides.events.add);
    t.end();
});

test('cloudcmd: client: view: show: data', async (t) => {
    const overrides = getOverrides();
    
    await _show('hello', {}, overrides);
    
    t.calledOnce(overrides.modal.open);
    t.end();
});

test('cloudcmd: client: view: show: array', async (t) => {
    const append = stub();
    const overrides = getOverrides({
        createElement: stub().returns({
            append,
        }),
    });
    
    await _show(['a', 'b'], {}, overrides);
    
    t.calledWith(append, ['a', 'b']);
    t.end();
});

test('cloudcmd: client: view: show: file', async (t) => {
    const overrides = getOverrides();
    
    await _show(null, {
        raw: true,
    }, overrides);
    
    t.calledWith(overrides.createTextNode, ['data']);
    t.end();
});

test('cloudcmd: client: view: show: file: error', async (t) => {
    const overrides = getOverrides();
    
    overrides.Info.getData = stub().returns([
        Error('no'),
    ]);
    
    await _show(null, {
        raw: true,
    }, overrides);
    
    t.calledOnce(overrides.images.hide);
    t.end();
});

test('cloudcmd: client: view: show: markdown', async (t) => {
    const overrides = getOverrides();
    
    overrides.Info.path = '/hello.md';
    
    await _show(null, {}, overrides);
    
    t.calledWith(overrides.CloudCmd.Markdown.show, ['/hello.md']);
    t.end();
});

test('cloudcmd: client: view: show: html', async (t) => {
    const overrides = getOverrides();
    
    overrides.Info.path = '/hello.html';
    
    await _show(null, {}, overrides);
    
    t.calledOnce(overrides.modal.open);
    t.end();
});

test('cloudcmd: client: view: show: pdf', async (t) => {
    const overrides = getOverrides();
    
    overrides.Info.path = '/hello.pdf';
    
    await _show(null, {}, overrides);
    
    t.calledOnce(overrides.modal.open);
    t.end();
});

test('cloudcmd: client: view: show: image', async (t) => {
    const overrides = getOverrides({
        getCurrentPath: (a) => a,
    });
    
    overrides.Info.path = '/a.png';
    overrides.Info.files = [
        '/a.png',
        '/b.txt',
    ];
    
    await _show(null, {}, overrides);
    
    const [[titles]] = overrides.modal.open.args;
    const expected = [{
        href: '/fs/a.png',
        title: 'a.png',
    }];
    
    t.deepEqual(titles, expected);
    t.end();
});

const showMedia = async (name) => {
    const template = readFileSync(new URL('../../../tmpl/view/media.hbs', import.meta.url), 'utf8');
    const createElement = stub().returns({});
    
    const overrides = getOverrides({
        createElement,
        files: {
            get: stub().returns(template),
        },
    });
    
    overrides.Info.path = `/${name}`;
    overrides.Info.name = name;
    
    await _show(null, {}, overrides);
    
    const [, [, options]] = createElement.args;
    
    return options.innerHTML;
};

test('cloudcmd: client: view: show: media: escapes name', async (t) => {
    const result = await showMedia('<img src=x onerror=window.__m=1>.mp3');
    const expected = '<strong>&lt;img src=x onerror=window.__m=1&gt;.mp3</strong>';
    
    t.match(result, expected, result);
    t.end();
});

test('cloudcmd: client: view: show: media: escapes src', async (t) => {
    const result = await showMedia(`x" onerror="window.__m=2;x=''.mp3`);
    const expected = 'src="/fs/x&quot; onerror=&quot;window.__m=2;x=&#39;&#39;.mp3"';
    
    t.match(result, expected, result);
    t.end();
});

test('cloudcmd: client: view: show: media', async (t) => {
    const overrides = getOverrides({
        files: {
            get: stub().returns('{{ type }}'),
        },
    });
    
    overrides.Info.path = '/hello.mp3';
    overrides.Info.name = 'hello.mp3';
    
    await _show(null, {}, overrides);
    
    t.calledOnce(overrides.modal.open);
    t.end();
});

test('cloudcmd: client: view: show: media: error', async (t) => {
    const error = Error('no template');
    const alert = stub();
    
    const overrides = getOverrides({
        alert,
        files: {
            get: stub(() => {
                throw error;
            }),
        },
    });
    
    overrides.Info.path = '/hello.mp4';
    
    await _show(null, {}, overrides);
    
    t.calledWith(alert, [error]);
    t.end();
});

test('cloudcmd: client: view: listener: ESC', (t) => {
    const modal = getModal();
    
    _listener({
        keyCode: 27,
    }, {
        modal,
        Key: {
            ESC: 27,
        },
    });
    
    t.calledOnce(modal.close);
    t.end();
});

const click = (dom, files = []) => {
    _onOverlayClick({
        clientX: 0,
        clientY: 0,
    }, {
        dom,
        Info: {
            files,
            filesPassive: [],
        },
    });
};

test('cloudcmd: client: view: overlay click: sets current file', (t) => {
    const element = {};
    const setCurrentFile = stub();
    
    click({
        setCurrentFile,
        getCurrentByPosition: stub().returns(element),
        isCurrentFile: stub().returns(false),
    }, [element]);
    
    t.calledWith(setCurrentFile, [element]);
    t.end();
});

test('cloudcmd: client: view: overlay click: no element', (t) => {
    const setCurrentFile = stub();
    
    click({
        setCurrentFile,
        getCurrentByPosition: stub().returns(null),
        isCurrentFile: stub().returns(false),
    }, []);
    
    t.notCalled(setCurrentFile);
    t.end();
});

test('cloudcmd: client: view: overlay click: unknown element', (t) => {
    const setCurrentFile = stub();
    
    click({
        setCurrentFile,
        getCurrentByPosition: stub().returns({}),
        isCurrentFile: stub().returns(false),
    }, []);
    
    t.notCalled(setCurrentFile);
    t.end();
});
