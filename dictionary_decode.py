"""Decode the selected original MPEG files with the QA-only libsndfile runtime.

Install the QA decoder if absent:
python -m pip install --no-deps --target dictionary-cache/decoder-soundfile soundfile
WebM files are identified separately and verified in browser QA.
"""
import concurrent.futures
import json
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT / "dictionary-cache/decoder-soundfile"))
import soundfile
import numpy


def decode(item):
    result = {"fileId": item["fileId"], "sha256": item["sha256"], "mime": item["audioMime"]}
    if item["audioMime"] == "audio/webm":
        result["status"] = "browser-verification-required"
        return result
    try:
        data, sample_rate = soundfile.read(str(ROOT / item["audioFile"]), dtype="float32", always_2d=True)
        if not len(data) or not numpy.isfinite(data).all():
            raise ValueError("No finite decoded audio samples")
        peak = float(numpy.max(numpy.abs(data)))
        if peak <= 0:
            raise ValueError("Recording decodes to complete silence")
        result.update({"status": "passed", "frames": len(data), "sampleRate": sample_rate,
                       "channels": data.shape[1], "duration": len(data) / sample_rate, "peak": peak})
    except Exception as error:
        result.update({"status": "failed", "error": str(error)})
    return result


def main():
    manifest = json.loads((ROOT / "dictionary-manifest.json").read_text(encoding="utf-8"))
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
        results = list(pool.map(decode, manifest["recordings"]))
    failures = [item for item in results if item["status"] == "failed"]
    report = {"date": "2026-10-06", "decoder": "libsndfile " + soundfile.__libsndfile_version__,
              "mpegDecodedCount": sum(item["status"] == "passed" for item in results),
              "webmBrowserCheckCount": sum(item["status"] == "browser-verification-required" for item in results),
              "failedCount": len(failures), "recordings": results}
    (ROOT / "dictionary-decoder.json").write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({key: value for key, value in report.items() if key != "recordings"}, ensure_ascii=False, indent=2))
    for item in failures:
        print(json.dumps(item, ensure_ascii=False))
    if failures:
        raise SystemExit(1)


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    main()
