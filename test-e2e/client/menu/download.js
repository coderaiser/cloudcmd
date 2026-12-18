import {test, expect} from '@playwright/test';

const names = [
    'config.ini',
    'файл.ini',
    'my file #1.ini',
    'script.js',
];

const open = async (page) => {
    await page.goto('/fs/download', {
        waitUntil: 'networkidle',
    });
    await page
        .locator('.files li')
        .first()
        .waitFor();
};

const download = async (page, name) => {
    await page
        .locator('.files li[data-name^="js-file-"]')
        .filter({
            hasText: name,
        })
        .first()
        .click({
            button: 'right',
        });
    
    await page
        .locator('ul.menu:not(.menu-hidden)')
        .first()
        .waitFor();
    
    const downloadPromise = page.waitForEvent('download');
    
    await page
        .locator('ul.menu:not(.menu-hidden) > .menu-item > label', {
            hasText: 'Download',
        })
        .first()
        .click();
    
    return await downloadPromise;
};

for (const name of names) {
    test(`menu: download: ${name}: suggested filename`, async ({page}) => {
        await open(page);
        
        const file = await download(page, name);
        
        expect(file.suggestedFilename()).toBe(name);
    });
}

test('menu: download: файл.ini: content-disposition has utf-8 filename', async ({page}) => {
    await open(page);
    
    const responsePromise = page.waitForResponse((response) => {
        return response
            .url()
            .includes('.ini?download');
    });
    
    await download(page, 'файл.ini');
    
    const response = await responsePromise;
    const header = response.headers()['content-disposition'];
    
    expect(header).toContain(`filename*=UTF-8''%D1%84%D0%B0%D0%B9%D0%BB.ini`);
});
