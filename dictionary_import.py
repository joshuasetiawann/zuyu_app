"""Reproduce the Siwkolan Amis course from the public ILRDF dictionary.

No translation, spelling substitution, synthetic voice, or Klokah asset is used.
The API routes and parameters are those used by the dictionary's public site.
Every selected entry has an official headword recording. Chinese definitions and
examples retain the dictionary strings, including its original punctuation.
"""
from __future__ import annotations

import concurrent.futures
import hashlib
import json
from pathlib import Path
import sys
import time
import urllib.parse
import urllib.request

ROOT = Path(__file__).resolve().parent
CACHE = ROOT / "dictionary-cache"
AUDIO = ROOT / "audio-siwkolan"
SITE = "https://e-dictionary.ilrdf.org.tw"
TRIBE = "e68273b9-1f2b-4c42-8d95-f52189ab24b7"
DIALECT = "f99fc697-c951-4087-9428-7c0f00ab9b41"
# Official beginner curriculum sources; this is an OR filter on the site.
SOURCES = ["37c4dcfa-2682-484d-9573-7760385130bc",  # 學習詞表
           "8c4259d2-7ab0-4027-9f0b-a6b28ec7e2c0",  # 九階教材
           "7da791ad-69cf-414f-9166-0cc85760b756"]  # 生活會話篇


def write_json(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def fetch(url, payload=None):
    body = None if payload is None else json.dumps(payload).encode("utf-8")
    headers = {"User-Agent": "Zuyu educational source verification", "Accept": "application/json,*/*"}
    if body is not None:
        headers["Content-Type"] = "application/json"
    error = None
    for attempt in range(4):
        try:
            request = urllib.request.Request(url, body, headers)
            with urllib.request.urlopen(request, timeout=45) as response:
                return response.read(), dict(response.headers), response.geturl()
        except Exception as exc:
            error = exc
            if attempt < 3:
                time.sleep(0.7 * (attempt + 1))
    raise RuntimeError(f"Cannot retrieve {url}: {error}")


def api(endpoint, payload, cache_name):
    path = CACHE / cache_name
    if path.exists():
        result = json.loads(path.read_text(encoding="utf-8"))
    else:
        body, _, _ = fetch(SITE + "/api/app/dictionary/" + endpoint, payload)
        result = json.loads(body)
        if result.get("status") != "success":
            raise ValueError(f"{endpoint}: {result.get('message')}")
        write_json(path, result)
    if result.get("status") != "success":
        raise ValueError(f"Cached {endpoint}: {result.get('message')}")
    return result["data"]


def catalog_page(query):
    letter, page = query
    payload = {
        "page": page, "tribeDialectId": TRIBE, "pageSize": 500,
        "keyword": letter,
        "advanceSearch": {
            "dialectId": [DIALECT], "startSymbolId": None, "endSymbolId": None,
            "categoryId": None, "searchRestrict": None, "partOfSpeechId": None,
            "sources": SOURCES,
        },
    }
    return api("search-fuzzy", payload, f"curriculum-{letter}-{page}.json")


def catalog():
    words = {}
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
        first = list(pool.map(catalog_page, [(letter, 1) for letter in "aeiou"]))
        for letter, page in zip("aeiou", first):
            words.update((word["id"], word) for word in page["wordItems"])
            print(f"{letter}: {page['itemTotalCount']} source entries", flush=True)
        remainder = [(letter, number) for letter, page in zip("aeiou", first)
                     for number in range(2, page["pageTotalCount"] + 1)]
        for page in pool.map(catalog_page, remainder):
            words.update((word["id"], word) for word in page["wordItems"])
    # Amis syllables contain a vowel. Enumerating all five vowels avoids a wildcard
    # or an undocumented all-records route, while including the dictionary's u.
    values = list(words.values())
    assert all(word["dialect"] == "秀姑巒阿美語" and word["tribeId"] == TRIBE for word in values)
    write_json(CACHE / "curriculum-words.json", values)
    return values


def detail(entry):
    return entry, api("get-detail", {"dictionaryId": entry["id"]}, f"details/{entry['id']}.json")


def entry_url(name):
    return SITE + "/singleSearch?" + urllib.parse.urlencode({
        "tribeId": TRIBE, "tribeName": "阿美語", "keyword": name,
    })


def audio_format(content, declared):
    """Keep original bytes, but label the container actually contained in them."""
    if content.startswith(b"\x1a\x45\xdf\xa3") and b"webm" in content[:256]:
        return "audio/webm", ".webm"
    if content.startswith(b"RIFF") and content[8:12] == b"WAVE":
        return "audio/wav", ".wav"
    mime = "audio/mpeg" if declared == "audio/mp3" else declared
    extension = ".wav" if "wav" in mime else ".m4a" if "mp4" in mime or "m4a" in mime else ".mp3"
    return mime, extension


def get_audio(asset):
    file_id = asset["fileId"]
    meta_path = CACHE / "audio" / f"{file_id}.json"
    if meta_path.exists():
        metadata = json.loads(meta_path.read_text(encoding="utf-8"))
        file_path = ROOT / metadata["audioFile"]
        if file_path.exists() and hashlib.sha256(file_path.read_bytes()).hexdigest() == metadata["sha256"]:
            content = file_path.read_bytes()
            declared = metadata.get("serverMime", metadata["audioMime"])
            mime, extension = audio_format(content, declared)
            metadata["serverMime"] = declared
            metadata["audioMime"] = mime
            corrected = AUDIO / (file_id + extension)
            if corrected != file_path:
                corrected.write_bytes(content)
                metadata["audioFile"] = corrected.relative_to(ROOT).as_posix()
            write_json(meta_path, metadata)
            return file_id, metadata
    file_api = SITE + "/api/app/file/download-file/" + file_id
    response, _, _ = fetch(file_api)
    url = response.decode("utf-8").strip()
    if not url.startswith("https://sys-dictionary.ilrdf.org.tw/"):
        raise ValueError(f"Unexpected audio URL for {file_id}: {url[:200]}")
    content, headers, final_url = fetch(url)
    mime = headers.get("Content-Type", "").split(";")[0]
    if mime not in ("audio/mpeg", "audio/mp3", "audio/wav", "audio/x-wav", "audio/mp4", "audio/x-m4a"):
        raise ValueError(f"Non-audio response for {file_id}: {mime}")
    if len(content) < 256:
        raise ValueError(f"Suspiciously short recording for {file_id}")
    actual_mime, extension = audio_format(content, mime)
    local = AUDIO / (file_id + extension)
    local.write_bytes(content)
    metadata = {
        "fileId": file_id, "fileApi": file_api, "audioUrl": final_url,
        "serverMime": mime, "audioMime": actual_mime,
        "audioFile": local.relative_to(ROOT).as_posix(),
        "sha256": hashlib.sha256(content).hexdigest(), "bytes": len(content),
    }
    write_json(meta_path, metadata)
    return file_id, metadata


def main():
    CACHE.mkdir(exist_ok=True)
    AUDIO.mkdir(exist_ok=True)
    entries = [entry for entry in catalog() if entry["audioItems"]]
    print(f"Fetching details for {len(entries)} officially recorded words", flush=True)
    rows = []
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
        for number, (entry, response) in enumerate(pool.map(detail, entries), 1):
            word = response["word"]
            if word["name"] != entry["name"] or word["id"] != entry["id"]:
                raise ValueError("Search/detail headword discrepancy: " + entry["id"])
            definitions = [explanation for explanation in word["explanationItems"] if explanation["chineseExplanation"]]
            if not definitions:
                raise ValueError("No Chinese definition: " + entry["id"])
            selected = definitions[0]
            examples = [sentence for sentence in selected["sentenceItems"]
                        if sentence["originalSentence"] and sentence["chineseSentence"] and sentence["audioItems"]]
            # The shortest recorded dictionary sentence is suitable for first practice.
            examples.sort(key=lambda sentence: (len(sentence["originalSentence"]), sentence["id"]))
            source = entry_url(entry["name"])
            row = {
                "id": "dict-" + entry["id"], "dictionaryId": entry["id"],
                "text": entry["name"], "meaning": selected["chineseExplanation"],
                "meaningId": selected["id"], "source": source,
                "category": selected["category"][0] if selected["category"] else "其他",
                "categories": list(dict.fromkeys(category for definition in definitions for category in definition["category"])),
                "frequency": word.get("frequency", 0), "dictionarySources": word.get("sources", []),
                "definitions": [{"id": explanation["id"], "meaning": explanation["chineseExplanation"],
                                 "categories": explanation["category"]} for explanation in definitions],
                "examples": [], "recording": entry["audioItems"][0],
            }
            if examples:
                sentence = examples[0]
                definition = next(explanation for explanation in definitions if sentence in explanation["sentenceItems"])
                row["examples"] = [{
                    "id": "sentence-" + sentence["id"], "sentenceId": sentence["id"],
                    "meaningId": definition["id"], "text": sentence["originalSentence"],
                    "meaning": sentence["chineseSentence"], "source": source,
                    "recording": sentence["audioItems"][0],
                }]
            rows.append(row)
            if number % 50 == 0 or number == len(entries):
                print(f"Details: {number}/{len(entries)}", flush=True)
    assets = {row["recording"]["fileId"]: row["recording"] for row in rows}
    for row in rows:
        for example in row["examples"]:
            assets[example["recording"]["fileId"]] = example["recording"]
    print(f"Downloading {len(assets)} distinct original word/sentence recordings", flush=True)
    recordings = {}
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
        for number, (file_id, metadata) in enumerate(pool.map(get_audio, assets.values()), 1):
            recordings[file_id] = metadata
            if number % 50 == 0 or number == len(assets):
                print(f"Audio: {number}/{len(assets)}", flush=True)
    # Some official storage files are zero-filled although the API lists them as
    # MP3 recordings. A matching SHA-256 alone does not make a recording playable.
    # Never teach an audio exercise using such a file or substitute another voice.
    invalid = {file_id for file_id, metadata in recordings.items()
               if not any((ROOT / metadata["audioFile"]).read_bytes())}
    rejected_words = [row for row in rows if row["recording"]["fileId"] in invalid]
    rows = [row for row in rows if row["recording"]["fileId"] not in invalid]
    for row in rows:
        row["examples"] = [example for example in row["examples"] if example["recording"]["fileId"] not in invalid]
    used = {item["recording"]["fileId"] for row in rows for item in [row, *row["examples"]]}
    recordings = {file_id: metadata for file_id, metadata in recordings.items() if file_id in used}
    print(f"Excluded {len(rejected_words)} words with zero-filled original recordings", flush=True)
    for row in rows:
        for item in [row, *row["examples"]]:
            recording = item.pop("recording")
            item["recordingId"] = recording["id"]
            item["fileId"] = recording["fileId"]
            metadata = recordings[item["fileId"]]
            item.update({key: metadata[key] for key in ("audioFile", "audioMime", "audioUrl", "sha256")})
    # Sort by the dictionary's semantic category and frequency, preserving exact words.
    rows.sort(key=lambda row: (row["category"], -row["frequency"], row["text"]))
    output = {
        "metadata": {
            "courseId": "amis-siwkolan-dictionary-v1", "dialect": "秀姑巒阿美語",
            "tribeId": TRIBE, "dialectId": DIALECT,
            "sourceName": "原住民族語言線上辭典", "sourceUrl": SITE + "/singleSearch?" + urllib.parse.urlencode({"tribeId": TRIBE, "tribeName": "阿美語"}),
            "retrievedDate": "2026-10-06", "licenseUrl": SITE + "/about?id=6c987092-47c7-ef11-bd58-00155db40116", "sourceFilters": SOURCES,
            "selection": "學習詞表、九階教材、生活會話篇中附官方詞項錄音的秀姑巒阿美語詞項",
            "excludedUnavailableWordCount": len(rejected_words),
        },
        "words": rows,
    }
    manifest = {
        "metadata": output["metadata"], "wordCount": len(rows),
        "exampleCount": sum(len(row["examples"]) for row in rows),
        "audioCount": len(recordings), "audioBytes": sum(item["bytes"] for item in recordings.values()),
        "recordings": sorted(recordings.values(), key=lambda item: item["fileId"]),
        "entries": [{"id": row["id"], "dictionaryId": row["dictionaryId"], "meaningId": row["meaningId"],
                     "text": row["text"], "meaning": row["meaning"], "recordingId": row["recordingId"],
                     "fileId": row["fileId"], "sha256": row["sha256"],
                     "examples": [{key: example[key] for key in ("sentenceId", "meaningId", "text", "meaning", "recordingId", "fileId", "sha256")} for example in row["examples"]]}
                    for row in rows],
    }
    write_json(ROOT / "dictionary-course.json", output)
    write_json(ROOT / "dictionary-manifest.json", manifest)
    print(f"Complete: {manifest['wordCount']} words, {manifest['exampleCount']} exact recorded examples, "
          f"{manifest['audioCount']} audio files, {manifest['audioBytes'] / 1_000_000:.1f} MB", flush=True)


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    main()
