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

            // Skip if already imported
            if (content.includes('PageBackground')) continue;

            // Check if LargeNavbar is used
            if (!content.includes('<LargeNavbar />')) continue;

            let variant = "blue";
            if (content.includes('#f6d2dc') || content.includes('#f9dde5') || content.includes('#fbe6ee')) {
                variant = "pink";
            }

            // Find last import
            const importRegex = /^import .*?;?$/gm;
            let match;
            let lastMatch;
            while ((match = importRegex.exec(content)) !== null) {
                lastMatch = match;
            }

            if (lastMatch) {
                const insertIdx = lastMatch.index + lastMatch[0].length;
                content = content.substring(0, insertIdx) + '\nimport PageBackground from "@/components/ui/page-background";' + content.substring(insertIdx);
            } else {
                content = 'import PageBackground from "@/components/ui/page-background";\n' + content;
            }

            content = content.replace('<LargeNavbar />', `<PageBackground variant="${variant}" />\n                <LargeNavbar />`);

            if (content !== originalContent) {
                await fs.writeFile(fullPath, content, 'utf8');
                console.log(`Updated: ${fullPath} with variant ${variant}`);
                filesChanged++;
            }
        }
    }
    return filesChanged;
}

async function main() {
    console.log('Starting inject background...');
    const changed = await processDirectory(APP_DIR);
    console.log(`Inject complete. Changed ${changed} files.`);
}

main().catch(console.error);
