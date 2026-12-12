const fs = require('node:fs');
const assert = require('node:assert/strict');
const {answer, classify, norm} = require('./engine');
const model = require(process.argv[3] || './model.json');
const catalog = JSON.parse(fs.readFileSync(process.argv[2]));
let passed = 0, total = 0;
let modelPassed = 0, modelTotal = 0;
for (const line of fs.readFileSync(process.argv[4] || 'colloquial-holdout.txt', 'utf8').trim().split('\n')) {
 const [expected, ...questions] = line.split('|');
 for (const [index, question] of questions.entries()) {
  total++;
  const language = ['ar', 'en', 'he'][index];
  const label = model.guide.topics[expected] ? expected+'_'+language : expected;
  const prediction = classify(norm(question), model.guide.topics[expected] ? model.guide : model);
  modelTotal++;
  if (prediction.label === label) modelPassed++;
  const response = answer(question, model, catalog);
  const actual = response.state.guide || response.intent;
  const cardMatches = !question.includes('Ilara') && !question.includes('إيلارا') && !question.includes('אילארה') ||
   response.cards.some(card => card.sizes.map(String).includes('46') && /ilara|ايلارا/.test(norm(card.name)));
  const budgetMatches = !question.includes('250') && !question.includes('٢٥٠') ||
   response.cards.length > 0 && response.cards.every(card => card.price <= 250);
  if (response.lang === language && actual === expected && cardMatches && budgetMatches) passed++;
  else console.log(question, '->', actual, prediction.label, response.cards.map(card=>card.name+' ₪'+card.price).join(', '));
 }
}
console.log(`Classifier ${modelPassed}/${modelTotal}, assistant ${passed}/${total}`);
assert.equal(passed,total);
