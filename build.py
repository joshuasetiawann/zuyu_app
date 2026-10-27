"""Build the illustrated adventure app and its portable offline HTML."""
from pathlib import Path
import base64
import json
import mimetypes

ROOT = Path(__file__).resolve().parent


def encode(value):
    return json.dumps(value, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')


def main():
    # Keep the established curriculum IDs/order so real Siwkolan progress migrates.
    previous = json.loads((ROOT / 'course.json').read_text(encoding='utf-8'))
    imported = json.loads((ROOT / 'dictionary-course.json').read_text(encoding='utf-8'))
    data = {**imported['metadata'], **imported, 'units': previous['units']}
    data.update(wordCount=len(data['words']), exampleCount=sum(len(w['examples']) for w in data['words']))
    assert data['courseId'] == 'amis-siwkolan-dictionary-v1'
    assert len(data['words']) == 502 and len(data['units']) == 142
    for w in data['words']:
        for item in [w, *w['examples']]:
            assert (ROOT / item['audioFile']).is_file()
            item['audio'] = item['audioFile']
    (ROOT / 'course-data.js').write_text('window.ZUYU_COURSE=' + encode(data) + ';\n', encoding='utf-8')
    head = '''<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#fff7e8"><meta name="description" content="和 Aru 一起冒險：秀姑巒阿美語原音、詞彙配對、例句拼圖、聽力與關卡挑戰。">
<title>ZUYU｜讓每個詞，成為一場冒險</title><link rel="icon" href="assets/shell.webp" type="image/webp">'''
    body = '''</head><body><a class="skip-link" href="#main-content">跳至主要內容</a>
<div id="storage-warning" class="storage-notice" role="alert" hidden></div>
<div id="app"><p class="loading-state" role="status">🦌 Aru 正在準備冒險…</p></div>
<dialog id="dialog" aria-labelledby="dialog-title"></dialog><div id="toast" class="toast" role="status" aria-live="polite"></div>
<noscript>請啟用 JavaScript 使用互動課程。原音與學習內容均可離線使用。</noscript>'''
    scripts = ['engine.js', 'games.js', 'app.js']
    index = head + '<link rel="stylesheet" href="styles.css?v=20261019-2">' + body
    index += ''.join(f'<script defer src="{f}"></script>' for f in ['course-data.js', *scripts]) + '</body></html>'
    (ROOT / 'index.html').write_text(index, encoding='utf-8')
    if not all((ROOT / f).is_file() for f in scripts):
        print('Lightweight web data and entry point ready; waiting for application modules.')
        return
    assets = {f.stem: 'data:image/webp;base64,' + base64.b64encode(f.read_bytes()).decode('ascii') for f in (ROOT / 'assets').glob('*.webp')}
    css = (ROOT / 'styles.css').read_text(encoding='utf-8')
    for key, value in assets.items():
        css = css.replace('assets/' + key + '.webp', value)
    for w in data['words']:
        for item in [w, *w['examples']]:
            content = (ROOT / item['audioFile']).read_bytes()
            item['audio'] = 'data:' + item['audioMime'] + ';base64,' + base64.b64encode(content).decode('ascii')
    standalone = head.replace('assets/shell.webp', assets['shell']) + '<style>' + css + '</style>' + body
    standalone += '<script>window.ZUYU_COURSE=' + encode(data) + ';window.ZUYU_ASSETS=' + encode(assets) + ';</script>'
    standalone += ''.join('<script>' + (ROOT / f).read_text(encoding='utf-8').replace('</script', '<\\/script') + '</script>' for f in scripts)
    standalone += '</body></html>'
    (ROOT / 'zuyu_learning_app.html').write_text(standalone, encoding='utf-8')
    print(f'Built adventure app: {len(data["words"])} words / {data["exampleCount"]} examples / {len(data["units"])} units; index.html + portable HTML.')


if __name__ == '__main__':
    main()
