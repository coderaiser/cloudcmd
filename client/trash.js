import {tryToCatch} from 'try-to-catch';
import {encode} from '#common/entity';
import * as KEY from './key/key.js';

const dateFormat = new Intl.DateTimeFormat(undefined, {
    year: '2-digit',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
    fractionalSecondDigits: 3,
});

function element(tag, className, text = '') {
    const node = document.createElement(tag);
    
    node.className = className;
    node.textContent = text;
    
    return node;
}

function button(text, action) {
    const node = element('button', 'trash-button', text);
    
    node.type = 'button';
    node.addEventListener('click', action);
    
    return node;
}

function row(entry, withDisk) {
    const node = element('li', 'trash-row');
    const id = entry?.id || '';
    
    node.dataset.name = `js-file-${btoa(id)}`;
    node.dataset.trashId = id;
    
    if (!entry) {
        node.textContent = 'Trash is empty';
        return node;
    }
    
    const name = element('span', 'reduce-text', entry.name);
    const date = element('time', 'trash-date', dateFormat.format(new Date(entry.deletedAt)));
    
    name.title = entry.name;
    date.dateTime = entry.deletedAt;
    
    if (withDisk) {
        const disk = element('span', 'trash-disk reduce-text', entry.filesystem || '');
        
        disk.title = entry.filesystem || '';
        node.append(name, disk, date);
        
        return node;
    }
    
    node.append(name, date);
    
    return node;
}

export function createTrashPanel({CloudCmd, DOM}) {
    let view;
    let opening = false;
    
    const isOpen = (panel = DOM.getPanel()) => view?.panel === panel;
    const directory = (path) => path.replace(/\/$/, '') || '/';
    
    async function request(action = '', data) {
        const options = data && {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(data),
        };
        
        const response = await fetch(`${CloudCmd.prefixURL}/trash${action}`, options);
        
        if (!response.ok) {
            const [, json] = await tryToCatch(response.json.bind(response));
            throw Error(json?.error || `Trash request failed (${response.status})`);
        }
        
        return await response.json();
    }
    
    const report = (error) => DOM.Dialog.alert(encode(error.message));
    
    function select(node) {
        if (node)
            DOM.setCurrentFile(node, {
                history: false,
            });
    }
    
    function getEntry(node) {
        return view?.entries.get(node?.dataset.trashId);
    }
    
    function updateStatus(node) {
        if (!view?.panel.contains(node))
            return;
        
        const {origin} = view;
        
        view.current = node.dataset.trashId;
        const {path = '', filesystem} = getEntry(node) || {};
        const text = filesystem ? `Original path: ${path} (trash on ${filesystem})` : `Original path: ${path}`;
        
        origin.textContent = path ? text : '';
        origin.title = path;
    }
    
    CloudCmd.on('current-file', updateStatus);
    
    function render(active = DOM.getPanel() === view.panel) {
        const {
            entries,
            list,
            order,
            sortButton,
            columns,
            diskColumn,
        } = view;
        
        const previous = list.querySelector('.current-file')?.dataset.trashId || view.current;
        const ordered = [...entries.values()].toSorted((a, b) => order * (b.deletedAt.localeCompare(a.deletedAt) || a.id.localeCompare(b.id)));
        const rows = document.createDocumentFragment();
        let withDisk = false;
        
        for (const entry of ordered) {
            if (entry.filesystem) {
                withDisk = true;
                break;
            }
        }
        
        let current;
        
        list.classList.toggle('trash-with-disk', withDisk);
        columns.classList.toggle('trash-with-disk', withDisk);
        diskColumn.hidden = !withDisk;
        
        for (const entry of ordered) {
            const node = row(entry, withDisk);
            rows.append(node);
            
            if (entry.id === previous)
                current = node;
        }
        
        if (!rows.firstElementChild)
            rows.append(row());
        
        current ||= rows.firstElementChild;
        view.current = current.dataset.trashId;
        list.replaceChildren(rows);
        sortButton.textContent = order === 1 ? 'Deleted at ↓' : 'Deleted at ↑';
        
        if (active) {
            select(current);
            return;
        }
        
        updateStatus(current);
    }
    
    function sort() {
        view.order *= -1;
        render();
    }
    
    function mount(panel, entries) {
        const active = DOM.getPanel() === panel;
        const previous = panel.querySelector('.current-file');
        const nodes = [...panel.childNodes];
        
        panel.dataset.trashDirectory = DOM.getCurrentDirPath(panel);
        previous?.classList.remove('current-file');
        
        const toolbar = element('div', 'trash-toolbar');
        toolbar.append(element('strong', '', 'Trash'), button('Refresh', async () => await refresh(panel)), button('Close Trash', async () => await close(panel)));
        
        const columns = element('div', 'trash-columns');
        const sortButton = button('Deleted at', sort);
        
        const diskColumn = element('span', '', 'Disk');
        
        diskColumn.hidden = true;
        columns.append(element('span', '', 'Name'), diskColumn, sortButton);
        
        const list = element('ul', 'files trash-files');
        
        list.dataset.name = 'js-files';
        const origin = element('div', 'trash-origin reduce-text');
        
        origin.setAttribute('aria-live', 'polite');
        
        view = {
            panel,
            nodes,
            previous,
            list,
            origin,
            sortButton,
            columns,
            diskColumn,
            order: 1,
        };
        setEntries(entries);
        panel.replaceChildren(toolbar, columns, list, origin);
        list.addEventListener('mousedown', ({target}) => select(target.closest('[data-trash-id]')));
        render(active);
    }
    
    function setEntries(entries) {
        view.entries = new Map();
        
        for (const entry of entries)
            view.entries.set(entry.id, entry);
    }
    
    async function openPanel(panel) {
        const list = DOM.getByDataName('js-files', panel);
        const entries = await request();
        
        if (list !== DOM.getByDataName('js-files', panel))
            return;
        
        if (view)
            await close(view.panel);
        
        if (list === DOM.getByDataName('js-files', panel))
            mount(panel, entries);
    }
    
    async function open(panel = DOM.getPanel()) {
        if (!CloudCmd.config('trash') || isOpen(panel) || opening)
            return;
        
        opening = true;
        const [error] = await tryToCatch(openPanel, panel);
        
        opening = false;
        
        if (error)
            return report(error);
    }
    
    async function refresh(panel = DOM.getPanel()) {
        if (!isOpen(panel))
            return;
        
        const current = view;
        const revision = current.revision = (current.revision || 0) + 1;
        const [error, entries] = await tryToCatch(request);
        
        if (current !== view || current.revision !== revision)
            return;
        
        if (error)
            return report(error);
        
        setEntries(entries);
        render();
    }
    
    function leave(panel) {
        if (!isOpen(panel))
            return;
        
        const {nodes, previous} = view;
        const active = DOM.getPanel() === panel;
        
        view = null;
        delete panel.dataset.trashDirectory;
        panel.replaceChildren(...nodes);
        
        if (active)
            select(previous || DOM.getFiles(panel)[0]);
    }
    
    async function close(panel = DOM.getPanel()) {
        if (!isOpen(panel))
            return;
        
        const name = view.previous && DOM.getCurrentName(view.previous);
        leave(panel);
        await CloudCmd.refresh({
            panel,
            noCurrent: DOM.getPanel() !== panel,
            currentName: name,
        });
    }
    
    async function transfer(copy) {
        const panel = DOM.getPanel();
        const entry = getEntry(DOM.getCurrentFile());
        
        if (!isOpen(panel) || !entry || view.pending)
            return;
        
        const state = view;
        
        const other = DOM.getPanel({
            active: false,
        });
        
        if (copy && (other === panel || isOpen(other) || !other.getClientRects().length))
            return DOM.Dialog.alert('Open a folder in the other panel to copy this entry.');
        
        const to = copy ? DOM.getCurrentDirPath(other) : entry.path.slice(0, entry.path.lastIndexOf('/') + 1);
        
        state.pending = true;
        
        if (copy && CloudCmd.config('confirmCopy')) {
            const [cancel] = await DOM.Dialog.confirm(`Copy "${encode(entry.name)}" to "${encode(to)}"?`);
            
            if (cancel) {
                state.pending = false;
                return;
            }
        }
        
        const action = copy ? '/copy' : '/restore';
        
        const [error] = await tryToCatch(request, action, {
            id: entry.id,
            to,
        });
        
        state.pending = false;
        
        if (error)
            return report(error);
        
        if (!copy && view === state)
            await refresh(panel);
        
        for (const target of [panel, other]) {
            if (!isOpen(target) && directory(DOM.getCurrentDirPath(target)) === directory(to))
                await CloudCmd.refresh({
                    panel: target,
                    noCurrent: DOM.getPanel() !== target,
                });
            
            if (panel === other)
                break;
        }
    }
    
    function handleKey(event) {
        if (!isOpen())
            return false;
        
        const {
            keyCode,
            ctrlKey,
            metaKey,
            altKey,
            target,
        } = event;
        
        const control = ctrlKey || metaKey;
        const current = DOM.getCurrentFile();
        
        if (keyCode === KEY.F1 || keyCode === KEY.F10 && !event.shiftKey)
            return false;
        
        if (target?.tagName === 'BUTTON' && (keyCode === KEY.ENTER || keyCode === KEY.SPACE))
            return true;
        
        switch(keyCode) {
        case KEY.TAB:
            DOM.changePanel();
            break;
        
        case KEY.UP:
            select(current.previousElementSibling);
            break;
        
        case KEY.DOWN:
            select(current.nextElementSibling);
            break;
        
        case KEY.HOME:
            select(view.list.firstElementChild);
            break;
        
        case KEY.END:
            select(view.list.lastElementChild);
            break;
        
        case KEY.F5:
            if (control)
                sort();
            else if (!altKey)
                void transfer(true);
            
            break;
        
        case KEY.F9:
        case KEY.F10:
            CloudCmd.Menu.show();
            break;
        
        case KEY.ESC:
        case KEY.BACKSPACE:
            void close();
            break;
        
        case KEY.R:
            if (control)
                void refresh();
            
            break;
        
        default:
            return true;
        }
        
        event.preventDefault();
        return true;
    }
    
    return {
        open,
        close,
        leave,
        refresh,
        isOpen,
        getEntry,
        handleKey,
        copy: async () => await transfer(true),
        restore: async () => await transfer(false),
    };
}
