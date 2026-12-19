#!/usr/bin/env node
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT=join(dirname(fileURLToPath(import.meta.url)),'..');
const INDEX=join(ROOT,'index.json');
const API_VERSION=1;
const errors=[];
const fail=(folder,message)=>errors.push(folder+': '+message);
const sha256=file=>createHash('sha256').update(readFileSync(file)).digest('hex');
function repoName(){const file=join(ROOT,'repo.json');if(!existsSync(file))return 'Extensions';const {name}=JSON.parse(readFileSync(file,'utf8'));if(typeof name!=='string'||!name.trim())throw Error('repo.json name must be non-empty');return name;}
function manifest(folder){try{return JSON.parse(readFileSync(join(ROOT,folder,'manifest.json'),'utf8'));}catch(e){fail(folder,'invalid manifest.json: '+e.message);return null;}}
function build(){const folders=readdirSync(ROOT,{withFileTypes:true}).filter(e=>e.isDirectory()&&!e.name.startsWith('.')&&existsSync(join(ROOT,e.name,'manifest.json'))).map(e=>e.name).sort();const extensions=[];for(const folder of folders){const m=manifest(folder);if(!m)continue;if(m.id!==folder)fail(folder,'manifest id must match folder');if(!/^[a-z0-9][a-z0-9_.-]{0,63}$/.test(folder))fail(folder,'invalid extension id');if(m.apiVersion!==API_VERSION)fail(folder,'apiVersion must be 1');for(const k of ['name','version'])if(typeof m[k]!=='string'||!m[k])fail(folder,k+' must be non-empty');if(!Array.isArray(m.hosts)||!Array.isArray(m.sources)||!m.sources.length)fail(folder,'hosts and sources must be arrays; sources cannot be empty');const names=readdirSync(join(ROOT,folder)).filter(n=>!n.startsWith('.')).sort((a,b)=>{const order=n=>{const i=['manifest.json','index.js'].indexOf(n);return i<0?2:i;};return order(a)-order(b)||a.localeCompare(b);});const files={};for(const name of names){const p=join(ROOT,folder,name);if(!statSync(p).isFile()){fail(folder,name+' is not a file');continue;}files[name]=sha256(p);}if(!files['manifest.json']||!files['index.js'])fail(folder,'manifest.json and index.js are required');extensions.push({id:m.id,name:m.name,version:m.version,apiVersion:m.apiVersion,path:folder,files});}if(errors.length)throw Error(errors.join('\n'));return {formatVersion:1,name:repoName(),extensions};}
const output=JSON.stringify(build(),null,2)+'\n';writeFileSync(INDEX,output);console.log('Generated index.json using Node crypto SHA-256.');
