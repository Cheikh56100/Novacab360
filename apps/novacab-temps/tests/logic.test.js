import test from 'node:test';
import assert from 'node:assert/strict';
import {addDays,mondayOf,evaluateWeek,formatMinutes,validateEntryDraft,validateAbsenceDraft} from '../src/logic.js';
test('mondayOf resolves a Monday for every weekday',()=>{for(const d of ['2026-12-14','2026-12-15','2026-12-16','2026-12-17','2026-12-18','2026-12-19','2026-12-20'])assert.equal(mondayOf(d),'2026-12-14')});
test('weekly expected time is reduced by leave and holidays',()=>{const result=evaluateWeek('2026-12-14',[],[{absence_date:'2026-12-14',duration_minutes:420},{absence_date:'2026-12-15',duration_minutes:210}]);assert.equal(result.expected,1470);assert.equal(result.remaining,1470);assert.equal(result.days[0].complete,true);assert.equal(result.days[1].expected,210)});
test('35 hours complete over five 7-hour days',()=>{const entries=Array.from({length:5},(_,i)=>({entry_date:addDays('2026-12-14',i),duration_minutes:420}));const result=evaluateWeek('2026-12-14',entries,[]);assert.equal(result.expected,2100);assert.equal(result.worked,2100);assert.equal(result.complete,true);assert.equal(result.remaining,0)});
test('hours above target are accepted and measured separately',()=>{const entries=Array.from({length:5},(_,i)=>({entry_date:addDays('2026-12-14',i),duration_minutes:480}));const result=evaluateWeek('2026-12-14',entries,[]);assert.equal(result.complete,true);assert.equal(result.aboveTarget,300)});
test('absence day with no work is complete',()=>{const result=evaluateWeek('2026-12-14',[],[{absence_date:'2026-12-14',duration_minutes:420}]);assert.equal(result.days[0].complete,true);assert.equal(result.days[0].expected,0)});
test('duration formatter',()=>assert.equal(formatMinutes(95),'1 h 35'));
test('entry validation rejects empty descriptions and invalid durations',()=>{assert.throws(()=>validateEntryDraft({entry_date:'2026-12-14',duration_minutes:30,description:''}));assert.throws(()=>validateEntryDraft({entry_date:'2026-12-14',duration_minutes:0,description:'Test'}))});
test('absence validation rejects more than seven hours',()=>{assert.throws(()=>validateAbsenceDraft({absence_date:'2026-12-14',absence_type:'rtt',duration_minutes:500}))});

test('weekend entries are included in weekly worked total without increasing the 35h target',()=>{const result=evaluateWeek('2026-12-14',[{entry_date:'2026-12-19',duration_minutes:120}],[]);assert.equal(result.expected,2100);assert.equal(result.worked,120);assert.equal(result.days[5].worked,120);assert.equal(result.days[5].expected,0)});

test('internal activities are always non-billable and cannot carry a client',()=>{
 const draft=validateEntryDraft({entry_date:'2026-12-14',duration_minutes:45,description:'Réunion cabinet',activity_scope:'internal',internal_category:'reunion',client_id:'client-1',is_billable:true});
 assert.equal(draft.client_id,null);assert.equal(draft.is_billable,false);
});
test('client activities require a NOVACAB client reference',()=>{
 assert.throws(()=>validateEntryDraft({entry_date:'2026-12-14',duration_minutes:45,description:'Révision',activity_scope:'client',client_id:''}));
});
