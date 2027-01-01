# PractiseThai

A local web app to learn Thai words in full sentences, with Paiboon pronunciation.

## Run it

    npm install
    npm run dev

Then open http://localhost:5199. Always use this address: progress is saved in the browser, per address. The progress page can export it to a file and import it again.

Keys: 1 to 4 to answer, Enter for next, Space to listen, Escape to stop.

Pronunciations are partly from Wiktionary (CC BY-SA), through kaikki.org.

## How it teaches

- 20 questions per session. Up to 10 new words a day, all lessons together, then "10 more words" adds more.
- Reviews come first: with more than 40 due at the start of the day, 5 new words; with more than 80, none.
- A word is known after 4 correct answers in a row, over at least 2 days.
- The exercise gets harder with the correct answers in a row: after 2, hear the word and pick its meaning (needs a Thai voice); from 3, in turn, pick the meaning of a word in a sentence without English, and find the missing word again.
- Wrong answers come from the same group (family, food...), learned or not, then from learned words of the same type. Words that would also be right are never offered.
- The level is asked on the first launch, and can be changed on the home screen. "What to practise" can also limit new words, reviews and extra practice to single lessons.

To see the pace over 30 days with 90% correct answers: `SHOW_PACE=1 npx vitest run tests/session.test.ts --reporter=verbose`

## Content

- `content/words.json`: the word list. Words marked `needsReview` stay out of the app.
- `content/lessons.json`: the lesson titles.
- `content/fillers.json`: very common small words. One card and one question each, and they don't count in the totals.
- `content/emoji.json`: pictures for the word cards. Those of `content/games/food.json` are used too.
- `content/order.json`: the order of the words when practising everything (`reports/new-order.md` shows it with the meanings). Chosen lessons follow the order of the lessons.
- `content/overrides.json`: corrections by hand, as `{"word-id": {"paiboon": "..."}}`. They always win.
- `content/sentences/level-1.json`, `-2`, `-3`: 3 sentences per word, written with word ids, so correcting a word corrects its sentences. `alsoFits` lists words that would also be right, `choices` fixes the 3 wrong words. `{I}`, `{polite}` and `{politeQ}` follow the speaker's gender, a comma is a pause.
- `reports/m5-level-1.md`, `-2`, `-3`: every sentence in Paiboon, Thai and English, for proofreading.
- `content/helpers.json`: words used in sentences but not taught.
- `content/games/`: the colours, pictures, dishes, days (with their traditional colours) and months of the mini-games. Dishes with an `id` are only in the game; those with a `word` come from the word list.
- `scripts/word_decisions.txt`: which words are taught, in which order.
- `reports/m1-words.md`: corrections and doubtful words.

Rebuild the word list (needs the lesson files and the dictionary, which are not in this repo), then test:

    python3 scripts/extract_words.py
    npm install
    npm test
