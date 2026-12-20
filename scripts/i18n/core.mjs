// Pustaka bersama toolkit i18n SullyOS (versi tanpa agent).
// Hanya memakai paket `typescript` yang sudah ada di repo.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import ts from 'typescript';

export const ROOT = process.cwd();
export const OUT_DIR = path.join(ROOT, 'i18n-audit');
export const DICT_FILE = path.join(ROOT, 'context', 'LanguageContext.tsx');
export const HAS_CJK = /[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/;

export const LANGS = ['id', 'en', 'zh'];

// ---------------------------------------------------------------- argumen & berkas
export function parseArgs(argv = process.argv.slice(2)) {
  const o = { _: [] };
  for (const a of argv) {
    const m = a.match(/^--([^=]+)(?:=(.*))?$/);
    if (m) o[m[1]] = m[2] === undefined ? true : m[2];
    else o._.push(a);
  }
  return o;
}

export const rel = (f) => path.relative(ROOT, f).split(path.sep).join('/');
export const ensureOutDir = () => fs.mkdirSync(OUT_DIR, { recursive: true });
export function readJson(file, fallback) { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return fallback; } }
export function writeJson(file, data) { ensureOutDir(); fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, JSON.stringify(data, null, 2)); }

// Folder tingkat atas yang bukan UI aplikasi (backend, build, dokumen, shell native...).
const IGNORE_TOP = new Set([
  'node_modules', 'dist', 'build', '.git', '.github', '.claude', 'ios', 'android', 'native',
  'test', 'tests', 'docs', 'notes', 'plans', 'output', 'experiments', 'prototypes', 'art',
  'assets', 'public', 'legal', 'cloudflare', 'netlify', 'worker', 'server', 'api', 'infra',
  'tools', 'scripts', 'skills', 'icons', 'i18n-audit', 'presets', '更新日志',
]);
const SKIP_FILE = [
  /\.d\.ts$/, /\.(test|spec)\.[tj]sx?$/, /(^|[\\/])context[\\/]LanguageContext\.tsx$/,
  /(^|[\\/])(vite|vitest)\.config\./, /(^|[\\/])test-setup\./, /(^|[\\/])vite-env\./,
];

export function listFiles(only) {
  const out = new Set();
  const exts = /\.(tsx?|jsx?)$/;
  const walk = (dir, top) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, e.name);
      if (e.isDirectory()) {
        if (e.name === 'node_modules' || e.name === '.git') continue;
        if (top && IGNORE_TOP.has(e.name)) continue;
        walk(full, false);
      } else if (exts.test(e.name) && !SKIP_FILE.some((r) => r.test(full))) out.add(full);
    }
  };
  if (only && only !== true) {
    for (const p of String(only).split(',').map((s) => s.trim()).filter(Boolean)) {
      const full = path.resolve(ROOT, p);
      if (!fs.existsSync(full)) { console.warn(`! path tidak ditemukan: ${p}`); continue; }
      if (fs.statSync(full).isDirectory()) walk(full, false);
      else if (!SKIP_FILE.some((r) => r.test(full))) out.add(full);
    }
  } else walk(ROOT, true);
  return [...out].sort();
}

export function parseFile(file) {
  const text = fs.readFileSync(file, 'utf8');
  const kind = /\.tsx$/.test(file) ? ts.ScriptKind.TSX : /\.jsx$/.test(file) ? ts.ScriptKind.JSX
    : /\.js$/.test(file) ? ts.ScriptKind.JS : ts.ScriptKind.TS;
  const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, kind);
  return { sf, text };
}

// Aturan spasi JSX yang sama dengan React/Babel.
export function jsxCollapse(raw) {
  const lines = raw.split(/\r\n|\n|\r/);
  let last = -1;
  lines.forEach((l, i) => { if (/[^ \t]/.test(l)) last = i; });
  let out = '';
  lines.forEach((line, i) => {
    let l = line.replace(/\t/g, ' ');
    if (i !== 0) l = l.replace(/^ +/, '');
    if (i !== lines.length - 1) l = l.replace(/ +$/, '');
    if (l) { if (i !== last) l += ' '; out += l; }
  });
  return out;
}

export function applyEdits(text, edits) {
  const sorted = [...edits].sort((a, b) => b.start - a.start || b.end - a.end);
  let out = text;
  let lastStart = Infinity;
  for (const e of sorted) {
    if (e.end > lastStart) throw new Error('Edit saling tumpang tindih di posisi ' + e.start);
    out = out.slice(0, e.start) + e.text + out.slice(e.end);
    lastStart = e.start;
  }
  return out;
}

export const sq = (s) => "'" + s.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\r?\n/g, '\\n') + "'";

// Kembalikan daftar diagnostik sintaks (kosong = sintaks valid).
export function syntaxErrors(file, text) {
  const jsx = /\.[tj]sx$/.test(file) ? ts.JsxEmit.Preserve : undefined;
  const r = ts.transpileModule(text, { fileName: file, reportDiagnostics: true, compilerOptions: { jsx, target: ts.ScriptTarget.ESNext } });
  return (r.diagnostics || []).filter((d) => d.category === ts.DiagnosticCategory.Error);
}

// ---------------------------------------------------------------- kamus
export function loadDict(file = DICT_FILE) {
  const text = fs.readFileSync(file, 'utf8');
  const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  let obj = null;
  const visit = (n) => {
    if (ts.isVariableDeclaration(n) && n.name.getText(sf) === 'translations' && n.initializer) {
      let init = n.initializer;
      while (ts.isAsExpression(init) || ts.isParenthesizedExpression(init) ||
             (ts.isSatisfiesExpression && ts.isSatisfiesExpression(init))) init = init.expression;
      if (ts.isObjectLiteralExpression(init)) obj = init;
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);
  if (!obj) throw new Error('Tidak menemukan `const translations = {...}` di context/LanguageContext.tsx');
  const langs = {};
  for (const p of obj.properties) {
    if (!ts.isPropertyAssignment(p) || !ts.isObjectLiteralExpression(p.initializer)) continue;
    const lang = p.name.getText(sf).replace(/['"]/g, '');
    const entries = new Map();
    const keyList = [];
    for (const q of p.initializer.properties) {
      if (!ts.isPropertyAssignment(q)) continue;
      const k = ts.isIdentifier(q.name) || ts.isStringLiteral(q.name) ? q.name.text : q.name.getText(sf);
      const v = ts.isStringLiteral(q.initializer) || ts.isNoSubstitutionTemplateLiteral(q.initializer) ? q.initializer.text : null;
      keyList.push(k);
      entries.set(k, v);
    }
    langs[lang] = { node: p.initializer, entries, keyList };
  }
  const reverseZh = new Map();
  if (langs.zh) for (const [k, v] of langs.zh.entries) if (v != null && !reverseZh.has(v)) reverseZh.set(v, k);
  return { file, text, sf, langs, reverseZh };
}

// Key untuk teks Mandarin: pakai key yang sudah ada; jika belum, auto_<sha1> (8 hex, 12 hex bila bentrok).
export function keyFor(zh, dict, registry = new Map()) {
  const existing = dict.reverseZh.get(zh);
  if (existing) return existing;
  const sha = crypto.createHash('sha1').update(zh).digest('hex');
  for (const len of [8, 12, 16]) {
    const k = 'auto_' + sha.slice(0, len);
    const inDict = dict.langs.zh?.entries.get(k);
    const inReg = registry.get(k);
    if ((inDict == null || inDict === zh) && (inReg == null || inReg === zh)) { registry.set(k, zh); return k; }
  }
  throw new Error('Bentrok hash tak terduga untuk: ' + zh.slice(0, 30));
}

export const placeholders = (s) => (String(s).match(/\{[A-Za-z0-9_]+\}/g) || []).sort().join(',');

// Sisipkan key baru ke tiga kamus. add = { id:[[key,val]], en:[[...]], zh:[[...]] }. Hanya MENAMBAH.
export function insertKeys(dict, add) {
  const edits = [];
  for (const lang of LANGS) {
    if (!add[lang]?.length) continue;
    const obj = dict.langs[lang].node;
    const props = obj.properties;
    if (props.length && !props.hasTrailingComma) edits.push({ start: props[props.length - 1].getEnd(), end: props[props.length - 1].getEnd(), text: ',' });
    const pos = obj.getEnd() - 1;
    edits.push({ start: pos, end: pos, text: '  ' + add[lang].map(([k, v]) => `${k}: ${sq(v)},`).join('\n    ') + '\n  ' });
  }
  return applyEdits(dict.text, edits);
}

// ---------------------------------------------------------------- pengelompokan file (5 kategori, 7 tahap)
export const STAGES = {
  1: 'Komponen bersama & antarmuka global',
  2: 'Home Screen & launcher',
  3: 'Settings & aplikasi sistem',
  4: 'Antarmuka aplikasi lainnya',
  5: 'VRWorld, SIM / SAR / chibi, narasi & percakapan',
  6: 'Konten dinamis & pesan AI (prompt)',
  7: 'Sisa lain',
};
export const CATEGORIES = {
  ui: 'File antarmuka pengguna',
  narrative: 'File konten percakapan & narasi',
  'ai-prompt': 'File prompt AI & konten dinamis',
  'core-protected': 'File sistem inti (DILINDUNGI)',
  'dev-only': 'File khusus developer',
};

const DEV = [
  /^components\/(DevDebugPanel|FakeLlmDebugSection|Amsg2DebugPanel|HomeCompanionDebug|SystemErrorDiagnosticDetails|StartupDiagnosticDetails|DatabaseDiagnosticDetails|AmsgReproductionPanel)\.tsx$/,
  /^components\/companion\/CompanionDebugPanel\.tsx$/, /^components\/settings\/DevDebugAboutRow\.tsx$/, /^apps\/CharCreatorDevApp\.tsx$/,
  /^apps\/room3d\/editor\.js$/,
  /^utils\/(devDebug|devSeedMemoryLinks|canaryChangelog|errorSelfCheck|amsgDiagnostics|amsg2DebugView|pushDiagnosticsView|feishuDiagnostics|taskTrace|fakeLlmSwitch|translateCrashGuard)\.ts$/,
  /^utils\/customApps\/(devGuide|testApps\/.*)\.[tj]s$/, /^utils\/vrWorld\/diagnostics\.ts$/, /^utils\/companion\/debug\.ts$/, /^utils\/homeCompanionDebug\.ts$/,
  /Analytics\.ts$/, /^utils\/analytics(Snapshot)?\.ts$/,
];
const PROTECTED = [
  /^(appEntry|App|index|constants|types|vite-env)\.tsx?$/, /^context\/(OSContext|MusicContext)\.tsx$/, /^utils\/db\.ts$/,
  /^utils\/(anthropicApi|safeApi|apiSlots|apiSlotSync|apiBlobRefs|apiCallLog|githubClient|webdavClient|firecrawl|tikhub|visionApi|decisionApi|characterApi|cfProvision|networkRequestSource|networkFailureDiagnosis|abortSignal|chatRequestGuard|chatRequestPayload|outputLimit|speechToText|voiceStream|ttsRouter|aceStepApi|elevenLabs\w*|fishAudioTts|minimax\w*|foodBarcodeApi|webpageExtractor|realtimeFetchCore|vapidGen|geoapifyUserLocation|amapUserLocation)\.ts$/,
  /^utils\/\w*[mM]cp\w*\.ts$/,
  /^utils\/(backup\w*|autoBackup\w*|blob\w*|sharedBlobPool|sharedAssetLock|storage\w*|databaseHealth|databaseOpenDiagnostics|databaseRescueExport|opfsProbe|indexedDbRead|legacyIndependentUserImport|independentUserRemap|userSpace\w*|exportGuard|pngShare|file|sanitize)\.ts$/,
  /^utils\/(amsg(Cloud\w*|D1Limits|StateSync|StateClock|ApnsPush|ThirdPartyPush|Rescue\w*|RedeployGuard|SelfUpdateState|ConnectionCode|GlobalGate|GlobalSwitch|ChatBlobs|Limits)|push\w*|native\w*|unifiedPush\w*|iosNativePush|androidAppUpdate|androidUpdateSession|webUpdateSession|releaseChannel\w*|appLock|appLockActions)\.ts$/,
  /^utils\/memoryPalace\/(db|vectorStore|supabaseVector|embedding|memoryEmbeddings|vectorSearch|migration|highWaterMark|wipe|deleteMemoryNode|linkedArchiveDeletion|types)\.ts$/,
  /^components\/(DatabaseGuard|DatabaseRescue|AmsgRescueAlert)\.tsx$/, /^components\/os\/AppErrorBoundary\.tsx$/,
  /^features\/collaboration\/(api|store|files|chatBridge)\.ts$/, /^hooks\/useAutoBackup\.ts$/,
];
const PROMPT = [
  /[pP]rompts?\w*\.ts$/,
  /^utils\/(context|contextMemories|realtimeContext|realtimeWorldCore|characterResponsePrinciples|agenticTools|agenticToolFeedback|applyAssistantPostProcessing|chatParser|messageFormat|brainAgent|emotionEvalCore|thinkingTranslation|thinkingChainPrompt|chatTranslationStyle|translationLang|promptMessageCleanup|homeReplyParser|homeReplyEmotion|homeReplyStage|lifeAiParser|friendFeedEmotion|friendFeedReplies|friendFeedReplyFormat|friendFeedOutput|chatTurnGeneration|chatTurnRevision|chatContinuation|toolLoopFinalRound|htmlPrompt|socialGeneration|scheduleGenerator|theaterGenerator|handbookGenerator|handbookOrchestrator|impressionGeneration|meetingGeneration|videoParser|awayMessage|relationshipChat|homeInitiative|homeTurns|studyQuizGrading|voiceLanguage|incrementalCallSpeech)\.ts$/,
  /^utils\/groupChat\//,
  /^utils\/memoryPalace\/(extraction|digestion|formatter|groupExtraction|groupPipeline|consolidation|conversationEngagement|deepEngagement|eventBox\w*|explicitEntityRecall|externalMemory|interactionAdaptation|memoryRepair|pipeline|recallRouter|relatedMemories|smartContext|anticipation|contextDecisions|callPostFlow|dateResolver|memoryDate\w*|relativeTime|roomPlate\w*|rangeSelection|rangeMessagePage|links|export|maintenanceMode|waterlineCalibration)\.ts$/,
  /^utils\/amsg2?(Tasks|TaskContext|ToolBridge|ToolLoop|TimeAwarenessGate|InstantChat|FirePack|FireSchedule|FireScene|FireSkipResultApply|ToolPack|ToolTrace|Results|ScheduleResultApply|StoppedReplyClient|Capabilities)\.ts$/,
  /^utils\/amsgReproduction(Client|Store)?\.ts$/, /^utils\/activeMsg(Client|Runtime|Store)\.ts$/, /^hooks\/useChatAI\.ts$/,
  /^features\/collaboration\/(context|engine|makers|richOutput|chatLibrary|appearance|makerSelection)\.ts$/,
  /^utils\/(companion\/(requests|session|vision|setup|listening|capture|videoProviders|videoConnection|doubao\w*)|companionPerformanceDirector|live2d(MotionPlan|MotionAuthoring|ParameterSemantics|TouchClassifier)|customApps\/(prompts|review|writeJudge|writes))\.ts$/,
];
const NARRATIVE = [
  /^utils\/(vrWorld|bank|desktopPet|worldHome|like520)\//,
  /^utils\/(lifeSim\w*|storyTheater\w*|worldbook\w*|qixi\w*|novelUtils|dreamScript|chatPreviewFixtures|emojiLibrary|trackerSeeds|handbookLayouts|chinaFoodQuickDb|launcherWidget\w*|homeConversation|homeSecrets|homeSocial\w*|homeSharedEvents|homePetContext|homePetRecords|homeVisit\w*|homeUpdate|homeActivityContext|homeContextSegments|homeScheduleRecommendation|homeSchedule|anniversaryGifts|userHolidays|malaysiaHolidayRegions|songPrompts|friendFeed\w*|xhsFreeRoam\w*|navigationShortcuts|psycheStyleCatalog|psycheAppearance|decorationLibrary|decorationPreviewScenes|chatDecoration|dateStylePresets|dateExperience|dateActionChoices|dateHistory|creatorCategories|beautyCategories|handbook\w*)\.ts$/,
  /^utils\/launcherWidgetData\//, /^apps\/(room3d|pixelHome)\/.*\.(js|ts)$/, /^apps\/vrWorld\/dinosaur\/.*\.ts$/,
  /^components\/settings\/receipts\/novemberJournalPages\.ts$/, /^components\/bank\/(BankGameConstants|atelierRecipes)\.tsx?$/, /^components\/desktopPet\/.*\.js$/,
];
const UI_STAGES = [
  [/^apps\/Launcher\.tsx$|^components\/launcher\/|^utils\/launcher/, 2],
  [/^components\/os\/(\w*Home\w*|\w*Companion\w*|\w*Chrome\w*|NavigationBall\w*|StatusBar|Tamagotchi\w*|MobileGameHome|\w*Boot\w*|AppLockScreen|\w*Widget\w*|StaticCompanionPortrait)\.tsx?$/, 2],
  [/^apps\/(vrWorld|lifesim|pixelHome|room3d)\/|^apps\/(VRWorldApp|LifeSimApp|PersonaSim|WorldHomeApp)\.tsx$|^components\/(sar|VRBroadcast|WorldBroadcast)\b|^components\/character\/(Chibi|HomeFigure)|^components\/os\/SARUpdatePopup\.tsx$/, 5],
  [/^apps\/(Settings|AppManagerApp|SpaceManager|FAQApp|GuidebookApp|HandbookApp|UserApp)\.tsx$|^components\/(settings|legal|user|handbook)\//, 3],
  [/^components\/os\//, 1], [/^components\/[^/]+\.tsx?$/, 1], [/^hooks\//, 1], [/^(apps|components|features)\//, 4],
];

export function classify(file) {
  const f = file.replace(/\\/g, '/');
  if (DEV.some((r) => r.test(f))) return { category: 'dev-only', stage: null };
  if (PROTECTED.some((r) => r.test(f))) return { category: 'core-protected', stage: null };
  if (PROMPT.some((r) => r.test(f))) return { category: 'ai-prompt', stage: 6 };
  if (NARRATIVE.some((r) => r.test(f))) return { category: 'narrative', stage: 5 };
  for (const [r, stage] of UI_STAGES) if (r.test(f)) return { category: 'ui', stage };
  return { category: 'ui', stage: 7 };
}

// ---------------------------------------------------------------- utilitas AST bersama
export const SK = ts.SyntaxKind;
export const isFnLike = (n) => ts.isFunctionDeclaration(n) || ts.isFunctionExpression(n) || ts.isArrowFunction(n) || ts.isMethodDeclaration(n);
export function calleeName(e) {
  if (ts.isIdentifier(e)) return e.text;
  if (ts.isPropertyAccessExpression(e)) return e.name.text;
  return '';
}
