<div align="center">

# 🦌 Siwkolan Amis Learning

**Learn vocabulary through listening, practice, and a small adventure.**

![JavaScript](https://img.shields.io/badge/JavaScript-C99500?style=flat&logo=javascript&logoColor=white)
![Python 3](https://img.shields.io/badge/Python-3-3776AB?style=flat&logo=python&logoColor=white)
![Learning Audio](https://img.shields.io/badge/Learning-Audio-B96B20?style=flat)
![Mode Offline](https://img.shields.io/badge/Mode-Offline-238636?style=flat)

</div>

---

An offline learning app for **秀姑巒阿美語 (Siwkolan Amis)**, with a Traditional Chinese interface. Follow an adventure map, listen to dictionary recordings, complete short lessons, and return to words that need more practice.

![Siwkolan Amis learning app welcome screen](docs/screenshots/overview.png)

*Public welcome screen captured on December 6, 2026.*

## The learning experience

- Vocabulary introductions with original word and example-sentence recordings.
- Listening, meaning selection, spelling, sentence ordering, and matching exercises.
- A lesson map with unlocks, XP, streaks, daily goals, and achievements.
- Scheduled review, a searchable word collection, and self-recording for listening practice.
- Aru the deer, accessories, rewards, and a two-player challenge on one device.
- Local progress plus JSON backup export and import.

The checked-in course audit records **502 words, 999 definitions, 454 example sentences, 956 recordings, and 142 units**. See [audit-language.json](audit-language.json) for the recorded dataset totals and [AUDIT.md](AUDIT.md) for prior checks.

## Run locally

Requires **Python 3** and a modern browser such as Chrome or Edge.

```bash
python -X utf8 build.py
python -m http.server 8765 --bind 127.0.0.1
```

Open **http://127.0.0.1:8765/zuyu_learning_app.html**.

The build produces a self-contained HTML file with course data, images, and recordings. You can also open that generated file directly for offline learning. Serving it on localhost is preferable for microphone support. Dictionary links still require internet access.

Choose a nickname and daily goal, then start the first unit. A unit has eight questions; six correct answers unlock the next unit. Review and profile pages provide revision, settings, and backups.

## Progress and privacy

Progress lives in the browser, without an account or cloud synchronization. Microphone recordings are temporary, local playback aids; they are not uploaded or automatically scored. Export a backup before clearing browser storage or moving to another device or origin (`file://` and localhost keep separate storage).

Siwkolan progress uses `zuyu.adventure.siwkolan.v4`. Older Nanshi progress is kept separately and is not counted toward this course.

## Source material and attribution

Vocabulary and recordings come from the [ILRDF Indigenous Language Online Dictionary](https://e-dictionary.ilrdf.org.tw/singleSearch?tribeId=e68273b9-1f2b-4c42-8d95-f52189ab24b7&tribeName=%E9%98%BF%E7%BE%8E%E8%AA%9E). The course is a selected vocabulary curriculum, not the complete dictionary or a complete Amis grammar course.

Dictionary wording, meanings, source links, recording identifiers, and media hashes are retained. Entries with unusable word recordings are listed in [dictionary-exclusions.json](dictionary-exclusions.json); the app does not substitute synthetic pronunciation or recordings from another dialect.

The language material and recordings belong to the ILRDF and the sources credited by the dictionary. This project describes its use as personal, noncommercial study; it does not claim that the material is Creative Commons or freely redistributable. Read the dictionary's [copyright notice](https://e-dictionary.ilrdf.org.tw/about?id=6c987092-47c7-ef11-bd58-00155db40116).

## Development

| File | Purpose |
| --- | --- |
| `build.py` | Generate the course and standalone HTML |
| `engine.js` | Learning and progression logic |
| `app.js`, `games.js`, `styles.css` | Interface and activities |
| `dictionary_import.py` | Import dictionary responses and recordings |
| `dictionary_audit.py` | Check source identifiers, text, and media hashes |

```bash
python -X utf8 build.py
python -X utf8 audit-language.py
node test-engine.cjs
python audit-built.py
```

The engine check requires Node.js. Importing sources requires internet access; builds use the checked-in cache. The [Indonesian guide](README.id.md) preserves additional course and migration notes.
