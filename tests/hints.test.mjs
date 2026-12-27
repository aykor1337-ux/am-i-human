import { solution } from "../src/lightpath.ts";
import {test} from "node:test";
import assert from "node:assert/strict";
import {emptySave} from "../src/save.ts";
import {nextHint,hintLabel} from "../src/hints.ts";
import {align, pressSymbol} from "../src/attic.ts";

test("only explicit fourth-level help suggests the next mismatch, without moving pieces",()=>{
  for (const language of ["ar","en"]) {
    const save={...emptySave(),language,examined:["window","bed","journal"],chart:[2,0,-1,0,-1]};
    for(let i=1;i<=3;i++) {
      assert.ok(nextHint(save));
      assert.equal(save.hintLevel,i);
    }
    assert.equal(hintLabel(save.hintLevel),"direct");
    assert.match(nextHint(save),/3/);
    assert.equal(save.chart[2],-1);
    save.chart[2]=2;
    assert.match(nextHint(save),/4/);
    save.upstairs=true;
    save.hintLevel=0;
    Object.assign(save.attic,{stage:"search",read:true});
    for(let i=0;i<3;i++) assert.ok(nextHint(save));
    assert.match(nextHint(save),/12/);
    save.attic.rings=[12,5,5];
    assert.match(nextHint(save),/7/);
    save.attic.rings=[12,7,1];
    assert.ok(align(save.attic));
    save.attic.path = [...solution];
    assert.equal(pressSymbol(save.attic,"eye"),"hit");
    assert.match(nextHint(save),/الأول|first/);
    assert.equal(pressSymbol(save.attic,"key"),"miss");
    assert.equal(pressSymbol(save.attic,"star"),"hit");
    assert.match(nextHint(save),/القمر|moon/);
    assert.equal(save.attic.stage,"search");
  }
});
