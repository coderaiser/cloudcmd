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

const getters = [
    ['getCurrentDate', '2026.01.01'],
    ['getCurrentMode', 'rwx'],
    ['getCurrentOwner', 'root'],
];

for (const [name, value] of getters) {
    test(`cloudcmd: client: dom: ${name}`, async (t) => {
        initDOM({
            getByDataName: getElement(value),
        });
        
        const result = await DOM[name]({});
        
        t.equal(result, value);
        t.end();
    });
}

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

const toggles = [
    ['showPanel', 'show'],
    ['hidePanel', 'hide'],
];

for (const [name, method] of toggles) {
    test(`cloudcmd: client: dom: ${name}`, async (t) => {
        const panel = {};
        const fn = stub();
        
        initDOM({
            getPanel: stub().returns(panel),
            [method]: fn,
        });
        
        await DOM[name]();
        
        t.calledWith(fn, [panel]);
        t.end();
    });
}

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
            files: [{},
                element],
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
