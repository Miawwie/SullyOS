#!/usr/bin/env node
/**
 * Sync Android-only UnifiedPush bridge and switchable launcher icons
 * from the checked-out SullyOS branch. No files are imported from another branch.
 */
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(process.argv[2] || process.cwd());
const android = path.join(root, 'android');
const app = path.join(android, 'app');
const main = path.join(app, 'src/main');
const java = path.join(main, 'java/com/aetheros/simulator');
const manifestPath = path.join(main, 'AndroidManifest.xml');
const gradlePath = path.join(app, 'build.gradle');

function copyFile(relativeSource, destination) {
  const source = path.join(root, relativeSource);
  if (!fs.existsSync(source)) throw new Error(`Required source missing: ${relativeSource}`);
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  fs.copyFileSync(source, destination);
}
function copyTree(source, destination) {
  if (!fs.existsSync(source)) throw new Error(`Required source directory missing: ${source}`);
  fs.cpSync(source, destination, { recursive: true, force: true });
}
function addDependency(source, configuration, dependency) {
  if (source.includes(dependency)) return source;
  const block = /dependencies\s*\{/;
  if (block.test(source)) return source.replace(block, match => `${match}\n    ${configuration} '${dependency}'`);
  return source + `\ndependencies { ${configuration} '${dependency}' }\n`;
}
function addPermission(xml, permission) {
  if (xml.includes(`android:name="${permission}"`)) return xml;
  return xml.replace(/(<manifest\b[^>]*>)/, `$1\n    <uses-permission android:name="${permission}" />`);
}
function registerPlugin(activity, className) {
  const call = `registerPlugin(${className}.class);`;
  if (activity.includes(call)) return activity;
  const matches = [...activity.matchAll(/^([ \t]*)super\.onCreate\(([^;\n]+)\);/gm)];
  if (matches.length !== 1) throw new Error(`Cannot safely register ${className}: expected one super.onCreate call`);
  return activity.replace(matches[0][0], `${matches[0][1]}${call}\n${matches[0][0]}`);
}

if (!fs.existsSync(manifestPath) || !fs.existsSync(gradlePath)) throw new Error('Capacitor Android wrapper is not generated.');
const config = JSON.parse(fs.readFileSync(path.join(root, 'capacitor.config.json'), 'utf8'));
if (config.appId !== 'com.aetheros.simulator') throw new Error('Native integrations require appId com.aetheros.simulator.');

let manifest = fs.readFileSync(manifestPath, 'utf8');
for (const permission of ['android.permission.POST_NOTIFICATIONS', 'android.permission.INTERNET']) {
  manifest = addPermission(manifest, permission);
}

const receiver = `    <receiver android:name=".AmsgUnifiedPushReceiver" android:enabled="true" android:exported="true">
        <intent-filter>
            <action android:name="org.unifiedpush.android.connector.MESSAGE" />
            <action android:name="org.unifiedpush.android.connector.NEW_ENDPOINT" />
            <action android:name="org.unifiedpush.android.connector.UNREGISTERED" />
            <action android:name="org.unifiedpush.android.connector.REGISTRATION_FAILED" />
            <action android:name="org.unifiedpush.android.connector.TEMP_UNAVAILABLE" />
        </intent-filter>
    </receiver>`;
const service = `    <service android:name=".AmsgUnifiedPushService" android:enabled="true" android:exported="false">
        <intent-filter><action android:name="org.unifiedpush.android.connector.PUSH_EVENT" /></intent-filter>
    </service>`;
if (!manifest.includes('android:name=".AmsgUnifiedPushReceiver"')) manifest = manifest.replace('</application>', receiver + '\n</application>');
if (!manifest.includes('android:name=".AmsgUnifiedPushService"')) manifest = manifest.replace('</application>', service + '\n</application>');

copyTree(path.join(root, 'native/android/launcher-icon/main/res'), path.join(main, 'res'));
copyFile('public/icons/jellyfish-512.png', path.join(main, 'res/drawable-nodpi/launcher_jellyfish.png'));
copyFile('public/icons/jellyfish-maskable-512.png', path.join(main, 'res/drawable-nodpi/launcher_jellyfish_maskable.png'));
copyFile('public/icons/icon-512.png', path.join(main, 'res/drawable-nodpi/launcher_classic.png'));

for (const name of [
  'AmsgPushProtocol.java',
  'AmsgPushQueue.java',
  'AmsgUnifiedPushPlugin.java',
  'AmsgUnifiedPushReceiver.java',
  'AmsgUnifiedPushService.java',
]) copyFile(`native/android/amsg-push/main/java/com/aetheros/simulator/${name}`, path.join(java, name));
for (const name of ['LauncherIconController.java', 'LauncherIconPlugin.java']) {
  copyFile(`native/android/launcher-icon/main/java/com/aetheros/simulator/${name}`, path.join(java, name));
}
copyFile(
  'native/android/amsg-push/test/java/com/aetheros/simulator/AmsgPushProtocolTest.java',
  path.join(app, 'src/test/java/com/aetheros/simulator/AmsgPushProtocolTest.java'),
);
copyFile(
  'native/android/launcher-icon/test/java/com/aetheros/simulator/LauncherIconControllerTest.java',
  path.join(app, 'src/test/java/com/aetheros/simulator/LauncherIconControllerTest.java'),
);

const activityPath = path.join(java, 'MainActivity.java');
let activity = fs.readFileSync(activityPath, 'utf8');
activity = registerPlugin(activity, 'AmsgUnifiedPushPlugin');
activity = registerPlugin(activity, 'LauncherIconPlugin');
fs.writeFileSync(activityPath, activity);

const mainActivityOpen = /<activity\b(?=[^>]*android:name=["']\.MainActivity["'])[^>]*>/;
const opening = mainActivityOpen.exec(manifest);
if (!opening) throw new Error('Cannot locate generated .MainActivity declaration in AndroidManifest.xml');
const activityStart = opening.index;
const activityEnd = manifest.indexOf('</activity>', activityStart);
if (activityEnd < 0) throw new Error('MainActivity declaration is not closed');
let activityBlock = manifest.slice(activityStart, activityEnd + '</activity>'.length);
activityBlock = activityBlock.replace(/<intent-filter>[\s\S]*?<\/intent-filter>/g, filter =>
  filter.includes('android.intent.action.MAIN') && filter.includes('android.intent.category.LAUNCHER') ? '' : filter
);
manifest = manifest.slice(0, activityStart) + activityBlock + manifest.slice(activityEnd + '</activity>'.length);
const aliases = `
    <activity-alias android:name=".LauncherJellyfish" android:targetActivity=".MainActivity"
        android:enabled="true" android:exported="true" android:label="@string/app_name"
        android:icon="@mipmap/sully_launcher">
        <intent-filter><action android:name="android.intent.action.MAIN" /><category android:name="android.intent.category.LAUNCHER" /></intent-filter>
    </activity-alias>
    <activity-alias android:name=".LauncherClassic" android:targetActivity=".MainActivity"
        android:enabled="false" android:exported="true" android:label="@string/app_name"
        android:icon="@mipmap/sully_launcher_classic">
        <intent-filter><action android:name="android.intent.action.MAIN" /><category android:name="android.intent.category.LAUNCHER" /></intent-filter>
    </activity-alias>`;
if (!manifest.includes('android:name=".LauncherJellyfish"')) {
  const refreshed = /<activity\b(?=[^>]*android:name=["']\.MainActivity["'])[^>]*>/.exec(manifest);
  const end = manifest.indexOf('</activity>', refreshed.index) + '</activity>'.length;
  manifest = manifest.slice(0, end) + aliases + manifest.slice(end);
}
manifest = manifest.replace(/<application\b([^>]*)>/, (tag, attrs) => {
  const next = attrs.replace(/\sandroid:icon=["'][^"']*["']/, '').replace(/\sandroid:roundIcon=["'][^"']*["']/, '');
  return `<application${next} android:icon="@mipmap/sully_launcher" android:roundIcon="@mipmap/sully_launcher">`;
});
fs.writeFileSync(manifestPath, manifest);

let gradle = fs.readFileSync(gradlePath, 'utf8');
gradle = addDependency(gradle, 'implementation', 'org.unifiedpush.android:connector:3.3.2');
gradle = addDependency(gradle, 'testImplementation', 'junit:junit:4.13.2');
gradle = addDependency(gradle, 'testImplementation', 'org.json:json:20231013');
fs.writeFileSync(gradlePath, gradle);

console.log('Master branch UnifiedPush bridge and launcher icon integrations synchronized.');
