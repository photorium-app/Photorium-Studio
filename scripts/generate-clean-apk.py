#!/usr/bin/env python3
"""
Photorium Android APK Generator
Builds an Android-compliant APK with:
- Typed Binary XML (AXML) AndroidManifest.xml (no maxSdkVersion block, minSdk=24, targetSdk=34)
- Valid resources.arsc resource table (@mipmap/ic_launcher), stored UNCOMPRESSED & 4-byte aligned
- Valid Dalvik Executable (classes.dex) implementing app.photorium.studio.MainActivity (WebView)
- APK Signature Scheme v1 (MANIFEST.MF / CERT.SF / CERT.RSA)
- APK Signature Scheme v2 (APK Sig Block 42, RSA-2048 PKCS#1 v1.5 + SHA-256) required for Android 11+
"""

import os
import sys
import struct
import zlib
import hashlib
import tempfile
import subprocess
import zipfile
import base64
import time
import json


def read_app_version():
    """Reads the current Photorium semver from VERSION or package.json and computes monotonic versionCode."""
    ver = '1.86.8'
    if os.path.exists('VERSION'):
        txt = open('VERSION', 'r', encoding='utf-8').read().strip().lstrip('vV')
        if txt:
            ver = txt
    elif os.path.exists('package.json'):
        try:
            ver = str(json.load(open('package.json', 'r', encoding='utf-8')).get('version') or ver).lstrip('vV')
        except Exception:
            pass
    parts = ver.split('.')
    try:
        major = int(parts[0])
        minor = int(parts[1]) if len(parts) > 1 else 0
        patch = int(''.join(ch for ch in (parts[2] if len(parts) > 2 else '0') if ch.isdigit()) or '0')
    except Exception:
        major, minor, patch = 1, 86, 8
    code = max(1, major * 10000 + minor * 100 + patch)
    return ver, code


def uleb128(n: int) -> bytes:
    out = bytearray()
    while True:
        b = n & 0x7F
        n >>= 7
        if n != 0:
            b |= 0x80
        out.append(b)
        if n == 0:
            break
    return bytes(out)


def sleb128(n: int) -> bytes:
    out = bytearray()
    more = True
    while more:
        b = n & 0x7F
        n >>= 7
        if (n == 0 and (b & 0x40) == 0) or (n == -1 and (b & 0x40) != 0):
            more = False
        else:
            b |= 0x80
        out.append(b)
    return bytes(out)


def mutf8_encode(s: str) -> bytes:
    b = s.encode('utf-8')
    return uleb128(len(s)) + b + b'\x00'


def build_axml() -> bytes:
    """Builds a strictly typed Android Binary XML (AXML) AndroidManifest.xml."""
    # Android framework attribute resource IDs (must precede non-attribute strings)
    ATTR_RES_MAP = {
        'theme': 0x01010000,
        'label': 0x01010001,
        'icon': 0x01010002,
        'name': 0x01010003,
        'exported': 0x01010010,
        'launchMode': 0x01010011,
        'grantUriPermissions': 0x0101001b,
        'configChanges': 0x0101001f,
        'mimeType': 0x01010026,
        'minSdkVersion': 0x0101020c,
        'versionCode': 0x0101021b,
        'versionName': 0x0101021c,
        'targetSdkVersion': 0x01010270,
        'maxSdkVersion': 0x01010271,
        'allowBackup': 0x01010280,
        'glEsVersion': 0x01010281,
        'required': 0x0101028e,
        'hardwareAccelerated': 0x010102d3,
        'largeHeap': 0x0101035a,
        'supportsRtl': 0x010103af,
        'usesCleartextTraffic': 0x010104ec,
        'resizeableActivity': 0x010104f7,
        'requestLegacyExternalStorage': 0x01010603,
    }

    strings = []
    str_map = {}
    res_ids = []

    def add_str(s: str) -> int:
        if s in str_map:
            return str_map[s]
        idx = len(strings)
        strings.append(s)
        str_map[s] = idx
        return idx

    # Register attribute names FIRST so res_ids indices align 1:1 with the first N strings
    for attr_name, rid in ATTR_RES_MAP.items():
        idx = add_str(attr_name)
        while len(res_ids) <= idx:
            res_ids.append(0)
        res_ids[idx] = rid

    ns_android_idx = add_str('android')
    uri_android_idx = add_str('http://schemas.android.com/apk/res/android')

    nodes = bytearray()

    def start_elem(tag: str, attrs):
        tag_idx = add_str(tag)
        # Android PackageParser expects framework attributes ordered by ascending resource ID
        sorted_attrs = sorted(
            attrs,
            key=lambda item: (0 if item[0] == 'android' else 1, ATTR_RES_MAP.get(item[1], 0xFFFFFFFF), item[1])
        )
        attr_data = bytearray()
        for a_ns, a_name, a_val, a_type, a_data in sorted_attrs:
            ns_idx = uri_android_idx if a_ns == 'android' else 0xFFFFFFFF
            name_idx = add_str(a_name)
            # Only TYPE_STRING (3) needs rawValue string index; numeric/ref/bool use 0xFFFFFFFF
            raw_idx = add_str(a_val) if (a_type == 3 and a_val is not None) else 0xFFFFFFFF
            attr_data += struct.pack('<IIIHBBI', ns_idx, name_idx, raw_idx, 8, 0, a_type, a_data & 0xFFFFFFFF)

        chunk_size = 36 + len(attr_data)
        node = struct.pack('<HHIII', 0x0102, 16, chunk_size, 1, 0xFFFFFFFF)
        node += struct.pack('<IIHHHHHH', 0xFFFFFFFF, tag_idx, 20, 20, len(sorted_attrs), 0, 0, 0)
        node += attr_data
        nodes.extend(node)

    def end_elem(tag: str):
        tag_idx = add_str(tag)
        nodes.extend(struct.pack('<HHIIIII', 0x0103, 16, 24, 1, 0xFFFFFFFF, 0xFFFFFFFF, tag_idx))

    # Types:
    # 0x01 = TYPE_REFERENCE, 0x03 = TYPE_STRING, 0x10 = TYPE_INT_DEC,
    # 0x11 = TYPE_INT_HEX, 0x12 = TYPE_INT_BOOLEAN (0xFFFFFFFF true, 0 false)
    ver_name, ver_code = read_app_version()
    start_elem('manifest', [
        ('', 'package', 'app.photorium.studio', 3, add_str('app.photorium.studio')),
        ('android', 'versionCode', None, 0x10, ver_code),
        ('android', 'versionName', ver_name, 3, add_str(ver_name)),
    ])

    # Android 7.0 (API 24) to modern Android 15/16+ (no maxSdkVersion cap that breaks parsing)
    start_elem('uses-sdk', [
        ('android', 'minSdkVersion', None, 0x10, 24),
        ('android', 'targetSdkVersion', None, 0x10, 34),
    ])
    end_elem('uses-sdk')

    perms = [
        ('android.permission.INTERNET', None),
        ('android.permission.ACCESS_NETWORK_STATE', None),
        ('android.permission.READ_MEDIA_IMAGES', None),
        ('android.permission.READ_MEDIA_VIDEO', None),
        ('android.permission.READ_EXTERNAL_STORAGE', 32),
        ('android.permission.WRITE_EXTERNAL_STORAGE', 29),
    ]
    for p_name, max_sdk in perms:
        attrs = [('android', 'name', p_name, 3, add_str(p_name))]
        if max_sdk is not None:
            attrs.append(('android', 'maxSdkVersion', None, 0x10, max_sdk))
        start_elem('uses-permission', attrs)
        end_elem('uses-permission')

    start_elem('uses-feature', [
        ('android', 'name', 'android.hardware.camera', 3, add_str('android.hardware.camera')),
        ('android', 'required', None, 0x12, 0),
    ])
    end_elem('uses-feature')

    # <application android:icon="@mipmap/ic_launcher" ...>
    start_elem('application', [
        ('android', 'theme', None, 0x01, 0x0103000a),  # @android:style/Theme.NoTitleBar.Fullscreen
        ('android', 'label', 'Photorium', 3, add_str('Photorium')),
        ('android', 'icon', None, 0x01, 0x7F010000),   # @mipmap/ic_launcher in resources.arsc
        ('android', 'allowBackup', None, 0x12, 0xFFFFFFFF),
        ('android', 'hardwareAccelerated', None, 0x12, 0xFFFFFFFF),
        ('android', 'largeHeap', None, 0x12, 0xFFFFFFFF),
        ('android', 'supportsRtl', None, 0x12, 0xFFFFFFFF),
        ('android', 'usesCleartextTraffic', None, 0x12, 0xFFFFFFFF),
        ('android', 'resizeableActivity', None, 0x12, 0xFFFFFFFF),
        ('android', 'requestLegacyExternalStorage', None, 0x12, 0xFFFFFFFF),
    ])

    # launchMode=2 (singleTask), configChanges=0x0fb4 (locale|keyboard|keyboardHidden|orientation|screenLayout|uiMode|screenSize|smallestScreenSize)
    start_elem('activity', [
        ('android', 'name', 'app.photorium.studio.MainActivity', 3, add_str('app.photorium.studio.MainActivity')),
        ('android', 'label', 'Photorium', 3, add_str('Photorium')),
        ('android', 'exported', None, 0x12, 0xFFFFFFFF),
        ('android', 'launchMode', None, 0x10, 2),
        ('android', 'configChanges', None, 0x11, 0x0FB4),
    ])

    start_elem('intent-filter', [])
    start_elem('action', [('android', 'name', 'android.intent.action.MAIN', 3, add_str('android.intent.action.MAIN'))])
    end_elem('action')
    start_elem('category', [('android', 'name', 'android.intent.category.LAUNCHER', 3, add_str('android.intent.category.LAUNCHER'))])
    end_elem('category')
    end_elem('intent-filter')

    start_elem('intent-filter', [])
    start_elem('action', [('android', 'name', 'android.intent.action.VIEW', 3, add_str('android.intent.action.VIEW'))])
    end_elem('action')
    start_elem('category', [('android', 'name', 'android.intent.category.DEFAULT', 3, add_str('android.intent.category.DEFAULT'))])
    end_elem('category')
    start_elem('data', [('android', 'mimeType', 'image/*', 3, add_str('image/*'))])
    end_elem('data')
    end_elem('intent-filter')

    end_elem('activity')
    end_elem('application')
    end_elem('manifest')

    # String Pool Chunk (UTF-8 flag = 0x00000100)
    str_data = bytearray()
    offsets = []
    for s in strings:
        offsets.append(len(str_data))
        b = s.encode('utf-8')
        c_len = len(s)
        b_len = len(b)
        if c_len < 128:
            str_data.append(c_len)
        else:
            str_data.extend([0x80 | (c_len >> 8), c_len & 0xFF])
        if b_len < 128:
            str_data.append(b_len)
        else:
            str_data.extend([0x80 | (b_len >> 8), b_len & 0xFF])
        str_data.extend(b)
        str_data.append(0)

    while len(str_data) % 4 != 0:
        str_data.append(0)

    header_size = 28
    offset_table = b''.join(struct.pack('<I', off) for off in offsets)
    strings_start = header_size + len(offset_table)
    pool_size = strings_start + len(str_data)
    pool_chunk = struct.pack('<HHIIIIII', 0x0001, header_size, pool_size, len(strings), 0, 0x00000100, strings_start, 0)
    pool_chunk += offset_table + str_data

    # Resource Map Chunk
    res_map_data = b''.join(struct.pack('<I', rid) for rid in res_ids)
    res_map_size = 8 + len(res_map_data)
    res_map_chunk = struct.pack('<HHI', 0x0180, 8, res_map_size) + res_map_data

    start_ns = struct.pack('<HHIIIII', 0x0100, 16, 24, 1, 0xFFFFFFFF, ns_android_idx, uri_android_idx)
    end_ns = struct.pack('<HHIIIII', 0x0101, 16, 24, 1, 0xFFFFFFFF, ns_android_idx, uri_android_idx)

    body = pool_chunk + res_map_chunk + start_ns + nodes + end_ns
    total_size = 8 + len(body)
    return struct.pack('<HHI', 0x0003, 8, total_size) + body


def _make_string_pool(items):
    """Builds a UTF-8 ResStringPool chunk."""
    str_data = bytearray()
    offsets = []
    for s in items:
        offsets.append(len(str_data))
        b = s.encode('utf-8')
        c_len = len(s)
        b_len = len(b)
        str_data.append(c_len if c_len < 128 else 0x80 | (c_len >> 8))
        if c_len >= 128:
            str_data.append(c_len & 0xFF)
        str_data.append(b_len if b_len < 128 else 0x80 | (b_len >> 8))
        if b_len >= 128:
            str_data.append(b_len & 0xFF)
        str_data.extend(b)
        str_data.append(0)
    while len(str_data) % 4 != 0:
        str_data.append(0)
    header_size = 28
    offset_table = b''.join(struct.pack('<I', off) for off in offsets)
    strings_start = header_size + len(offset_table)
    chunk_size = strings_start + len(str_data)
    return struct.pack('<HHIIIIII', 0x0001, header_size, chunk_size, len(items), 0, 0x00000100, strings_start, 0) + offset_table + str_data


def build_resources_arsc() -> bytes:
    """
    Generates a valid Android resources.arsc table with package 0x7f (app.photorium.studio)
    containing @mipmap/ic_launcher (0x7f010000) -> res/mipmap-xxhdpi/ic_launcher.png.
    """
    icon_rel = 'res/mipmap-xxhdpi/ic_launcher.png'
    global_pool = _make_string_pool([icon_rel])
    type_strings = _make_string_pool(['mipmap'])
    key_strings = _make_string_pool(['ic_launcher'])

    # ResTable_typeSpec (0x0202): id=1, entryCount=1, flags=[0]
    type_spec = struct.pack('<HHIBBHI', 0x0202, 16, 20, 1, 0, 0, 1) + struct.pack('<I', 0)

    # ResTable_type (0x0201): id=1, entryCount=1, entriesStart=80 (header 64 + 16? Let's use config size 48, header 76? Wait: ResTable_type header = 8 + 12 + ResTable_config)
    # Standard ResTable_type header size is 76 or 84; Android supports 64-byte config (total header 84 bytes, entriesStart=84+4=88)
    config_size = 64
    res_config = struct.pack('<I', config_size) + b'\x00' * (config_size - 4)
    type_header_size = 20 + config_size  # 84 bytes
    entry_offsets = struct.pack('<I', 0)
    entries_start = type_header_size + len(entry_offsets)  # 88
    entry_data = struct.pack('<HHI', 8, 0, 0) + struct.pack('<HBBI', 8, 0, 3, 0)
    type_chunk_size = entries_start + len(entry_data)
    type_chunk = struct.pack('<HHIBBHII', 0x0201, type_header_size, type_chunk_size, 1, 0, 0, 1, entries_start) + res_config + entry_offsets + entry_data

    # ResTable_package (0x0200): header_size=288 bytes (standard)
    pkg_header_size = 288
    type_strings_offset = pkg_header_size
    key_strings_offset = type_strings_offset + len(type_strings)
    pkg_body = type_strings + key_strings + type_spec + type_chunk
    pkg_size = pkg_header_size + len(pkg_body)

    pkg_name_utf16 = 'app.photorium.studio'.encode('utf-16le')
    pkg_name_padded = pkg_name_utf16 + b'\x00' * (256 - len(pkg_name_utf16))
    # Header fields: type(H), headerSize(H), size(I), id(I=0x7f), name[256], typeStrings(I), lastPublicType(I), keyStrings(I), lastPublicKey(I), typeIdOffset(I)
    pkg_header = struct.pack('<HHII', 0x0200, pkg_header_size, pkg_size, 0x7F) + pkg_name_padded + struct.pack('<IIIII', type_strings_offset, 1, key_strings_offset, 1, 0)
    pkg_chunk = pkg_header + pkg_body

    table_header_size = 12
    total_size = table_header_size + len(global_pool) + len(pkg_chunk)
    return struct.pack('<HHII', 0x0002, table_header_size, total_size, 1) + global_pool + pkg_chunk


def build_dex() -> bytes:
    """
    Builds a real, lexicographically-sorted Dalvik Executable (classes.dex) defining:
      public class app.photorium.studio.MainActivity extends android.app.Activity
    with <init>() and onCreate(Bundle) opening a JS-enabled WebView on file:///android_asset/index.html.
    """
    # 1. String pool (MUST be strictly sorted by UTF-8 / MUTF-8 byte order)
    all_strings = sorted(set([
        '<init>',
        'Landroid/app/Activity;',
        'Landroid/os/Bundle;',
        'Landroid/view/View;',
        'Landroid/webkit/WebSettings;',
        'Landroid/webkit/WebView;',
        'Lapp/photorium/studio/MainActivity;',
        'Ljava/lang/String;',
        'V',
        'VL',
        'Z',
        'file:///android_asset/index.html',
        'getSettings',
        'loadUrl',
        'onCreate',
        'setAllowFileAccess',
        'setContentView',
        'setDomStorageEnabled',
        'setJavaScriptEnabled',
    ]))
    s_idx = {s: i for i, s in enumerate(all_strings)}

    # 2. Type IDs (MUST be sorted by string descriptor index)
    type_descs = sorted([
        'Landroid/app/Activity;',
        'Landroid/os/Bundle;',
        'Landroid/view/View;',
        'Landroid/webkit/WebSettings;',
        'Landroid/webkit/WebView;',
        'Lapp/photorium/studio/MainActivity;',
        'Ljava/lang/String;',
        'V',
        'Z',
    ], key=lambda x: s_idx[x])
    # Wait: Context is super of Activity, WebView(Context) takes Landroid/content/Context;!
    # Let's include Landroid/content/Context; properly!
    all_strings = sorted(set(all_strings + ['Landroid/content/Context;']))
    s_idx = {s: i for i, s in enumerate(all_strings)}
    type_descs = sorted([
        'Landroid/app/Activity;',
        'Landroid/content/Context;',
        'Landroid/os/Bundle;',
        'Landroid/view/View;',
        'Landroid/webkit/WebSettings;',
        'Landroid/webkit/WebView;',
        'Lapp/photorium/studio/MainActivity;',
        'Ljava/lang/String;',
        'V',
        'Z',
    ], key=lambda x: s_idx[x])
    t_idx = {t: i for i, t in enumerate(type_descs)}

    # 3. Proto IDs (sorted by return_type_idx, then param type indices)
    # Protos needed:
    # ()V -> shorty='V', ret='V', params=[]
    # ()Landroid/webkit/WebSettings; -> shorty='L', ret='Landroid/webkit/WebSettings;', params=[]
    # (Landroid/os/Bundle;)V -> shorty='VL', ret='V', params=['Landroid/os/Bundle;']
    # (Landroid/content/Context;)V -> shorty='VL', ret='V', params=['Landroid/content/Context;']
    # (Landroid/view/View;)V -> shorty='VL', ret='V', params=['Landroid/view/View;']
    # (Ljava/lang/String;)V -> shorty='VL', ret='V', params=['Ljava/lang/String;']
    # (Z)V -> shorty='VZ', ret='V', params=['Z']
    all_strings = sorted(set(all_strings + ['L', 'VZ']))
    s_idx = {s: i for i, s in enumerate(all_strings)}
    # Recompute t_idx because s_idx shifted
    type_descs = sorted(type_descs, key=lambda x: s_idx[x])
    t_idx = {t: i for i, t in enumerate(type_descs)}

    protos = [
        ('V', 'V', ()),
        ('L', 'Landroid/webkit/WebSettings;', ()),
        ('VL', 'V', ('Landroid/content/Context;',)),
        ('VL', 'V', ('Landroid/os/Bundle;',)),
        ('VL', 'V', ('Landroid/view/View;',)),
        ('VL', 'V', ('Ljava/lang/String;',)),
        ('VZ', 'V', ('Z',)),
    ]
    protos.sort(key=lambda p: (t_idx[p[1]], tuple(t_idx[x] for x in p[2])))
    p_idx = {(p[1], p[2]): i for i, p in enumerate(protos)}

    # 4. Method IDs (sorted by (class_idx, name_idx, proto_idx))
    methods = [
        ('Landroid/app/Activity;', '<init>', ('V', ())),
        ('Landroid/app/Activity;', 'onCreate', ('V', ('Landroid/os/Bundle;',))),
        ('Landroid/app/Activity;', 'setContentView', ('V', ('Landroid/view/View;',))),
        ('Landroid/webkit/WebSettings;', 'setAllowFileAccess', ('V', ('Z',))),
        ('Landroid/webkit/WebSettings;', 'setDomStorageEnabled', ('V', ('Z',))),
        ('Landroid/webkit/WebSettings;', 'setJavaScriptEnabled', ('V', ('Z',))),
        ('Landroid/webkit/WebView;', '<init>', ('V', ('Landroid/content/Context;',))),
        ('Landroid/webkit/WebView;', 'getSettings', ('Landroid/webkit/WebSettings;', ())),
        ('Landroid/webkit/WebView;', 'loadUrl', ('V', ('Ljava/lang/String;',))),
        ('Lapp/photorium/studio/MainActivity;', '<init>', ('V', ())),
        ('Lapp/photorium/studio/MainActivity;', 'onCreate', ('V', ('Landroid/os/Bundle;',))),
    ]
    methods.sort(key=lambda m: (t_idx[m[0]], s_idx[m[1]], p_idx[m[2]]))
    m_idx = {m: i for i, m in enumerate(methods)}

    # 5. Bytecode for MainActivity.<init>()V
    # registers=1, ins=1, outs=1:
    # invoke-direct {p0}, Activity.<init>()V  -> 70 10 <m_init> 00 00
    # return-void                              -> 0e 00
    m_act_init = m_idx[('Landroid/app/Activity;', '<init>', ('V', ()))]
    insns_init = struct.pack('<HHHH', 0x1070, m_act_init, 0x0000, 0x000E)  # 4 code units
    code_init = struct.pack('<HHHHI', 1, 1, 1, 0, 0) + struct.pack('<I', len(insns_init) // 2) + insns_init

    # 6. Bytecode for MainActivity.onCreate(Bundle)V
    # registers=4 (v0, v1, p0=v2, p1=v3), ins=2, outs=2
    # 0: invoke-super {p0, p1}, Activity.onCreate(Bundle)V       (6f 20 <m> 32 00) [3 u16]
    # 3: new-instance v0, WebView                                 (22 00 <t>)      [2 u16]
    # 5: invoke-direct {v0, p0}, WebView.<init>(Context)V        (70 20 <m> 20 00) [3 u16]
    # 8: invoke-virtual {v0}, WebView.getSettings()WebSettings   (6e 10 <m> 00 00) [3 u16]
    # 11: move-result-object v1                                  (0c 01)          [1 u16]
    # 12: const/4 v2_bool -> wait p0 is v2! Use v1? No, use registers=5 (v0,v1,v2, p0=v3, p1=v4)!
    # Let's use registers=5 (v0=wv, v1=settings, v2=tmp, p0=v3, p1=v4), ins=2, outs=2:
    #   invoke-super {v3, v4}, Activity.onCreate(Bundle)V        -> 0x206F, m, 0x0043
    #   new-instance v0, WebView                                 -> 0x0022, t_wv
    #   invoke-direct {v0, v3}, WebView.<init>(Context)V         -> 0x2070, m, 0x0030
    #   invoke-virtual {v0}, WebView.getSettings()WebSettings    -> 0x106E, m, 0x0000
    #   move-result-object v1                                    -> 0x010C
    #   const/4 v2, 1                                            -> 0x1212
    #   invoke-virtual {v1, v2}, WebSettings.setJavaScriptEnabled-> 0x206E, m, 0x0021
    #   invoke-virtual {v1, v2}, WebSettings.setDomStorageEnabled-> 0x206E, m, 0x0021
    #   const-string v1, "file:///android_asset/index.html"      -> 0x011A, s_url
    #   invoke-virtual {v0, v1}, WebView.loadUrl(String)V        -> 0x206E, m, 0x0010
    #   invoke-virtual {v3, v0}, Activity.setContentView(View)V  -> 0x206E, m, 0x0003
    #   return-void                                              -> 0x000E
    oncreate_units = [
        0x206F, m_idx[('Landroid/app/Activity;', 'onCreate', ('V', ('Landroid/os/Bundle;',)))], 0x0043,
        0x0022, t_idx['Landroid/webkit/WebView;'],
        0x2070, m_idx[('Landroid/webkit/WebView;', '<init>', ('V', ('Landroid/content/Context;',)))], 0x0030,
        0x106E, m_idx[('Landroid/webkit/WebView;', 'getSettings', ('Landroid/webkit/WebSettings;', ()))], 0x0000,
        0x010C,
        0x1212,
        0x206E, m_idx[('Landroid/webkit/WebSettings;', 'setJavaScriptEnabled', ('V', ('Z',)))], 0x0021,
        0x206E, m_idx[('Landroid/webkit/WebSettings;', 'setDomStorageEnabled', ('V', ('Z',)))], 0x0021,
        0x206E, m_idx[('Landroid/webkit/WebSettings;', 'setAllowFileAccess', ('V', ('Z',)))], 0x0021,
        0x011A, s_idx['file:///android_asset/index.html'],
        0x206E, m_idx[('Landroid/webkit/WebView;', 'loadUrl', ('V', ('Ljava/lang/String;',)))], 0x0010,
        0x206E, m_idx[('Landroid/app/Activity;', 'setContentView', ('V', ('Landroid/view/View;',)))], 0x0003,
        0x000E,
    ]
    insns_oncreate = struct.pack('<' + 'H' * len(oncreate_units), *oncreate_units)
    code_oncreate = struct.pack('<HHHHI', 5, 2, 2, 0, 0) + struct.pack('<I', len(insns_oncreate) // 2) + insns_oncreate
    # Align code_oncreate to 4 bytes if odd u16 count (31 u16 = 62 bytes + 16 header = 78 -> pad 2 bytes)
    if len(code_oncreate) % 4 != 0:
        code_oncreate += b'\x00\x00'

    # Assemble DEX sections with exact 4-byte alignment
    header_size = 112
    pos = header_size

    string_ids_off = pos
    pos += len(all_strings) * 4

    type_ids_off = pos
    pos += len(type_descs) * 4

    proto_ids_off = pos
    pos += len(protos) * 12

    method_ids_off = pos
    pos += len(methods) * 8

    class_defs_off = pos
    pos += 32  # 1 class_def

    # Data section starts here (4-byte aligned)
    data_off = pos

    # Write type_lists for protos that have parameters (deterministic order)
    type_list_offsets = {}
    type_list_bytes = bytearray()
    for ret_t, params in sorted(set((p[1], p[2]) for p in protos)):
        if params:
            type_list_offsets[(ret_t, params)] = pos
            tl = struct.pack('<I', len(params)) + b''.join(struct.pack('<H', t_idx[x]) for x in params)
            while len(tl) % 4 != 0:
                tl += b'\x00'
            type_list_bytes.extend(tl)
            pos += len(tl)

    # Write code_items
    code_init_off = pos
    pos += len(code_init)
    code_oncreate_off = pos
    pos += len(code_oncreate)

    # Write string_data_items
    string_data_offs = []
    string_data_bytes = bytearray()
    for s in all_strings:
        string_data_offs.append(pos)
        enc = mutf8_encode(s)
        string_data_bytes.extend(enc)
        pos += len(enc)

    # Write class_data_item (0 static fields, 0 instance fields, 2 direct/virtual methods)
    # Wait: <init> is direct_method (access=0x10001 PUBLIC|CONSTRUCTOR), onCreate is virtual_method (access=0x0001 PUBLIC)
    m_main_init = m_idx[('Lapp/photorium/studio/MainActivity;', '<init>', ('V', ()))]
    m_main_oncreate = m_idx[('Lapp/photorium/studio/MainActivity;', 'onCreate', ('V', ('Landroid/os/Bundle;',)))]
    class_data_off = pos
    class_data = (
        uleb128(0) + uleb128(0) + uleb128(1) + uleb128(1) +
        uleb128(m_main_init) + uleb128(0x10001) + uleb128(code_init_off) +
        uleb128(m_main_oncreate) + uleb128(0x0001) + uleb128(code_oncreate_off)
    )
    pos += len(class_data)

    while pos % 4 != 0:
        class_data += b'\x00'
        pos += 1

    # Write map_list (4-byte aligned, strictly sorted by ascending file offset per DEX spec)
    map_off = pos
    map_items = [
        (0x0000, 1, 0),
        (0x0001, len(all_strings), string_ids_off),
        (0x0002, len(type_descs), type_ids_off),
        (0x0003, len(protos), proto_ids_off),
        (0x0005, len(methods), method_ids_off),
        (0x0006, 1, class_defs_off),
        (0x1001, len(type_list_offsets), min(type_list_offsets.values())),
        (0x2001, 2, code_init_off),
        (0x2002, len(all_strings), string_data_offs[0]),
        (0x2000, 1, class_data_off),
        (0x1000, 1, map_off),
    ]
    map_items.sort(key=lambda item: item[2])
    map_list = struct.pack('<I', len(map_items)) + b''.join(struct.pack('<HHII', tc, 0, sz, off) for tc, sz, off in map_items)
    file_size = map_off + len(map_list)
    data_size = file_size - data_off

    string_ids_bytes = b''.join(struct.pack('<I', o) for o in string_data_offs)
    type_ids_bytes = b''.join(struct.pack('<I', s_idx[t]) for t in type_descs)
    proto_ids_bytes = b''.join(
        struct.pack('<III', s_idx[shorty], t_idx[ret_t], type_list_offsets.get((ret_t, params), 0))
        for shorty, ret_t, params in protos
    )
    method_ids_bytes = b''.join(
        struct.pack('<HHI', t_idx[cls], p_idx[proto], s_idx[name])
        for cls, name, proto in methods
    )
    class_defs_bytes = struct.pack(
        '<IIIIIIII',
        t_idx['Lapp/photorium/studio/MainActivity;'],
        0x0001,  # PUBLIC
        t_idx['Landroid/app/Activity;'],
        0,       # interfaces_off
        0xFFFFFFFF,  # source_file_idx
        0,       # annotations_off
        class_data_off,
        0,       # static_values_off
    )

    hdr = bytearray(112)
    hdr[0:8] = b'dex\n035\0'
    struct.pack_into('<I', hdr, 32, file_size)
    struct.pack_into('<I', hdr, 36, 112)
    struct.pack_into('<I', hdr, 40, 0x12345678)
    struct.pack_into('<I', hdr, 52, map_off)
    struct.pack_into('<I', hdr, 56, len(all_strings))
    struct.pack_into('<I', hdr, 60, string_ids_off)
    struct.pack_into('<I', hdr, 64, len(type_descs))
    struct.pack_into('<I', hdr, 68, type_ids_off)
    struct.pack_into('<I', hdr, 72, len(protos))
    struct.pack_into('<I', hdr, 76, proto_ids_off)
    struct.pack_into('<I', hdr, 80, 0)
    struct.pack_into('<I', hdr, 84, 0)
    struct.pack_into('<I', hdr, 88, len(methods))
    struct.pack_into('<I', hdr, 92, method_ids_off)
    struct.pack_into('<I', hdr, 96, 1)
    struct.pack_into('<I', hdr, 100, class_defs_off)
    struct.pack_into('<I', hdr, 104, data_size)
    struct.pack_into('<I', hdr, 108, data_off)

    raw = (
        bytes(hdr) +
        string_ids_bytes +
        type_ids_bytes +
        proto_ids_bytes +
        method_ids_bytes +
        class_defs_bytes +
        bytes(type_list_bytes) +
        code_init +
        code_oncreate +
        bytes(string_data_bytes) +
        class_data +
        map_list
    )
    assert len(raw) == file_size, f"DEX size mismatch {len(raw)} != {file_size}"

    sig = hashlib.sha1(raw[32:]).digest()
    raw = raw[:12] + sig + raw[32:]
    chk = zlib.adler32(raw[12:]) & 0xFFFFFFFF
    return raw[:8] + struct.pack('<I', chk) + raw[12:]


def lp_bytes(b: bytes) -> bytes:
    """uint32 little-endian length-prefixed byte array (APK Sig Block v2 format)."""
    return struct.pack('<I', len(b)) + b


def compute_v2_content_digest(sec1: bytes, sec3: bytes, sec4: bytes) -> bytes:
    """Computes AOSP APK Signature Scheme v2 SHA-256 Merkle chunk digest over sections 1, 3, 4."""
    CHUNK_SIZE = 1024 * 1024  # 1 MiB
    chunk_digests = []
    for section in (sec1, sec3, sec4):
        for off in range(0, len(section), CHUNK_SIZE):
            chunk = section[off:off + CHUNK_SIZE]
            h = hashlib.sha256()
            h.update(b'\xa5')
            h.update(struct.pack('<I', len(chunk)))
            h.update(chunk)
            chunk_digests.append(h.digest())
        if len(section) == 0:
            h = hashlib.sha256()
            h.update(b'\xa5\x00\x00\x00\x00')
            chunk_digests.append(h.digest())

    top = hashlib.sha256()
    top.update(b'\x5a')
    top.update(struct.pack('<I', len(chunk_digests)))
    for d in chunk_digests:
        top.update(d)
    return top.digest()


def inject_apk_v2_signature(apk_path: str, key_path: str, cert_pem_path: str):
    """Injects an AOSP-compliant APK Signature Scheme v2 block into a clean ZIP APK."""
    with open(apk_path, 'rb') as fp:
        zip_bytes = bytearray(fp.read())

    # Locate End of Central Directory (EOCD: 0x06054b50) at end of file
    eocd_off = zip_bytes.rfind(b'PK\x05\x06')
    assert eocd_off >= 22, 'Could not locate ZIP EOCD'
    cd_size, cd_offset = struct.unpack_from('<II', zip_bytes, eocd_off + 12)
    assert cd_offset + cd_size == eocd_off, 'Unexpected ZIP Central Directory layout'

    sec1 = bytes(zip_bytes[:cd_offset])
    sec3 = bytes(zip_bytes[cd_offset:eocd_off])
    sec4 = bytes(zip_bytes[eocd_off:])

    content_digest = compute_v2_content_digest(sec1, sec3, sec4)

    with tempfile.TemporaryDirectory() as td:
        cert_der_path = os.path.join(td, 'cert.der')
        pub_der_path = os.path.join(td, 'pub.der')
        signed_data_path = os.path.join(td, 'signed_data.bin')
        sig_out_path = os.path.join(td, 'sig.bin')

        subprocess.run(['openssl', 'x509', '-in', cert_pem_path, '-outform', 'DER', '-out', cert_der_path], check=True)
        subprocess.run(
            f'openssl x509 -in "{cert_pem_path}" -pubkey -noout | openssl pkey -pubin -outform DER -out "{pub_der_path}"',
            shell=True, check=True
        )
        with open(cert_der_path, 'rb') as fp:
            cert_der = fp.read()
        with open(pub_der_path, 'rb') as fp:
            pub_der = fp.read()

        # sig_algorithm_id = 0x0103 (SIGNATURE_RSA_PKCS1_V1_5_WITH_SHA256)
        SIG_ALGO_ID = 0x0103
        digests_seq = lp_bytes(struct.pack('<I', SIG_ALGO_ID) + lp_bytes(content_digest))
        certs_seq = lp_bytes(cert_der)
        attrs_seq = b''
        signed_data = lp_bytes(digests_seq) + lp_bytes(certs_seq) + lp_bytes(attrs_seq)

        with open(signed_data_path, 'wb') as fp:
            fp.write(signed_data)

        subprocess.run(
            ['openssl', 'dgst', '-sha256', '-sign', key_path, '-out', sig_out_path, signed_data_path],
            check=True
        )
        with open(sig_out_path, 'rb') as fp:
            signature_bytes = fp.read()

        # Self-verify RSA PKCS#1 v1.5 SHA-256 signature against public key
        subprocess.run(
            ['openssl', 'dgst', '-sha256', '-verify', pub_der_path, '-keyform', 'DER', '-signature', sig_out_path, signed_data_path],
            check=True, stdout=subprocess.DEVNULL
        )

    signatures_seq = lp_bytes(struct.pack('<I', SIG_ALGO_ID) + lp_bytes(signature_bytes))
    signer = lp_bytes(signed_data) + lp_bytes(signatures_seq) + lp_bytes(pub_der)
    # AOSP v2 block value is length-prefixed sequence `signers` containing length-prefixed `signer` elements
    v2_value = lp_bytes(lp_bytes(signer))

    # APK Signing Block v2 pair (ID = 0x7109871a)
    APK_SIG_SCHEME_V2_BLOCK_ID = 0x7109871A
    pair_body = struct.pack('<I', APK_SIG_SCHEME_V2_BLOCK_ID) + v2_value
    pairs = struct.pack('<Q', len(pair_body)) + pair_body

    # Optional Verity padding block (ID 0x42726577) so entire signing block aligns cleanly to 4096 bytes
    base_block_len = 8 + len(pairs) + 8 + 16
    pad_rem = (4096 - ((len(sec1) + base_block_len) % 4096)) % 4096
    if pad_rem >= 12:
        pad_id_val = struct.pack('<I', 0x42726577) + b'\x00' * (pad_rem - 12)
        pairs += struct.pack('<Q', len(pad_id_val)) + pad_id_val

    block_size_field = len(pairs) + 8 + 16  # excludes first uint64 size field
    apk_sig_block = (
        struct.pack('<Q', block_size_field) +
        pairs +
        struct.pack('<Q', block_size_field) +
        b'APK Sig Block 42'
    )

    new_cd_offset = len(sec1) + len(apk_sig_block)
    new_sec4 = bytearray(sec4)
    struct.pack_into('<I', new_sec4, 16, new_cd_offset)

    with open(apk_path, 'wb') as fp:
        fp.write(sec1)
        fp.write(apk_sig_block)
        fp.write(sec3)
        fp.write(new_sec4)


def write_zipaligned_apk(apk_out: str, ordered_entries: list):
    """
    Writes a clean ZIP with ZIP_STORED + 4-byte offset alignment for resources.arsc
    (strictly required by Android 11+ / targetSdkVersion >= 30).
    """
    dos_dt = (2026, 1, 1, 0, 0, 0)
    with zipfile.ZipFile(apk_out, 'w') as zf:
        for name, data, compress_type in ordered_entries:
            zi = zipfile.ZipInfo(name, date_time=dos_dt)
            zi.compress_type = compress_type
            zi.external_attr = 0o644 << 16
            if compress_type == zipfile.ZIP_STORED:
                # Pad extra field so data payload starts on exact 4-byte boundary
                cur_pos = zf.fp.tell()
                header_len = 30 + len(name.encode('utf-8'))
                rem = (cur_pos + header_len) % 4
                if rem != 0:
                    pad_len = 4 - rem
                    zi.extra = b'\x00' * pad_len
            zf.writestr(zi, data)


def generate_signed_apk():
    os.makedirs('public/download', exist_ok=True)
    apk_out = 'public/download/photorium.apk'
    print(f"[APK BUILD] Compiling Android package to {apk_out}...")

    axml_data = build_axml()
    dex_data = build_dex()
    arsc_data = build_resources_arsc()

    entries = {}
    entries['AndroidManifest.xml'] = axml_data
    entries['classes.dex'] = dex_data
    entries['resources.arsc'] = arsc_data

    dist_dir = 'dist'
    SKIP_EXTS = ('.apk', '.ipa', '.exe', '.dmg', '.appimage', '.deb', '.msi')
    if os.path.exists(dist_dir):
        for root, _, files in os.walk(dist_dir):
            for f in sorted(files):
                full_p = os.path.join(root, f)
                rel_p = os.path.relpath(full_p, dist_dir).replace('\\', '/')
                # Exclude Vite-copied installer artifacts in dist/download/ to prevent recursive APK bloat
                if rel_p.startswith('download/') or rel_p.lower().endswith(SKIP_EXTS):
                    continue
                with open(full_p, 'rb') as fp:
                    entries[f'assets/{rel_p}'] = fp.read()

    icon_paths = [
        ('public/icon-192.png', 'res/mipmap-hdpi/ic_launcher.png'),
        ('public/icon-512.png', 'res/mipmap-xxhdpi/ic_launcher.png'),
        ('public/store/icons/icon-192.png', 'res/mipmap-mdpi/ic_launcher.png'),
    ]
    for src_p, dst_p in icon_paths:
        if os.path.exists(src_p) and dst_p not in entries:
            with open(src_p, 'rb') as fp:
                entries[dst_p] = fp.read()

    # Build v1 JAR signature (MANIFEST.MF, CERT.SF, CERT.RSA)
    manifest_mf = bytearray(b"Manifest-Version: 1.0\r\nCreated-By: 1.0 (Android)\r\n\r\n")
    file_digests = {}
    for name in sorted(entries.keys()):
        data = entries[name]
        d_sha256 = base64.b64encode(hashlib.sha256(data).digest()).decode('ascii')
        file_digests[name] = d_sha256
        section = f"Name: {name}\r\nSHA-256-Digest: {d_sha256}\r\n\r\n".encode('ascii')
        manifest_mf.extend(section)

    manifest_digest = base64.b64encode(hashlib.sha256(manifest_mf).digest()).decode('ascii')
    cert_sf_final = (
        f"Signature-Version: 1.0\r\n"
        f"Created-By: 1.0 (Android)\r\n"
        f"X-Android-APK-Signed: 2\r\n"
        f"SHA-256-Digest-Manifest: {manifest_digest}\r\n\r\n"
    ).encode('ascii')
    for name in sorted(entries.keys()):
        d_sha256 = file_digests[name]
        section = f"Name: {name}\r\nSHA-256-Digest: {d_sha256}\r\n\r\n".encode('ascii')
        sf_sec_digest = base64.b64encode(hashlib.sha256(section).digest()).decode('ascii')
        cert_sf_final += f"Name: {name}\r\nSHA-256-Digest: {sf_sec_digest}\r\n\r\n".encode('ascii')

    ver_name, ver_code = read_app_version()
    with tempfile.TemporaryDirectory() as td:
        env_key = os.environ.get('PHOTORIUM_ANDROID_KEY_PEM', '').strip()
        env_cert = os.environ.get('PHOTORIUM_ANDROID_CERT_PEM', '').strip()
        persist_dir = os.environ.get('PHOTORIUM_ANDROID_SIGNING_DIR', os.path.join('.build-cache', 'android-signing'))
        key_path = os.path.join(td, 'release_key.pem')
        cert_path = os.path.join(td, 'release_cert.pem')
        sf_path = os.path.join(td, 'CERT.SF')
        rsa_path = os.path.join(td, 'CERT.RSA')

        if env_key and env_cert and os.path.exists(env_key) and os.path.exists(env_cert):
            key_path = env_key
            cert_path = env_cert
        else:
            p_key = os.path.join(persist_dir, 'release_key.pem')
            p_cert = os.path.join(persist_dir, 'release_cert.pem')
            if os.path.exists(p_key) and os.path.exists(p_cert):
                key_path = p_key
                cert_path = p_cert
            else:
                try:
                    os.makedirs(persist_dir, exist_ok=True)
                    key_path = p_key
                    cert_path = p_cert
                except OSError:
                    pass
                subprocess.run([
                    'openssl', 'req', '-new', '-x509', '-nodes',
                    '-newkey', 'rsa:2048', '-days', '10000',
                    '-keyout', key_path, '-out', cert_path,
                    '-subj', '/CN=Photorium/O=Photorium Studio/C=US'
                ], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
                try:
                    os.chmod(key_path, 0o600)
                except OSError:
                    pass

        with open(sf_path, 'wb') as fp:
            fp.write(cert_sf_final)

        subprocess.run([
            'openssl', 'smime', '-sign', '-binary', '-md', 'sha256',
            '-in', sf_path, '-out', rsa_path,
            '-outform', 'DER', '-inkey', key_path,
            '-signer', cert_path
        ], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

        with open(rsa_path, 'rb') as fp:
            cert_rsa = fp.read()

        entries['META-INF/MANIFEST.MF'] = bytes(manifest_mf)
        entries['META-INF/CERT.SF'] = cert_sf_final
        entries['META-INF/CERT.RSA'] = cert_rsa

        # Put resources.arsc and PNG icons UNCOMPRESSED (ZIP_STORED, 4-byte aligned); compress everything else
        ordered_entries = []
        for name in sorted(entries.keys()):
            if name == 'resources.arsc' or name.endswith('.png'):
                ordered_entries.append((name, entries[name], zipfile.ZIP_STORED))
            else:
                ordered_entries.append((name, entries[name], zipfile.ZIP_DEFLATED))

        write_zipaligned_apk(apk_out, ordered_entries)
        inject_apk_v2_signature(apk_out, key_path, cert_path)

    sz = os.path.getsize(apk_out)
    verify_generated_apk(apk_out)
    print(f"[APK SUCCESS] Generated v1+v2 signed, 4-byte aligned Android APK v{ver_name} (code {ver_code}): {apk_out} ({sz} bytes, {round(sz/(1024*1024), 2)} MB)")
    print("[APK COMPATIBILITY] minSDK=24 (Android 7.0+), targetSDK=34 (Android 14+), APK Sig Block v2 enabled, resources.arsc uncompressed & 4-byte aligned")


def verify_generated_apk(apk_path: str):
    """Performs strict AOSP-level structural and cryptographic verification of the generated APK."""
    with open(apk_path, 'rb') as fp:
        raw = fp.read()

    # 1. Verify ZIP layout & APK Signing Block v2 wrapper
    eocd_off = raw.rfind(b'PK\x05\x06')
    assert eocd_off >= 22, 'Missing ZIP EOCD'
    cd_size, cd_off = struct.unpack_from('<II', raw, eocd_off + 12)
    assert cd_off + cd_size == eocd_off, 'ZIP CD offset/size mismatch'
    assert raw[cd_off - 16:cd_off] == b'APK Sig Block 42', 'Missing APK Sig Block 42 magic'
    footer_size = struct.unpack_from('<Q', raw, cd_off - 24)[0]
    block_start = cd_off - 8 - footer_size
    header_size = struct.unpack_from('<Q', raw, block_start)[0]
    assert header_size == footer_size, 'APK Sig Block header/footer size mismatch'

    # Parse pairs inside APK Signing Block
    p = block_start + 8
    v2_payload = None
    while p < cd_off - 24:
        pair_len = struct.unpack_from('<Q', raw, p)[0]
        pair_id = struct.unpack_from('<I', raw, p + 8)[0]
        if pair_id == 0x7109871A:
            v2_payload = raw[p + 12:p + 8 + pair_len]
        p += 8 + pair_len
    assert v2_payload is not None, 'Missing 0x7109871a v2 signature pair'

    # Verify double length prefix on signers -> signer + Merkle digest + OpenSSL signature
    def read_lp(buf, pos):
        ln = struct.unpack_from('<I', buf, pos)[0]
        return buf[pos + 4:pos + 4 + ln], pos + 4 + ln

    signers_seq, _ = read_lp(v2_payload, 0)
    signer_bytes, _ = read_lp(signers_seq, 0)
    signed_data, sp = read_lp(signer_bytes, 0)
    sigs_seq, sp = read_lp(signer_bytes, sp)
    pub_der, sp = read_lp(signer_bytes, sp)
    assert sp == len(signer_bytes), 'Trailing garbage in v2 signer'

    digests_seq, sdp = read_lp(signed_data, 0)
    first_digest, _ = read_lp(digests_seq, 0)
    alg_id = struct.unpack_from('<I', first_digest, 0)[0]
    recorded_digest, _ = read_lp(first_digest, 4)
    assert alg_id == 0x0103, f'Unexpected digest alg {hex(alg_id)}'

    # Verify Merkle digest over (sec1, sec3, sec4_with_cd_off_equal_to_block_start)
    sec1 = raw[:block_start]
    sec3 = raw[cd_off:eocd_off]
    eocd_mod = bytearray(raw[eocd_off:])
    struct.pack_into('<I', eocd_mod, 16, block_start)
    assert compute_v2_content_digest(sec1, sec3, bytes(eocd_mod)) == recorded_digest, 'APK v2 Merkle digest mismatch!'

    first_sig_rec, _ = read_lp(sigs_seq, 0)
    sig_alg = struct.unpack_from('<I', first_sig_rec, 0)[0]
    sig_bytes, _ = read_lp(first_sig_rec, 4)
    assert sig_alg == 0x0103

    with tempfile.TemporaryDirectory() as td:
        pub_p = os.path.join(td, 'pub.der')
        sd_p = os.path.join(td, 'sd.bin')
        sig_p = os.path.join(td, 'sig.bin')
        open(pub_p, 'wb').write(pub_der)
        open(sd_p, 'wb').write(signed_data)
        open(sig_p, 'wb').write(sig_bytes)
        subprocess.run(['openssl', 'dgst', '-sha256', '-verify', pub_p, '-keyform', 'DER', '-signature', sig_p, sd_p], check=True, stdout=subprocess.DEVNULL)

    # 2. Verify ZIP contents, resources.arsc alignment, binary AXML, DEX map order, v1 SMIME
    with zipfile.ZipFile(apk_path) as zf:
        arsc_info = zf.getinfo('resources.arsc')
        assert arsc_info.compress_type == zipfile.ZIP_STORED, 'resources.arsc must be STORED'
        for info in zf.infolist():
            if info.compress_type == zipfile.ZIP_STORED:
                lh = raw[info.header_offset:info.header_offset + 30]
                fn_len, ex_len = struct.unpack_from('<HH', lh, 26)
                data_off = info.header_offset + 30 + fn_len + ex_len
                assert data_off % 4 == 0, f'ZIP_STORED entry {info.filename} data_off {data_off} not 4-byte aligned'

        with tempfile.TemporaryDirectory() as td_cms:
            sf_p = os.path.join(td_cms, 'CERT.SF')
            rsa_p = os.path.join(td_cms, 'CERT.RSA')
            open(sf_p, 'wb').write(zf.read('META-INF/CERT.SF'))
            open(rsa_p, 'wb').write(zf.read('META-INF/CERT.RSA'))
            subprocess.run(
                ['openssl', 'cms', '-verify', '-inform', 'DER', '-in', rsa_p, '-content', sf_p, '-noverify', '-out', os.devnull],
                check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL
            )

        axml = zf.read('AndroidManifest.xml')
        assert struct.unpack_from('<H', axml, 0)[0] == 0x0003, 'Invalid AXML magic'

        dex = zf.read('classes.dex')
        assert dex[:8] == b'dex\n035\0', 'Invalid DEX header'
        assert hashlib.sha1(dex[32:]).digest() == dex[12:32], 'DEX SHA-1 mismatch'
        assert (zlib.adler32(dex[12:]) & 0xFFFFFFFF) == struct.unpack_from('<I', dex, 8)[0], 'DEX Adler32 mismatch'
        map_off = struct.unpack_from('<I', dex, 52)[0]
        map_cnt = struct.unpack_from('<I', dex, map_off)[0]
        prev_off = -1
        for i in range(map_cnt):
            _, _, _, item_off = struct.unpack_from('<HHII', dex, map_off + 4 + i * 12)
            assert item_off > prev_off, f'DEX map_list out of order at {i}: {item_off} <= {prev_off}'
            prev_off = item_off


if __name__ == '__main__':
    generate_signed_apk()
