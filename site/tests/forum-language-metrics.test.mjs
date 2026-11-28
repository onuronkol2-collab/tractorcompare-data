import {test} from 'node:test';
import assert from 'node:assert/strict';
import {forumLanguageTag,forumWordCount,forumMetricText} from '../src/lib/forum-language-metrics.mjs';
const examples={en:'Two tractors',tr:'İki traktör',zh:'拖拉机正在工作。',hi:'दो ट्रैक्टर', 'pt-br':'Dois tratores',fr:'Deux tracteurs',de:'Zwei Traktoren',ru:'Два трактора',ja:'トラクターが動いています。',es:'Dos tractores'};
for(const [locale,text] of Object.entries(examples)){
 test(locale+' word segmentation',()=>{assert.ok(forumWordCount(text,locale)>1)});
 test(locale+' whitespace-only draft',()=>{assert.equal(forumWordCount('  \n ',locale),0)});
}
test('CJK script tags',()=>{assert.equal(forumLanguageTag('zh-Hans'),'zh-Hans');assert.equal(forumLanguageTag('pt-BR'),'pt-BR')});
test('unknown locale not inferred',()=>{assert.equal(forumWordCount('test','xx'),null)});
test('prototype key rejected',()=>{assert.equal(forumLanguageTag('constructor'),null)});
test('older browser omits word count',()=>{assert.equal(forumWordCount('拖拉机正在工作。','zh',null),null)});
test('unavailable segmentation retains counter',()=>{assert.equal(forumMetricText('🚜',6000,'ja','en',{words:'Words',characters:'Characters'},null),'Characters: 2/6,000')});
test('punctuation and emoji are not words',()=>{assert.equal(forumWordCount('🚜 ! ?','en'),0)});
test('UTF16 max length unchanged for combining marks',()=>{assert.equal(forumMetricText('e\u0301',6000,'fr','en',{words:'Words',characters:'Characters'},null),'Characters: 2/6,000')});
test('no mutation of input',()=>{const text='  日本語 🚜\n';forumWordCount(text,'ja');assert.equal(text,'  日本語 🚜\n')});
test('uncapped input does not show negative limit',()=>{assert.equal(forumMetricText('ab',-1,'en','en',{words:'Words',characters:'Characters'},null),'Characters: 2')});
test('content language independent of UI locale',()=>{const result=forumMetricText('拖拉机正在工作。',12000,'zh','tr',{words:'Kelime',characters:'Karakter'});assert.match(result,/^Kelime: [2-9]/);assert.match(result,/Karakter: /)});
test('bad segmentation runtime fails closed',()=>{class Bad{static supportedLocalesOf(){throw Error('unsupported')}}assert.equal(forumWordCount('text','en',Bad),null)});
