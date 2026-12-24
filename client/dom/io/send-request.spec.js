import {test, stub} from 'supertape';
import {tryToCatch} from 'try-to-catch';
import {sendRequest, _replaceHash} from './send-request.js';

test('cloudcmd: client: io: replaceHash', (t) => {
    const url = '/hello/####world';
    const result = _replaceHash(url);
    const expected = '/hello/%23%23%23%23world';
    
    t.equal(result, expected);
    t.end();
});

const request = (status) => {
    const {
        CloudCmd,
        DOM,
        document,
        XMLHttpRequest,
    } = globalThis;
    
    globalThis.CloudCmd = {
        prefixURL: '',
        log: stub(),
    };
    
    globalThis.DOM = {
        hide: stub(),
    };
    
    globalThis.document = {
        querySelector: stub().returns({
            setAttribute: stub(),
        }),
    };
    
    globalThis.XMLHttpRequest = class {
        DONE = 4;
        readyState = 4;
        status = status;
        statusText = 'status text';
        response = 'response';
        responseText = 'response text';
        open = stub();
        setRequestHeader = stub();
        getResponseHeader = () => 'text/plain';
        send() {
            this.onreadystatechange({
                target: this,
            });
        }
    };
    
    const promise = sendRequest({
        method: 'GET',
        url: '/hello',
    });
    
    Object.assign(globalThis, {
        CloudCmd,
        DOM,
        document,
        XMLHttpRequest,
    });
    
    return promise;
};

const errors = [
    [404, 'response text'],
    [500, 'status text'],
];

for (const [status, message] of errors) {
    test(`cloudcmd: client: io: sendRequest: ${status}`, async (t) => {
        const [error] = await tryToCatch(request, status);
        
        t.equal(error.message, message);
        t.end();
    });
}
