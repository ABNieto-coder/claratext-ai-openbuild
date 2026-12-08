'use strict';
/* Run: node test.js  — functional tests + documented limitation test. */
const assert = require('assert');
const { analyzeText, sentiment, summarize, sentences } = require('./app.js');

const STUDY = `Photosynthesis is the process by which green plants convert sunlight, water, and carbon dioxide into glucose and oxygen. This process takes place mainly in the leaves, inside organelles called chloroplasts. Chlorophyll, the green pigment in chloroplasts, absorbs light energy, especially blue and red light. The light-dependent reactions split water molecules and release oxygen as a byproduct. The Calvin cycle then uses stored chemical energy to build sugars from carbon dioxide. Photosynthesis is essential because it produces most of the oxygen in the atmosphere and forms the base of nearly every food chain on Earth. Factors such as light intensity, temperature, and carbon dioxide concentration can limit the rate of photosynthesis. When light is scarce, plants grow slowly, and when carbon dioxide increases, photosynthesis can improve until another factor becomes limiting.`;

let passed = 0;
function check(name, fn){ fn(); passed++; console.log('PASS', name); }

check('summary is extractive (every sentence verbatim from source)', () => {
  const src = sentences(STUDY);
  for (const s of summarize(STUDY, 3)) assert(src.includes(s), 'summary sentence not in source: ' + s);
});
check('summary compresses', () => {
  const r = analyzeText(STUDY);
  assert(r.compression > 40, 'compression=' + r.compression);
  assert(r.summary.length === 3);
});
check('keywords surface the topic', () => {
  const terms = analyzeText(STUDY).keywords.map(k => k.term);
  assert(terms.includes('photosynthesis'), terms.join(','));
});
check('flashcards are cloze cards with answers', () => {
  const cards = analyzeText(STUDY).flashcards;
  assert(cards.length >= 3);
  for (const c of cards){ assert(c.front.includes('_____')); assert(c.back.length >= 3); }
});
check('positive sentiment detected', () => {
  assert.strictEqual(sentiment('This is excellent, I love it, great success and wonderful benefits.').label, 'Positive');
});
check('negation flips sentiment', () => {
  const s = sentiment('This is not good and never excellent.');
  assert(s.score < 0, JSON.stringify(s));
});
check('Spanish text works', () => {
  const r = analyzeText('La fotosíntesis es un proceso excelente y muy importante para las plantas. Las plantas convierten la luz del sol en energía química. Este proceso produce oxígeno y es un beneficio enorme para el planeta. Sin fotosíntesis no habría vida como la conocemos en la Tierra.');
  assert(r.keywords.length > 0 && r.summary.length > 0);
});
check('short/empty input does not crash', () => {
  const r = analyzeText('');
  assert.strictEqual(r.stats.words, 0);
  assert.strictEqual(r.sentiment.label, 'Neutral / no signal');
});

/* ---- LIMITATION TEST (documented in README) ----
   Lexicon sentiment cannot detect sarcasm/irony: a sarcastic complaint
   full of positive words is scored Positive. This is expected behavior
   for a transparent lexicon model and is asserted here so the limitation
   is measured, not hidden. */
check('LIMITATION: sarcasm is misread as positive (known, documented)', () => {
  const s = sentiment('Oh great, another excellent update that deleted all my files. Wonderful, just fantastic, I love losing my work.');
  console.log('   sarcasm case ->', s.label, 'score', s.score, '(human label: Negative)');
  assert.strictEqual(s.label, 'Positive'); // documents the failure mode
});
check('LIMITATION: extractive summary cannot synthesize new wording', () => {
  // By design every summary sentence already exists in the source;
  // the tool cannot merge two half-ideas into one new sentence.
  const src = sentences(STUDY);
  assert(summarize(STUDY, 3).every(s => src.includes(s)));
});

console.log(`\nAll ${passed} tests passed.`);
