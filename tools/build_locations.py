# -*- coding: utf-8 -*-
"""
BUILD — canonical location dataset (data/locations.js) + Missing Location Registry (data/missing.js)

Merges three layers, in priority order:
  1. SAVED DATA  (primary)  — what Google Maps returned for each saved item:
       places_<list>.json   : saved name, Google Maps place URL, coordinates (from the click pass)
       details_<list>.json  : official EN / JA title, address, category (from the place-page pass)
       text_<list>.txt      : rating, Google category, your own notes as shown in the list
  2. USER DATA   — manual additions (tools/user_overrides.py, optional; same shape as curated)
  3. ENRICHED    — tools/curated_enrichment.py (research notes, visit time, stations…)
                   + tools/autumn_timing.py (thời điểm lá thu điển hình 例年の見頃, có nguồn từng mục)

Identity fields (names, address, coordinates, URL) ALWAYS come from layer 1.
Run:  python -I tools/build_locations.py <scratch_dir_with_json>   (from the project root)
Re-running is idempotent; ids are derived from list order, so they stay stable.
"""
import json, os, re, sys, io, datetime
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8', errors='replace')
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'tools'))
from curated_enrichment import CURATED
try:
    from user_overrides import USER as USER_OVERRIDES
except Exception:
    USER_OVERRIDES = {}
try:
    from autumn_timing import AUTUMN
except Exception:
    AUTUMN = {}
try:
    from notes_translation import NOTES_EN
except Exception:
    NOTES_EN = {}

SRC = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, 'tools', 'extracted')
TODAY = datetime.date.today().isoformat()
LISTS = [('osaka_nara', 'osaka-nara'), ('fukui_ishikawa', 'fukui-ishikawa-kanazawa'), ('kyoto', 'kyoto')]
PREF_JA2EN = {'京都府': 'Kyoto', '大阪府': 'Osaka', '奈良県': 'Nara', '滋賀県': 'Shiga', '福井県': 'Fukui', '石川県': 'Ishikawa',
              '岐阜県': 'Gifu', '三重県': 'Mie', '兵庫県': 'Hyogo', '和歌山県': 'Wakayama', '富山県': 'Toyama', '愛知県': 'Aichi',
              '東京都': 'Tokyo', '神奈川県': 'Kanagawa', '静岡県': 'Shizuoka', '長野県': 'Nagano', '北海道': 'Hokkaido', '沖縄県': 'Okinawa'}
SECTION_PREFIX = {'osaka': 'OSA', 'nara': 'NAR', 'kyoto': 'KYO', 'fukui': 'FUK', 'ishikawa': 'ISH', 'kanazawa': 'KNZ'}
SECTION_RULES = [  # (prefecture, city or None, section id)
    ('Ishikawa', 'Kanazawa', 'kanazawa'), ('Ishikawa', None, 'ishikawa'), ('Fukui', None, 'fukui'),
    ('Kyoto', None, 'kyoto'), ('Shiga', None, 'kyoto'), ('Osaka', None, 'osaka'), ('Nara', None, 'nara')]
RATING_RE = re.compile(r'^(\d\.\d)(?:\((\d[\d,]*)\))?$')

def load(name):
    p = os.path.join(SRC, name)
    return json.load(open(p, encoding='utf-8')) if os.path.exists(p) else None

def parse_list_text(txt, names):
    """Split the rendered list text into per-item blocks using the known ordered names."""
    lines = [l.strip() for l in txt.split('\n')]
    try:
        start = lines.index('Share') + 1
    except ValueError:
        start = 0
    end = lines.index('Sign in') if 'Sign in' in lines else len(lines)
    body = lines[start:end]
    idx = []
    pos = 0
    for n in names:
        try:
            j = body.index(n, pos)
        except ValueError:
            idx.append(None); continue
        idx.append(j); pos = j + 1
    out = {}
    for k, n in enumerate(names):
        if idx[k] is None:
            out[n] = {}; continue
        nxt = next((idx[m] for m in range(k + 1, len(names)) if idx[m] is not None), len(body))
        block = [b for b in body[idx[k] + 1:nxt] if b]
        rec = {}
        if block and RATING_RE.match(block[0]):
            m = RATING_RE.match(block[0]); rec['rating'] = float(m.group(1)); rec['rating_count'] = int(m.group(2).replace(',', '')) if m.group(2) else None
            rec['category_raw'] = block[1] if len(block) > 1 else None
            rec['user_notes'] = re.sub(r'[-]', '', ' '.join(block[2:])).strip() if len(block) > 2 else None  # drop Google icon-font glyphs
        else:
            if block and block[0] in ('Kyoto', 'Japan') and len(block) <= 2:
                rec['user_notes'] = None
            else:
                rec['user_notes'] = ' '.join(block) if block else None
        out[n] = rec
    return out

CITY_JA2EN = {'奈良市': 'Nara', '大阪市': 'Osaka', '京都市': 'Kyoto', '金沢市': 'Kanazawa', '福井市': 'Fukui', '宇治市': 'Uji', '大津市': 'Otsu',
              '池田市': 'Ikeda', '箕面市': 'Minoh', '桜井市': 'Sakurai', '宇陀市': 'Uda', '吉野町': 'Yoshino', '曽爾村': 'Soni', '斑鳩町': 'Ikaruga',
              '鯖江市': 'Sabae', '大野市': 'Ono', '勝山市': 'Katsuyama', '永平寺町': 'Eiheiji', '池田町': 'Ikeda', '小浜市': 'Obama', '小松市': 'Komatsu',
              '加賀市': 'Kaga', '能美市': 'Nomi', '白山市': 'Hakusan', '羽咋市': 'Hakui', '志賀町': 'Shika', '七尾市': 'Nanao', '輪島市': 'Wajima',
              '敦賀市': 'Tsuruga', '越前市': 'Echizen', '坂井市': 'Sakai', '野々市市': 'Nonoichi', '津幡町': 'Tsubata', '生駒市': 'Ikoma', '三郷町': 'Sango',
              '平群町': 'Heguri', '名張市': 'Nabari', '亀岡市': 'Kameoka', '長岡京市': 'Nagaokakyo', '向日市': 'Muko', '八幡市': 'Yawata'}

def parse_addr_en(a):
    """'Address: 1-294 Kiyomizu, Higashiyama Ward, Kyoto, 605-0862, Japan' → dict(pref, city, ward, district, postal, text)
       Also handles the Japanese-ordered variant 'Japan, 〒630-8211 Nara, Zoshicho, 406-1 …'."""
    if not a: return {}
    a = re.sub(r'^(Address|住所)[:：]\s*', '', a).strip()
    parts = [p.strip() for p in a.split(',')]
    r = {'text': a}
    if parts and parts[0] == 'Japan' and len(parts) > 1 and parts[1].startswith('〒'):
        m = re.match(r'〒\s*(\d{3}-\d{4})\s*(.*)', parts[1]); r['postal'] = m.group(1); top = m.group(2).strip()
        rest = parts[2:]
        ward = next((p for p in rest if p.endswith('Ward') or p.endswith('-ku')), None)
        r['pref'] = top
        if ward: r['ward'] = ward; r['city'] = top
        elif rest and not re.search(r'\d', rest[0]) and not rest[0].endswith('District'): r['city'] = rest[0]
        return r
    if parts and parts[-1] == 'Japan': parts = parts[:-1]
    pi = next((i for i, p in enumerate(parts) if re.search(r'\d{3}-\d{4}', p)), None)
    if pi is None: return r
    pc = parts[pi]; m = re.search(r'(\d{3}-\d{4})', pc); r['postal'] = m.group(1)
    before = pc[:m.start()].strip()
    if before: r['pref'] = before; cidx = pi - 1
    else: cidx = pi - 1; r['pref'] = parts[cidx] if cidx >= 0 else None
    if cidx >= 0:
        c = parts[cidx]
        if c.endswith('District') and cidx - 1 >= 0:
            r['district'] = c; cidx -= 1; c = parts[cidx]
        r['city'] = c
        if cidx - 1 >= 0 and (parts[cidx - 1].endswith('Ward') or parts[cidx - 1].endswith('-ku')):
            r['ward'] = parts[cidx - 1]
    return r

def parse_addr_ja(a):
    if not a: return {}
    a = re.sub(r'^(Address|住所)[:：]\s*', '', a).strip()
    r = {'text': a}
    s = re.sub(r'^日本[、,]?\s*', '', a)
    s = re.sub(r'〒\s*\d{3}-\d{4}\s*', '', s).strip().lstrip('、, ')
    m = re.match(r'(.+?[都道府県])', s)
    if not m: return r
    r['pref_ja'] = m.group(1); s = s[m.end():]
    m = re.match(r'(.+?郡)(.+?[町村])', s)
    if m: r['district_ja'] = m.group(1); r['city_ja'] = m.group(2); s = s[m.end():]
    else:
        m = re.match(r'(.+?[市町村])', s)
        if m: r['city_ja'] = m.group(1); s = s[m.end():]
    m = re.match(r'(.+?区)', s)
    if m: r['ward_ja'] = m.group(1)
    return r

def section_for(pref, city):
    for p, c, sid in SECTION_RULES:
        if p == pref and (c is None or c == city): return sid
    return None

locations, missing, report = [], [], []
for key, coll_id in LISTS:
    places = load(f'places_{key}.json') or []
    details = load(f'details_{key}.json') or []
    txt_path = os.path.join(SRC, f'text_{key}.txt')
    txt = open(txt_path, encoding='utf-8').read() if os.path.exists(txt_path) else ''
    names = [p['saved_name'] for p in places]
    listinfo = parse_list_text(txt, names)
    dmap = {d['saved_name']: d for d in details if d}
    cur = CURATED.get(coll_id, {}); usr = USER_OVERRIDES.get(coll_id, {})
    counter = {}
    for p in places:
        name = p['saved_name']; d = dmap.get(name, {}); li = listinfo.get(name, {}); c = dict(cur.get(name, {})); c.update(usr.get(name, {}))
        en, ja = d.get('en') or {}, d.get('ja') or {}
        aen, aja = parse_addr_en(en.get('address')), parse_addr_ja(ja.get('address'))
        pref = PREF_JA2EN.get(aja.get('pref_ja')) or aen.get('pref') or c.get('expect_pref')
        city = CITY_JA2EN.get(aja.get('city_ja')) or aen.get('city') or c.get('expect_city')
        if city in ('Japan', '〒') or (city and re.search(r'\d', city)): city = c.get('expect_city')
        # JA name fallback: the EN place page shows the local name on the line after the title
        ja_sub = None
        head = (en.get('head') or '').split('\n')
        for i_h, hline in enumerate(head):
            if hline.strip() == (en.get('title') or '').strip() and i_h + 1 < len(head) and re.search(r'[぀-ヿ一-鿿]', head[i_h + 1]):
                ja_sub = head[i_h + 1].strip(); break
        notes_v = []
        if c.get('expect_pref') and pref and c['expect_pref'] != pref:
            notes_v.append(f"Địa chỉ Google đặt ở tỉnh {pref} (dự kiến {c['expect_pref']}); lấy theo Google.")
        if c.get('expect_city') and city and c['expect_city'] != city:
            notes_v.append(f"Thành phố theo địa chỉ Google: {city} (dự kiến {c['expect_city']}).")
        sec = section_for(pref, city)
        if not sec:
            notes_v.append('Chưa có quy tắc chương cho tỉnh này — chỉ hiển thị theo collection.')
            sec = 'unassigned'
        counter[sec] = counter.get(sec, 0) + 1
        loc_id = f"{SECTION_PREFIX.get(sec, 'UNA')}-{counter[sec]:02d}"
        cid = d.get('cid'); url = f"https://www.google.com/maps?cid={cid}" if cid else None
        en_title = (en.get('title') or '').strip(); ja_title = (ja.get('title') or '').strip() or (ja_sub or '')
        name_en = en_title or name
        name_ja = ja_title if ja_title and ja_title != name_en and re.search(r'[぀-ヿ一-鿿]', ja_title) else None
        if name_ja and ja_sub and name_ja != ja_sub and len(ja_sub) > len(name_ja) and name_ja in ja_sub:
            name_ja = ja_sub  # EN page subtitle carries the fuller local name (e.g. 東大寺本坊 vs 本坊)
        if c.get('name_ja'):
            name_ja = c['name_ja']  # explicit override (user / curated), e.g. when Google's JA title is a bare sub-building name
        ok_identity = bool(p.get('status') == 'ok' and p.get('lat') is not None)
        if not ok_identity:
            missing.append({'missing_id': f"{SECTION_PREFIX.get(sec, 'UNA')}-MISSING-{counter[sec]:02d}", 'source_collection': coll_id, 'collection_name': coll_id,
                            'expected_section': sec, 'expected_region': pref or '', 'available_name': name, 'available_url': None,
                            'issue_type': 'Location inaccessible', 'access_status': 'Unknown', 'status': 'Needs User Input', 'verification_status': 'Unable to Verify',
                            'user_input_required': True, 'required_input': 'Link Google Maps / tên / địa chỉ', 'notes': p.get('error') or 'Không mở được mục đã lưu này từ list.'})
            report.append(f"MISSING  {coll_id}: {name} ({p.get('error')})")
        if ok_identity and (en or ja):
            vstatus, conf = 'Verified from Google Maps Collection', 'High'
        elif ok_identity:
            vstatus, conf = 'Partially Verified', 'Medium'; notes_v.append('Chưa đọc lại trang địa điểm; chỉ có tên / tọa độ.')
        else:
            vstatus, conf = 'Needs User Input', 'Unknown'
        if c.get('flag') and c.get('conf') == 'Low' and vstatus.startswith('Verified'):
            conf = 'Medium'
        if 'area' in (c.get('tags') or []):
            vstatus = 'Partially Verified' if vstatus.startswith('Verified') else vstatus
        if c.get('confirmed') and ok_identity:
            vstatus, conf = 'Verified from User Input', 'High'  # owner confirmed this is the intended place
            notes_v.insert(0, c['confirmed'])
        if notes_v and conf == 'High' and any('expected' in n for n in notes_v):
            conf = 'High'  # address-based reclassification is authoritative; keep High but record note
        loc = {
            'id': loc_id, 'collection_index': p['index'], 'name_en': name_en, 'name_ja': name_ja, 'name_saved': name,
            'section': sec, 'prefecture': pref, 'prefecture_ja': aja.get('pref_ja'), 'city': city, 'city_ja': aja.get('city_ja'),
            'ward': aen.get('ward'), 'ward_ja': aja.get('ward_ja'), 'district': aen.get('district'),
            'area': c.get('area') if c.get('area') and c['area'] != 'See detail' else (aen.get('ward') or aen.get('city')), 'area_ja': c.get('area_ja') or aja.get('ward_ja') or aja.get('city_ja'),
            'category': c.get('cat') or 'Other', 'category_raw': li.get('category_raw') or en.get('category'), 'category_ja': ja.get('category'),
            'google_maps_url': url, 'google_maps_url_captured': p.get('url'), 'cid': cid,
            'latitude': p.get('lat'), 'longitude': p.get('lng'),
            'address_en': aen.get('text'), 'address_ja': aja.get('text'), 'postal_code': aen.get('postal'),
            'rating': li.get('rating'), 'rating_count': li.get('rating_count'),
            'short_description': c.get('desc'), 'highlights': c.get('hl') or [], 'best_season': c.get('season'),
            'estimated_visit_duration': c.get('visit'), 'nearest_major_station': c.get('station'), 'nearest_transport_hub': c.get('hub'),
            'transportation_notes': c.get('transport'), 'user_notes': (li.get('user_notes') or '').strip() or None,
            'user_notes_en': NOTES_EN.get(coll_id, {}).get(name) if (li.get('user_notes') or '').strip() else None,
            'source_collection': coll_id, 'source_type': 'Merged' if c else 'Google Maps Collection',
            'verification_status': vstatus, 'confidence': conf, 'verification_notes': ' '.join(notes_v) or (c.get('flag') or None),
            'enrichment_confidence': c.get('conf'), 'enrichment_sources': 'mô tả, điểm nổi bật, mùa, thời gian tham quan, ga, cách di chuyển (nghiên cứu du lịch; không phải từ Google Maps)' if c else None,
            'autumn_peak': AUTUMN.get(coll_id, {}).get(name),
            'tags': c.get('tags') or [], 'featured': bool(c.get('featured')), 'notes': c.get('flag'),
            'captured_on': TODAY
        }
        if c.get('flag') and loc['verification_notes'] and c['flag'] not in loc['verification_notes']:
            loc['verification_notes'] += ' ' + c['flag']
        locations.append(loc)
        if en_title and en_title.lower() != name.lower():
            report.append(f"NAME     {coll_id}: saved '{name}' → Google EN title '{en_title}'")
        if not ja_title or not name_ja:
            report.append(f"NOJA     {coll_id}: {name} (ja title: '{ja_title}')")
        if notes_v:
            report.append(f"CHECK    {coll_id}: {name}: {' '.join(notes_v)}")

# ---- write data/locations.js
hdr = ("// =====================================================================\n"
       "// DATA LAYER — CANONICAL LOCATION DATASET (source of truth)\n"
       "// Generated by tools/build_locations.py on %s from the Google Maps saved\n"
       "// collections (identity, coordinates, address, rating, your notes) merged with\n"
       "// tools/curated_enrichment.py (description, highlights, season, visit time, stations).\n"
       "// To add a place by hand, append a record with the same fields (missing fields are fine).\n"
       "// To re-verify or update, edit the sources and re-run the build; ids are stable.\n"
       "// =====================================================================\n" % TODAY)
with open(os.path.join(ROOT, 'data', 'locations.js'), 'w', encoding='utf-8') as f:
    f.write(hdr + 'window.locationsData = ' + json.dumps(locations, ensure_ascii=False, indent=1) + ';\n')
mh = ("// =====================================================================\n"
      "// VALIDATION LAYER — Missing Location Registry\n"
      "// Items that could not be read or identified from the Google Maps collections.\n"
      "// Lifecycle: Detected → Needs User Input → User Supplied → Verification In Progress → Verified → Merged → Resolved\n"
      "// When an item is resolved: add its record to data/locations.js and set status: 'Resolved' here (keep the row for history).\n"
      "// =====================================================================\n")
with open(os.path.join(ROOT, 'data', 'missing.js'), 'w', encoding='utf-8') as f:
    f.write(mh + 'window.missingLocationsData = ' + json.dumps(missing, ensure_ascii=False, indent=1) + ';\n')

# ---- report
from collections import Counter
secs = Counter(l['section'] for l in locations); vs = Counter(l['verification_status'] for l in locations); cf = Counter(l['confidence'] for l in locations)
lines = [f"# Build report — {TODAY}", '', f"Locations: {len(locations)}   Missing registry: {len(missing)}", '',
         'Per section: ' + ', '.join(f"{k}={v}" for k, v in sorted(secs.items())), 'Verification: ' + ', '.join(f"{k}={v}" for k, v in vs.items()),
         'Confidence: ' + ', '.join(f"{k}={v}" for k, v in cf.items()), '', '## Notes'] + [f"- {r}" for r in report]
open(os.path.join(ROOT, 'docs', 'build_report.md'), 'w', encoding='utf-8').write('\n'.join(lines) + '\n')
print('\n'.join(lines))
