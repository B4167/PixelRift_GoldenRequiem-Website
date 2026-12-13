// No browser or npm dependency required.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const files=['core','data','game','battle','ui','guide'];
const i18n=vm.runInNewContext(files.map(id=>fs.readFileSync('src/i18n/'+id+'.js','utf8')).join('\n')+'\nRiftI18n');
assert.equal(i18n.validate().length,0);
for(const [n,ru,en] of [[0,'осколков','shards'],[1,'осколок','shard'],[2,'осколка','shards'],[5,'осколков','shards'],[11,'осколков','shards'],[21,'осколок','shards'],[22,'осколка','shards'],[40001,'осколок','shards']]){
 const text=i18n.t('game.currency',{n},'ru');
 assert.equal(text,i18n.number(n,'ru')+' '+ru);
 assert.equal(i18n.translate(text,'en'),i18n.number(n,'en')+' '+en);
}
for(const file of ['data','canon','stands']){
 const raw=fs.readFileSync('src/legacy/'+file+'.js','utf8');
 const translated=i18n.translate(raw,'en');
 assert.equal(translated.match(/[а-яё]+/ig)?.slice(0,5).join(','),undefined,file);
 assert.deepEqual(translated.match(/\d+(?:\.\d+)?%/g),raw.match(/\d+(?:\.\d+)?%/g));
}
assert.equal(i18n.missing.size,0);
console.log(i18n.size,'keys, source text and plural checks OK');
i18n.register('test',{fallback:['Запасной текст'],bad:['{cost}','{price}']});
assert.equal(i18n.t('test.fallback',{},'en'),'Запасной текст');
assert.equal(i18n.t('test.absent'),'test.absent');
assert.equal(i18n.validate().length,2);
assert.equal(i18n.missing.size,2);
