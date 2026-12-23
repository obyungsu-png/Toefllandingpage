const fs=require("fs");const info=fs.readFileSync("/home/user/Toefllandingpage/src/utils/supabase/info.tsx","utf8");
const U=`https://${info.match(/projectId\s*=\s*"([^"]+)"/)[1]}.supabase.co`,A=info.match(/publicAnonKey\s*=\s*"([^"]+)"/)[1];const h={apikey:A,Authorization:"Bearer "+A};
(async()=>{const v=(await (await fetch(`${U}/rest/v1/kv_store_e46cd33a?select=value&key=eq.test:1`,{headers:h})).json())[0].value;
for(const s of v.sections){for(const q of s.questions){if(/Build a Sentence/.test(q.questionType)&&/Writing/i.test(s.sectionType)){const o={...q};for(const k in o)if(o[k]===''||o[k]==null||(Array.isArray(o[k])&&!o[k].length))delete o[k];console.log(JSON.stringify(o).slice(0,520))}
 if(/Interview/.test(q.questionType)&&q.questionNumber>=7){const o={...q};for(const k in o)if(o[k]===''||o[k]==null)delete o[k];console.log(JSON.stringify(o).slice(0,500))}}}
const r=await (await fetch(`${U}/rest/v1/kv_store_e46cd33a?select=key,value&key=like.qbank:Writing:*write-an-email*`,{headers:h})).json();
for(const x of r){const q=x.value.questions||[];if(q.some(y=>!(y.questionText||y.emailInstruction||y.passageText)))console.log("\nBANK",x.key,JSON.stringify(x.value).slice(0,900))}})();
