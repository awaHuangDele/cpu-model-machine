import assert from 'node:assert/strict';

// Functional, ideal-delay verification; this is not a Proteus electrical model.
let assertions = 0;
function check(value, message) { assertions++; assert.ok(value, message); }
function eq(a, b, message) { assertions++; assert.equal(a, b, message); }
const left = x => ((x << 1) | (x >> 7)) & 255;
const right = x => ((x >> 1) | ((x & 1) << 7)) & 255;

function aluNibble(a, b, m, s, cn) {
  if (m) {
    const f = {15:a,14:a|b,11:a&b,6:a^b,9:~(a^b)}[s];
    assert.notEqual(f, undefined);
    return {f:f & 15, carry:1};
  }
  const sum = s === 9 ? a + b + (1-cn) : a + (15-b) + (1-cn);
  assert.ok(s === 9 || s === 6);
  return {f:sum & 15, carry:sum > 15 ? 0 : 1};
}
function alu8(a,b,m,s,cn) {
  const lo = aluNibble(a&15,b&15,m,s,cn);
  const hi = aluNibble(a>>4,b>>4,m,s,lo.carry);
  return lo.f | (hi.f<<4);
}

function controls(op,t,p,clk,mode=1,reset=1,panel={read:0,ar:0,wr:0}) {
  const auto = !!(reset && mode), prog = !!(reset && !mode);
  const window = p !== 0, k = p === 2 && !clk;
  const mem = [1,2,3,4].includes(op), arith = op===1 || op===2;
  const shift = op===5 || op===6;
  const pc = t===0, ir = mem && t===2, sw = op===0 && t===2;
  const ram = t===1 || ([1,2,4].includes(op) && t===3);
  const alu = ([5,6,7].includes(op) && t===2) || (arith && t===4) || (op===3 && t===4);
  const sh = shift && t===4;
  const drivers = [];
  if (auto && window && pc) drivers.push('PC');
  if (auto && window && ir) drivers.push('IR');
  if ((auto && window && sw) || (prog && !panel.read)) drivers.push('SW');
  if ((auto && window && ram) || (prog && panel.read)) drivers.push('RAM');
  if (auto && window && alu) drivers.push('ALU');
  if (auto && window && sh) drivers.push('299');
  const capture = [];
  if ((auto && k && (t===0 || (mem && t===2))) || (prog && !panel.read && panel.ar)) capture.push('AR');
  if (auto && k && t===1) capture.push('IR');
  if (auto && k && arith && t===3) capture.push('DR2');
  if (auto && k && ((op===0 && t===2) || (op===4 && t===3) || ([1,2,5,6].includes(op) && t===4))) capture.push('AC');
  if (auto && k && op===7 && t===2) capture.push('OUT');
  const pcInc = auto && k && t===1;
  const shiftClock = auto && k && shift && (t===2 || t===3);
  const write = (auto && k && op===3 && t===4) || (prog && !panel.read && panel.wr);
  const addAct = auto && op===1 && t===4, subAct = auto && op===2 && t===4;
  const m = !(addAct || subAct);
  const s = ((+!subAct)<<3) | ((+!addAct)<<2) | ((+!addAct)<<1) | (+!subAct);
  const cn = +!subAct;
  const load = auto && shift && t===2;
  const sl = auto && op===5 && t===3, sr = auto && op===6 && t===3;
  const shiftMode = ((+(load || sr))<<1) | +(load || sl);
  return {drivers,capture,pcInc,shiftClock,write,m:+m,s,cn,shiftMode,window,k};
}

// Independently written transfer matrix, compared against all control equations.
const expected = {
  0:{2:['SW',['AC']]},
  1:{2:['IR',['AR']],3:['RAM',['DR2']],4:['ALU',['AC']]},
  2:{2:['IR',['AR']],3:['RAM',['DR2']],4:['ALU',['AC']]},
  3:{2:['IR',['AR']],4:['ALU',[]]},
  4:{2:['IR',['AR']],3:['RAM',['AC']]},
  5:{2:['ALU',[]],3:[null,[]],4:['299',['AC']]},
  6:{2:['ALU',[]],3:[null,[]],4:['299',['AC']]},
  7:{2:['ALU',['OUT']]},
};
for(let op=0;op<8;op++) for(let t=0;t<8;t++) {
  const [source,captures] = t===0 ? ['PC',['AR']] : t===1 ? ['RAM',['IR']] : expected[op][t] || [null,[]];
  for(let p=0;p<4;p++) for(let clk=0;clk<2;clk++) {
    const c=controls(op,t,p,clk);
    check(c.drivers.length<=1, 'mutual exclusion');
    eq(c.drivers.join(','), p===0 ? '' : source || '', 'transfer source');
    eq(c.capture.join(','), p===2 && clk===0 ? captures.join(',') : '', 'capture matrix');
    for(const reg of c.capture) check(c.drivers.length===1, 'defined data at '+reg);
    eq(!!c.pcInc, t===1 && p===2 && clk===0, 'PC count');
    eq(!!c.write, op===3 && t===4 && p===2 && clk===0, 'RAM write window');
    eq(!!c.shiftClock, (op===5 || op===6) && (t===2 || t===3) && p===2 && clk===0, '299 clock');
    if(c.write) {
      eq(c.drivers.join(','),'ALU','write source');
      eq(c.m,1,'STA mode'); eq(c.s,15,'STA pass through');
      eq(controls(op,t,3,1).drivers.join(','),'ALU','P3 write hold');
    }
    if(c.shiftClock && t===2) { eq(c.shiftMode,3,'parallel load'); eq(c.drivers.join(','),'ALU','load data'); }
    if(c.shiftClock && t===3) { eq(c.shiftMode,op===5?1:2,'shift direction'); eq(c.drivers.length,0,'shift output disabled'); }
  }
}

// Validate reset/program mode for every panel setting, including simultaneous requests.
for(let mode=0;mode<2;mode++) for(let reset=0;reset<2;reset++)
for(let read=0;read<2;read++) for(let ar=0;ar<2;ar++) for(let wr=0;wr<2;wr++) {
  const c=controls(3,4,2,0,mode,reset,{read,ar,wr});
  check(c.drivers.length<=1,'program source exclusion');
  if(!reset) { eq(c.drivers.length,0,'reset disables sources'); eq(c.capture.length,0,'reset clocks off'); eq(!!c.write,false,'reset write off'); }
  if(reset && !mode) {
    eq(c.drivers.join(','),read?'RAM':'SW','program source');
    eq(!!c.write,!!(!read && wr),'read disables program write');
    eq(c.capture.join(','),!read && ar?'AR':'','program AR clock');
  }
}

// Both arithmetic operations tested over all 65,536 input pairs, including nibble carry/borrow.
for(let a=0;a<256;a++) for(let b=0;b<256;b++) {
  eq(alu8(a,b,0,9,1),(a+b)&255,'8-bit ADD');
  eq(alu8(a,b,0,6,0),(a-b)&255,'8-bit SUB');
}
for(let a=0;a<256;a++) {
  // Actual 299 internal transition with I/Oi=Di and fixed cross-end feedback.
  const pin11=(a>>7)&1, pin18=a&1;
  eq(((a<<1)|pin11)&255,left(a),'299 mode01');
  eq((a>>1)|(pin18<<7),right(a),'299 mode10');
}
for(const [s,want] of [[14,255],[11,0],[6,255],[9,0],[15,170]]) eq(alu8(170,85,1,s,1),want,'ALU logic');

function busValue(source,state,sw,c) {
  if(source==='PC')return state.pc;
  if(source==='IR')return state.ir&15;
  if(source==='RAM')return state.ram[state.ar];
  if(source==='SW')return sw;
  if(source==='299')return state.sh;
  if(source==='ALU')return alu8(state.ac,state.b,c.m,c.s,c.cn);
  return undefined;
}
function executeOne(state,sw) {
  const trace=[];
  for(let t=0;t<8;t++) {
    // T0/T1 use the old instruction's opcode; execution phases use the newly fetched IR.
    const op=state.ir>>5;
    const c=controls(op,t,2,0);
    check(c.drivers.length<=1,'execution single driver');
    const value=busValue(c.drivers[0],state,sw,c);
    for(const reg of c.capture) {
      check(Number.isInteger(value),'captured defined bus');
      if(reg==='AR')state.ar=value;
      if(reg==='IR')state.ir=value;
      if(reg==='DR2')state.b=value;
      if(reg==='AC')state.ac=value;
      if(reg==='OUT')state.out=value;
    }
    if(c.pcInc)state.pc=(state.pc+1)&255;
    if(c.shiftClock) {
      if(c.shiftMode===3)state.sh=value;
      else if(c.shiftMode===1)state.sh=((state.sh<<1)|(state.sh>>7))&255;
      else if(c.shiftMode===2)state.sh=(state.sh>>1)|((state.sh&1)<<7);
    }
    if(c.write) {
      const hold=controls(state.ir>>5,t,3,1);
      eq(busValue(hold.drivers[0],state,sw,hold),value,'RAM data retained through P3');
      state.ram[state.ar]=value;
    }
    trace.push({t,source:c.drivers[0]||null,value:value??null,ac:state.ac,pc:state.pc,ir:state.ir});
  }
  return trace;
}
function fresh(){return {pc:128,ar:0,ir:0,ac:0,b:0,sh:0,out:0,ram:new Uint8Array(256)};}
for(let op=0;op<8;op++)for(let a=0;a<256;a++) {
  const b=(a*73+19)&255, sw=(a*17+7)&255;
  const st=fresh(); st.ac=a;st.b=(b+1)&255;st.ram[128]=(op<<5)|14;st.ram[14]=b;
  const trace=executeOne(st,sw);
  const want=[sw,(a+b)&255,(a-b)&255,a,b,left(a),right(a),a][op];
  eq(st.ac,want,'instruction AC op='+op);
  eq(st.pc,129,'one fetch increments PC once');
  if(op===3)eq(st.ram[14],a,'STA destination');
  if(op===7)eq(st.out,a,'OUT destination');
}

// Real half-cycle order for reset startup and two complete main cycles.
let sub=0,raw=0,firstActive=null;
const phaseTrace=[];
for(let edge=0;edge<72;edge++) {
  const clk=edge%2===0?1:0;
  if(clk)sub=(sub+1)&3;
  if(!clk && sub===0) {
    const before=controls(0,(raw+7)&7,sub,clk);
    eq(before.drivers.length,0,'blank before main counter transition');
    raw=(raw+1)&7;
  }
  const t=(raw+7)&7,c=controls(0,t,sub,clk);
  if(c.k && t===0 && firstActive===null)firstActive=edge;
  if(edge<16)phaseTrace.push({edge,clk,p:sub,raw,t,window:c.window,k:c.k,drivers:c.drivers});
  if(sub===0)eq(c.drivers.length,0,'P0 blank after transition');
}
check(firstActive!==null,'first fetch reached');
eq(phaseTrace.filter(x=>x.k && x.t===7).length,1,'initial T7 idle sampling window');
check(!phaseTrace.slice(0,7).some(x=>x.drivers.length),'no startup drive before first T0');

// Demonstration: finite six-instruction segment; stop without executing uninitialized address06.
const demo=fresh();demo.pc=0;
for(const [addr,value]of [[0,0],[1,0x2e],[2,0xa0],[3,0x6f],[4,0x8f],[5,0xe0],[14,3],[15,0]])demo.ram[addr]=value;
const demoTrace=[];
for(let n=0;n<6;n++) {
  const start=demo.pc; executeOne(demo,5);
  demoTrace.push({instruction:n+1,address:start,ir:demo.ir,pc:demo.pc,ac:demo.ac,out:demo.out,m0f:demo.ram[15]});
}
eq(demoTrace.map(x=>x.ac).join(','),'5,8,16,16,16,16','demo AC sequence');
eq(demo.pc,6,'demo end PC');eq(demo.out,16,'demo display');eq(demo.ram[15],16,'demo storage');

console.log(JSON.stringify({status:'PASS',assertions,controlCells:512,arithmeticPairs:65536,arithmeticCases:131072,shiftCases:512,instructionCases:2048,phaseTrace,demoTrace,limitations:['ideal gate delays only','does not prove Proteus pin models, timing widths or physical wiring','mode changes permitted only at P0 with CLK=0 and no pending manual write']},null,2));
