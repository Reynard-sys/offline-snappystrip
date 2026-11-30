import fs from 'fs/promises';
import path from 'path';

const SRC_DIR = 'c:/Users/reyna/snapstrip/src';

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

            content = content.replace(/1440\s*\*\s*100vw/g, (match) => {
                return match.replace('100vw', 'var(--dw)');
            });

            content = content.replace(/100vw\s*\/\s*1440/g, (match) => {
                return match.replace('100vw', 'var(--dw)');
            });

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
    console.log('Starting refactor...');
    const changed = await processDirectory(SRC_DIR);
    console.log(`Refactor complete. Changed ${changed} files.`);
}

main().catch(console.error);
