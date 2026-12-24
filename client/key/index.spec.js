import autoGlobals from 'auto-globals';
import supertape from 'supertape';
import {
    A,
    ASTERISK,
    BACKSLASH,
    BACKSPACE,
    BRACKET_CLOSE,
    C,
    COLON,
    D,
    DELETE,
    DOT,
    DOWN,
    END,
    ENTER,
    ESC,
    F1,
    F2,
    F3,
    F4,
    F5,
    F6,
    F7,
    F8,
    F9,
    F10,
    G,
    HOME,
    INSERT,
    L,
    LEFT,
    M,
    MINUS,
    PAGE_DOWN,
    PAGE_UP,
    PLUS,
    R,
    RIGHT,
    SPACE,
    TAB,
    TRA,
    U,
    UP,
    V,
    X,
    Z,
    EQUAL,
    HYPHEN,
    INSERT_MAC,
    P,
} from './key.js';
import {
    Key,
    _listener,
    _switchKey,
} from './index.js';
import {getDOM, getCloudCmd} from './vim/globals.fixture.js';

const test = autoGlobals(supertape);
const {stub} = supertape;
const noop = () => {};

globalThis.DOM = getDOM();
globalThis.CloudCmd = getCloudCmd();

test('cloudcmd: client: key: enable vim', async (t) => {
    const vim = stub();
    const config = stub().returns(true);
    const _config = stub();
    
    const event = {
        keyCode: ESC,
        key: 'Escape',
        altKey: false,
    };
    
    Key.setBind();
    
    await _listener(event, {
        vim,
        config,
        _config,
        switchKey: stub(),
    });
    
    t.calledWith(vim, ['Escape', event]);
    t.end();
});

test('cloudcmd: client: key: disable vim', async (t) => {
    const _config = stub();
    const config = stub();
    
    const event = {
        keyCode: ESC,
        key: 'Escape',
        altKey: false,
    };
    
    Key.setBind();
    await _listener(event, {
        config,
        _config,
        switchKey: stub(),
    });
    
    t.calledWith(_config, ['vim', true]);
    t.end();
});

test('cloudcmd: key: Insert: toggles selection of current file', async (t) => {
    const setCurrentFile = stub();
    const toggleSelectedFile = stub().returns({
        setCurrentFile,
    });
    
    const next = {};
    const {DOM} = globalThis;
    
    globalThis.DOM = {
        ...getDOM(),
        CurrentInfo: {
            element: {
                nextSibling: next,
            },
            name: 'a.txt',
            isDir: false,
            panel: {},
            path: '/a.txt',
        },
        toggleSelectedFile,
        setCurrentFile,
    };
    
    await _switchKey({
        keyCode: INSERT,
        preventDefault: noop,
    });
    
    globalThis.DOM = DOM;
    
    t.calledOnce(toggleSelectedFile, 'should toggle selection');
    t.end();
});

test('cloudcmd: key: Insert: moves cursor to next file', async (t) => {
    const next = {};
    const setCurrentFile = stub();
    const {DOM} = globalThis;
    
    globalThis.DOM = {
        ...getDOM(),
        CurrentInfo: {
            element: {
                nextSibling: next,
            },
            name: 'a.txt',
            isDir: false,
            panel: {},
            path: '/a.txt',
        },
        toggleSelectedFile: stub().returns({
            setCurrentFile,
        }),
    };
    
    await _switchKey({
        keyCode: INSERT,
        preventDefault: noop,
    });
    
    globalThis.DOM = DOM;
    
    t.calledWith(setCurrentFile, [next], 'should move cursor to next');
    t.end();
});

const runKey = async (event, overrides = {}) => {
    const {
        dom = {},
        info = {},
        cloudcmd = {},
    } = overrides;
    
    const {DOM, CloudCmd} = globalThis;
    
    globalThis.DOM = {
        ...getDOM(),
        ...dom,
        CurrentInfo: {
            panel: {},
            ...info,
        },
    };
    
    globalThis.CloudCmd = {
        ...getCloudCmd(),
        ...cloudcmd,
    };
    
    const preventDefault = stub();
    
    await _switchKey({
        preventDefault,
        ...event,
    });
    
    globalThis.DOM = DOM;
    globalThis.CloudCmd = CloudCmd;
    
    return preventDefault;
};

const operations = [
    ['Delete', {
        keyCode: DELETE,
    }, 'delete'],
    ['Shift+Delete', {
        keyCode: DELETE,
        shiftKey: true,
    }, 'delete:silent'],
    ['F5', {
        keyCode: F5,
    }, 'copy'],
    ['Alt+F5', {
        keyCode: F5,
        altKey: true,
    }, 'pack'],
    ['F6', {
        keyCode: F6,
    }, 'move'],
    ['F8', {
        keyCode: F8,
    }, 'delete'],
    ['Alt+F9', {
        keyCode: F9,
        altKey: true,
    }, 'extract'],
];

for (const [title, event, operation] of operations) {
    test(`cloudcmd: key: ${title}: operation`, async (t) => {
        const show = stub();
        
        await runKey(event, {
            cloudcmd: {
                Operation: {
                    show,
                },
            },
        });
        
        t.calledWith(show, [operation]);
        t.end();
    });
}

const modules = [
    ['F1', {
        keyCode: F1,
    }, 'Help'],
    ['F2', {
        keyCode: F2,
    }, 'UserMenu'],
    ['F3', {
        keyCode: F3,
    }, 'View'],
    ['F4', {
        keyCode: F4,
    }, 'EditFile'],
    ['F9', {
        keyCode: F9,
    }, 'Menu'],
    ['F10', {
        keyCode: F10,
    }, 'Config'],
    ['Backtick', {
        keyCode: TRA,
    }, 'Konsole'],
    ['Shift+Backtick', {
        keyCode: TRA,
        shiftKey: true,
    }, 'Terminal'],
    ['BracketClose', {
        keyCode: BRACKET_CLOSE,
    }, 'Konsole'],
    ['Enter', {
        keyCode: ENTER,
    }, 'View'],
    ['Colon', {
        keyCode: COLON,
    }, 'CommandLine'],
    ['Ctrl+M', {
        keyCode: M,
        ctrlKey: true,
    }, 'EditNames'],
];

for (const [title, event, name] of modules) {
    test(`cloudcmd: key: ${title}: show ${name}`, async (t) => {
        const show = stub();
        
        await runKey(event, {
            cloudcmd: {
                [name]: {
                    show,
                },
            },
        });
        
        t.calledOnce(show);
        t.end();
    });
}

const vimModules = [
    ['F4', {
        keyCode: F4,
    }, 'EditFileVim'],
    ['Ctrl+M', {
        keyCode: M,
        ctrlKey: true,
    }, 'EditNamesVim'],
];

for (const [title, event, name] of vimModules) {
    test(`cloudcmd: key: vim: ${title}: show ${name}`, async (t) => {
        const show = stub();
        
        await runKey(event, {
            cloudcmd: {
                config: stub().returns(true),
                [name]: {
                    show,
                },
            },
        });
        
        t.calledOnce(show);
        t.end();
    });
}

const domCalls = [
    ['Tab', {
        keyCode: TAB,
    }, 'changePanel'],
    ['Asterisk', {
        keyCode: ASTERISK,
    }, 'toggleAllSelectedFiles'],
    ['Plus', {
        keyCode: PLUS,
    }, 'expandSelection'],
    ['Minus', {
        keyCode: MINUS,
    }, 'shrinkSelection'],
    ['Shift+F6', {
        keyCode: F6,
        shiftKey: true,
    }, 'renameCurrent'],
    ['F7', {
        keyCode: F7,
    }, 'promptNewDir'],
    ['Shift+F7', {
        keyCode: F7,
        shiftKey: true,
    }, 'promptNewFile'],
    ['Ctrl+U', {
        keyCode: U,
        ctrlKey: true,
    }, 'swapPanels'],
    ['Up', {
        keyCode: UP,
    }, 'setCurrentFile'],
    ['Shift+Up', {
        keyCode: UP,
        shiftKey: true,
    }, 'toggleSelectedFile'],
    ['Down', {
        keyCode: DOWN,
    }, 'setCurrentFile'],
    ['Shift+Down', {
        keyCode: DOWN,
        shiftKey: true,
    }, 'toggleSelectedFile'],
    ['Home', {
        keyCode: HOME,
    }, 'setCurrentFile'],
    ['End', {
        keyCode: END,
    }, 'setCurrentFile'],
    ['Ctrl+A', {
        keyCode: A,
        ctrlKey: true,
    }, 'selectAllFiles'],
    ['Alt+G', {
        keyCode: G,
        altKey: true,
    }, 'goToDirectory'],
];

for (const [title, event, name] of domCalls) {
    test(`cloudcmd: key: ${title}: ${name}`, async (t) => {
        const fn = stub();
        
        await runKey(event, {
            dom: {
                [name]: fn,
            },
        });
        
        t.calledOnce(fn);
        t.end();
    });
}

const cloudCmdCalls = [
    ['Backspace', {
        keyCode: BACKSPACE,
    }, 'goToParentDir'],
    ['Ctrl+Shift+L', {
        keyCode: L,
        ctrlKey: true,
        shiftKey: true,
    }, 'logOut'],
];

for (const [title, event, name] of cloudCmdCalls) {
    test(`cloudcmd: key: ${title}: ${name}`, async (t) => {
        const fn = stub();
        
        await runKey(event, {
            cloudcmd: {
                [name]: fn,
            },
        });
        
        t.calledOnce(fn);
        t.end();
    });
}

const sorting = [
    ['F3', F3, 'name'],
    ['F5', F5, 'date'],
    ['F6', F6, 'size'],
];

for (const [title, keyCode, order] of sorting) {
    test(`cloudcmd: key: Ctrl+${title}: sort by ${order}`, async (t) => {
        const sortPanel = stub();
        
        await runKey({
            keyCode,
            ctrlKey: true,
        }, {
            cloudcmd: {
                sortPanel,
            },
        });
        
        t.calledWith(sortPanel, [order]);
        t.end();
    });
}

test('cloudcmd: key: F3: directory: changeDir', async (t) => {
    const changeDir = stub();
    
    await runKey({
        keyCode: F3,
    }, {
        info: {
            isDir: true,
            path: '/hello',
        },
        cloudcmd: {
            changeDir,
        },
    });
    
    t.calledWith(changeDir, ['/hello']);
    t.end();
});

test('cloudcmd: key: Shift+F3: view raw', async (t) => {
    const show = stub();
    
    await runKey({
        keyCode: F3,
        shiftKey: true,
    }, {
        cloudcmd: {
            View: {
                show,
            },
        },
    });
    const args = [null, {
        raw: true,
    }];
    
    t.calledWith(show, args);
    t.end();
});

test('cloudcmd: key: Enter: directory: changeDir', async (t) => {
    const changeDir = stub();
    
    await runKey({
        keyCode: ENTER,
    }, {
        info: {
            isDir: true,
            path: '/hello',
        },
        cloudcmd: {
            changeDir,
        },
    });
    
    t.calledWith(changeDir, ['/hello']);
    t.end();
});

test('cloudcmd: key: Ctrl+Backslash: go to root', async (t) => {
    const changeDir = stub();
    
    await runKey({
        keyCode: BACKSLASH,
        ctrlKey: true,
    }, {
        cloudcmd: {
            changeDir,
        },
    });
    
    t.calledWith(changeDir, ['/']);
    t.end();
});

test('cloudcmd: key: Space: directory: loads size', async (t) => {
    const loadCurrentSize = stub();
    const element = {};
    
    await runKey({
        keyCode: SPACE,
    }, {
        info: {
            element,
            isDir: true,
            name: 'hello',
        },
        dom: {
            loadCurrentSize,
            isSelected: stub().returns(false),
        },
    });
    
    t.calledWith(loadCurrentSize, [element]);
    t.end();
});

test('cloudcmd: key: Space: file: does not load size', async (t) => {
    const loadCurrentSize = stub();
    
    await runKey({
        keyCode: SPACE,
    }, {
        info: {
            element: {},
            isDir: false,
        },
        dom: {
            loadCurrentSize,
        },
    });
    
    t.notCalled(loadCurrentSize);
    t.end();
});

const sides = [
    ['Left', LEFT, 'js-right'],
    ['Right', RIGHT, 'js-left'],
];

for (const [title, keyCode, dataName] of sides) {
    test(`cloudcmd: key: Alt+${title}: duplicatePanel`, async (t) => {
        const duplicatePanel = stub();
        
        await runKey({
            keyCode,
            altKey: true,
        }, {
            info: {
                panel: {
                    getAttribute: stub().returns(dataName),
                },
            },
            dom: {
                duplicatePanel,
            },
        });
        
        t.calledOnce(duplicatePanel);
        t.end();
    });
    
    test(`cloudcmd: key: ${title}: without Alt`, async (t) => {
        const preventDefault = await runKey({
            keyCode,
        });
        
        t.notCalled(preventDefault);
        t.end();
    });
}

const pages = [
    ['PageDown', PAGE_DOWN, 'nextSibling'],
    ['PageUp', PAGE_UP, 'previousSibling'],
];

for (const [title, keyCode, sibling] of pages) {
    test(`cloudcmd: key: ${title}: moves to the edge`, async (t) => {
        const last = {};
        const element = {
            [sibling]: last,
        };
        
        const setCurrentFile = stub();
        
        await runKey({
            keyCode,
        }, {
            info: {
                element,
            },
            dom: {
                setCurrentFile,
                scrollByPages: stub(),
            },
        });
        
        t.calledWith(setCurrentFile, [last]);
        t.end();
    });
}

const buffer = [
    ['C', C, 'copy'],
    ['X', X, 'cut'],
    ['V', V, 'paste'],
    ['Z', Z, 'clear'],
];

for (const [title, keyCode, name] of buffer) {
    test(`cloudcmd: key: ${title}: without Ctrl: no buffer ${name}`, async (t) => {
        const preventDefault = await runKey({
            keyCode,
        });
        
        t.notCalled(preventDefault);
        t.end();
    });
}

test('cloudcmd: key: Ctrl+R: refresh', async (t) => {
    const refresh = stub();
    
    await runKey({
        keyCode: R,
        ctrlKey: true,
    }, {
        cloudcmd: {
            refresh,
            log: stub(),
        },
    });
    
    t.calledOnce(refresh);
    t.end();
});

test('cloudcmd: key: Ctrl+D: clear storage', async (t) => {
    const clear = stub();
    
    await runKey({
        keyCode: D,
        ctrlKey: true,
    }, {
        dom: {
            Storage: {
                clear,
            },
        },
        cloudcmd: {
            log: stub(),
        },
    });
    
    t.calledOnce(clear);
    t.end();
});

test('cloudcmd: key: Meta+Shift+Dot: toggle dot files', async (t) => {
    const write = stub();
    
    await runKey({
        keyCode: DOT,
        metaKey: true,
        shiftKey: true,
    }, {
        dom: {
            RESTful: {
                Config: {
                    write,
                },
            },
        },
        cloudcmd: {
            refresh: stub(),
        },
    });
    const args = [{
        showDotFiles: true,
    }];
    
    t.calledWith(write, args);
    t.end();
});

test('cloudcmd: key: bind', (t) => {
    const addKey = stub();
    
    Key.bind({
        addKey,
    });
    
    t.calledWith(addKey, [_listener, true]);
    t.end();
});

const symbols = [
    ['dot', DOT, false],
    ['hyphen', HYPHEN, false],
    ['shift+hyphen', HYPHEN, true],
    ['equal', EQUAL, false],
    ['shift+equal', EQUAL, true],
];

for (const [title, keyCode, shift] of symbols) {
    test(`cloudcmd: key: symbol: ${title}: does not switch key`, async (t) => {
        const {DOM} = globalThis;
        
        globalThis.DOM = {
            ...getDOM(),
            CurrentInfo: {
                files: [],
            },
            getFilenames: stub().returns([]),
        };
        
        const switchKey = stub();
        
        Key.setBind();
        
        await _listener({
            keyCode,
            shift,
            key: 'x',
            altKey: false,
        }, {
            switchKey,
            config: stub(),
            _config: stub(),
        });
        
        globalThis.DOM = DOM;
        
        t.notCalled(switchKey);
        t.end();
    });
}

test('cloudcmd: key: Insert Mac: moves cursor to next file', async (t) => {
    const setCurrentFile = stub();
    const next = {};
    
    await runKey({
        keyCode: INSERT_MAC,
    }, {
        info: {
            element: {
                nextSibling: next,
            },
        },
        dom: {
            toggleSelectedFile: stub().returns({
                setCurrentFile,
            }),
        },
    });
    
    t.calledWith(setCurrentFile, [next]);
    t.end();
});

test('cloudcmd: key: Ctrl+P: copy path', async (t) => {
    const {DOM, CloudCmd} = globalThis;
    const writeText = stub().returns(Promise.resolve());
    
    globalThis.DOM = {
        CurrentInfo: {
            dirPath: '/hello/',
        },
    };
    
    globalThis.CloudCmd = getCloudCmd();
    
    await _switchKey({
        keyCode: P,
        ctrlKey: true,
        preventDefault: stub(),
    }, {
        writeText,
    });
    
    globalThis.DOM = DOM;
    globalThis.CloudCmd = CloudCmd;
    
    t.calledWith(writeText, ['/hello/']);
    t.end();
});
