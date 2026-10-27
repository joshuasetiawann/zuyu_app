"""Verify imported exact strings and recordings against the saved official replies."""
import hashlib
import json
from pathlib import Path
import sys
from urllib.parse import parse_qs, urlparse

ROOT = Path(__file__).resolve().parent


def main():
    course = json.loads((ROOT / "dictionary-course.json").read_text(encoding="utf-8"))
    manifest = json.loads((ROOT / "dictionary-manifest.json").read_text(encoding="utf-8"))
    catalog = {item["id"]: item for item in json.loads((ROOT / "dictionary-cache/curriculum-words.json").read_text(encoding="utf-8"))}
    words = course["words"]
    assert len(words) == len({item["id"] for item in words}) == manifest["wordCount"]
    verified_assets = set()
    examples = 0
    for word in words:
        entry = catalog[word["dictionaryId"]]
        response_path = ROOT / "dictionary-cache/details" / (word["dictionaryId"] + ".json")
        official = json.loads(response_path.read_text(encoding="utf-8"))["data"]["word"]
        assert entry["dialect"] == course["metadata"]["dialect"] == "秀姑巒阿美語"
        assert entry["tribeId"] == course["metadata"]["tribeId"]
        assert word["text"] == entry["name"] == official["name"]
        definitions = {item["id"]: item for item in official["explanationItems"]}
        assert word["meaning"] == definitions[word["meaningId"]]["chineseExplanation"]
        for definition in word["definitions"]:
            assert definition["meaning"] == definitions[definition["id"]]["chineseExplanation"]
            assert definition["categories"] == definitions[definition["id"]]["category"]
        assert any(item["id"] == word["recordingId"] and item["fileId"] == word["fileId"] for item in entry["audioItems"])
        source = urlparse(word["source"])
        query = parse_qs(source.query)
        assert source.hostname == "e-dictionary.ilrdf.org.tw"
        assert query["tribeId"] == [entry["tribeId"]] and query["keyword"] == [word["text"]]
        for example in word["examples"]:
            assert example["meaningId"] == word["meaningId"], "Example must illustrate the selected dictionary sense"
            definition = definitions[example["meaningId"]]
            sentence = next(item for item in definition["sentenceItems"] if item["id"] == example["sentenceId"])
            assert example["text"] == sentence["originalSentence"]
            assert example["meaning"] == sentence["chineseSentence"]
            assert any(item["id"] == example["recordingId"] and item["fileId"] == example["fileId"] for item in sentence["audioItems"])
            assert example["source"] == word["source"]
            examples += 1
        for item in [word, *word["examples"]]:
            metadata_path = ROOT / "dictionary-cache/audio" / (item["fileId"] + ".json")
            metadata = json.loads(metadata_path.read_text(encoding="utf-8"))
            content = (ROOT / item["audioFile"]).read_bytes()
            assert hashlib.sha256(content).hexdigest() == metadata["sha256"] == item["sha256"]
            assert len(content) == metadata["bytes"] and len(content) >= 256
            assert any(content), "A zero-filled official storage file is not a playable recording"
            assert item["audioUrl"] == metadata["audioUrl"] and item["audioMime"] == metadata["audioMime"]
            assert urlparse(item["audioUrl"]).hostname == "sys-dictionary.ilrdf.org.tw"
            verified_assets.add(item["fileId"])
    assert examples == manifest["exampleCount"]
    assert len(verified_assets) == manifest["audioCount"]
    result = {"status": "passed", "date": "2026-10-06", "dialect": course["metadata"]["dialect"],
              "exactHeadwords": len(words), "exactSelectedDefinitions": len(words),
              "exactDefinitionItems": sum(len(word["definitions"]) for word in words),
              "exactRecordedExamples": examples, "originalRecordingsSha256Verified": len(verified_assets)}
    (ROOT / "dictionary-audit.json").write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(result, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    main()
