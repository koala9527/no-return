import fs from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
const root=fileURLToPath(new URL('../../../../',import.meta.url)),base='tasks/campaign-refactor/evidence/2026-12-01/';
for(const [name,args]of [
 ['bell-held-v4-continuous-02',['tools/verify-bell-held-geometry.mjs',base+'bell-held-v4-continuous-02.json']],
 ['bell-held-v4-build-final',['tools/build-bell-held-review.mjs']],
 ['bell-held-review-runtime-02',['tools/verify-bell-held-review.mjs',base+'bell-held-review-runtime-02']]
]){
 const prefix=resolve(root,base+name),command=[process.execPath,...args],start=new Date().toISOString();
 if(fs.existsSync(prefix+'.execution.json'))throw Error('Existing execution record');
 const p=spawnSync(process.execPath,args,{cwd:root,encoding:'utf8',timeout:90000});
 fs.writeFileSync(prefix+'.stdout.txt',p.stdout??'',{flag:'wx'});fs.writeFileSync(prefix+'.stderr.txt',p.stderr??'',{flag:'wx'});
 fs.writeFileSync(prefix+'.execution.json',JSON.stringify({command,start,end:new Date().toISOString(),exitCode:p.status,signal:p.signal,error:p.error?.message,
 scriptSha256:createHash('sha256').update(fs.readFileSync(resolve(root,args[0]))).digest('hex')},null,2)+'\n',{flag:'wx'});
 console.log(JSON.stringify({name,exitCode:p.status,stdout:p.stdout,stderr:p.stderr}));if(p.status!==0){process.exitCode=1;break;}
}
