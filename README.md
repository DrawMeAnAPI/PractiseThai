# PractiseThai

A local web app to learn Thai words in full sentences, with Paiboon pronunciation. Work in progress.

## Run it

    npm install
    npm run dev

Then open http://localhost:5199. Always use this address: progress is saved in the browser, per address. The progress page can export it to a file and import it again.

Keys: 1 to 4 to answer, Enter for next, Space to listen, Escape to stop.

Pronunciations are partly from Wiktionary (CC BY-SA), through kaikki.org.

## Content

- `content/words.json`: the word list. Words marked `needsReview` stay out of the app.
- `content/overrides.json`: corrections by hand, as `{"word-id": {"paiboon": "..."}}`. They always win.
- `content/sentences/level-1.json`, `-2`: 3 sentences per word, written with word ids, so correcting a word corrects its sentences. `{I}`, `{polite}` and `{politeQ}` follow the speaker's gender, a comma is a pause.
- `reports/m5-level-1.md`, `-2`: every sentence in Paiboon, Thai and English, for proofreading.
- `content/helpers.json`: words used in sentences but not taught.
- `content/games/`: the colours, pictures, days and months of the mini-games.
- `scripts/word_decisions.txt`: which words are taught, in which order.
- `reports/m1-words.md`: corrections and doubtful words.

Rebuild the word list (needs the lesson files and the dictionary, which are not in this repo), then test:

    python3 scripts/extract_words.py
    npm install
    npm test
