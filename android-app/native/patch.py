#!/usr/bin/env python3
"""Patch the freshly generated Capacitor Android project (android/) for Kissa Talk."""
import os
import re
import shutil
import glob

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
APP = os.path.join(ROOT, 'android', 'app')
PKG_DIR = os.path.join(APP, 'src', 'main', 'java', 'io', 'github', 'leo88359', 'kissatalk')


def log(*a):
    print('[patch]', *a, flush=True)


# 1) Java sources
os.makedirs(PKG_DIR, exist_ok=True)
for f in glob.glob(os.path.join(HERE, 'java', '*.java')):
    shutil.copy(f, PKG_DIR)
    log('copied', os.path.basename(f))

# 2) AndroidManifest: permissions + foreground service
mf = os.path.join(APP, 'src', 'main', 'AndroidManifest.xml')
s = open(mf, encoding='utf-8').read()
perms = [
    'android.permission.RECORD_AUDIO',
    'android.permission.MODIFY_AUDIO_SETTINGS',
    'android.permission.FOREGROUND_SERVICE',
    'android.permission.FOREGROUND_SERVICE_MICROPHONE',
    'android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK',
    'android.permission.WAKE_LOCK',
    'android.permission.POST_NOTIFICATIONS',
]
add = ''.join(f'    <uses-permission android:name="{p}" />\n' for p in perms if p not in s)
if 'android.intent.action.TTS_SERVICE' not in s:
    add += '    <queries>\n        <intent>\n            <action android:name="android.intent.action.TTS_SERVICE" />\n        </intent>\n    </queries>\n'
s = s.replace('</manifest>', add + '</manifest>', 1)
service = ('        <service android:name=".KissaForegroundService" android:exported="false"\n'
           '            android:foregroundServiceType="microphone|mediaPlayback" />\n')
if 'KissaForegroundService' not in s:
    s = s.replace('</application>', service + '    </application>', 1)
open(mf, 'w', encoding='utf-8').write(s)
log('manifest patched')

# 3) Gradle: Credential Manager deps + versionCode from the CI run number
bg = os.path.join(APP, 'build.gradle')
g = open(bg, encoding='utf-8').read()
deps = ('    implementation "androidx.credentials:credentials:1.5.0"\n'
        '    implementation "androidx.credentials:credentials-play-services-auth:1.5.0"\n'
        '    implementation "com.google.android.libraries.identity.googleid:googleid:1.1.1"\n')
if 'googleid' not in g:
    g = re.sub(r'(\ndependencies\s*\{\n)', r'\1' + deps.replace('\\', '\\\\'), g, count=1)
run = os.environ.get('GITHUB_RUN_NUMBER', '1')
g = re.sub(r'versionCode\s+\d+', f'versionCode {int(run) + 1}', g, count=1)
g = re.sub(r'versionName\s+"[^"]*"', f'versionName "1.0.{run}"', g, count=1)
open(bg, 'w', encoding='utf-8').write(g)
log('build.gradle patched (versionCode', int(run) + 1, ')')

# 4) App icon: replace launcher PNGs, drop adaptive-icon XML so the PNGs are used
res_src = os.path.join(HERE, 'res')
res_dst = os.path.join(APP, 'src', 'main', 'res')
for d in glob.glob(os.path.join(res_src, 'mipmap-*')):
    dst = os.path.join(res_dst, os.path.basename(d))
    os.makedirs(dst, exist_ok=True)
    for f in glob.glob(os.path.join(d, '*.png')):
        shutil.copy(f, dst)
shutil.rmtree(os.path.join(res_dst, 'mipmap-anydpi-v26'), ignore_errors=True)
log('icons replaced')
