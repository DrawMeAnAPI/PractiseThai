# PractiseThai

A local web app to learn Thai words in full sentences, with Paiboon pronunciation. Work in progress.

Pronunciations are partly from Wiktionary (CC BY-SA), through kaikki.org.

## Content

- `content/words.json`: the word list. Words marked `needsReview` stay out of the app.
- `content/overrides.json`: corrections by hand, as `{"word-id": {"paiboon": "..."}}`. They always win.
- `scripts/word_decisions.txt`: which words are taught, in which order.
- `reports/m1-words.md`: corrections and doubtful words.

Rebuild the word list (needs the lesson files and the dictionary, which are not in this repo), then test:

    python3 scripts/extract_words.py
    npm install
    npm test
