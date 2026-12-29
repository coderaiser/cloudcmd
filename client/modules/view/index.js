import '#css/view.css';
import {rendy} from 'rendy';
import currify from 'currify';
import wraptile from 'wraptile';
import {tryToCatch} from 'try-to-catch';
import load from 'load.js';
import * as _modal from '@cloudcmd/modal';
import _createElement from '@cloudcmd/create-element';
import {time} from '#common/util';
import * as Files from '#dom/files';
import * as Events from '#dom/events';
import {FS} from '#common/cloudfunc';
import * as Images from '#dom/images';
import {encode} from '#common/entity';
import {
    isImage,
    isAudio,
    getType,
} from './types.js';

const CloudCmd = globalThis.CloudCmd || {};
const DOM = globalThis.DOM || {};
const isString = (a) => typeof a === 'string';
const {assign} = Object;
const {isArray} = Array;

const addEvent = currify((events, el, cb, name) => events.add(name, el, cb));
const series = wraptile((...a) => {
    for (const f of a)
        f();
});

const isFn = (a) => typeof a === 'function';

const noop = () => {};
const loadCSS = load.css;

let Loading = false;

const Name = 'View';

CloudCmd[Name] = {
    init,
    show,
    hide,
};

const basename = (a) => a
    .split('/')
    .pop();

let El;
let TemplateAudio;
let Overlay;

const Config = {
    beforeShow: (overrides = {}) => {
        const {
            images = Images,
            Key = CloudCmd.Key,
        } = overrides;
        
        images.hide();
        Key.unsetBind();
    },
    
    beforeClose: (overrides = {}) => {
        const {
            events = Events,
            Key = CloudCmd.Key,
        } = overrides;
        
        events.rmKey(listener);
        Key.setBind();
    },
    
    afterShow: () => {
        El.focus();
    },
    
    onOverlayClick,
    afterClose: noop,
    autoSize: false,
    
    helpers: {
        title: {},
    },
};

export const _Config = Config;

export async function init(overrides = {}) {
    const {events = Events} = overrides;
    
    await loadAll(overrides);
    
    const names = [
        'click',
        'contextmenu',
    ];
    
    names.forEach(addEvent(
        events,
        Overlay,
        onOverlayClick,
    ));
}

export async function show(data, options = {}, overrides = {}) {
    const {
        CloudCmd: cloudCmd = CloudCmd,
        Info = DOM.CurrentInfo,
        events = Events,
        images = Images,
        modal = _modal,
        createElement = _createElement,
    } = overrides;
    
    const prefixURL = cloudCmd.prefixURL + FS;
    
    if (Loading)
        return;
    
    if (!options || options.bindKeys !== false)
        events.addKey(listener);
    
    El = createElement('div', {
        className: 'view',
        notAppend: true,
    });
    
    El.tabIndex = 0;
    
    if (data) {
        if (isArray(data))
            El.append(...data);
        else
            El.append(data);
        
        modal.open(El, initConfig(options));
        return;
    }
    
    images.show.load();
    
    const path = prefixURL + Info.path;
    const type = options.raw ? '' : await getType(path);
    
    if (type === 'markdown')
        return await cloudCmd.Markdown.show(Info.path);
    
    if (type === 'html')
        return viewHtml(path, overrides);
    
    if (type === 'image')
        return viewImage(Info.path, prefixURL, overrides);
    
    if (type === 'media')
        return await viewMedia(path, overrides);
    
    if (type === 'pdf')
        return viewPDF(path, overrides);
    
    return await viewFile(overrides);
}

export {
    show as _show,
};

export const _createIframe = createIframe;

function createIframe(src, overrides = {}) {
    const {
        createElement = _createElement,
    } = overrides;
    
    const element = createElement('iframe', {
        src,
        width: '100%',
        height: '100%',
    });
    
    element.addEventListener('load', () => {
        element.contentWindow.addEventListener('keydown', listener);
    });
    
    return element;
}

export const _viewHtml = viewHtml;

function viewHtml(src, overrides = {}) {
    const {modal = _modal} = overrides;
    modal.open(createIframe(src, overrides), Config);
}

function viewPDF(src, overrides = {}) {
    const {
        CloudCmd: cloudCmd = CloudCmd,
        Info = DOM.CurrentInfo,
        modal = _modal,
    } = overrides;
    
    const element = createIframe(src, overrides);
    
    const options = assign({}, Config);
    
    if (cloudCmd.config('showFileName'))
        options.title = Info.name;
    
    modal.open(element, options);
}

async function viewMedia(path, overrides = {}) {
    const {
        modal = _modal,
        alert = globalThis.alert,
    } = overrides;
    
    const [e, element] = await getMediaElement(path, overrides);
    
    if (e)
        return alert(e);
    
    const allConfig = {
        ...Config,
        ...{
            autoSize: true,
            afterShow: () => {
                element
                    .querySelector('audio, video')
                    .focus();
            },
        },
    };
    
    modal.open(element, allConfig);
}

async function viewFile(overrides = {}) {
    const {
        CloudCmd: cloudCmd = CloudCmd,
        Info = DOM.CurrentInfo,
        images = Images,
        modal = _modal,
        createTextNode = (a) => document.createTextNode(a),
    } = overrides;
    
    const [error, data] = await Info.getData();
    
    if (error)
        return images.hide();
    
    const element = createTextNode(data);
    const options = Config;
    
    if (cloudCmd.config('showFileName'))
        options.title = Info.name;
    
    El.append(element);
    modal.open(El, options);
}

const copy = (a) => assign({}, a);

export const _initConfig = initConfig;

function initConfig(options) {
    const config = copy(Config);
    
    if (!options)
        return config;
    
    const names = Object.keys(options);
    
    for (const name of names) {
        const isConfig = Boolean(config[name]);
        const item = options[name];
        
        if (!isFn(item) || !isConfig) {
            config[name] = options[name];
            continue;
        }
        
        const fn = config[name];
        
        config[name] = series(fn, item);
    }
    
    return config;
}

export function hide(overrides = {}) {
    const {modal = _modal} = overrides;
    modal.close();
}

function viewImage(path, prefixURL, overrides = {}) {
    const {
        Info = DOM.CurrentInfo,
        modal = _modal,
        getCurrentPath = DOM.getCurrentPath,
    } = overrides;
    
    const isSupportedImage = (a) => isImage(a) || a === path;
    
    const makeTitle = (path) => ({
        href: `${prefixURL}${path}`,
        title: encode(basename(path)),
    });
    
    const names = Info.files
        .map(getCurrentPath)
        .filter(isSupportedImage);
    
    const titles = names.map(makeTitle);
    
    const index = names.indexOf(Info.path);
    
    const imageConfig = {
        index,
        autoSize: true,
        arrows: true,
        keys: true,
        helpers: {
            title: {},
        },
    };
    
    const config = {
        ...Config,
        ...imageConfig,
    };
    
    modal.open(titles, config);
}

async function getMediaElement(src, overrides = {}) {
    const {
        Info = DOM.CurrentInfo,
        files = Files,
        createElement = _createElement,
    } = overrides;
    
    check(src);
    
    const [error, template] = await tryToCatch(files.get, 'view/media-tmpl');
    
    if (error)
        return [error];
    
    const {name} = Info;
    
    if (!TemplateAudio)
        TemplateAudio = template;
    
    const is = isAudio(name);
    const type = is ? 'audio' : 'video';
    
    const innerHTML = rendy(TemplateAudio, {
        src: encode(src),
        type,
        name: encode(name),
    });
    
    const element = createElement('div', {
        innerHTML,
    });
    
    return [null, element];
}

function check(src) {
    if (!isString(src))
        throw Error('src should be a string!');
}

async function loadAll(overrides = {}) {
    const {
        CloudCmd: cloudCmd = CloudCmd,
        css = loadCSS,
    } = overrides;
    
    const {DIR_DIST} = cloudCmd;
    
    time(`${Name} load`);
    
    Loading = true;
    await css(`${DIR_DIST}/view.css`);
    Loading = false;
}

function onOverlayClick(event, overrides = {}) {
    const position = {
        x: event.clientX,
        y: event.clientY,
    };
    
    setCurrentByPosition(position, overrides);
}

function setCurrentByPosition(position, overrides = {}) {
    const {
        dom = DOM,
        Info = DOM.CurrentInfo,
    } = overrides;
    
    const element = dom.getCurrentByPosition(position);
    
    if (!element)
        return;
    
    const {files, filesPassive} = Info;
    
    const isFiles = files.includes(element);
    const isFilesPassive = filesPassive.includes(element);
    
    if (!isFiles && !isFilesPassive)
        return;
    
    const isCurrent = dom.isCurrentFile(element);
    
    if (isCurrent)
        return;
    
    dom.setCurrentFile(element);
}

export const _listener = listener;
export const _onOverlayClick = onOverlayClick;

function listener({keyCode}, overrides = {}) {
    const {Key = CloudCmd.Key} = overrides;
    
    if (keyCode === Key.ESC)
        hide(overrides);
}
