import { execSync } from 'child_process';
import path from 'path';

async function generateApk() {
  console.log('Building web bundle...');
  execSync('npm run build', { stdio: 'inherit' });

  console.log('Generating binary-compiled, signed Android APK...');
  execSync('python3 scripts/generate-clean-apk.py', { stdio: 'inherit' });
}

generateApk().catch((err) => {
  console.error('Failed to generate APK:', err);
  process.exit(1);
});

