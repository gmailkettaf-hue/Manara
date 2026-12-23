import { createHash } from "node:crypto";
import { readFileSync, readdirSync, writeFileSync, existsSync, lstatSync } from "node:fs";
import { resolve, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
const root=resolve(fileURLToPath(new URL("..",import.meta.url)));
const commit="0dc16eacacf3854f5e76237546b9fa745376a027";
const payload=resolve(root,"archive/amal-"+commit);
const metadata=resolve(root,"archive/metadata");
const treeDoc=JSON.parse(readFileSync(resolve(metadata,"SOURCE-TREE.json"),"utf8"));
const exclusions=JSON.parse(readFileSync(resolve(metadata,"EXCLUSIONS.json"),"utf8"));
if(treeDoc.commit!==commit||exclusions.sourceCommit!==commit)throw Error("Pinned source metadata commit mismatch.");
const excluded=new Set(exclusions.excluded.map(x=>x.path));
const replacements=new Map(exclusions.sanitizedReplacements.map(x=>[x.path,x]));
const expected=treeDoc.tree.filter(x=>x.type==="blob"&&!excluded.has(x.path));
const actual=[];
function walk(dir){for(const name of readdirSync(dir)){const full=resolve(dir,name),st=lstatSync(full);if(st.isSymbolicLink())throw Error("Symlink not allowed: "+relative(payload,full));if(st.isDirectory())walk(full);else if(st.isFile())actual.push(relative(payload,full).split(sep).join("/"));else throw Error("Unsupported entry: "+relative(payload,full));}}
walk(payload);
const wanted=new Set(expected.map(x=>x.path)),found=new Set(actual);
const missing=[...wanted].filter(x=>!found.has(x)),extra=[...found].filter(x=>!wanted.has(x));
if(missing.length||extra.length)throw Error("Archive tree mismatch: "+JSON.stringify({missing,extra}));
const files=[];
for(const item of expected){const bytes=readFileSync(resolve(payload,item.path));const replacement=replacements.get(item.path);if(replacement&&bytes.length!==replacement.size)throw Error("Sanitized replacement size mismatch: "+item.path);if(!replacement&&bytes.length!==item.size)throw Error("Size mismatch: "+item.path);const git=createHash("sha1").update(Buffer.from("blob "+bytes.length+"\0")).update(bytes).digest("hex");const expectedGit=replacement?.replacementGitBlobSha??item.sha;if(git!==expectedGit)throw Error("Pinned/replacement Git blob mismatch: "+item.path);files.push({path:item.path,size:bytes.length,mode:item.mode,sourceGitBlobSha:item.sha,gitBlobSha:git,sanitized:Boolean(replacement),sha256:createHash("sha256").update(bytes).digest("hex")});}
const manifest={algorithm:"SHA-256",sourceCommit:commit,includedFiles:files.length,excludedFiles:exclusions.excluded.length,sanitizedFiles:exclusions.sanitizedReplacements.length,files};
const out=resolve(metadata,"SHA256SUMS.json");
if(process.argv.includes("--write")){writeFileSync(out,JSON.stringify(manifest,null,2)+"\n");console.log("Generated "+relative(root,out));}
else if(existsSync(out)){const old=JSON.parse(readFileSync(out,"utf8"));if(JSON.stringify(old)!==JSON.stringify(manifest))throw Error("SHA256 manifest mismatch; rerun with --write after review.");}
else throw Error("SHA256 manifest missing; run node scripts/verify-archive.mjs --write");
console.log("Verified "+files.length+" archived files; sanitized "+exclusions.sanitizedReplacements.length+"; excluded "+exclusions.excluded.length+".");
