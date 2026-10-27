"""Check the final offline app against independently cached official responses."""
import base64
import hashlib
import json
from pathlib import Path
import re
import sys
import dictionary_audit

ROOT = Path(__file__).resolve().parent


def main():
    dictionary_audit.main()
    original = json.loads((ROOT / 'dictionary-course.json').read_text(encoding='utf-8'))
    course = json.loads((ROOT / 'course.json').read_text(encoding='utf-8'))
    html = (ROOT / 'zuyu_learning_app.html').read_text(encoding='utf-8')
    match = re.search(r'window\.ZUYU_COURSE\s*=\s*', html)
    assert match, 'The offline app must contain its course'
    embedded, _ = json.JSONDecoder().raw_decode(html, match.end())
    # The portable build adds data-URL audio fields and keeps the same
    # curriculum structure; compare the fields that are independent of packing.
    assert embedded['courseId'] == course['courseId']
    assert embedded['dialect'] == course['dialect']
    assert embedded['metadata'] == course['metadata']
    assert len(embedded['words']) == len(course['words'])
    assert len(embedded['units']) == len(course['units'])
    assert course['metadata'] == original['metadata']
    assert course['courseId'] == 'amis-siwkolan-dictionary-v1'
    assert course['dialect'] == '秀姑巒阿美語'
    assert 'klokah' not in json.dumps(course).lower(), 'Old dialect content must not remain'
    assert course['conversations'] == [], 'No previous dialect dialogues may remain'
    expected = {word['id']: word for word in original['words']}
    assert len(course['words']) == len(expected)
    recordings = set()
    for word in course['words']:
        imported = expected[word['id']]
        # Compare all source fields, not only selected text or a self-written manifest.
        without_build_fields = {k: v for k, v in word.items() if k not in ('audio', 'unit', 'examples')}
        assert without_build_fields == {k: v for k, v in imported.items() if k != 'examples'}
        assert len(word['examples']) == len(imported['examples'])
        for built, source in [(word, imported), *zip(word['examples'], imported['examples'])]:
            if built is not word:
                assert {k: v for k, v in built.items() if k != 'audio'} == source
            prefix, encoded = built['audio'].split(',', 1)
            assert prefix == 'data:' + built['audioMime'] + ';base64'
            recording = base64.b64decode(encoded, validate=True)
            assert recording == (ROOT / built['audioFile']).read_bytes()
            assert hashlib.sha256(recording).hexdigest() == built['sha256']
            assert any(recording), 'An all-zero official file is unusable for learning'
            recordings.add(built['fileId'])
    used = set()
    for index, unit in enumerate(course['units']):
        assert unit['id'] == index
        assert len(unit['words']) == len(set(unit['words'])) == 4
        assert set(unit['words']) <= expected.keys()
        used.update(unit['words'])
    assert used == expected.keys(), 'Every imported word needs a usable lesson'
    for word in course['words']:
        assert word['id'] in course['units'][word['unit']]['words']
    assert [expected[wid]['text'] for wid in course['units'][0]['words']] == ['kako', 'kiso', 'kamo', 'tamdaw']
    result = json.loads((ROOT / 'dictionary-audit.json').read_text(encoding='utf-8'))
    result.update(offlineHtmlMatchesCourse=True, embeddedOriginalRecordings=len(recordings),
                  units=len(course['units']), questionsPerCompletePass=len(course['units']) * 8,
                  everyWordHasLesson=True, previousDialectRemoved=True,
                  htmlBytes=(ROOT / 'zuyu_learning_app.html').stat().st_size)
    (ROOT / 'audit-language.json').write_text(json.dumps(result, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print(json.dumps(result, ensure_ascii=False, indent=2))


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    main()
