/* Writes the values entered in MeiboCrm into the cells of the printed sheet (the sheet itself is meibo's own).
   Column order (19 cells per person row): 0 帳面 1 利用 2 番号 3 氏名 4 泊/通 5 送迎 6 最終排便 7 排便日数 8 注意点
   9 バイタル 10 食事(朝/昼/夕 boxes) 11 おやつ 12 服薬 13 臨薬 14 口腔ケア 15 整容 16 入浴 17 アクト 18 請求関係 */
function fillEntries(root, ENT){
  var norm=function(s){return String(s||'').replace(/[\s\u3000]/g,'');};
  var byName={}; Object.keys(ENT||{}).forEach(function(k){byName[norm(k)]=ENT[k];});
  var fit=function(box,text,where){
    var s=document.createElement('span'); s.textContent=text;
    s.style.cssText='position:absolute;left:1px;right:1px;white-space:nowrap;overflow:hidden;text-align:center;pointer-events:none;color:#0b4fb3;font-family:sans-serif;line-height:1;'+
      (where==='bottom'?'bottom:0;':'top:50%;transform:translateY(-50%);');
    box.appendChild(s);
    var fs=9; s.style.fontSize=fs+'px';
    while(fs>3 && (s.scrollWidth>box.clientWidth-2 || s.scrollHeight>box.clientHeight-1)){ fs-=0.5; s.style.fontSize=fs+'px'; }
  };
  var rows=root.querySelectorAll('tr');
  for(var r=0;r<rows.length;r++){
    var tds=rows[r].querySelectorAll(':scope > td'); if(tds.length<19) continue;
    var e=byName[norm(tds[3].textContent)]; if(!e) continue;
    var cell=function(i){tds[i].style.position='relative';return tds[i];};
    if(e.send) fit(cell(5), e.send);
    if(e.lastBm) fit(cell(6), e.lastBm);
    if(e.bmDays) fit(cell(7), e.bmDays+' 日');
    if(e.bpU) fit(cell(9), e.bpU+(e.bpL?'/'+e.bpL:'')+(e.pul?'  P '+e.pul:'')+(e.kt?'  '+e.kt+'°':''));
    // meals: the three boxes of the 食事 cell, in the order 朝 昼 夕
    var boxes=tds[10].querySelectorAll('i'); var M=['朝','昼','夕'];
    for(var m=0;m<3;m++){
      var b=boxes[m]; if(!b) continue; b.style.position='relative';
      if(e['meal.'+M[m]+'.x']==='1') fit(b,'X');
      else if(e['meal.'+M[m]+'.a']!==undefined && e['meal.'+M[m]+'.a']!=='') fit(b, e['meal.'+M[m]+'.a']+'/'+(e['meal.'+M[m]+'.b']||''));
    }
    if(e.oyatsu) fit(cell(11), e.oyatsu);
    if(e.rinyaku) fit(cell(13), e.rinyaku);
    var oral=M.filter(function(k){return e['oral.'+k]==='1';});
    if(oral.length) fit(cell(14), '✓ '+oral.join(' '), 'bottom');
    var seiyo=['髭剃り','爪切り'].filter(function(k){return e['seiyo.'+k]==='1';});
    if(seiyo.length) fit(cell(15), '✓ '+seiyo.join(' '), 'bottom');
    if(e.bath==='1') fit(cell(16), '✓');
    var acts=[1,2,3,4,5,6,7].filter(function(i){return e['act.'+i]==='1';});
    if(acts.length) fit(cell(17), '済 '+acts.join(','), 'bottom');
    var bills=['電気器具','洗濯'].filter(function(k){return e['bill.'+k]==='1';});
    var billTxt=bills.join(' ')+(e.wash?' '+e.wash:'');
    if(billTxt.trim()) fit(cell(18), billTxt.trim());
  }
}
