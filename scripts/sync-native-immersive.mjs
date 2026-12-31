import fs from 'node:fs';
import path from 'node:path';

const root = fs.realpathSync(process.argv[2]);
const configPath = path.join(root, 'app/src/main/assets/capacitor.config.json');
const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
if (config.appId !== 'com.aetheros.simulator') throw new Error('Unexpected Capacitor application ID');

const javaDir = path.join(root, 'app/src/main/java/com/aetheros/simulator');
const activity = path.join(javaDir, 'MainActivity.java');
const helper = path.join(javaDir, 'ImmersiveSystemBars.java');
for (const target of [activity, helper]) {
  const resolved = path.resolve(target);
  if (!resolved.startsWith(root + path.sep)) throw new Error('Immersive mode target is outside the wrapper');
}

let source = fs.readFileSync(activity, 'utf8');
const call = 'ImmersiveSystemBars.install(this);';
if (!source.includes('extends BridgeActivity')) {
  throw new Error('Generated MainActivity does not extend Capacitor BridgeActivity');
}

if (!source.includes(call)) {
  const onCreate = /(^[ \t]*)super\.onCreate\([^;\n]*\);/m;
  if (onCreate.test(source)) {
    source = source.replace(onCreate, (match, indent) => match + '\n' + indent + call);
  } else {
    const classOpen = source.match(/public\s+class\s+MainActivity\s+extends\s+BridgeActivity\s*\{/);
    if (!classOpen) throw new Error('Could not locate MainActivity class body');
    const close = source.lastIndexOf('}');
    if (close <= classOpen.index) throw new Error('Could not locate MainActivity class closing brace');
    const newline = source.includes('\r\n') ? '\r\n' : '\n';
    const method = [
      '',
      '    @Override',
      '    public void onCreate(android.os.Bundle savedInstanceState) {',
      '        super.onCreate(savedInstanceState);',
      '        ' + call,
      '    }',
      ''
    ].join(newline);
    source = source.slice(0, close) + method + source.slice(close);
  }
  fs.writeFileSync(activity, source);
}

fs.copyFileSync(new URL('../native/android/immersive/main/java/com/aetheros/simulator/ImmersiveSystemBars.java', import.meta.url), helper);
fs.copyFileSync(new URL('../native/android/immersive/main/java/com/aetheros/simulator/SmoothKeyboard.java', import.meta.url), path.join(javaDir, 'SmoothKeyboard.java'));
console.log('Installed immersive system-bar helper into generated Android project.');

// Generated Android wrappers may omit onCreate; the installer adds it when needed.
