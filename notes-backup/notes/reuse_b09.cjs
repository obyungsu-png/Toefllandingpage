// copies already hand-written blocks for bank_b09 hashes from other notes files into notes/bank_b09.reuse.txt
const fs=require('fs');process.chdir(__dirname+'/..');
const m=JSON.parse(fs.readFileSync('sheets/bank_b09.meta.json','utf8'));
const hs=new Set();for(const s of Object.values(m.sets)){Object.keys(s.items).forEach(h=>hs.add(h));Object.keys(s.passages).forEach(h=>hs.add(h));}
const files=fs.readdirSync('notes').filter(f=>f.endsWith('.txt')&&!f.startsWith('bank_b09'));
const got={};
for(const f of files)for(const blk of fs.readFileSync('notes/'+f,'utf8').split(/^(?=@[QSPTV] )/m)){const mm=/^@([QSPTV]) (\S+)/.exec(blk);if(!mm||!hs.has(mm[2]))continue;const k=mm[1]+' '+mm[2];if(!got[k])got[k]=blk.trim();}
fs.writeFileSync('notes/bank_b09.reuse.txt',Object.values(got).join('\n\n')+'\n');
console.log(Object.keys(got).length,'blocks');
