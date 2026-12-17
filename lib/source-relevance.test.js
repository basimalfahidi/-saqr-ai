'use strict';

const assert = require('node:assert/strict');
const { meaningfulTerms, sourceRelevance, filterRelevantSources } = require('./source-relevance');

const query = 'اشرح الفرق بين التعلم الآلي والتعلم العميق ووضح العلاقة بينهما';
assert.deepEqual(meaningfulTerms('الذَّكاء الاصطناعي'), ['ذكاء', 'اصطناعي']);

const relevantTitle = { title: 'التعلم العميق: دليل شامل', url: 'https://example.org/deep-learning', snippet: 'الشبكات العصبية متعددة الطبقات' };
const relevantSnippet = { title: 'دليل تقنيات الحوسبة', url: 'https://example.org/guide', snippet: 'يوضح التعلم الآلي والتعلم العميق وعلاقتهما بالذكاء الاصطناعي' };
const unrelatedHome = { title: 'ويكيبيديا الموسوعة الحرة', url: 'https://example.org/', snippet: 'الصفحة الرئيسية للموسوعة' };
const unrelatedEvents = { title: 'بوابة أحداث جارية', url: 'https://example.org/events', snippet: 'آخر الأخبار والأحداث' };
const genericMention = { title: 'مقال عام', url: 'https://example.org/general', snippet: 'ذكر عابر لموضوع تقني دون شرح' };
assert.equal(sourceRelevance(query, relevantTitle).relevant, true);
assert.equal(sourceRelevance(query, relevantSnippet).relevant, true);
assert.equal(sourceRelevance(query, unrelatedHome).relevant, false);
assert.equal(sourceRelevance(query, unrelatedEvents).relevant, false);
assert.equal(sourceRelevance(query, genericMention).relevant, false);
assert.deepEqual(filterRelevantSources(query, [unrelatedHome, relevantTitle, unrelatedEvents, relevantSnippet]).map(x => x.title), [relevantTitle.title, relevantSnippet.title]);

const quoteRequest = 'استخرج لي اقتباسًا حرفيًا من صفحة «التعلّم العميق» المحفوظة في معرفة صقر، واعرض اسم المصدر ورابطه. لا تستخدم معلوماتك العامة، وإذا لم تجد نصًا محفوظًا فقل ذلك بوضوح';
const deepLearningSource = { title: 'التعلّم العميق — ويكيبيديا', url: 'https://ar.wikipedia.org/wiki/تعلم_عميق', snippet: 'التعلم العميق هو فرع من فروع التعلم الآلي يعتمد على الشبكات العصبية متعددة الطبقات.' };
assert.deepEqual(meaningfulTerms(quoteRequest), ['تعلم', 'عميق']);
assert.equal(sourceRelevance(quoteRequest, deepLearningSource).relevant, true);
assert.equal(sourceRelevance(quoteRequest, unrelatedHome).relevant, false);

const shortQuery = 'الذكاء الاصطناعي';
assert.equal(sourceRelevance(shortQuery, { title: 'ذكاء اصطناعي - ويكيبيديا', snippet: 'تعريف المجال', url: 'https://example.org/ai' }).relevant, true);
assert.equal(sourceRelevance(shortQuery, unrelatedHome).relevant, false);
console.log('SAQR source relevance tests passed');
