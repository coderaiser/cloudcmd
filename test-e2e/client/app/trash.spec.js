import {readFile, writeFile} from 'node:fs/promises';
import * as restafary from 'restafary';
import {test, expect} from './fixtures.js';
import {
    clickOk,
    exists,
    getDialog,
    p,
} from './helper.js';

if (restafary.supportsRemoveHook)
    test.describe('trash panel', defineTests);

function defineTests() {
    test.use({
        trash: true,
        viewport: {
            width: 1500,
            height: 900,
        },
        flags: [
            '--no-confirm-copy',
            '--no-console',
            '--no-terminal',
            '--no-import',
        ],
    });
    
    test('shows deletion times and copies and restores entries by ID', async ({page, request, server}) => {
        const first = p(server.root, 'dir1', 'same.txt');
        const second = p(server.root, 'dir2', 'same.txt');
        
        await writeFile(first, 'first');
        await writeFile(second, 'second');
        const removedFirst = await request.delete('/api/v1/fs/dir1/same.txt');
        const removedSecond = await request.delete('/api/v1/fs/dir2/same.txt');
        
        expect(removedFirst.ok()).toBe(true);
        expect(removedSecond.ok()).toBe(true);
        
        await page.goto(server.url);
        const left = page.locator('[data-name="js-left"]');
        const right = page.locator('[data-name="js-right"]');
        
        await left
            .getByText('dir1', {
                exact: true,
            })
            .dblclick();
        await expect(left.getByText('inner.txt', {
            exact: true,
        })).toBeVisible();
        await left
            .getByText('inner.txt', {
                exact: true,
            })
            .click({
                button: 'right',
            });
        await page
            .getByText('Open Trash', {
                exact: true,
            })
            .click();
        
        const entries = left.locator('.trash-row');
        const origin = left.locator('.trash-origin');
        
        await expect(entries).toHaveCount(2);
        await expect(
            entries
                .first()
                .locator('time'),
        ).toBeVisible();
        await expect(
            entries
                .last()
                .locator('time'),
        ).toBeVisible();
        await expect(origin).toHaveText('Original path: /dir2/same.txt');
        await page.keyboard.press('ArrowDown');
        await expect(origin).toHaveText('Original path: /dir1/same.txt');
        await left
            .getByRole('button', {
                name: /Deleted at/,
            })
            .click();
        await expect(entries.first()).toHaveClass(/current-file/);
        await expect(origin).toHaveText('Original path: /dir1/same.txt');
        await left
            .getByRole('button', {
                name: /Deleted at/,
            })
            .click();
        await expect(entries.last()).toHaveClass(/current-file/);
        await expect(origin).toHaveText('Original path: /dir1/same.txt');
        
        await page.keyboard.press('F5');
        await expect(right.getByText('same.txt', {
            exact: true,
        })).toBeVisible();
        expect(await readFile(p(server.root, 'same.txt'), 'utf8')).toBe('first');
        expect(await exists(first)).toBe(false);
        await expect(entries).toHaveCount(2);
        
        await entries
            .first()
            .click({
                button: 'right',
            });
        await page
            .getByText('Restore', {
                exact: true,
            })
            .click();
        await expect(entries).toHaveCount(1);
        expect(await readFile(second, 'utf8')).toBe('second');
        expect(await exists(first)).toBe(false);
        await expect(origin).toHaveText('Original path: /dir1/same.txt');
        
        await left
            .getByRole('button', {
                name: 'Close Trash',
            })
            .click();
        await expect(left.getByText('inner.txt', {
            exact: true,
        })).toBeVisible();
        await expect(right.getByText('same.txt', {
            exact: true,
        })).toBeVisible();
        
        await right
            .getByText('same.txt', {
                exact: true,
            })
            .click({
                button: 'right',
            });
        await page
            .getByText('Open Trash', {
                exact: true,
            })
            .click();
        await expect(right.locator('.trash-origin')).toHaveText('Original path: /dir1/same.txt');
        await expect(left.getByText('inner.txt', {
            exact: true,
        })).toBeVisible();
    });
    
    test('keeps the entry and both files when a destination already exists', async ({page, request, server}) => {
        const original = p(server.root, 'dir1', 'edit.txt');
        await writeFile(original, 'trashed');
        const deleted = await request.delete('/api/v1/fs/dir1/edit.txt');
        
        expect(deleted.ok()).toBe(true);
        await writeFile(original, 'new original');
        
        await page.goto(server.url);
        const left = page.locator('[data-name="js-left"]');
        
        await left
            .getByText('edit.txt', {
                exact: true,
            })
            .click({
                button: 'right',
            });
        await page
            .getByText('Open Trash', {
                exact: true,
            })
            .click();
        
        const entry = left.locator('.trash-row');
        await expect(entry).toContainText('edit.txt');
        await page.keyboard.press('F5');
        await expect(getDialog(page)).toContainText('The destination already exists');
        await clickOk(page);
        
        await entry.click({
            button: 'right',
        });
        await page
            .getByText('Restore', {
                exact: true,
            })
            .click();
        await expect(getDialog(page)).toContainText('The destination already exists');
        await clickOk(page);
        
        await expect(entry).toContainText('edit.txt');
        await expect(left.locator('.trash-origin')).toHaveText('Original path: /dir1/edit.txt');
        expect(await readFile(original, 'utf8')).toBe('new original');
        expect(await readFile(p(server.root, 'edit.txt'), 'utf8')).toBe('hello\n');
    });
    
    test('updates an open Trash after deleting from the other panel', async ({page, server}) => {
        await page.goto(server.url);
        const left = page.locator('[data-name="js-left"]');
        const right = page.locator('[data-name="js-right"]');
        
        await right
            .getByText('edit.txt', {
                exact: true,
            })
            .click({
                button: 'right',
            });
        await page
            .getByText('Open Trash', {
                exact: true,
            })
            .click();
        await expect(right.getByText('Trash is empty', {
            exact: true,
        })).toBeVisible();
        
        await left
            .getByText('edit.txt', {
                exact: true,
            })
            .click();
        await page.keyboard.press('F8');
        await expect(getDialog(page)).toContainText('to Trash?');
        await clickOk(page);
        
        await expect(left.getByText('edit.txt', {
            exact: true,
        })).toHaveCount(0);
        await expect(right.locator('.trash-origin')).toHaveText('Original path: /edit.txt');
        expect(await exists(p(server.root, 'edit.txt'))).toBe(false);
        
        await page.keyboard.press('Tab');
        await page.keyboard.press('F9');
        await page
            .getByText('Restore', {
                exact: true,
            })
            .click();
        await expect(right.getByText('Trash is empty', {
            exact: true,
        })).toBeVisible();
        await expect(left.getByText('edit.txt', {
            exact: true,
        })).toBeVisible();
    });
}
