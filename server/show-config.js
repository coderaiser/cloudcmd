import {
    table,
    getBorderCharacters,
} from 'table';

const createRow = (config) => (name) => [name, config[name]];

export const showConfig = (config) => {
    check(config);
    
    const data = Object
        .keys(config)
        .map(createRow(config));
    
    if (!data.length)
        return '';
    
    return table(data, {
        columns: {
            1: {
                width: 30,
                truncate: 30,
            },
        },
        border: getBorderCharacters('ramac'),
    });
};

function check(config) {
    if (!config)
        throw Error('config could not be empty!');
    
    if (typeof config !== 'object')
        throw Error('config should be an object!');
}
