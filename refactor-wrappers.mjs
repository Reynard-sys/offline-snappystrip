import fs from 'fs/promises';
import path from 'path';

const APP_DIR = 'c:/Users/reyna/snapstrip/src/app';

async function processDirectory(dir) {
    const entries = await fs.readdir(dir, { withFileTypes: true });

    let filesChanged = 0;

    for (const entry of entries) {
        const fullPath = path.join(dir, entry.name);

        if (entry.isDirectory()) {
            filesChanged += await processDirectory(fullPath);
        } else if (entry.isFile() && fullPath.endsWith('.tsx')) {
            let content = await fs.readFile(fullPath, 'utf8');
            let originalContent = content;

            // page.tsx already modified
            if (fullPath.replace(/\\/g, '/').endsWith('src/app/page.tsx')) {
                continue;
            }

            // add max-w-[1920px] mx-auto relative to hidden lg:block
            content = content.replace(/className="hidden lg:block"/g, 'className="hidden lg:block max-w-[1920px] mx-auto relative"');

            if (content !== originalContent) {
                await fs.writeFile(fullPath, content, 'utf8');
                console.log(`Updated: ${fullPath}`);
                filesChanged++;
            }
        }
    }
    return filesChanged;
}

async function main() {
    console.log('Starting wrapper refactor...');
    const changed = await processDirectory(APP_DIR);
    console.log(`Refactor complete. Changed ${changed} files.`);
}

main().catch(console.error);
