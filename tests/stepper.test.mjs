import test from 'node:test';
import assert from 'node:assert/strict';
import {bindStepper} from '../prototype/stepper.mjs';

const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function fixture(initial=1,min=.5,max=3){
 class Observer{observe(){}disconnect(){}}
 class Element{
  constructor(doc){this.ownerDocument=doc;this.isConnected=true;this.disabled=false;this.attrs=new Map();this.listeners={};this.textContent=''}
  addEventListener(type,fn){(this.listeners[type]??=[]).push(fn)}
  dispatch(type,event={}){for(const fn of this.listeners[type]||[])fn({type,target:this,detail:0,...event})}
  click(){this.dispatch('click')}
  setAttribute(name,value){this.attrs.set(name,String(value))}
  getAttribute(name){return this.attrs.get(name)??null}
  removeAttribute(name){this.attrs.delete(name)}
  hasAttribute(name){return this.attrs.has(name)}
  closest(){return null}
 }
 const doc={listeners:{},documentElement:{},defaultView:{MutationObserver:Observer,setTimeout,clearTimeout,addEventListener(){}}};
 doc.addEventListener=(type,fn)=>{(doc.listeners[type]??=[]).push(fn)};
 doc.dispatch=(type,event={})=>{for(const fn of doc.listeners[type]||[])fn({type,...event})};
 const minus=new Element(doc),plus=new Element(doc),output=new Element(doc);
 let current=initial;
 const refresh=bindStepper({minus,plus,value:()=>current,change:value=>{current=value},min,max,step:.5,output,format:value=>String(value)+' Portionen'});
 refresh();
 const pointer=(type,target)=>{const event={pointerId:1,pointerType:'mouse',button:0,isPrimary:true,clientX:5,clientY:5};if(target)target.dispatch(type,event);else doc.dispatch(type,event)};
 return {minus,plus,output,get:()=>current,refresh,pointer};
}

test('stepper click changes one step and exposes accessible live value and bounds',()=>{
 const f=fixture(.5,.5,1.5);
 assert.equal(f.minus.getAttribute('aria-disabled'),'true');
 assert.equal(f.output.textContent,'0.5 Portionen');
 f.minus.click();assert.equal(f.get(),.5);
 f.plus.click();assert.equal(f.get(),1);
 f.plus.click();assert.equal(f.get(),1.5);
 assert.equal(f.plus.getAttribute('aria-disabled'),'true');
 f.plus.click();assert.equal(f.get(),1.5);
});

test('held stepper repeats after its delay, then stops as soon as the pointer leaves',async()=>{
 const f=fixture(1,.5,8);
 f.pointer('pointerdown',f.plus);
 assert.equal(f.plus.hasAttribute('data-pressed'),true);
 await pause(470);
 assert.equal(f.get(),1.5,'no repeat occurs before the hold delay');
 f.pointer('pointerleave',f.plus);
 assert.equal(f.plus.hasAttribute('data-pressed'),false);
 f.pointer('pointerup');
 await pause(190);
 assert.equal(f.get(),1.5,'repeats stop after pointer leave');
});

test('held stepper stops at its configured maximum',async()=>{
 const f=fixture(1,.5,1.5);
 f.pointer('pointerdown',f.plus);
 await pause(500);
 assert.equal(f.get(),1.5);
 assert.equal(f.plus.getAttribute('aria-disabled'),'true');
 assert.equal(f.plus.hasAttribute('data-pressed'),false);
 await pause(180);
 assert.equal(f.get(),1.5);
});
