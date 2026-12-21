import test from 'node:test';
import assert from 'node:assert/strict';
import {encodeCsv} from '../src/lib/csv/encode.ts';
test('CSV preserves Japanese, quotes and line breaks while neutralizing formula-like user input',()=>{
 const csv=encodeCsv([['会社名','住所','金額'],['テスト,会社','a"b\nc',1200],['=1+1','  =1+1','+123'],['@sum(A1)','-1','\t=1+1']]);
 assert(csv.startsWith('\uFEFF"会社名"'));assert(csv.includes('"テスト,会社","a""b\nc","1200"'));
 for(const value of ["'=1+1","'  =1+1","'+123","'@sum(A1)","'-1","'\t=1+1"])assert(csv.includes('"'+value+'"'));
});
