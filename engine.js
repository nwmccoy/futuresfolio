(function(root){
'use strict';
const norm=s=>String(s??'').trim().toLowerCase().replace(/[^a-z0-9]/g,'');
function number(x){let s=String(x??'').trim();if(!s||s==='--'||s==='—'||s.includes('%'))return null;s=s.replace(/[$,\s]/g,'').replace(/^\((.*)\)$/,'-$1');return Number.isFinite(+s)?+s:null}
function csv(text){let rows=[],row=[],cell='',q=false;const delim=text.split(/\r?\n/,1)[0].includes('\t')?'\t':text.split(/\r?\n/,1)[0].includes(';')?';':',';for(let i=0;i<text.length;i++){let c=text[i];if(c==='"'){if(q&&text[i+1]==='"'){cell+='"';i++}else q=!q}else if(c===delim&&!q){row.push(cell);cell=''}else if((c==='\r'||c==='\n')&&!q){if(c==='\r'&&text[i+1]==='\n')i++;row.push(cell);rows.push(row);row=[];cell=''}else cell+=c}if(cell||row.length){row.push(cell);rows.push(row)}return rows}
function timestamp(raw){let s=String(raw??'').trim(),m=s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2})(\.\d+)?)?\s*(AM|PM)?)?$/i);let y,mo,d,h=0,mi=0,sec=0,ms='';if(m){[,mo,d,y,h=0,mi=0,sec=0,ms='']=m;let amp=m[8];if(amp)h=+h%12+(amp.toUpperCase()==='PM'?12:0);if(String(y).length===2)y='20'+y}else{m=s.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?)?$/);if(!m)return '';[,y,mo,d,h=0,mi=0,sec=0,ms='']=m}let z=n=>String(n).padStart(2,'0');let date=new Date(Date.UTC(+y,+mo-1,+d,+h,+mi,+sec));if(date.getUTCFullYear()!==+y||date.getUTCMonth()+1!==+mo||date.getUTCDate()!==+d||date.getUTCHours()!==+h||date.getUTCMinutes()!==+mi||date.getUTCSeconds()!==+sec)return '';return y+'-'+z(mo)+'-'+z(d)+'T'+z(h)+':'+z(mi)+':'+z(sec)+(ms||'')}
const specs={MNQ:[2,.25],NQ:[20,.25],MES:[5,.25],ES:[50,.25],M2K:[5,.1],RTY:[50,.1],MYM:[.5,1],YM:[5,1],MGC:[10,.1],GC:[100,.1],MCL:[100,.01],CL:[1000,.01]};
function rootSymbol(s){s=String(s??'').toUpperCase().trim().replace(/^\//,'');let m=s.match(/^([A-Z0-9]+?)[FGHJKMNQUVXZ]\d{1,4}$/);if(m)return m[1];return s.split(/[\s-]/)[0]}
const round=x=>Math.round((x+Number.EPSILON)*100)/100;
function spec(s){return specs[rootSymbol(s)]??[null,null]}
const contractLabel=t=>t.symbol;
function parsePerformance(text,account='NinjaTrader',mode='auto'){
 let rows=csv(text.replace(/^\uFEFF/,'')),head=null,format='',trades=[],warnings=[],invalid=0,ambiguous=0,mismatch=0,counts=new Map();
 for(let row of rows){let h=row.map(norm);if(h.includes('symbol')&&h.includes('buyprice')&&h.includes('sellprice')&&h.includes('pnl')){head=h;format='performance';continue}if((h.includes('instrument')||h.includes('symbol'))&&h.includes('entryprice')&&h.includes('exitprice')&&(h.includes('profit')||h.includes('netprofit')||h.includes('pnl'))){head=h;format='desktop';continue}if(!head||!row.some(x=>x.trim()))continue;
 const get=(...keys)=>{let i=keys.map(norm).map(k=>head.indexOf(k)).find(i=>i>=0);return i==null?'':String(row[i]??'').trim()};
 const symbol=get('Instrument','Symbol').toUpperCase(),acct=get('Account','Account name')||account,qty=number(get('Qty','Quantity','Contracts'));let entry,exit,entryDate,exitDate,dir,reported=number(get('PnL','Profit','Net profit','Net P&L')),commission=number(get('Commission','Commissions','Fees','Total fees')),buyId=get('buyFillId'),sellId=get('sellFillId');
 if(format==='performance'){let buy=timestamp(get('boughtTimestamp')),sell=timestamp(get('soldTimestamp')),bp=number(get('buyPrice')),sp=number(get('sellPrice'));if(buy&&sell&&buy!==sell){dir=buy<sell?1:-1;entryDate=dir===1?buy:sell;exitDate=dir===1?sell:buy;entry=dir===1?bp:sp;exit=dir===1?sp:bp}else if(buy&&sell&&buy===sell){ambiguous++;continue}}
 else{entryDate=timestamp(get('Entry time','Entry date','Entry datetime'));exitDate=timestamp(get('Exit time','Exit date','Exit datetime'));entry=number(get('Entry price'));exit=number(get('Exit price'));let side=norm(get('Market pos.','Market position','Side','Direction'));dir=side==='long'||side==='buy'?1:side==='short'||side==='sell'?-1:0}
 if(!symbol||!acct||!Number.isInteger(qty)||qty<=0||entry==null||exit==null||reported==null||!dir||!entryDate||!exitDate||exitDate<entryDate){invalid++;continue}
 const [multiplier,tick]=spec(symbol),tickSize=number(get('_tickSize','Tick size'))||tick;
 const computed=multiplier==null?null:round((exit-entry)*dir*qty*multiplier);
 let basis=mode==='net'?'net':mode==='gross'?'gross':format==='performance'?'gross':head.includes('netprofit')?'net':'unknown';
 commission=commission==null?null:Math.abs(commission);
 if(mode==='auto'&&computed!=null){if(Math.abs(reported-computed)<.011)basis='gross';else if(commission!=null&&Math.abs(reported-(computed-commission))<.011)basis='net';else if(format==='performance'){basis='unknown';mismatch++}}
 if(format==='desktop'&&mode==='auto'&&basis==='unknown')mismatch++;
 let key=format==='performance'&&buyId&&sellId?JSON.stringify([acct,symbol,buyId,sellId,qty]):JSON.stringify([acct,symbol,dir,qty,entry,exit,entryDate,exitDate]);let n=(counts.get(key)||0)+1;counts.set(key,n);
 trades.push({id:'nt:'+key+'#'+n,source:format,account:acct,symbol,side:dir===1?'Long':'Short',dir,shares:qty,contracts:qty,entry,exit,entryDate,exitDate,reported,commission,basis,multiplier,tickSize,buyId,sellId,strategy:get('Strategy'),entryName:get('Entry name'),exitName:get('Exit name'),mae:number(get('MAE')),mfe:number(get('MFE')),etd:number(get('ETD'))});
 }
 if(!format)warnings.push('Unsupported CSV. Use NinjaTrader Performance matched buy/sell CSV or Trade Performance → Trades in Currency.');
 if(invalid)warnings.push(invalid+' rows skipped: incomplete, invalid or non-currency trade records.');
 if(ambiguous)warnings.push(ambiguous+' same-timestamp buy/sell rows skipped because entry direction could not be determined.');
 if(mismatch)warnings.push(mismatch+' rows have an uncertain profit basis. Review gross/net setting and reconcile with NinjaTrader.');
 return {trades,warnings,format};
}
function merge(old,next){let m=new Map(old.map(t=>[t.id,t]));for(let t of next)m.set(t.id,t);return [...m.values()]}
function metrics(t,n={},settings={}){
 let root=rootSymbol(t.symbol),pv=number(n.pointValue)??t.multiplier,feeRate=number(settings.fees?.[root]),fees=t.commission??(feeRate==null?null:feeRate*t.contracts),net=t.basis==='gross'?round(t.reported-(fees??0)):t.reported,feeKnown=t.basis==='net'||(t.basis==='gross'&&fees!=null);
 let stop=number(n.stop),riskDollars=number(n.riskDollars),risk=riskDollars>0?riskDollars:stop!=null&&pv>0&&(t.dir===1?stop<t.entry:stop>t.entry)?Math.abs(t.entry-stop)*t.contracts*pv:null;
 const seconds=Math.max(0,(Date.parse(t.exitDate+'Z')-Date.parse(t.entryDate+'Z'))/1000),points=(t.exit-t.entry)*t.dir;
 return {...t,...n,multiplier:pv,net,feeKnown,fees,risk,r:risk?net/risk:null,seconds,days:seconds/86400,points,ticks:t.tickSize?points/t.tickSize:null};
}
const api={csv,number,timestamp,rootSymbol,spec,contractLabel,parsePerformance,merge,metrics,round};if(typeof module!=='undefined')module.exports=api;else root.Engine=api;
})(typeof window!=='undefined'?window:globalThis);
