import {test, stub} from 'supertape';
import {create} from 'auto-globals';
import wraptile from 'wraptile';
import * as currentFile from './current-file.js';

const id = (a) => a;

const returns = wraptile(id);
const {_CURRENT_FILE} = currentFile;

test('current-file: setCurrentName: setAttribute', (t) => {
    const {DOM, CloudCmd} = globalThis;
    
    globalThis.DOM = getDOM();
    globalThis.CloudCmd = getCloudCmd();
    
    const current = create();
    const {setAttribute} = current;
    
    currentFile.setCurrentName('hello', current);
    
    globalThis.DOM = DOM;
    globalThis.CloudCmd = CloudCmd;
    
    t.calledWith(setAttribute, [
        'data-name',
        'js-file-aGVsbG8=',
    ], 'should call setAttribute');
    t.end();
});

test('current-file: setCurrentName: setAttribute: cyrillic', (t) => {
    const {DOM, CloudCmd} = globalThis;
    
    globalThis.DOM = getDOM();
    globalThis.CloudCmd = getCloudCmd();
    
    const current = create();
    const {setAttribute} = current;
    
    currentFile.setCurrentName('ай', current);
    
    globalThis.DOM = DOM;
    globalThis.CloudCmd = CloudCmd;
    
    t.calledWith(setAttribute, [
        'data-name',
        'js-file-JUQwJUIwJUQwJUI5',
    ], 'should call setAttribute');
    t.end();
});

test('current-file: getCurrentName', (t) => {
    const current = create();
    current.getAttribute.returns('js-file-Ymlu');
    
    const result = currentFile.getCurrentName(current);
    
    t.equal(result, 'bin');
    t.end();
});

test('current-file: emit', (t) => {
    const {DOM, CloudCmd} = globalThis;
    
    const emit = stub();
    
    globalThis.DOM = getDOM();
    globalThis.CloudCmd = getCloudCmd({
        emit,
    });
    
    const current = create();
    
    currentFile.setCurrentName('hello', current);
    
    globalThis.DOM = DOM;
    globalThis.CloudCmd = CloudCmd;
    
    t.calledWith(emit, ['current-file', current], 'should call emit');
    t.end();
});

test('current-file: setCurrentName: return', (t) => {
    const {DOM, CloudCmd} = globalThis;
    
    const link = {};
    
    globalThis.DOM = getDOM({
        link,
    });
    
    globalThis.CloudCmd = getCloudCmd();
    
    const current = create();
    const result = currentFile.setCurrentName('hello', current);
    
    globalThis.DOM = DOM;
    globalThis.CloudCmd = CloudCmd;
    
    t.equal(result, link, 'should return link');
    t.end();
});

test('current-file: getParentDirPath: result', (t) => {
    const {DOM} = globalThis;
    
    const getCurrentDirPath = returns('/D/Films/+++favorite films/');
    const getCurrentDirName = returns('+++favorite films');
    
    globalThis.DOM = getDOM({
        getCurrentDirPath,
        getCurrentDirName,
    });
    
    const result = currentFile.getParentDirPath();
    const expected = '/D/Films/';
    
    globalThis.DOM = DOM;
    
    t.equal(result, expected, 'should return parent dir path');
    t.end();
});

test('current-file: isCurrentFile: no', (t) => {
    const {DOM, CloudCmd} = globalThis;
    
    globalThis.DOM = getDOM();
    globalThis.CloudCmd = getCloudCmd();
    
    const result = currentFile.isCurrentFile();
    
    globalThis.DOM = DOM;
    globalThis.CloudCmd = CloudCmd;
    
    t.notOk(result);
    t.end();
});

test('current-file: isCurrentFile', (t) => {
    const {DOM, CloudCmd} = globalThis;
    
    const isContainClass = stub();
    
    globalThis.DOM = getDOM({
        isContainClass,
    });
    
    globalThis.CloudCmd = getCloudCmd();
    
    const current = {};
    currentFile.isCurrentFile(current);
    
    globalThis.DOM = DOM;
    globalThis.CloudCmd = CloudCmd;
    
    t.calledWith(isContainClass, [current, _CURRENT_FILE], 'should call isContainClass');
    t.end();
});

test('current-file: getCurrentType', (t) => {
    const {DOM, CloudCmd} = globalThis;
    
    globalThis.DOM = getDOM();
    globalThis.CloudCmd = getCloudCmd();
    
    const {getByDataName} = globalThis.DOM;
    
    getByDataName.returns({
        className: 'mini-icon directory',
    });
    
    const current = create();
    
    currentFile.getCurrentType(current);
    
    globalThis.DOM = DOM;
    globalThis.CloudCmd = CloudCmd;
    
    t.calledWith(getByDataName, ['js-type', current]);
    t.end();
});

test('current-file: isCurrentIsDir: getCurrentType', (t) => {
    const {DOM, CloudCmd} = globalThis;
    
    globalThis.DOM = getDOM();
    globalThis.CloudCmd = getCloudCmd();
    
    const {getCurrentType} = globalThis.DOM;
    
    const current = create();
    
    currentFile.isCurrentIsDir(current);
    
    globalThis.DOM = DOM;
    globalThis.CloudCmd = CloudCmd;
    
    t.calledWith(getCurrentType, [current]);
    t.end();
});

test('current-file: isCurrentIsDir: directory', (t) => {
    const {DOM, CloudCmd} = globalThis;
    
    globalThis.DOM = getDOM({
        getCurrentType: stub().returns('directory'),
    });
    
    globalThis.CloudCmd = getCloudCmd();
    
    const current = create();
    
    const result = currentFile.isCurrentIsDir(current);
    
    globalThis.DOM = DOM;
    globalThis.CloudCmd = CloudCmd;
    
    t.ok(result);
    t.end();
});

test('current-file: isCurrentIsDir: directory-link', (t) => {
    const {DOM, CloudCmd} = globalThis;
    
    globalThis.DOM = getDOM({
        getCurrentType: stub().returns('directory-link'),
    });
    
    globalThis.CloudCmd = getCloudCmd();
    
    const current = create();
    
    const result = currentFile.isCurrentIsDir(current);
    
    globalThis.DOM = DOM;
    globalThis.CloudCmd = CloudCmd;
    
    t.ok(result);
    t.end();
});

test('current-file: isCurrentIsDir: file', (t) => {
    const {DOM, CloudCmd} = globalThis;
    
    globalThis.DOM = getDOM({
        getCurrentType: stub().returns('file'),
    });
    
    globalThis.CloudCmd = getCloudCmd();
    
    const current = create();
    
    const result = currentFile.isCurrentIsDir(current);
    
    globalThis.DOM = DOM;
    globalThis.CloudCmd = CloudCmd;
    
    t.notOk(result);
    t.end();
});

test(`current-file: isCurrentIsDir: archive: img`, (t) => {
    const {DOM, CloudCmd} = globalThis;
    
    globalThis.DOM = getDOM({
        getCurrentType: stub().returns('file'),
        getCurrentPath: stub().returns(`a.img`),
    });
    
    globalThis.CloudCmd = getCloudCmd();
    
    const current = create();
    const result = currentFile.isCurrentIsDir(current);
    
    globalThis.DOM = DOM;
    globalThis.CloudCmd = CloudCmd;
    
    t.ok(result, `should treat .img as a directory`);
    t.end();
});

test(`current-file: isCurrentIsDir: archive: img: inside zip`, (t) => {
    const {DOM, CloudCmd} = globalThis;
    
    globalThis.DOM = getDOM({
        getCurrentType: stub().returns('file'),
        getCurrentPath: stub().returns(`/a.zip/b.img`),
    });
    
    globalThis.CloudCmd = getCloudCmd();
    
    const current = create();
    const result = currentFile.isCurrentIsDir(current);
    
    globalThis.DOM = DOM;
    globalThis.CloudCmd = CloudCmd;
    
    t.notOk(result, `should not treat .img as a directory`);
    t.end();
});

test('current-file: isCurrentIsDir: not an archive', (t) => {
    const {DOM, CloudCmd} = globalThis;
    
    globalThis.DOM = getDOM({
        getCurrentType: stub().returns('file'),
        getCurrentPath: stub().returns('a.txt'),
    });
    
    globalThis.CloudCmd = getCloudCmd();
    
    const current = create();
    
    const result = currentFile.isCurrentIsDir(current);
    
    globalThis.DOM = DOM;
    globalThis.CloudCmd = CloudCmd;
    
    t.notOk(result);
    t.end();
});

const getCloudCmd = ({emit} = {}) => ({
    prefix: '',
    emit: emit || stub(),
});

test('current-file: parseNameAttribute', (t) => {
    const result = currentFile._parseNameAttribute('js-file-aGVsbG8mbmJzcDt3b3JsZA==');
    const expected = 'hello\xa0world';
    
    t.equal(result, expected);
    t.end();
});

test('current-file: parseHrefAttribute', (t) => {
    const prefix = '/api/v1';
    const result = currentFile._parseHrefAttribute(prefix, '/api/v1/fs/hello&nbsp;world');
    const expected = '/hello\xa0world';
    
    t.equal(result, expected);
    t.end();
});

function getDOM(overrides = {}) {
    const {
        link = {},
        getCurrentDirPath = stub(),
        getCurrentDirName = stub(),
        getByDataName = stub(),
        isContainClass = stub(),
        getCurrentType = stub(),
        getCurrentPath = stub().returns(''),
    } = overrides;
    
    return {
        getCurrentDirPath,
        getCurrentDirName,
        getCurrentPath,
        getByDataName,
        isContainClass,
        getCurrentType,
        CurrentInfo: {
            link,
            dirPath: '/',
        },
    };
}

const initDOM = (dom) => {
    globalThis.DOM = dom;
    globalThis.CloudCmd = {
        prefix: '',
        emit: stub(),
        config: stub().returns('cloudcmd'),
    };
};

test('current-file: getCurrentName: no current file', (t) => {
    initDOM({
        getCurrentFile: stub(),
    });
    
    const result = currentFile.getCurrentName();
    
    t.equal(result, '');
    t.end();
});

test('current-file: getCurrentDirPath', (t) => {
    initDOM({
        getByDataName: stub().returns({
            textContent: '/hello/',
        }),
    });
    
    const result = currentFile.getCurrentDirPath({});
    
    t.equal(result, '/hello/');
    t.end();
});

test('current-file: getCurrentPath', (t) => {
    initDOM({
        getByTag: stub().returns([{
            getAttribute: stub().returns('/fs/hello'),
        }]),
    });
    
    const result = currentFile.getCurrentPath({});
    
    t.equal(result, '/hello');
    t.end();
});

test('current-file: getCurrentDirName: root', (t) => {
    initDOM({
        getCurrentDirPath: stub().returns('/'),
    });
    
    const result = currentFile.getCurrentDirName();
    
    t.equal(result, '/');
    t.end();
});

test('current-file: getNotCurrentDirPath', (t) => {
    const panel = {};
    const getCurrentDirPath = stub();
    
    initDOM({
        getCurrentDirPath,
        getPanel: stub().returns(panel),
    });
    
    currentFile.getNotCurrentDirPath();
    
    t.calledWith(getCurrentDirPath, [panel]);
    t.end();
});

test('current-file: getCurrentByName', (t) => {
    const getByDataName = stub();
    const panel = {};
    
    initDOM({
        getByDataName,
    });
    
    currentFile.getCurrentByName('hello', panel);
    
    t.calledWith(getByDataName, [
        'js-file-aGVsbG8=',
        panel,
    ]);
    t.end();
});

test('current-file: setCurrentFile: no file', (t) => {
    const dom = {
        getCurrentFile: stub(),
    };
    
    initDOM(dom);
    
    const result = currentFile.setCurrentFile();
    
    t.equal(result, dom);
    t.end();
});

test('current-file: setCurrentFile: history', (t) => {
    const setHistory = stub();
    let i = 0;
    
    initDOM({
        setHistory,
        getCurrentFile: stub().returns({
            classList: {
                remove: stub(),
            },
        }),
        getCurrentDirPath: () => ++i === 1 ? '/' : '/hello',
        isCurrentFile: stub().returns(true),
        setTitle: stub(),
        scrollIntoViewIfNeeded: stub(),
        getCurrentName: stub(),
    });
    
    currentFile.setCurrentFile({
        classList: {
            add: stub(),
        },
    });
    
    t.calledWith(setHistory, ['/fs/hello', null, '/fs/hello']);
    t.end();
});

test('current-file: setCurrentByName', (t) => {
    const current = {};
    const setCurrentFile = stub();
    
    initDOM({
        setCurrentFile,
        getCurrentByName: stub().returns(current),
    });
    
    currentFile.setCurrentByName('hello');
    
    t.calledWith(setCurrentFile, [current]);
    t.end();
});

const getByPosition = (element) => {
    const {document} = globalThis;
    
    globalThis.document = {
        elementFromPoint: stub().returns(element),
    };
    
    const result = currentFile.getCurrentByPosition({
        x: 0,
        y: 0,
    });
    
    globalThis.document = document;
    
    return result;
};

const li = {
    tagName: 'LI',
};

test('current-file: getCurrentByPosition: LI', (t) => {
    const result = getByPosition(li);
    
    t.equal(result, li);
    t.end();
});

test('current-file: getCurrentByPosition: SPAN', (t) => {
    const result = getByPosition({
        tagName: 'SPAN',
        parentElement: li,
    });
    
    t.equal(result, li);
    t.end();
});

test('current-file: getCurrentByPosition: A', (t) => {
    const result = getByPosition({
        tagName: 'A',
        parentElement: {
            parentElement: li,
        },
    });
    
    t.equal(result, li);
    t.end();
});

test('current-file: getCurrentByPosition: DIV', (t) => {
    const result = getByPosition({
        tagName: 'DIV',
    });
    
    t.notOk(result);
    t.end();
});

test('current-file: getCurrentByPosition: SPAN outside of list', (t) => {
    const result = getByPosition({
        tagName: 'SPAN',
        parentElement: {
            tagName: 'DIV',
        },
    });
    
    t.notOk(result);
    t.end();
});

test('current-file: getCurrentFile', (t) => {
    const getByClass = stub();
    
    initDOM({
        getByClass,
    });
    
    currentFile.getCurrentFile();
    
    t.calledWith(getByClass, [_CURRENT_FILE]);
    t.end();
});

test('current-file: setTitle', (t) => {
    const title = {};
    
    initDOM({
        getByTag: stub().returns([title]),
    });
    
    currentFile.setTitle('hello');
    
    t.equal(title.textContent, 'hello');
    t.end();
});
