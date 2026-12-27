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

test('cloudcmd: key: Delete: operation', async (t) => {
    const show = stub();
    
    await runKey({
        keyCode: DELETE,
    }, {
        cloudcmd: {
            Operation: {
                show,
            },
        },
    });
    
    t.calledWith(show, ['delete']);
    t.end();
});

test('cloudcmd: key: Shift+Delete: operation', async (t) => {
    const show = stub();
    
    await runKey({
        keyCode: DELETE,
        shiftKey: true,
    }, {
        cloudcmd: {
            Operation: {
                show,
            },
        },
    });
    
    t.calledWith(show, ['delete:silent']);
    t.end();
});

test('cloudcmd: key: F5: operation', async (t) => {
    const show = stub();
    
    await runKey({
        keyCode: F5,
    }, {
        cloudcmd: {
            Operation: {
                show,
            },
        },
    });
    
    t.calledWith(show, ['copy']);
    t.end();
});

test('cloudcmd: key: Alt+F5: operation', async (t) => {
    const show = stub();
    
    await runKey({
        keyCode: F5,
        altKey: true,
    }, {
        cloudcmd: {
            Operation: {
                show,
            },
        },
    });
    
    t.calledWith(show, ['pack']);
    t.end();
});

test('cloudcmd: key: F6: operation', async (t) => {
    const show = stub();
    
    await runKey({
        keyCode: F6,
    }, {
        cloudcmd: {
            Operation: {
                show,
            },
        },
    });
    
    t.calledWith(show, ['move']);
    t.end();
});

test('cloudcmd: key: F8: operation', async (t) => {
    const show = stub();
    
    await runKey({
        keyCode: F8,
    }, {
        cloudcmd: {
            Operation: {
                show,
            },
        },
    });
    
    t.calledWith(show, ['delete']);
    t.end();
});

test('cloudcmd: key: Alt+F9: operation', async (t) => {
    const show = stub();
    
    await runKey({
        keyCode: F9,
        altKey: true,
    }, {
        cloudcmd: {
            Operation: {
                show,
            },
        },
    });
    
    t.calledWith(show, ['extract']);
    t.end();
});

test('cloudcmd: key: F1: show Help', async (t) => {
    const show = stub();
    
    await runKey({
        keyCode: F1,
    }, {
        cloudcmd: {
            Help: {
                show,
            },
        },
    });
    
    t.calledOnce(show);
    t.end();
});

test('cloudcmd: key: F2: show UserMenu', async (t) => {
    const show = stub();
    
    await runKey({
        keyCode: F2,
    }, {
        cloudcmd: {
            UserMenu: {
                show,
            },
        },
    });
    
    t.calledOnce(show);
    t.end();
});

test('cloudcmd: key: F3: show View', async (t) => {
    const show = stub();
    
    await runKey({
        keyCode: F3,
    }, {
        cloudcmd: {
            View: {
                show,
            },
        },
    });
    
    t.calledOnce(show);
    t.end();
});

test('cloudcmd: key: F4: show EditFile', async (t) => {
    const show = stub();
    
    await runKey({
        keyCode: F4,
    }, {
        cloudcmd: {
            EditFile: {
                show,
            },
        },
    });
    
    t.calledOnce(show);
    t.end();
});

test('cloudcmd: key: F9: show Menu', async (t) => {
    const show = stub();
    
    await runKey({
        keyCode: F9,
    }, {
        cloudcmd: {
            Menu: {
                show,
            },
        },
    });
    
    t.calledOnce(show);
    t.end();
});

test('cloudcmd: key: F10: show Config', async (t) => {
    const show = stub();
    
    await runKey({
        keyCode: F10,
    }, {
        cloudcmd: {
            Config: {
                show,
            },
        },
    });
    
    t.calledOnce(show);
    t.end();
});

test('cloudcmd: key: Backtick: show Konsole', async (t) => {
    const show = stub();
    
    await runKey({
        keyCode: TRA,
    }, {
        cloudcmd: {
            Konsole: {
                show,
            },
        },
    });
    
    t.calledOnce(show);
    t.end();
});

test('cloudcmd: key: Shift+Backtick: show Terminal', async (t) => {
    const show = stub();
    
    await runKey({
        keyCode: TRA,
        shiftKey: true,
    }, {
        cloudcmd: {
            Terminal: {
                show,
            },
        },
    });
    
    t.calledOnce(show);
    t.end();
});

test('cloudcmd: key: BracketClose: show Konsole', async (t) => {
    const show = stub();
    
    await runKey({
        keyCode: BRACKET_CLOSE,
    }, {
        cloudcmd: {
            Konsole: {
                show,
            },
        },
    });
    
    t.calledOnce(show);
    t.end();
});

test('cloudcmd: key: Enter: show View', async (t) => {
    const show = stub();
    
    await runKey({
        keyCode: ENTER,
    }, {
        cloudcmd: {
            View: {
                show,
            },
        },
    });
    
    t.calledOnce(show);
    t.end();
});

test('cloudcmd: key: Colon: show CommandLine', async (t) => {
    const show = stub();
    
    await runKey({
        keyCode: COLON,
    }, {
        cloudcmd: {
            CommandLine: {
                show,
            },
        },
    });
    
    t.calledOnce(show);
    t.end();
});

test('cloudcmd: key: Ctrl+M: show EditNames', async (t) => {
    const show = stub();
    
    await runKey({
        keyCode: M,
        ctrlKey: true,
    }, {
        cloudcmd: {
            EditNames: {
                show,
            },
        },
    });
    
    t.calledOnce(show);
    t.end();
});

test('cloudcmd: key: vim: F4: show EditFileVim', async (t) => {
    const show = stub();
    
    await runKey({
        keyCode: F4,
    }, {
        cloudcmd: {
            config: stub().returns(true),
            EditFileVim: {
                show,
            },
        },
    });
    
    t.calledOnce(show);
    t.end();
});

test('cloudcmd: key: vim: Ctrl+M: show EditNamesVim', async (t) => {
    const show = stub();
    
    await runKey({
        keyCode: M,
        ctrlKey: true,
    }, {
        cloudcmd: {
            config: stub().returns(true),
            EditNamesVim: {
                show,
            },
        },
    });
    
    t.calledOnce(show);
    t.end();
});

test('cloudcmd: key: Tab: changePanel', async (t) => {
    const fn = stub();
    
    await runKey({
        keyCode: TAB,
    }, {
        dom: {
            changePanel: fn,
        },
    });
    
    t.calledOnce(fn);
    t.end();
});

test('cloudcmd: key: Asterisk: toggleAllSelectedFiles', async (t) => {
    const fn = stub();
    
    await runKey({
        keyCode: ASTERISK,
    }, {
        dom: {
            toggleAllSelectedFiles: fn,
        },
    });
    
    t.calledOnce(fn);
    t.end();
});

test('cloudcmd: key: Plus: expandSelection', async (t) => {
    const fn = stub();
    
    await runKey({
        keyCode: PLUS,
    }, {
        dom: {
            expandSelection: fn,
        },
    });
    
    t.calledOnce(fn);
    t.end();
});

test('cloudcmd: key: Minus: shrinkSelection', async (t) => {
    const fn = stub();
    
    await runKey({
        keyCode: MINUS,
    }, {
        dom: {
            shrinkSelection: fn,
        },
    });
    
    t.calledOnce(fn);
    t.end();
});

test('cloudcmd: key: Shift+F6: renameCurrent', async (t) => {
    const fn = stub();
    
    await runKey({
        keyCode: F6,
        shiftKey: true,
    }, {
        dom: {
            renameCurrent: fn,
        },
    });
    
    t.calledOnce(fn);
    t.end();
});

test('cloudcmd: key: F7: promptNewDir', async (t) => {
    const fn = stub();
    
    await runKey({
        keyCode: F7,
    }, {
        dom: {
            promptNewDir: fn,
        },
    });
    
    t.calledOnce(fn);
    t.end();
});

test('cloudcmd: key: Shift+F7: promptNewFile', async (t) => {
    const fn = stub();
    
    await runKey({
        keyCode: F7,
        shiftKey: true,
    }, {
        dom: {
            promptNewFile: fn,
        },
    });
    
    t.calledOnce(fn);
    t.end();
});

test('cloudcmd: key: Ctrl+U: swapPanels', async (t) => {
    const fn = stub();
    
    await runKey({
        keyCode: U,
        ctrlKey: true,
    }, {
        dom: {
            swapPanels: fn,
        },
    });
    
    t.calledOnce(fn);
    t.end();
});

test('cloudcmd: key: Up: setCurrentFile', async (t) => {
    const fn = stub();
    
    await runKey({
        keyCode: UP,
    }, {
        dom: {
            setCurrentFile: fn,
        },
    });
    
    t.calledOnce(fn);
    t.end();
});

test('cloudcmd: key: Shift+Up: toggleSelectedFile', async (t) => {
    const fn = stub();
    
    await runKey({
        keyCode: UP,
        shiftKey: true,
    }, {
        dom: {
            toggleSelectedFile: fn,
        },
    });
    
    t.calledOnce(fn);
    t.end();
});

test('cloudcmd: key: Down: setCurrentFile', async (t) => {
    const fn = stub();
    
    await runKey({
        keyCode: DOWN,
    }, {
        dom: {
            setCurrentFile: fn,
        },
    });
    
    t.calledOnce(fn);
    t.end();
});

test('cloudcmd: key: Shift+Down: toggleSelectedFile', async (t) => {
    const fn = stub();
    
    await runKey({
        keyCode: DOWN,
        shiftKey: true,
    }, {
        dom: {
            toggleSelectedFile: fn,
        },
    });
    
    t.calledOnce(fn);
    t.end();
});

test('cloudcmd: key: Home: setCurrentFile', async (t) => {
    const fn = stub();
    
    await runKey({
        keyCode: HOME,
    }, {
        dom: {
            setCurrentFile: fn,
        },
    });
    
    t.calledOnce(fn);
    t.end();
});

test('cloudcmd: key: End: setCurrentFile', async (t) => {
    const fn = stub();
    
    await runKey({
        keyCode: END,
    }, {
        dom: {
            setCurrentFile: fn,
        },
    });
    
    t.calledOnce(fn);
    t.end();
});

test('cloudcmd: key: Ctrl+A: selectAllFiles', async (t) => {
    const fn = stub();
    
    await runKey({
        keyCode: A,
        ctrlKey: true,
    }, {
        dom: {
            selectAllFiles: fn,
        },
    });
    
    t.calledOnce(fn);
    t.end();
});

test('cloudcmd: key: Alt+G: goToDirectory', async (t) => {
    const fn = stub();
    
    await runKey({
        keyCode: G,
        altKey: true,
    }, {
        dom: {
            goToDirectory: fn,
        },
    });
    
    t.calledOnce(fn);
    t.end();
});

test('cloudcmd: key: Backspace: goToParentDir', async (t) => {
    const fn = stub();
    
    await runKey({
        keyCode: BACKSPACE,
    }, {
        cloudcmd: {
            goToParentDir: fn,
        },
    });
    
    t.calledOnce(fn);
    t.end();
});

test('cloudcmd: key: Ctrl+Shift+L: logOut', async (t) => {
    const fn = stub();
    
    await runKey({
        keyCode: L,
        ctrlKey: true,
        shiftKey: true,
    }, {
        cloudcmd: {
            logOut: fn,
        },
    });
    
    t.calledOnce(fn);
    t.end();
});

test('cloudcmd: key: Ctrl+F3: sort by name', async (t) => {
    const sortPanel = stub();
    
    await runKey({
        keyCode: F3,
        ctrlKey: true,
    }, {
        cloudcmd: {
            sortPanel,
        },
    });
    
    t.calledWith(sortPanel, ['name']);
    t.end();
});

test('cloudcmd: key: Ctrl+F5: sort by date', async (t) => {
    const sortPanel = stub();
    
    await runKey({
        keyCode: F5,
        ctrlKey: true,
    }, {
        cloudcmd: {
            sortPanel,
        },
    });
    
    t.calledWith(sortPanel, ['date']);
    t.end();
});

test('cloudcmd: key: Ctrl+F6: sort by size', async (t) => {
    const sortPanel = stub();
    
    await runKey({
        keyCode: F6,
        ctrlKey: true,
    }, {
        cloudcmd: {
            sortPanel,
        },
    });
    
    t.calledWith(sortPanel, ['size']);
    t.end();
});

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

test('cloudcmd: key: Alt+Left: duplicatePanel', async (t) => {
    const duplicatePanel = stub();
    
    await runKey({
        keyCode: LEFT,
        altKey: true,
    }, {
        info: {
            panel: {
                getAttribute: stub().returns('js-right'),
            },
        },
        dom: {
            duplicatePanel,
        },
    });
    
    t.calledOnce(duplicatePanel);
    t.end();
});

test('cloudcmd: key: Left: without Alt', async (t) => {
    const preventDefault = await runKey({
        keyCode: LEFT,
    });
    
    t.notCalled(preventDefault);
    t.end();
});

test('cloudcmd: key: Alt+Right: duplicatePanel', async (t) => {
    const duplicatePanel = stub();
    
    await runKey({
        keyCode: RIGHT,
        altKey: true,
    }, {
        info: {
            panel: {
                getAttribute: stub().returns('js-left'),
            },
        },
        dom: {
            duplicatePanel,
        },
    });
    
    t.calledOnce(duplicatePanel);
    t.end();
});

test('cloudcmd: key: Right: without Alt', async (t) => {
    const preventDefault = await runKey({
        keyCode: RIGHT,
    });
    
    t.notCalled(preventDefault);
    t.end();
});

test('cloudcmd: key: PageDown: moves to the edge', async (t) => {
    const last = {};
    const element = {
        nextSibling: last,
    };
    
    const setCurrentFile = stub();
    
    await runKey({
        keyCode: PAGE_DOWN,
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

test('cloudcmd: key: PageUp: moves to the edge', async (t) => {
    const last = {};
    const element = {
        previousSibling: last,
    };
    
    const setCurrentFile = stub();
    
    await runKey({
        keyCode: PAGE_UP,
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

test('cloudcmd: key: C: without Ctrl: no buffer copy', async (t) => {
    const preventDefault = await runKey({
        keyCode: C,
    });
    
    t.notCalled(preventDefault);
    t.end();
});

test('cloudcmd: key: X: without Ctrl: no buffer cut', async (t) => {
    const preventDefault = await runKey({
        keyCode: X,
    });
    
    t.notCalled(preventDefault);
    t.end();
});

test('cloudcmd: key: V: without Ctrl: no buffer paste', async (t) => {
    const preventDefault = await runKey({
        keyCode: V,
    });
    
    t.notCalled(preventDefault);
    t.end();
});

test('cloudcmd: key: Z: without Ctrl: no buffer clear', async (t) => {
    const preventDefault = await runKey({
        keyCode: Z,
    });
    
    t.notCalled(preventDefault);
    t.end();
});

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

test('cloudcmd: key: symbol: dot: does not switch key', async (t) => {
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
        keyCode: DOT,
        shift: false,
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

test('cloudcmd: key: symbol: hyphen: does not switch key', async (t) => {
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
        keyCode: HYPHEN,
        shift: false,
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

test('cloudcmd: key: symbol: shift+hyphen: does not switch key', async (t) => {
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
        keyCode: HYPHEN,
        shift: true,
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

test('cloudcmd: key: symbol: equal: does not switch key', async (t) => {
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
        keyCode: EQUAL,
        shift: false,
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

test('cloudcmd: key: symbol: shift+equal: does not switch key', async (t) => {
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
        keyCode: EQUAL,
        shift: true,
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
