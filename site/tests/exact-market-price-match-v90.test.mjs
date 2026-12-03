import test from 'node:test';
import assert from 'node:assert/strict';
import {exactMarketPriceMatch} from '../src/lib/exact-market-price-match.mjs';
import {matchingPrice} from '../src/lib/market-prices.ts';
const tractor={brand_name:'New Holland',model_name:'T5.110',variant:'Bluemaster MasterDrive',market:'Turkey',model_year:2026};
const row={country:'TR',currency:'TRY',brand:'New Holland',model:'T5.110',variantExact:'Bluemaster MasterDrive',recordedMarket:'Turkey',modelYear:2026,min:1,max:2,observedOn:'2026-11-16',sourceUrl:'https://example.com/list',sourceName:'Fixture only',configuration:'Fixture only',condition:'new',quoteKind:'manufacturer_msrp',taxBasis:'included'};
const match=(t=tractor,rows=[row],country='TR')=>exactMarketPriceMatch(t,country,rows,{TR:'TRY',BR:'BRL'});
test('exact identity and currency retain the original observation',()=>{assert.equal(match(),row);assert.equal(match({...tractor,brand_name:' NEW HOLLAND '}),row);});
test('missing identity qualifiers and different model years cannot match',()=>{for(const t of [{variant:null},{variant:'Standard'},{variant:'Dual Command'},{market:null},{market:'global'},{market:'Europe'},{model_year:null},{model_year:2025},{model_year:'2026'},{model_name:'T5.120'}])assert.equal(match({...tractor,...t}),null);});
test('price records missing scope, different market, wrong currency or year fail closed',()=>{for(const p of [{variantExact:null},{recordedMarket:null},{recordedMarket:'Global'},{recordedMarket:'Brazil'},{modelYear:null},{modelYear:2025},{currency:'BRL'},{country:'BR'}])assert.equal(match(tractor,[{...row,...p}]),null);assert.equal(match(tractor,[row],'BR'),null);});
test('multiple matching observations never silently select first',()=>{assert.equal(match(tractor,[row,{...row,min:3,max:4}]),null);assert.equal(match(tractor,[row,row]),null);});
test('invalid evidence shape cannot be a public price',()=>{for(const p of [{min:0},{min:NaN},{max:0},{max:Infinity},{sourceUrl:'http://example.com'},{sourceUrl:'https://a:b@example.com/'},{observedOn:'2026-02-30'},{sourceName:''},{configuration:''},{taxBasis:'unknown'},{condition:'maybe'},{quoteKind:'guess'}])assert.equal(match(tractor,[{...row,...p}]),null);});
test('shared public matcher uses the strict gate and retains exact known Turkish record',()=>{assert.equal(matchingPrice(tractor,'TR')?.min,6464891);assert.equal(matchingPrice({...tractor,model_year:null},'TR'),null);assert.equal(matchingPrice({brand_name:'Swaraj',model_name:'735 FE',variant:null,market:'India',model_year:null},'IN'),null);});


import {pricedCatalogModels} from '../src/lib/catalog-price-payload.ts';
import {MARKET_COUNTRIES,MARKET_PRICES,formatMarketPrice,formatMarketPriceRange} from '../src/lib/market-prices.ts';
test("price payload is identical to scanning every country, including missing and conflicting qualifiers",()=>{
 const models=Array.from({length:1000},(_,i)=>({...tractor,tractor_id:"fixture-"+i,variant:["Bluemaster MasterDrive","Dual Command",null,"Standard"][i%4],market:["Turkey",null,"Europe","global"][Math.floor(i/4)%4],model_year:[2026,2025,null][Math.floor(i/16)%3]}));
 const expected=models.filter(t=>MARKET_COUNTRIES.some(c=>matchingPrice(t,c)!==null));
 assert.deepEqual(pricedCatalogModels(models),expected);
 assert.ok(expected.length>0);
 assert.ok(expected.length<models.length);
});
test("one formatter preserves both currency endpoints in every supported locale",()=>{
 for(const locale of ["en","tr","zh","hi","pt-BR","fr","de","ru","ja","es"])for(const price of MARKET_PRICES){
  const first=formatMarketPrice(price.min,price.country,locale);
  const expected=price.min===price.max?first:first+" – "+formatMarketPrice(price.max,price.country,locale);
  assert.equal(formatMarketPriceRange(price,locale),expected);
 }
});
