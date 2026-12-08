# ClaraText — On-device Text Intelligence

**AI OpenBuild entry · Abel Nieto · deadline 2026-12-10 22:45 CST**

ClaraText turns any pasted text — an article, class notes, a product review — into a summary, keywords, named entities, a sentiment score, a readability score, and study flashcards, **entirely on the user's device**. No uploads, no API keys, no cost, works offline, in English and Spanish.

## Devpost description (paste-ready)

**Inspiration.** Students and busy readers drown in long texts, but the usual AI summarizers require uploading private notes to a cloud API and paying per call. I wanted to prove that useful, transparent text intelligence can run 100% locally in the browser with classic NLP algorithms — private by design and free forever.

**What it does.** Paste any text (English or Spanish) and ClaraText instantly produces: (1) an extractive summary that quotes the source verbatim, so it can never hallucinate; (2) ranked keywords; (3) detected named entities; (4) a sentiment score with the exact signal words shown; (5) a readability score; and (6) cloze-deletion study flashcards generated from the key sentences. Results can be copied or exported as Markdown. Three built-in samples (science, news, review) demo it in one click.

**How I built it.** A single static page (`index.html` + `app.js`, zero dependencies, zero network calls). The "AI" is a small, transparent NLP pipeline: TF-IDF-style sentence scoring for summarization, term-frequency keyword extraction with bilingual stop-word lists, capitalized-sequence entity detection, a bilingual sentiment lexicon with negation handling, Flesch readability approximation, and cloze flashcard generation. The same `app.js` core is unit-tested in Node (`test.js`, 10 tests).

**Challenges.** Balancing summary quality without a language model: pure term frequency over-selects repetitive sentences, so scoring combines term frequency, inverse document frequency across sentences, a mild lead bias, and a fragment penalty. Bilingual support meant curating stop-word and sentiment lexicons for both English and Spanish.

**Accomplishments.** A genuinely useful tool that is private by architecture (nothing ever leaves the device), free to run, works offline, and explains every output it produces.

**What I learned.** Extractive methods are underrated: when the summary must be trustworthy, quoting beats generating. I also measured exactly where the approach breaks (see limitation test below) instead of hiding it.

**What's next.** Optional on-device embeddings for semantic sentence selection, PDF import, and spaced-repetition scheduling for the flashcards.

## How AI is used (model / data notes)

- **No external model, no training data, no API.** All inference is deterministic, hand-built NLP running locally in JavaScript.
- **Summarization:** extractive; sentences scored by Σ tf(term) · log(1 + N/(1+df(term))), length-normalized, mild lead bias, fragment penalty; top 3 sentences returned in original order.
- **Keywords:** term frequency after EN/ES stop-word removal.
- **Entities:** capitalized multi-word sequences outside sentence starts.
- **Sentiment:** curated EN/ES positive/negative lexicons with one-token negation handling; score = (pos − neg)/(pos + neg).
- **Readability:** Flesch reading-ease approximation (sentence length + syllable heuristic).
- **Flashcards:** cloze deletion of the top keyword in key sentences.
- **Data:** only the text the user pastes, processed in memory; three hand-written sample texts are bundled for the demo. Nothing is stored or transmitted.

## AI-assistance disclosure

This project was built with AI assistance (Milo, an AI agent) for code generation, UI design, and documentation, under Abel Nieto's direction and approval. All algorithms are original, dependency-free implementations; no third-party code, models, or datasets are included.

## Limitation test (required)

Run `node test.js` — 10 tests, all passing, including two documented limitations asserted as measured behavior:

1. **Sarcasm/irony:** the lexicon sentiment model scores *"Oh great, another excellent update that deleted all my files. Wonderful, just fantastic, I love losing my work."* as **Positive (score 1.0)**, while a human labels it Negative. Lexicon models cannot detect irony; ClaraText therefore shows the exact signal words so users can judge.
2. **No synthesis:** the extractive summary can only quote existing sentences; it cannot merge or rephrase ideas. This is a deliberate trust trade-off (zero hallucination) and is verified by a test asserting every summary sentence exists verbatim in the source.

Other tests cover compression (>40% on the sample), keyword topic detection, flashcard validity, negation handling, Spanish input, and empty-input safety.

## Run instructions

Open `index.html` in any modern browser — that's it. No build step, no server, no internet needed. (Optionally: `python3 -m http.server` in this folder.) Tests: `node test.js`.

## Team

- **Abel Nieto** — solo participant: project direction, requirements, testing, and submission. Code, UI, and documentation were produced with AI assistance (Milo, an AI agent) under Abel's direction and approval (see disclosure below).

## Built during this event

ClaraText was designed and built from scratch during AI OpenBuild on 2026-12-08. There is no pre-existing code, model, or dataset: the algorithms in `app.js` are original, dependency-free implementations written for this event, and the three sample texts are hand-written.

## Screenshots & video

Screenshots captured 2026-12-08 from the working build (1280px viewport):

1. `screenshots/01-overview.png` — science sample auto-analyzed on load: extractive summary (60% shorter), keywords, entities, sentiment, readability, and a cloze flashcard.
2. `screenshots/02-sentiment.png` — review sample: "Mixed / neutral" sentiment with the exact signal words shown (love, excellent, terrible, failed…).
3. `screenshots/03-flashcard.png` — flashcard flipped to reveal the answer.

**Video (60–90 s):** screen-record opening the page, pasting a paragraph, clicking Analyze, flipping a flashcard, exporting Markdown, and expanding "How the AI works". Narrate the privacy/offline angle and the sarcasm limitation honestly. A timed narration script is in `demo-script.md`.

## Files

- `index.html` — UI (single page, inline CSS, no external references)
- `app.js` — NLP core + browser UI wiring (also Node-requireable)
- `test.js` — 10 tests incl. limitation test
- `screenshots/` — capture per instructions above
