import {test} from 'node:test';
import assert from 'node:assert/strict';
import {seedWorkspace} from '../src/lib/seed';
import {saveParty,assignPlayer} from '../src/lib/model';
import {importReports} from '../src/lib/reports';
import {playerReadiness} from '../src/lib/readiness';
import {PARTY_PRESETS} from '../src/lib/party-options';
test('missing selection and report data are not counted as no-shows',()=>{const s=seedWorkspace();const info=playerReadiness(s,'n1')!;assert.equal(info.reliability,null);assert.equal(info.noShow,0);assert.equal(info.dps,null);});
test('selection snapshots survive later party edits and DPS requires actual measured seconds',()=>{let s=seedWorkspace();s=saveParty(s,'example-war-30',PARTY_PRESETS[0]);const id=s.wars.find(w=>w.id==='example-war-30')!.parties[0].id;s=assignPlayer(s,'example-war-30','n1',id);s=importReports(s,'example-war-30','playerId,damage,castleDamage,kills,deaths,attended,combatSeconds\nn1,1000,0,2,1,0,10');s=assignPlayer(s,'example-war-30','n1',null);const info=playerReadiness(s,'n1')!;assert.equal(info.reliability,0);assert.equal(info.noShow,1);assert.equal(info.dps,100);assert.equal(info.history[0].selected,true);});
