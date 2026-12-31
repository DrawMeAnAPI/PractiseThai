"""Build content/words.json and reports/m1-words.md.

Reads the lesson CSVs and the dictionary (both read-only), and applies
scripts/word_decisions.txt. Hand corrections go in content/overrides.json:
they are applied last, so running this again never loses them.
"""
import csv, json, os, re, sqlite3, sys, unicodedata
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
NOTES = Path(os.environ.get("THAI_NOTES", Path.home() / "Documents/Thai Language"))
DICT = Path(os.environ.get("THAI_DICT", Path.home() / "Dev/Thai-Paiboon-English-Dictionnary"))
# Classifier proposed for nouns the dictionary doesn't have.
GROUP_CLASSIFIER = {"fruit": "ลูก", "job": "คน", "room": "ห้อง"}

nfc = lambda t: unicodedata.normalize("NFC", t.strip())
squash = lambda p: re.sub("[- ]", "", p)


def toneless(p):
    d = unicodedata.normalize("NFD", p)
    return nfc("".join(c for c in d if c not in "\u0300\u0301\u0302\u030c"))


def difference(notes, ours):
    a, b = squash(notes), squash(ours)
    if toneless(a) == toneless(b):
        return "tone"
    short = lambda p: re.sub(r"(.)\1+", r"\1", toneless(p))
    return "vowel length" if short(a) == short(b) else "spelling"


class Dictionary:
    def __init__(self):
        self.db = sqlite3.connect(f"file:{DICT}/build/dictionary.sqlite?mode=ro", uri=True)

    def senses(self, thai):
        return self.db.execute(
            """SELECT s.id, r.paiboon, s.pos, s.spoken FROM word w JOIN reading r ON r.word_id = w.id
               JOIN sense s ON s.reading_id = r.id WHERE w.thai = ? ORDER BY r.id, s.position""", (thai,)).fetchall()

    def classifiers(self, sense):
        return [r[0] for r in self.db.execute(
            """SELECT w.thai FROM classifier c JOIN reading r ON r.id = c.reading_id JOIN word w ON w.id = r.word_id
               WHERE c.sense_id = ? ORDER BY c.rank""", (sense,))]


def wiktionary():
    """Paiboon per word. Wiktionary uses Paiboon+, which doubles long ia, ʉa, ua. We don't."""
    out = defaultdict(set)
    with open(DICT / "data/kaikki.org-dictionary-Thai.jsonl", encoding="utf-8") as f:
        for line in f:
            e = json.loads(line)
            for s in e.get("sounds", []):
                if "Paiboon" in s.get("raw_tags", []) and s.get("roman"):
                    d = unicodedata.normalize("NFD", s["roman"])
                    out[nfc(e["word"])].add(nfc(re.sub("(i|ʉ|u)([\u0300\u0301\u0302\u030c]?)\\1a", r"\1\2a", d)))
    return out


def read_notes():
    entries, phrases = {}, 0
    for level in "123":
        with open(NOTES / f"thai_level{level}.csv", encoding="utf-8-sig") as f:
            for r in csv.DictReader(f):
                # Level 2 phrases are full sentences: they are handled with the sentences.
                if r["Type"] == "Phrase" and level == "2":
                    phrases += 1
                elif r["Type"] in ("Word", "Phrase"):
                    entries.setdefault(nfc(r["Thai"]), []).append((f"{level}.{r['Lesson']}", nfc(r["Paiboon"])))
    return entries, phrases


def read_decisions():
    words, skipped, confusable, section = [], [], [], None
    for n, line in enumerate((ROOT / "scripts/word_decisions.txt").read_text(encoding="utf-8").splitlines(), 1):
        line = nfc(line)
        if line.startswith("## "):
            section = line[3:]
        elif not line or line.startswith("#"):
            continue
        elif line.startswith("= "):
            confusable.append([x.strip() for x in line[2:].split(",")])
        elif line.startswith("- "):
            thai, parts, reason = [x.strip() for x in line[2:].split(" | ")]
            skipped.append({"thai": thai, "parts": [p.strip() for p in parts.split(",")], "reason": reason})
        else:
            cols = [x.strip() for x in line.split(" | ")]
            if len(cols) not in (4, 5):
                sys.exit(f"line {n}: expected 4 or 5 columns: {line}")
            opts = dict(o.split("=", 1) for o in cols[4].split(";")) if len(cols) == 5 else {}
            words.append({"thai": cols[0], "pos": cols[1], "english": cols[2], "group": cols[3],
                          "lesson": opts.pop("lesson", section), **{"opt": opts}})
    return words, skipped, confusable


def slug(english):
    s = re.sub(r"\(.*?\)", "", english).split(",")[0]
    s = re.sub(r"^to (?=\w)", "", s.strip().lower())
    return re.sub("[^a-z0-9]+", "-", s.replace("'", "")).strip("-")


def main():
    dic, wik = Dictionary(), wiktionary()
    notes, phrases = read_notes()
    decisions, skipped, confusable = read_decisions()
    errors, words, info = [], [], {}

    for d in decisions:
        thai, opt = d["thai"], d["opt"]
        wid = opt.get("id") or slug(d["english"])
        if wid in info:
            errors.append(f"duplicate id {wid}: {thai}")
        spoken, classifiers, origin = None, [], "dictionary"
        if "parts" in opt:
            origin, syllables = "parts", []
            for part in opt["parts"].split("+"):
                found = dic.senses(part)
                if not found:
                    errors.append(f"{thai}: part {part} not in dictionary")
                else:
                    syllables.append(found[0][1])
            paiboon = "-".join(syllables)
        elif "pb" in opt:
            origin, paiboon = "proposed", opt["pb"]
        else:
            found = [s for s in dic.senses(opt.get("look", thai)) if s[2] == d["pos"]]
            pick = int(opt.get("sense", 1)) - 1
            if len(found) <= pick:
                errors.append(f"{thai}: no {d['pos']} in dictionary")
                continue
            sense, paiboon, _, spoken = found[pick]
            classifiers = dic.classifiers(sense)
        paiboon = nfc(paiboon)
        if origin != "dictionary" and dic.senses(thai) and "review" not in opt:
            errors.append(f"{thai} is in the dictionary, no need for parts/pb")
        if origin != "dictionary" and d["pos"] == "noun" and d["group"] in GROUP_CLASSIFIER:
            classifiers = [GROUP_CLASSIFIER[d["group"]]]
        if "clf" in opt:
            classifiers = [opt["clf"]]
        level, lesson = map(int, d["lesson"].split("."))
        w = {"id": wid, "level": level, "lesson": lesson, "order": len(words) + 1, "thai": thai, "paiboon": paiboon,
             "spoken": spoken, "english": d["english"], "pos": opt.get("as", d["pos"]), "group": d["group"],
             "classifiers": classifiers, "confusableWith": [],
             "status": "approved" if origin == "dictionary" and "review" not in opt else "needsReview"}
        if "speaker" in opt:
            w["speaker"] = opt["speaker"]
        if "pair" in opt:
            w["pair"] = opt["pair"]
        words.append(w)
        info[wid] = {"origin": origin, "opt": opt, "wiktionary": wik.get(thai, set())}

    # Words with the same Thai or the same English can never be told apart.
    by_id = {w["id"]: w for w in words}
    links = defaultdict(set)
    for group in confusable:
        for a in group:
            if a not in by_id:
                errors.append(f"confusable: unknown id {a}")
            links[a] |= set(group) - {a}
    for a in words:
        for b in words:
            if a["id"] != b["id"] and (a["thai"] == b["thai"] or a["english"] == b["english"]):
                links[a["id"]].add(b["id"])
    for w in words:
        w["confusableWith"] = sorted(links[w["id"]])
        if w.get("pair") and w["pair"] not in by_id:
            errors.append(f"{w['id']}: unknown pair {w['pair']}")

    # Every entry of the notes is either taught or skipped, and nothing else is.
    covered = Counter(s["thai"] for s in skipped)
    for d in decisions:
        source = d["opt"].get("csv", d["thai"])
        if "from" not in d["opt"]:
            covered[source] += 1
            if source not in notes:
                errors.append(f"{d['thai']}: not in the notes, needs from= or csv=")
    errors += [f"notes entry without a decision: {t}" for t in notes if t not in covered]
    errors += [f"skipped but not in the notes: {s['thai']}" for s in skipped if s["thai"] not in notes]
    taught = {w["thai"] for w in words}
    errors += [f"{s['thai']}: part {p} is not taught" for s in skipped for p in s["parts"] if p not in taught]
    if errors:
        sys.exit("\n".join(errors))

    path = ROOT / "content/overrides.json"
    overrides = json.loads(path.read_text(encoding="utf-8")) if path.exists() else {}
    for wid, fields in overrides.items():
        if wid not in by_id:
            sys.exit(f"overrides.json: unknown id {wid}")
        by_id[wid].update(fields)

    lines = ",\n".join("  " + json.dumps(w, ensure_ascii=False) for w in words)
    (ROOT / "content/words.json").write_text(f"[\n{lines}\n]\n", encoding="utf-8")
    report(words, info, notes, skipped, phrases)
    print(Counter((w["level"], w["status"]) for w in words))


def report(words, info, notes, skipped, phrases):
    corrections, second = [], []
    for w in words:
        opt = info[w["id"]]["opt"]
        source = opt.get("csv", w["thai"])
        if "from" not in opt and "short" not in opt and "/" not in source and "[" not in source and source in notes:
            for paiboon in dict.fromkeys(p for _, p in notes[source]):
                if squash(paiboon) != squash(w["paiboon"]):
                    corrections.append((w, paiboon, difference(paiboon, w["paiboon"])))
    respelled = [w for w in words if info[w["id"]]["opt"].get("csv") and not re.search(r"[/\[]", info[w["id"]]["opt"]["csv"])]
    review = [w for w in words if w["status"] == "needsReview"]
    missing = [w for w in words if info[w["id"]]["origin"] != "dictionary"]
    agrees = lambda w: squash(w["paiboon"]) in map(squash, info[w["id"]]["wiktionary"])
    row = lambda *c: "| " + " | ".join(str(x) for x in c) + " |"
    out = ["# M1: word list report", "", "Generated by `scripts/extract_words.py`.", "", "## Totals", "",
           row("Level", "Words", "Ready", "Waiting for your review"), "|---|---|---|---|"]
    for level in (1, 2, 3):
        ws = [w for w in words if w["level"] == level]
        n = sum(w["status"] == "needsReview" for w in ws)
        out.append(row(level, len(ws), len(ws) - n, n))
    out.append(row("Total", len(words), len(words) - len(review), len(review)))

    out += ["", "## 1. Doubtful: please decide", "", "| Paiboon | Thai | English | Question |", "|---|---|---|---|"]
    remarks = lambda key: [row(w["paiboon"], w["thai"], w["english"], info[w["id"]]["opt"][key]) for w in words if key in info[w["id"]]["opt"]]
    out += (remarks("ask") or [row("", "", "", "Nothing left to decide")]) + ["", "Good to know, nothing to decide:", "", "| Paiboon | Thai | English | Note |", "|---|---|---|---|"] + remarks("note")

    out += ["", "## 2. Missing from the dictionary", "",
            f"{sum(w['status'] == 'approved' for w in missing)} of {len(missing)} approved. The others stay out of the app until their `status` is `approved` in `content/overrides.json`.", ""]
    for title, test in (("Wiktionary gives the same Paiboon (safest)", agrees),
                        ("Wiktionary gives another Paiboon", lambda w: info[w["id"]]["wiktionary"] and not agrees(w)),
                        ("Not in Wiktionary, built from dictionary words", lambda w: not info[w["id"]]["wiktionary"] and info[w["id"]]["origin"] == "parts"),
                        ("Not in Wiktionary, Paiboon proposed by Claude (least certain)", lambda w: not info[w["id"]]["wiktionary"] and info[w["id"]]["origin"] == "proposed")):
        ws = [w for w in missing if test(w)]
        out += [f"### {title}: {len(ws)}", "", "| Paiboon | Thai | English | Classifier | Built from |", "|---|---|---|---|---|"]
        out += [row(w["paiboon"], w["thai"], w["english"], ", ".join(w["classifiers"]), info[w["id"]]["opt"].get("parts", "").replace("+", " + ")
                    + ("" if agrees(w) or not info[w["id"]]["wiktionary"] else f" (Wiktionary: {', '.join(sorted(info[w['id']]['wiktionary']))})")) for w in ws]
        out.append("")

    out += [f"## 3. Paiboon corrected: {len(corrections)}", "", "The dictionary, or the words it is built from, replaced the notes.", ""]
    for kind in ("tone", "spelling", "vowel length"):
        cs = [c for c in corrections if c[2] == kind]
        if cs:
            out += [f"### Difference in {kind}: {len(cs)}", "", "| Thai | English | Notes | Now |", "|---|---|---|---|"]
            out += [row(w["thai"], w["english"], p, w["paiboon"]) for w, p, _ in cs] + [""]
    out += [f"## 4. Thai corrected, shortened or replaced: {len(respelled)}", "", "| Notes | Now | English |", "|---|---|---|"]
    out += [row(info[w["id"]]["opt"]["csv"], w["thai"], w["english"]) for w in respelled]

    added = [w for w in words if "from" in info[w["id"]]["opt"]]
    out += ["", f"## 5. Words added because they are part of an entry: {len(added)}", "", "| Paiboon | Thai | English | From |", "|---|---|---|---|"]
    out += [row(w["paiboon"], w["thai"], w["english"], info[w["id"]]["opt"]["from"]) for w in added]
    out += ["", f"## 6. Entries without their own card: {len(skipped)}", "", "They will appear inside sentences.", "", "| Entry | Taught through | Why |", "|---|---|---|"]
    out += [row(s["thai"], ", ".join(s["parts"]), s["reason"]) for s in skipped]
    out += ["", f"The {phrases} restaurant phrases of lesson 2.1 are full sentences, so they will be handled with the sentences."]
    (ROOT / "reports/m1-words.md").write_text("\n".join(out) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
