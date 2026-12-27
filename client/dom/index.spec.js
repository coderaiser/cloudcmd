import {test, stub} from 'supertape';
import {tryCatch} from 'try-catch';
import {tryToCatch} from 'try-to-catch';
import DOM, {
    CurrentInfo,
    getCSSVar,
    goToDirectory,
} from '#dom';

globalThis.CloudCmd = {};

test('cloudcmd: client: dom: goToDirectory', async (t) => {
    const path = '';
    const changeDir = stub();
    const prompt = stub().returns([null, path]);
    
    await goToDirectory({
        prompt,
        changeDir,
    });
    
    t.calledWith(changeDir, [path]);
    t.end();
});

test('cloudcmd: client: dom: getCSSVar', (t) => {
    const body = {};
    const getPropertyValue = stub().returns(0);
    
    globalThis.getComputedStyle = stub().returns({
        getPropertyValue,
    });
    const result = getCSSVar('hello', {
        body,
    });
    
    delete globalThis.getComputedStyle;
    
    t.notOk(result);
    t.end();
});

test('cloudcmd: client: dom: getCSSVar: 1', (t) => {
    const body = {};
    const getPropertyValue = stub().returns(1);
    
    globalThis.getComputedStyle = stub().returns({
        getPropertyValue,
    });
    const result = getCSSVar('hello', {
        body,
    });
    
    delete globalThis.getComputedStyle;
    
    t.ok(result);
    t.end();
});

const originalDOM = {
    ...DOM,
};

const initDOM = (dom, overrides = {}) => {
    const {
        info = {},
        cloudcmd = {},
    } = overrides;
    
    for (const key of Object.keys(CurrentInfo))
        delete CurrentInfo[key];
    
    Object.assign(DOM, originalDOM, dom);
    Object.assign(CurrentInfo, info);
    globalThis.CloudCmd = cloudcmd;
};

const getElement = (textContent) => stub().returns({
    textContent,
});

test('cloudcmd: client: dom: getCurrentDate', async (t) => {
    initDOM({
        getByDataName: getElement('2026.01.01'),
    });
    
    const result = await DOM.getCurrentDate({});
    
    t.equal(result, '2026.01.01');
    t.end();
});

test('cloudcmd: client: dom: getCurrentMode', async (t) => {
    initDOM({
        getByDataName: getElement('rwx'),
    });
    
    const result = await DOM.getCurrentMode({});
    
    t.equal(result, 'rwx');
    t.end();
});

test('cloudcmd: client: dom: getCurrentOwner', async (t) => {
    initDOM({
        getByDataName: getElement('root'),
    });
    
    const result = await DOM.getCurrentOwner({});
    
    t.equal(result, 'root');
    t.end();
});

test('cloudcmd: client: dom: getCurrentSize: dir', (t) => {
    initDOM({
        getByDataName: getElement('<dir>'),
    });
    
    const result = DOM.getCurrentSize({});
    
    t.equal(result, 'dir');
    t.end();
});

test('cloudcmd: client: dom: setCurrentSize', (t) => {
    const element = {};
    
    initDOM({
        getByDataName: stub().returns(element),
    });
    
    DOM.setCurrentSize('1kb', {});
    
    t.equal(element.textContent, '1kb');
    t.end();
});

test('cloudcmd: client: dom: getActiveFiles: current', (t) => {
    const current = {};
    
    initDOM({
        getCurrentFile: stub().returns(current),
        getSelectedFiles: stub().returns([]),
        getCurrentName: stub().returns('a'),
    });
    
    const result = DOM.getActiveFiles();
    
    const expected = [current];
    
    t.deepEqual(result, expected);
    t.end();
});

test('cloudcmd: client: dom: getActiveFiles: selected', (t) => {
    const files = [{}, {}];
    
    initDOM({
        getCurrentFile: stub(),
        getSelectedFiles: stub().returns(files),
        getCurrentName: stub(),
    });
    
    const result = DOM.getActiveFiles();
    
    t.equal(result, files);
    t.end();
});

test('cloudcmd: client: dom: unselectFiles', (t) => {
    const toggleSelectedFile = stub();
    
    initDOM({
        toggleSelectedFile,
    });
    
    DOM.unselectFiles(['a']);
    
    t.calledOnce(toggleSelectedFile);
    t.end();
});

test('cloudcmd: client: dom: getAllFiles: skips parent', (t) => {
    initDOM({
        getPanel: stub(),
        getFiles: stub().returns(['..', 'a']),
        getCurrentName: stub().returns('..'),
    });
    
    const result = DOM.getAllFiles();
    
    const expected = ['a'];
    
    t.deepEqual(result, expected);
    t.end();
});

test('cloudcmd: client: dom: getFilenames: skips parent', (t) => {
    initDOM({
        getCurrentName: (a) => a,
    });
    
    const result = DOM.getFilenames(['..', 'a']);
    
    const expected = ['a'];
    
    t.deepEqual(result, expected);
    t.end();
});

test('cloudcmd: client: dom: getFilenames: no files', async (t) => {
    const [error] = await tryToCatch(DOM.getFilenames);
    
    t.equal(error.message, 'AllFiles could not be empty');
    t.end();
});

test('cloudcmd: client: dom: checkStorageHash: wrong name', async (t) => {
    const [error] = await tryToCatch(DOM.checkStorageHash);
    
    t.equal(error.message, 'name should be a string!');
    t.end();
});

test('cloudcmd: client: dom: saveDataToStorage: directory', async (t) => {
    initDOM({
        isCurrentIsDir: stub().returns(true),
    });
    
    const result = await DOM.saveDataToStorage('a', 'b');
    
    t.notOk(result);
    t.end();
});

test('cloudcmd: client: dom: getCurrentData: parent directory', async (t) => {
    const noFiles = stub();
    
    initDOM({
        Dialog: {
            alert: {
                noFiles,
            },
        },
        getCurrentPath: stub(),
        isCurrentIsDir: stub(),
    }, {
        info: {
            name: '..',
        },
    });
    
    await DOM.getCurrentData({});
    
    t.calledOnce(noFiles);
    t.end();
});

test('cloudcmd: client: dom: getCurrentData: no hash', async (t) => {
    initDOM({
        getCurrentPath: stub(),
        isCurrentIsDir: stub(),
        checkStorageHash: stub().returns([]),
    });
    
    const [error] = await DOM.getCurrentData({});
    
    t.equal(error.message, `Can't get hash of a file`);
    t.end();
});

test('cloudcmd: client: dom: getCurrentLink', (t) => {
    const link = {};
    
    initDOM({
        getByTag: stub().returns([link]),
    });
    
    const result = DOM.getCurrentLink({});
    
    t.equal(result, link);
    t.end();
});

test('cloudcmd: client: dom: getPanelPosition', (t) => {
    const result = DOM.getPanelPosition({
        dataset: {
            name: 'js-left',
        },
    });
    
    t.equal(result, 'left');
    t.end();
});

test('cloudcmd: client: dom: getFM', (t) => {
    const parentElement = {};
    
    initDOM({
        getPanel: stub().returns({
            parentElement,
        }),
    });
    
    const result = DOM.getFM();
    
    t.equal(result, parentElement);
    t.end();
});

test('cloudcmd: client: dom: getPanel: no current file', (t) => {
    const panel = {};
    
    initDOM({
        getCurrentFile: stub(),
        getByDataName: stub().returns(panel),
    });
    
    const result = DOM.getPanel();
    
    t.equal(result, panel);
    t.end();
});

test('cloudcmd: client: dom: getPanel: passive', (t) => {
    const getByDataName = stub().returns({});
    
    initDOM({
        getByDataName,
        getCurrentFile: stub().returns({
            parentElement: {
                parentElement: {
                    getAttribute: stub().returns('js-left'),
                },
            },
        }),
    });
    
    DOM.getPanel({
        active: false,
    });
    
    t.calledWith(getByDataName, ['js-right']);
    t.end();
});

test('cloudcmd: client: dom: getPanel: not found', (t) => {
    initDOM({
        getCurrentFile: stub(),
        getByDataName: stub(),
    });
    
    const [error] = tryCatch(DOM.getPanel);
    
    t.equal(error.message, 'can not find Active Panel!');
    t.end();
});

test('cloudcmd: client: dom: showPanel', async (t) => {
    const panel = {};
    const fn = stub();
    
    initDOM({
        getPanel: stub().returns(panel),
        show: fn,
    });
    
    await DOM.showPanel();
    
    t.calledWith(fn, [panel]);
    t.end();
});

test('cloudcmd: client: dom: hidePanel', async (t) => {
    const panel = {};
    const fn = stub();
    
    initDOM({
        getPanel: stub().returns(panel),
        hide: fn,
    });
    
    await DOM.hidePanel();
    
    t.calledWith(fn, [panel]);
    t.end();
});

test('cloudcmd: client: dom: remove', (t) => {
    const removeChild = stub();
    const child = {};
    
    DOM.remove(child, {
        removeChild,
    });
    
    t.calledWith(removeChild, [child]);
    t.end();
});

test('cloudcmd: client: dom: deleteSelected', (t) => {
    const removeChild = stub();
    const current = {
        parentElement: {
            removeChild,
        },
    };
    
    initDOM({
        getCurrentName: stub().returns('a'),
        setCurrentFile: stub(),
    });
    
    DOM.deleteSelected([current]);
    
    t.calledWith(removeChild, [current]);
    t.end();
});

test('cloudcmd: client: dom: scrollIntoViewIfNeeded', (t) => {
    const scrollIntoViewIfNeeded = stub();
    
    DOM.scrollIntoViewIfNeeded({
        scrollIntoViewIfNeeded,
    });
    
    t.calledWith(scrollIntoViewIfNeeded, [false]);
    t.end();
});

test('cloudcmd: client: dom: scrollByPages', (t) => {
    const scrollByPages = stub();
    
    DOM.scrollByPages({
        scrollByPages,
    }, 1);
    
    t.calledWith(scrollByPages, [1]);
    t.end();
});

test('cloudcmd: client: dom: getPackerExt: zip', (t) => {
    const result = DOM.getPackerExt('zip');
    const expected = '.zip';
    
    t.equal(result, expected);
    t.end();
});

test('cloudcmd: client: dom: getPackerExt: tar', (t) => {
    const result = DOM.getPackerExt('tar');
    const expected = '.tar.gz';
    
    t.equal(result, expected);
    t.end();
});

test('cloudcmd: client: dom: duplicatePanel', async (t) => {
    const changeDir = stub();
    const panelPassive = {};
    
    initDOM({}, {
        info: {
            isDir: false,
            dirPath: '/hello/',
            panelPassive,
        },
        cloudcmd: {
            changeDir,
        },
    });
    
    await DOM.duplicatePanel();
    
    const args = ['/hello/', {
        panel: panelPassive,
        noCurrent: true,
    }];
    
    t.calledWith(changeDir, args);
    t.end();
});

test('cloudcmd: client: dom: swapPanels', async (t) => {
    const setCurrentFile = stub();
    const element = {};
    const last = {};
    
    initDOM({
        setCurrentFile,
        getCurrentDirPath: stub(),
        getNotCurrentDirPath: stub(),
    }, {
        info: {
            element,
            files: [{}, element],
        },
        cloudcmd: {
            changeDir: stub(() => {
                CurrentInfo.files = [last];
            }),
        },
    });
    
    await DOM.swapPanels();
    
    t.calledWith(setCurrentFile, [last]);
    t.end();
});

test('cloudcmd: client: dom: changePanel', async (t) => {
    const setCurrentFile = stub();
    const file = {};
    
    const panel = {
        getAttribute: stub().returns('js-left'),
    };
    
    const panelPassive = {
        getAttribute: stub().returns('js-right'),
    };
    
    const getPanel = (options) => options ? panelPassive : panel;
    
    initDOM({
        getPanel,
        setCurrentFile,
        getCurrentName: stub(),
        getCurrentByName: stub(),
        getFiles: stub().returns([file]),
    }, {
        cloudcmd: {
            emit: stub(),
        },
    });
    
    await DOM.changePanel();
    
    const args = [
        file, {
            history: true,
        },
    ];
    
    t.calledWith(setCurrentFile, args);
    t.end();
});

const initXHR = (overrides = {}) => {
    const {
        status = 200,
        response = '',
    } = overrides;
    
    globalThis.XMLHttpRequest = class {
        DONE = 4;
        readyState = 4;
        status = status;
        statusText = response;
        response = response;
        responseText = response;
        open = stub();
        setRequestHeader = stub();
        getResponseHeader = () => 'text/plain';
        send() {
            this.onreadystatechange({
                target: this,
            });
        }
    };
    
    globalThis.document = {
        querySelector: stub().returns({
            setAttribute: stub(),
            classList: {
                add: stub(),
                remove: stub(),
            },
        }),
    };
};

const initRequest = (dom, {xhr, info} = {}) => {
    initXHR(xhr);
    initDOM(dom, {
        info,
        cloudcmd: {
            prefix: '',
            prefixURL: '',
            log: stub(),
        },
    });
    
    globalThis.DOM = {
        hide: stub(),
        show: stub(),
    };
};

const restoreRequest = ({DOM, document, XMLHttpRequest}) => {
    globalThis.DOM = DOM;
    globalThis.document = document;
    globalThis.XMLHttpRequest = XMLHttpRequest;
};

const getGlobals = () => {
    const {
        DOM,
        document,
        XMLHttpRequest,
    } = globalThis;
    
    return {
        DOM,
        document,
        XMLHttpRequest,
    };
};

test('cloudcmd: client: dom: loadCurrentHash', async (t) => {
    const globals = getGlobals();
    
    initRequest({
        getCurrentPath: stub().returns('/hello'),
    }, {
        xhr: {
            response: 'abc',
        },
    });
    
    const result = await DOM.loadCurrentHash({});
    
    restoreRequest(globals);
    
    t.equal(result, 'abc');
    t.end();
});

test('cloudcmd: client: dom: getCurrentData: directory', async (t) => {
    const globals = getGlobals();
    
    initRequest({
        getCurrentPath: stub().returns('/hello'),
        isCurrentIsDir: stub().returns(true),
    }, {
        xhr: {
            response: 'files',
        },
    });
    
    const [, data] = await DOM.getCurrentData({});
    
    restoreRequest(globals);
    
    t.equal(data, 'files');
    t.end();
});

test('cloudcmd: client: dom: getCurrentData: file', async (t) => {
    const globals = getGlobals();
    const saveDataToStorage = stub();
    
    initRequest({
        saveDataToStorage,
        getCurrentPath: stub().returns('/hello'),
        isCurrentIsDir: stub().returns(false),
        checkStorageHash: stub().returns(['new', 'old']),
    }, {
        xhr: {
            response: 'content',
        },
    });
    
    await DOM.getCurrentData({});
    
    restoreRequest(globals);
    
    t.calledWith(saveDataToStorage, ['/hello', 'content', 'new']);
    t.end();
});

test('cloudcmd: client: dom: getCurrentData: from storage', async (t) => {
    const {localStorage} = globalThis;
    
    globalThis.localStorage = {
        getItem: stub().returns('cached'),
    };
    
    initDOM({
        getCurrentPath: stub().returns('/hello'),
        isCurrentIsDir: stub().returns(false),
        checkStorageHash: stub().returns(['same', 'same']),
    });
    
    const [, data] = await DOM.getCurrentData({});
    
    globalThis.localStorage = localStorage;
    
    t.equal(data, 'cached');
    t.end();
});

test('cloudcmd: client: dom: checkStorageHash', async (t) => {
    const {localStorage} = globalThis;
    
    globalThis.localStorage = {
        getItem: stub().returns('stored'),
    };
    
    initDOM({
        loadCurrentHash: stub().returns('loaded'),
    });
    
    const result = await DOM.checkStorageHash('/hello');
    
    globalThis.localStorage = localStorage;
    
    const expected = [
        'loaded',
        'stored',
    ];
    
    t.deepEqual(result, expected);
    t.end();
});

test('cloudcmd: client: dom: saveDataToStorage', async (t) => {
    const {localStorage} = globalThis;
    const setItem = stub();
    
    globalThis.localStorage = {
        setItem,
    };
    
    initDOM({
        isCurrentIsDir: stub().returns(false),
        loadCurrentHash: stub().returns('hash'),
    });
    
    await DOM.saveDataToStorage('/hello', 'data');
    
    globalThis.localStorage = localStorage;
    
    t.calledWith(setItem, ['/hello-data', 'data']);
    t.end();
});

test('cloudcmd: client: dom: setHistory', (t) => {
    const {history} = globalThis;
    const pushState = stub();
    
    globalThis.history = {
        pushState,
    };
    
    initDOM({}, {
        cloudcmd: {
            prefix: '/prefix',
        },
    });
    
    DOM.setHistory(null, 'title', '/fs');
    
    globalThis.history = history;
    
    t.calledWith(pushState, [null, 'title', '/prefix/fs']);
    t.end();
});

test('cloudcmd: client: dom: getRefreshButton', (t) => {
    const getByDataName = stub();
    const panel = {};
    
    initDOM({
        getByDataName,
    });
    
    DOM.getRefreshButton(panel);
    
    t.calledWith(getByDataName, ['js-refresh', panel]);
    t.end();
});

test('cloudcmd: client: dom: getFiles: empty', (t) => {
    initDOM({
        getByDataName: stub().returns({}),
    });
    
    const result = DOM.getFiles();
    const expected = [];
    
    t.deepEqual(result, expected);
    t.end();
});

test('cloudcmd: client: dom: loadSocket', (t) => {
    const loadRemote = stub();
    const callback = stub();
    
    initDOM({
        loadRemote,
    });
    
    DOM.loadSocket(callback);
    
    const args = ['socket', {
        name: 'io',
    }, callback];
    
    t.calledWith(loadRemote, args);
    t.end();
});

test('cloudcmd: client: dom: promptNewDir: cancel', async (t) => {
    const prompt = stub().returns([true]);
    
    initDOM({
        Dialog: {
            prompt,
        },
        getCurrentDirPath: stub().returns('/'),
        getCurrentName: stub().returns('..'),
    });
    
    await DOM.promptNewDir();
    
    t.calledOnce(prompt);
    t.end();
});

test('cloudcmd: client: dom: promptNewDir: refresh', async (t) => {
    const globals = getGlobals();
    const refresh = stub();
    
    initRequest({
        Dialog: {
            prompt: stub().returns([null, 'world']),
        },
        getCurrentDirPath: stub().returns('/'),
        getCurrentName: stub().returns('hello'),
    });
    
    globalThis.CloudCmd.refresh = refresh;
    
    await DOM.promptNewDir();
    
    restoreRequest(globals);
    
    const args = [{
        currentName: 'world',
    }];
    
    t.calledWith(refresh, args);
    t.end();
});

test('cloudcmd: client: dom: promptNewFile: cancel', async (t) => {
    const prompt = stub().returns([true]);
    
    initDOM({
        Dialog: {
            prompt,
        },
        getCurrentDirPath: stub().returns('/'),
        getCurrentName: stub().returns('..'),
    });
    
    await DOM.promptNewFile();
    
    t.calledOnce(prompt);
    t.end();
});

test('cloudcmd: client: dom: promptNewFile: refresh', async (t) => {
    const globals = getGlobals();
    const refresh = stub();
    
    initRequest({
        Dialog: {
            prompt: stub().returns([null, 'world']),
        },
        getCurrentDirPath: stub().returns('/'),
        getCurrentName: stub().returns('hello'),
    });
    
    globalThis.CloudCmd.refresh = refresh;
    
    await DOM.promptNewFile();
    
    restoreRequest(globals);
    
    const args = [{
        currentName: 'world',
    }];
    
    t.calledWith(refresh, args);
    t.end();
});

test('cloudcmd: client: dom: updateCurrentInfo', (t) => {
    const files = {
        children: [],
        getAttribute: stub().returns('js-left'),
    };
    
    const current = {
        parentElement: {
            children: [],
            parentElement: files,
        },
    };
    
    initDOM({
        getPanel: stub().returns({
            ...files,
            dataset: {
                name: 'js-left',
            },
        }),
        getFiles: stub().returns([]),
        getCurrentName: stub().returns('hello.txt'),
        getCurrentDirName: stub(),
        getCurrentDirPath: stub(),
        getParentDirPath: stub(),
        getCurrentLink: stub(),
        getCurrentMode: stub(),
        getCurrentPath: stub(),
        getCurrentSize: stub(),
        isCurrentIsDir: stub(),
        isSelected: stub(),
    });
    
    current.parentElement.parentElement = files;
    DOM.updateCurrentInfo(current);
    
    t.equal(CurrentInfo.ext, '.txt');
    t.end();
});

test('cloudcmd: client: dom: loadRemote', (t) => {
    const result = DOM.loadRemote('hello', {
        name: 'Array',
    }, stub());
    
    t.equal(result, DOM);
    t.end();
});

test('cloudcmd: client: dom: loadCurrentSize', async (t) => {
    const setCurrentSize = stub();
    const current = {};
    
    initDOM({
        setCurrentSize,
        getCurrentPath: stub().returns('/hello'),
        getCurrentName: stub().returns('hello'),
    });
    
    await DOM.loadCurrentSize(current, {
        read: stub().returns([null, '1kb']),
        images: {
            show: {
                load: stub(),
            },
            hide: stub(),
        },
    });
    
    t.calledWith(setCurrentSize, ['1kb', current]);
    t.end();
});

test('cloudcmd: client: dom: getCurrentData: read error', async (t) => {
    const error = Error('not found');
    
    initDOM({
        getCurrentPath: stub().returns('/hello'),
        isCurrentIsDir: stub().returns(false),
        checkStorageHash: stub().returns(['new', 'old']),
    });
    
    const result = await DOM.getCurrentData({}, {
        read: stub().returns([error]),
    });
    
    const expected = [error, null];
    
    t.deepEqual(result, expected);
    t.end();
});

test('cloudcmd: client: dom: expandSelection', async (t) => {
    const select = stub();
    const files = [];
    
    initDOM({}, {
        info: {
            files,
        },
    });
    
    await DOM.expandSelection({
        select,
    });
    
    t.calledWith(select, ['expand', files]);
    t.end();
});

test('cloudcmd: client: dom: shrinkSelection', async (t) => {
    const select = stub();
    const files = [];
    
    initDOM({}, {
        info: {
            files,
        },
    });
    
    await DOM.shrinkSelection({
        select,
    });
    
    t.calledWith(select, ['shrink', files]);
    t.end();
});

test('cloudcmd: client: dom: changePanel: restores file', (t) => {
    const setCurrentFile = stub();
    const current = {
        parentElement: {
            parentElement: {},
        },
    };
    
    const panel = {
        getAttribute: stub().returns('js-left'),
    };
    
    const panelPassive = {
        getAttribute: stub().returns('js-right'),
    };
    
    let active = panel;
    let passive = panelPassive;
    
    initDOM({
        setCurrentFile,
        getPanel: (options) => options ? passive : active,
        getCurrentName: stub().returns('hello'),
        getCurrentByName: stub().returns(current),
        getFiles: stub().returns([]),
    }, {
        cloudcmd: {
            emit: stub(),
        },
    });
    
    DOM.changePanel();
    active = panelPassive;
    passive = panel;
    DOM.changePanel();
    
    const args = [
        current, {
            history: true,
        },
    ];
    
    t.calledWith(setCurrentFile, args);
    t.end();
});

test('cloudcmd: client: dom: loadCurrentSize: parent directory', async (t) => {
    const getCurrentPath = stub();
    
    initDOM({
        getCurrentPath,
        getCurrentName: stub().returns('..'),
    });
    
    const [error] = await tryToCatch(DOM.loadCurrentSize, {});
    
    t.notOk(error);
    t.end();
});
