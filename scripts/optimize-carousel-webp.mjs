import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const CAROUSEL_DIR = path.join(__dirname, '../public/carousel');

async function optimizeCarouselImages() {
    console.log(`Optimizing carousel images in ${CAROUSEL_DIR}...`);
    
    try {
        const files = await fs.readdir(CAROUSEL_DIR);
        const jpgFiles = files.filter(f => f.toLowerCase().endsWith('.jpg') || f.toLowerCase().endsWith('.jpeg'));

        for (const file of jpgFiles) {
            const ext = path.extname(file);
            const baseName = path.basename(file, ext);
            
            const largePath = path.join(CAROUSEL_DIR, `${baseName}-1080.webp`);
            const smallPath = path.join(CAROUSEL_DIR, `${baseName}-720.webp`);
            
            const inputPath = path.join(CAROUSEL_DIR, file);
            
            let needsLarge = true;
            let needsSmall = true;
            
            try { await fs.access(largePath); needsLarge = false; } catch {}
            try { await fs.access(smallPath); needsSmall = false; } catch {}
            
            if (needsLarge || needsSmall) {
                console.log(`Processing: ${file}`);
                const image = sharp(inputPath);
                
                if (needsLarge) {
                    await image
                        .resize({ height: 1080 })
                        .webp({ quality: 80 })
                        .toFile(largePath);
                    console.log(`  Created ${baseName}-1080.webp`);
                }
                
                if (needsSmall) {
                    await image
                        .resize({ height: 720 })
                        .webp({ quality: 80 })
                        .toFile(smallPath);
                    console.log(`  Created ${baseName}-720.webp`);
                }
            }
        }
        
        console.log("Done optimizing carousel images!");
    } catch (error) {
        console.error("Error optimizing carousel images:", error);
    }
}

optimizeCarouselImages();
