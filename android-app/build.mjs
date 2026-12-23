// 医疗百宝箱 V10 安卓打包脚本（零 Gradle，直接用 Android SDK 命令行工具）
// 用法：node build.mjs
// V10 起网页资源为单文件 assets/www/index.html，直接从该文件打包，不再从多文件源码目录拷贝
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const SDK = process.env.ANDROID_HOME || 'C:/android-tools/sdk';
const BT = path.join(SDK, 'build-tools', '34.0.0');
const ANDROID_JAR = path.join(SDK, 'platforms', 'android-34', 'android.jar');
const AAPT2 = path.join(BT, 'aapt2.exe');
const D8 = path.join(BT, 'd8.bat');
const ZIPALIGN = path.join(BT, 'zipalign.exe');
const APKSIGNER_JAR = path.join(BT, 'lib', 'apksigner.jar');
// 签名密钥不入库：KEYS_DIR 在工作区 _keys/（已 .gitignore），可用环境变量覆盖
const KEYS_DIR = process.env.MEDBOX_KEYS_DIR || path.join(ROOT, '..', '_keys');
const KS = process.env.MEDBOX_KS || path.join(KEYS_DIR, 'medbox-oss.jks');
const KS_PASS = process.env.MEDBOX_KS_PASS || (fs.existsSync(path.join(KEYS_DIR, 'password.txt')) ? fs.readFileSync(path.join(KEYS_DIR, 'password.txt'), 'utf8').trim() : '');
if (!fs.existsSync(KS)) { console.error('[build] 缺少签名密钥：' + KS + '（密钥不入库，放在工作区 _keys/ 或用 MEDBOX_KS 指定）'); process.exit(1); }
if (!KS_PASS) { console.error('[build] 缺少签名密码：设置 MEDBOX_KS_PASS 或放 _keys/password.txt'); process.exit(1); }
const APK_NAME = '医疗百宝箱-V10.8.apk';
const DIST = path.join(ROOT, 'dist');
const DESKTOP_DIST = 'C:/Users/39603/Desktop/V8';

function run(cmd, label) {
  console.log('[build] ' + (label || cmd.slice(0, 140)));
  return execSync(cmd, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 256 * 1024 * 1024 });
}

function step(n, total, text) { console.log(`当前进度：${Math.round(n / total * 100)}%｜已完成：${text}｜下一步：继续`); }

// 1. 网页资源校验（V10 单文件模式：assets/www 下只应有 index.html）
const WWW = path.join(ROOT, 'assets', 'www');
const SINGLE = path.join(WWW, 'index.html');
if (!fs.existsSync(SINGLE)) { console.error('[build] 缺少 assets/www/index.html（V10 单文件）'); process.exit(1); }
const extra = fs.readdirSync(WWW).filter(n => n !== 'index.html');
if (extra.length) { console.error('[build] assets/www 应为单文件，发现多余文件：' + extra.join(', ')); process.exit(1); }
console.log(`[build] 网页资源（V10 单文件）：index.html ${(fs.statSync(SINGLE).size / 1048576).toFixed(1)} MB`);

fs.rmSync(path.join(ROOT, 'build'), { recursive: true, force: true });
fs.mkdirSync(path.join(ROOT, 'build', 'classes'), { recursive: true });
fs.mkdirSync(path.join(ROOT, 'build', 'dex'), { recursive: true });

// 2. 编译资源
run(`"${AAPT2}" compile --dir res -o build/res.zip`, 'aapt2 compile 资源');
// 3. 链接基础 APK（含 assets）
run(`"${AAPT2}" link -o build/base.apk -I "${ANDROID_JAR}" --manifest AndroidManifest.xml -R build/res.zip -A assets --min-sdk-version 24 --target-sdk-version 34 --auto-add-overlay`, 'aapt2 link 生成 base.apk');

// 4. 编译 Java
run(`javac -encoding UTF-8 -source 8 -target 8 -Xlint:-options -bootclasspath "${ANDROID_JAR}" -d build/classes src/com/yinzi/medbox/MainActivity.java`, 'javac 编译 MainActivity');
// 5. 打包 class 并用 d8 转 dex
run(`jar cf build/classes.jar -C build/classes .`, 'jar 打包 class 文件');
run(`"${D8}" --lib "${ANDROID_JAR}" --min-api 24 --output build/dex build/classes.jar`, 'd8 生成 classes.dex');

// 6. 把 classes.dex 打进 APK（用 python zipfile 追加，避免 jar 工具产生 META-INF 残留）
run(`python tools/add_dex.py build/base.apk build/dex/classes.dex classes.dex`, '追加 classes.dex');

// 7. 对齐
run(`"${ZIPALIGN}" -f -p 4 build/base.apk build/aligned.apk`, 'zipalign 四字节对齐');

// 8. 签名
fs.mkdirSync(DIST, { recursive: true });
const APK_OUT = path.join(DIST, APK_NAME);
run(`java -jar "${APKSIGNER_JAR}" sign --ks "${KS}" --ks-pass pass:${KS_PASS} --key-pass pass:${KS_PASS} --ks-key-alias medbox --min-sdk-version 24 --out "${APK_OUT}" build/aligned.apk`, 'apksigner 签名');

// 9. 验证
const verifyOut = run(`java -jar "${APKSIGNER_JAR}" verify --verbose --print-certs "${APK_OUT}"`, 'apksigner verify');
console.log(verifyOut.split('\n').filter(l => /Verifies|Verified using|Signer #1 certificate (DN|SHA-256)/.test(l)).join('\n'));
const badging = run(`"${AAPT2}" dump badging "${APK_OUT}"`, 'aapt2 dump badging');
console.log(badging.split('\n').filter(l => /^(package:|application-label:|launchable-activity:|sdkVersion:|targetSdkVersion:|application: )/.test(l)).join('\n'));

// 10. 复制到桌面
fs.copyFileSync(APK_OUT, path.join(DESKTOP_DIST, APK_NAME));
const sz = fs.statSync(APK_OUT).size;
console.log(`[build] 完成：${APK_OUT} (${(sz / 1048576).toFixed(2)} MB)`);
console.log(`[build] 桌面副本：${path.join(DESKTOP_DIST, APK_NAME)}`);
