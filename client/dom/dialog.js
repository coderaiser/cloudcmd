import {tryToCatch} from 'try-to-catch';
import * as smalltalk from 'smalltalk';
import {encode} from '#common/entity';

const title = 'Cloud Commander';

const escape = (msg) => encode(String(msg));

export const alert = (msg, ...a) => smalltalk.alert(title, escape(msg), ...a, {
    cancel: false,
});

export const prompt = (msg, ...a) => tryToCatch(smalltalk.prompt, title, escape(msg), ...a);
export const confirm = (msg, ...a) => tryToCatch(smalltalk.confirm, title, escape(msg), ...a);
export const progress = (msg, ...a) => smalltalk.progress(title, escape(msg), ...a);

alert.noFiles = () => {
    return smalltalk.alert(title, 'No files selected!', {
        cancel: false,
    });
};
