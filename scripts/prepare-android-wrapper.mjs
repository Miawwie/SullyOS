#!/usr/bin/env node
/**
 * Generate a clean Capacitor Android wrapper from the currently checked-out branch.
 * Release signing material is injected only from CI secrets; Android push uses UnifiedPush.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const androidDir = path.join(root, 'android');
const appDir = path.join(androidDir, 'app');
const config = JSON.parse(fs.readFileSync(path.join(root, 'capacitor.config.json'), 'utf8'));

function run(command, args) {
  console.log(`\n> ${command} ${args.join(' ')}`);
  const result = spawnSync(command, args, { cwd: root, stdio: 'inherit', shell: process.platform === 'win32' });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`${command} failed with exit code ${result.status}`);
}

if (!fs.existsSync(path.join(root, 'node_modules', '@capacitor', 'cli'))) throw new Error('Dependencies missing. Run pnpm install first.');
if (!fs.existsSync(path.join(root, 'node_modules', '.bin', 'cap'))) throw new Error('Capacitor CLI executable was not installed by pnpm.');
if (!fs.existsSync(androidDir)) run('pnpm', ['exec', 'cap', 'add', 'android']);
run('pnpm', ['exec', 'cap', 'sync', 'android']);

const manifestPath = path.join(androidDir, 'app/src/main/AndroidManifest.xml');
let manifest = fs.readFileSync(manifestPath, 'utf8');
for (const permission of [
  'android.permission.RECORD_AUDIO',
  'android.permission.MODIFY_AUDIO_SETTINGS',
  'android.permission.SYSTEM_ALERT_WINDOW',
  'android.permission.FOREGROUND_SERVICE',
  'android.permission.FOREGROUND_SERVICE_SPECIAL_USE',
]) {
  if (!manifest.includes(`android:name="${permission}"`)) {
    manifest = manifest.replace(/(<manifest\b[^>]*>)/, `$1\n    <uses-permission android:name="${permission}" />`);
  }
}
if (!manifest.includes('android.intent.action.SET_ALARM')) {
  const query = '    <queries><intent><action android:name="android.intent.action.SET_ALARM" /></intent></queries>';
  manifest = manifest.replace('</manifest>', `  ${query}\n</manifest>`);
}
// SmoothKeyboard needs keyboard insets on Android 10 and older, which requires adjustResize.
if (!manifest.includes('android:windowSoftInputMode=')) {
  manifest = manifest.replace(/<activity\b/, '<activity android:windowSoftInputMode="adjustResize"');
}
fs.writeFileSync(manifestPath, manifest);

const mainActivity = path.join(appDir, 'src/main/java', ...config.appId.split('.'), 'MainActivity.java');
let mainActivitySource = fs.readFileSync(mainActivity, 'utf8');
if (!/\bonCreate\s*\(/.test(mainActivitySource)) {
  const classMarker = 'class MainActivity extends BridgeActivity {';
  if (!mainActivitySource.includes(classMarker)) throw new Error('Generated MainActivity is not the expected BridgeActivity subclass');
  const lifecycle = '\n    @Override\n    protected void onCreate(android.os.Bundle savedInstanceState) {\n        super.onCreate(savedInstanceState);\n    }\n';
  mainActivitySource = mainActivitySource.replace(classMarker, classMarker + lifecycle);
  fs.writeFileSync(mainActivity, mainActivitySource);
}

for (const helper of [
  'sync-native-app-name.mjs',
  'sync-native-immersive.mjs',
  'sync-native-system-alarm.mjs',
  'sync-native-companion-video.mjs',
  'sync-native-desktop-pet.mjs',
  'sync-native-android-complete.mjs',
]) {
  const helperRoot = helper === 'sync-native-immersive.mjs' ? androidDir : root;
  run(process.execPath, [path.join(root, 'scripts', helper), helperRoot]);
}

const appGradlePath = path.join(appDir, 'build.gradle');
let appGradle = fs.readFileSync(appGradlePath, 'utf8');
if (!appGradle.includes('androidx.webkit:webkit:')) {
  appGradle += '\n// WebView feature detection used by SullyOS desktop-pet integration.\ndependencies { implementation "androidx.webkit:webkit:$rootProject.ext.androidxWebkitVersion" }\n';
}
const packageJson = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const versionParts = String(packageJson.version || '').split('.').map(Number);
if (versionParts.length !== 3 || versionParts.some(part => !Number.isSafeInteger(part) || part < 0)) {
  throw new Error('package.json must contain a numeric semver version for Android versioning');
}
const [major, minor, patch] = versionParts;
const versionCode = major * 10000 + minor * 100 + patch;
if (!Number.isSafeInteger(versionCode) || versionCode < 1) throw new Error('Invalid Android versionCode derived from package.json');
if (!appGradle.includes(`versionCode ${versionCode}`)) {
  appGradle += `\nandroid { defaultConfig { versionCode ${versionCode}; versionName "${packageJson.version}" } }\n`;
}
const keystoreBase64 = process.env.ANDROID_KEYSTORE_BASE64?.trim();
if (keystoreBase64) {
  const keystorePath = path.join(appDir, 'sullyos-release.jks');
  fs.writeFileSync(keystorePath, Buffer.from(keystoreBase64, 'base64'));
  appGradle += `
android {
    signingConfigs {
        release {
            storeFile file("sullyos-release.jks")
            storePassword System.getenv("ANDROID_KEYSTORE_PASSWORD")
            keyAlias System.getenv("ANDROID_KEY_ALIAS")
            keyPassword System.getenv("ANDROID_KEY_PASSWORD")
        }
    }
    buildTypes {
        release {
            signingConfig signingConfigs.release
            minifyEnabled false
        }
    }
}
`;
  console.log('User-owned release signing configuration enabled.');
}
fs.writeFileSync(appGradlePath, appGradle);
if (!fs.existsSync(mainActivity)) throw new Error(`Generated MainActivity not found for ${config.appId}`);
console.log('Android wrapper prepared from the checked-out SullyOS branch.');
