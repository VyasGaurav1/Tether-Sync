const sharp = require('sharp');
const path = require('path');
const fs = require('fs');

// Android mipmap icon sizes
const androidSizes = {
  'mipmap-mdpi': 48,
  'mipmap-hdpi': 72,
  'mipmap-xhdpi': 96,
  'mipmap-xxhdpi': 144,
  'mipmap-xxxhdpi': 192
};

// Android adaptive icon foreground size (with padding for safe zone)
const foregroundSizes = {
  'mipmap-mdpi': 108,
  'mipmap-hdpi': 162,
  'mipmap-xhdpi': 216,
  'mipmap-xxhdpi': 324,
  'mipmap-xxxhdpi': 432
};

const inputSvg = path.join(__dirname, 'public', 'icons', 'icon.svg');
const androidResDir = path.join(__dirname, 'android', 'app', 'src', 'main', 'res');

async function generateAndroidIcons() {
  console.log('Generating Android icons from SVG...');
  
  for (const [folder, size] of Object.entries(androidSizes)) {
    const outputDir = path.join(androidResDir, folder);
    
    // Ensure directory exists
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }
    
    // Standard launcher icon
    await sharp(inputSvg)
      .resize(size, size)
      .png()
      .toFile(path.join(outputDir, 'ic_launcher.png'));
    
    // Round launcher icon (same for now, Android applies masking)
    await sharp(inputSvg)
      .resize(size, size)
      .png()
      .toFile(path.join(outputDir, 'ic_launcher_round.png'));
    
    console.log(`Generated: ${folder}/ic_launcher.png (${size}x${size})`);
  }
  
  // Generate foreground icons for adaptive icons
  for (const [folder, size] of Object.entries(foregroundSizes)) {
    const outputDir = path.join(androidResDir, folder);
    
    await sharp(inputSvg)
      .resize(size, size)
      .png()
      .toFile(path.join(outputDir, 'ic_launcher_foreground.png'));
    
    console.log(`Generated: ${folder}/ic_launcher_foreground.png (${size}x${size})`);
  }
  
  console.log('\nDone! Android icons generated in android/app/src/main/res/');
}

generateAndroidIcons().catch(console.error);
