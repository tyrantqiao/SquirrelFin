const App=(()=>{
 'use strict';
 const $=id=>document.getElementById(id);
 const today=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;};
 const uid=()=>crypto.randomUUID?crypto.randomUUID():Date.now().toString(36)+Math.random().toString(36).slice(2);
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const native=typeof LocalDevice!=='undefined';
 let state=Fin.blank(),page='overview',filter='all',hidden=false,storageError=false,ledgerFilter='all',ledgerDate=today(),ledgerPeriod='month',ledgerQuery='',ledgerListPage=1,ledgerImportDraft={text:'',rows:[],errors:[]},overviewFilter='all',overviewPage=1,overviewMonth=today().slice(0,7),assetHistoryMonths=6,assetSpendingWindow='month';
 const money=n=>hidden?'••••':new Intl.NumberFormat('zh-CN',{minimumFractionDigits:2,maximumFractionDigits:2}).format(n/100);
 const pct=n=>hidden?'••••':n===null?'—':(n*100).toFixed(2)+'%';
 const meta={cash:['现金账户','▤'],investment:['投资理财','↗'],item:['贵重物品','◇'],debt:['负债','▥']};
 const types={income:'收入',expense:'支出',transfer:'转账',deposit:'投资追加',withdraw:'投资取出'};
 const incomeIcons={'工资':'💼','奖金':'🏆','红包':'🧧','福利':'🎁','兼职':'🛠','投资收益':'📈','报销':'🧾','其他':'···'};
 const txLabel=t=>Fin.walletMovements[t.walletMovement]||types[t.type];
 const walletIcons={recharge:'💳',balanceRefund:'↩️',depositRefund:'🧾',expense:'👛'};
 const walletTile=(key,label)=>'<span aria-hidden="true">'+walletIcons[key]+'</span><small>'+label+'</small>';
 const categoryIcons={'餐饮':'🍜','居住':'🏠','交通':'🚇','购物':'🛍','水电通讯':'💡','医疗':'💊','教育':'📚','健身':'💪','娱乐':'🎮','人情':'🎁','保险':'🛡','其他':'···'};
 function toast(s){$('toast').style.pointerEvents='none';$('toast').textContent=s;$('toast').style.opacity=1;clearTimeout(toast.timer);toast.timer=setTimeout(()=>{$('toast').style.opacity=0;$('toast').style.pointerEvents='none';},5000);}
 function persist(s){Fin.validate(s);const json=JSON.stringify(s);if(native){if(!LocalDevice.save(json))throw Error('保存失败，数据未修改');}else localStorage.setItem('squirrelfin.v1',json);state=s;storageError=false;render();}
 function invalidate(s,t){for(const a of s.assets.filter(a=>a.id===t.asset||a.id===t.to))a.snapshots.filter(v=>v.date>=t.date).forEach(v=>v.confirmed=false);}
 function change(fn){const s=JSON.parse(JSON.stringify(state));const before=new Set(s.transactions.map(t=>t.id));fn(s);s.transactions.filter(t=>!before.has(t.id)).forEach(t=>invalidate(s,t));Fin.checkWalletBalances(state,s);Fin.markActivitySaved(state,s);overviewPage=1;persist(s);}
 function modal(title,html){$('modal-title').textContent=title;$('modal-body').innerHTML=html;$('modal').classList.remove('light-entry','month-picker','asset-entry','energy-editor','wallet-entry');$('modal').classList.toggle('has-form',html.includes('id="entry-form"'));if(!$('modal').open)$('modal').showModal();$('modal-body').scrollTop=0;}
 const close=()=>$('modal').close();
 function back(){if($('modal').open){close();return true;}if(page!=='overview'){page='overview';render();return true;}return false;}
 const btn=(action,label,cls='primary',extra='')=>`<button type="button" class="${cls}" data-action="${action}" ${extra}>${label}</button>`;
 const empty=(title,desc,action,label)=>`<div class="empty"><div class="empty-symbol">♧</div><h3>${title}</h3><div class="muted">${desc}</div>${action?btn(action,label):''}</div>`;
 function totals(at=today()){const t={cash:0,investment:0,item:0,debt:0};state.assets.forEach(a=>t[a.kind]+=Fin.balance(state,a,at));t.financial=t.cash+t.investment-t.debt;t.net=t.financial+t.item;return t;}
 function row(a){const last=[...a.snapshots].sort((x,y)=>x.date.localeCompare(y.date)).at(-1);return `<div class="row clickable" data-action="detail" data-id="${esc(a.id)}" role="button" tabindex="0"><div class="asset-icon ${a.kind}">${meta[a.kind][1]}</div><div class="row-main"><h3>${esc(a.name)}</h3><div class="muted">${esc(a.wallet?'小钱包':a.place||'未填写位置')}<span class="tag">${esc(a.risk)}</span></div></div><div class="row-right"><div class="money">${a.kind==='debt'?'−':''}¥ ${money(Fin.balance(state,a,today()))}</div><div class="muted">${last.date.slice(5)} 更新</div>${assetEnergyLine(a)}</div></div>`;}
 function nav(){const tabs=[['overview','◫','总览'],['assets','▤','资产'],['ledger','≡','记账']];const html=tabs.map(([p,icon,label])=>`<a href="#${p}" class="nav-link ${page===p?'active':''}" data-action="nav" data-page="${p}"><span class="nav-symbol">${icon}</span>${label}</a>`).join('');$('desktop-nav').innerHTML=html;$('mobile-nav').innerHTML=html;}
 let activityPeriod='week',activityDate='',activityQuery='';
 function getActivity(){
  const date=today(),r=Fin.periodActivity(state,activityPeriod,activityDate||date,date,overviewFilter,overviewPage,activityQuery);
  overviewPage=r.page;
  return r;
 }
 function overviewActivity(){
 const r=getActivity();
 return '<section class="card overview-activity" aria-label="报表明细"><div class="section-head"><div><h2>报表明细</h2><p class="muted">'+r.start+' — '+r.end+'</p></div>'+btn('overview-report','完整报表','text-button')+'</div><div class="activity-controls"><select id="activity-period" aria-label="明细周期">'+[['week','按周'],['month','按月'],['year','按年']].map(([v,label])=>'<option value="'+v+'" '+(activityPeriod===v?'selected':'')+'>'+label+'</option>').join('')+'</select><input id="activity-date" type="date" aria-label="选择区间内的日期" min="1900-01-01" max="'+today()+'" value="'+(activityDate||today())+'"></div><input id="activity-search" type="search" aria-label="搜索报表明细" placeholder="搜索备注、分类、账户或日期" maxlength="100" value="'+esc(activityQuery)+'"><div class="tabs activity-tabs" aria-label="明细类型">'+[['all','全部'],['assets','资产变更'],['income','收入'],['expense','支出']].map(([v,l])=>btn('overview-filter',l,'tab '+(v===overviewFilter?'active':''),'data-filter="'+v+'" aria-pressed="'+(v===overviewFilter)+'"')).join('')+'</div><div id="activity-results">'+activityResults(r)+'</div><details class="activity-notes"><summary>明细说明</summary><p class="disclosure">每周从周一算起。按日期从新到旧排列，同日最新保存的记录在前；旧记录无保存时间时按存储顺序倒序展示。资产变更展示已保存的盘点、估值及转账、投资流水；估值显示记录金额，非收益。修改同日估值会替换原记录，此处不保留编辑日志。</p></details></section>';
 }
 function activityResults(r){
 return '<div class="activity-list">'+(r.rows.map(v=>{
 const a=state.assets.find(a=>a.id===v.asset),isSnapshot=v.record==='snapshot',label=isSnapshot?(v.opening?'初始盘点':'估值更新'):v.linked?'关联资金转出':txLabel(v),name=isSnapshot?(a?.name||'资产'):(v.note||v.category||label),prefix=isSnapshot?'':v.type==='transfer'?'':(['income','deposit'].includes(v.type)?'+':'−');
 return '<button class="analysis-row activity-row" data-action="'+(isSnapshot?'detail':'tx-detail')+'" data-id="'+esc(isSnapshot?v.asset:v.id)+'"><span class="activity-icon '+v.kind+'" aria-hidden="true">'+(isSnapshot?'◇':v.kind==='expense'?(Fin.expenseCategories.includes(v.category)?categoryIcons[v.category]:categoryIcons['其他']):v.kind==='income'?(Object.hasOwn(incomeIcons,v.category)?incomeIcons[v.category]:'↙'):v.walletMovement?'👛':'⇄')+'</span><span class="activity-text"><strong>'+esc(name)+'</strong><small>'+v.date+' · '+label+(v.category&&v.category!==name?' · '+esc(v.category):'')+(!isSnapshot&&a?' · '+esc(a.name):'')+(v.to?' → '+esc(state.assets.find(a=>a.id===v.to)?.name||'账户'):'')+'</small></span><span class="analysis-value '+(v.kind==='income'?'income':v.kind==='expense'?'expense':'')+'">'+prefix+'¥ '+money(v.amount)+(isSnapshot?'<small>记录金额</small>':'')+'</span></button>';
 }).join('')||'<div class="activity-empty"><span class="empty-nest"><img src="squirrel.svg" alt=""></span><strong>'+(activityQuery.trim()?'未找到匹配记录':'此区间暂无记录')+'</strong></div>')+'</div><nav class="activity-pagination" aria-label="明细分页">'+btn('overview-page','上一页','secondary','data-page="'+(r.page-1)+'" '+(r.page===1?'disabled':''))+'<span class="muted" aria-live="polite">'+r.page+' / '+r.pages+' 页 · '+(hidden?'••••':r.count)+' 条</span>'+btn('overview-page','下一页','secondary','data-page="'+(r.page+1)+'" '+(r.page===r.pages?'disabled':''))+'</nav>';
 }
 let applyMonthPicker=null;
 function chooseOverviewMonth(){
  const current=today().slice(0,7),maxYear=Number(current.slice(0,4)),maxMonth=Number(current.slice(5));let year=Number(overviewMonth.slice(0,4)),month=Number(overviewMonth.slice(5));
  const years=Array.from({length:maxYear-1899},(_,i)=>1900+i),months=Array.from({length:12},(_,i)=>i+1);
  const column=(key,label,values)=>'<div class="month-wheel-column"><span class="wheel-label">'+label+'</span><div class="month-wheel-frame"><div id="wheel-'+key+'" class="month-wheel" role="listbox" aria-label="'+label+'" tabindex="0">'+values.map(v=>'<button type="button" id="wheel-'+key+'-'+v+'" role="option" aria-selected="false" tabindex="-1" data-value="'+v+'">'+v+(key==='year'?' 年':' 月')+'</button>').join('')+'</div><div class="wheel-selection" aria-hidden="true"></div></div></div>';
  modal('选择年月','<p class="muted">上下滑动选择年份和月份</p><div class="month-wheels">'+column('year','年份',years)+column('month','月份',months)+'</div><p id="wheel-value" class="wheel-value" role="status"></p><div class="month-picker-actions">'+btn('close','取消','secondary')+btn('month-picker-apply','确定','primary')+'</div>');$('modal').classList.add('month-picker');
  const y=$('wheel-year'),m=$('wheel-month');
  const refresh=()=>{for(const [el,value] of [[y,year],[m,month]]){el.setAttribute('aria-activedescendant',el.id+'-'+value);el.querySelectorAll('button').forEach(b=>{b.setAttribute('aria-selected',String(Number(b.dataset.value)===value));if(el===m)b.disabled=year===maxYear&&Number(b.dataset.value)>maxMonth;});}$('wheel-value').textContent=year+' 年 '+String(month).padStart(2,'0')+' 月';};
  const select=(el,index)=>{if(!el.isConnected)return;const values=el===y?years:months,value=values[Math.max(0,Math.min(values.length-1,index))];if(el===y){year=value;if(year===maxYear&&month>maxMonth){month=maxMonth;m.scrollTop=(month-1)*44;}}else{month=Math.min(value,year===maxYear?maxMonth:12);if(month!==value)m.scrollTop=(month-1)*44;}refresh();};
  for(const el of [y,m]){let timer;el.addEventListener('scroll',()=>{clearTimeout(timer);timer=setTimeout(()=>select(el,Math.round(el.scrollTop/44)),80);});el.addEventListener('click',e=>{const b=e.target.closest('button');if(!b||b.disabled)return;const index=el===y?Number(b.dataset.value)-1900:Number(b.dataset.value)-1;el.scrollTop=index*44;select(el,index);});el.addEventListener('keydown',e=>{let index=el===y?year-1900:month-1;if(e.key==='ArrowDown')index++;else if(e.key==='ArrowUp')index--;else if(e.key==='Home')index=0;else if(e.key==='End')index=el===y?years.length-1:(year===maxYear?maxMonth:12)-1;else return;e.preventDefault();select(el,index);el.scrollTop=(el===y?year-1900:month-1)*44;});}
  refresh();y.scrollTop=(year-1900)*44;m.scrollTop=(month-1)*44;y.focus();
  applyMonthPicker=()=>{select(y,Math.round(y.scrollTop/44));select(m,Math.round(m.scrollTop/44));const value=year+'-'+String(month).padStart(2,'0');if(!Fin.validDate(value+'-01')||value>current)throw Error('请选择有效年月');overviewMonth=value;close();render();$('overview-month').focus();};
 }
 function overviewTrends(r){
  const series={income:[0],expense:[0],net:[0]};let income=0,expense=0;
  for(const b of r.buckets){income+=b.income;expense+=b.expense;series.income.push(income);series.expense.push(expense);series.net.push(income-expense);}
  const values=Object.values(series).flat(),min=Math.min(0,...values),max=Math.max(0,...values),y=v=>max===min?24:44-(v-min)/(max-min)*40;
  return (key,label)=>{if(hidden)return '<div class="metric-trend-placeholder">防窥已隐藏趋势</div>';if(!r.count)return '<div class="metric-trend-placeholder">暂无记录</div>';
   const sampled=series[key].map((v,i)=>({v,i})).filter(p=>p.i===0||p.i===series[key].length-1||p.i%Math.ceil((series[key].length-1)/5)===0);const points=sampled.map(({v,i})=>(4+i/(series[key].length-1)*112).toFixed(2)+','+y(v).toFixed(2)).join(' '),last=series[key].at(-1);
   return '<div class="metric-trend"><svg viewBox="0 0 120 48" preserveAspectRatio="none" role="img" aria-label="'+label+'月内每日累计趋势，'+r.start+' 至 '+r.end+'"><line x1="4" y1="'+y(0).toFixed(2)+'" x2="116" y2="'+y(0).toFixed(2)+'" class="spark-zero"/><polygon points="'+points+' 116,'+y(0).toFixed(2)+' 4,'+y(0).toFixed(2)+'" class="spark-area"/><polyline points="'+points+'" class="spark-line" pathLength="1"/><circle cx="116" cy="'+y(last).toFixed(2)+'" r="2.5" class="spark-end"/></svg><small>累计概略</small></div>';
  };
 }
 function alignOverviewAmounts(){
  const table=document.querySelector('.overview-table');if(!table)return;
  table.querySelectorAll('.metric-scroll-note').forEach(e=>e.remove());table.classList.remove('wide-amounts');
  const amounts=[...table.querySelectorAll('.metric-amount')],numbers=amounts.map(e=>e.querySelector('.metric-number'));
  amounts.forEach(e=>e.classList.remove('amount-scroll'));numbers.forEach(e=>{e.style.fontSize='';e.textContent=e.dataset.fullAmount;});
  if(numbers.some((e,i)=>e.scrollWidth>amounts[i].clientWidth+1))numbers.forEach(e=>e.textContent=e.dataset.fullAmount.replaceAll(',',''));
  const base=parseFloat(getComputedStyle(numbers[0]).fontSize),ratio=Math.min(1,...numbers.map((e,i)=>amounts[i].clientWidth/Math.max(1,e.scrollWidth))),size=Math.max(16,Math.floor(base*ratio*10)/10);
  numbers.forEach(e=>e.style.fontSize=size+'px');
  amounts.forEach((amount,i)=>{if(numbers[i].scrollWidth>amount.clientWidth+1){amount.classList.add('amount-scroll');const note=document.createElement('small');note.className='metric-scroll-note';note.textContent='滑动看全额';amount.after(note);}});
 }
 function stepOverviewMonth(delta,focusDial=false){const date=new Date(overviewMonth+'-01T00:00:00Z');date.setUTCMonth(date.getUTCMonth()+delta);const value=date.toISOString().slice(0,7);if(value<'1900-01'||value>today().slice(0,7))return;overviewMonth=value;render();(focusDial?document.querySelector('.home-month-dial'):document.querySelector('[data-action="overview-month-step"][data-delta="'+delta+'"]')).focus();}
 function overviewMetric(e){
  const key=e.dataset.metric,r=Fin.ledgerReport(state,'month',overviewMonth+'-01',today()),labels={income:'收入',expense:'支出',net:'结余'},rows=r.rows.filter(t=>key==='net'||t.type===key).sort((a,b)=>b.date.localeCompare(a.date));
  modal(overviewMonth.replace('-',' 年 ')+' 月 · '+labels[key],'<p class="metric-detail-summary">'+labels[key]+' <strong>¥ '+money(r[key])+'</strong></p><p class="muted">'+r.start+' — '+r.end+'</p>'+ (rows.map(t=>'<button class="analysis-row" data-action="tx-detail" data-id="'+esc(t.id)+'"><span><strong>'+esc(t.note||(t.type==='income'?Fin.incomeSource(t):t.category)||types[t.type])+'</strong><small>'+t.date+' · '+types[t.type]+'</small></span><span class="money">'+(t.type==='income'?'+':'−')+'¥ '+money(t.amount)+'</span></button>').join('')||'<div class="activity-empty"><span class="empty-nest"><img src="squirrel.svg" alt=""></span><strong>这个月还没有'+(key==='net'?'收支':labels[key])+'记录</strong></div>')+'<p class="disclosure">仅包含已记录的收入与消费支出，结余不代表资产余额或投资收益。</p>');
 }
 function overview(){
 const r=Fin.ledgerReport(state,'month',overviewMonth+'-01',today()),current=overviewMonth===today().slice(0,7),trend=overviewTrends(r);
 const cells=entries=>entries.map(([label,value,key])=>'<td class="'+key+'"><button class="metric-open" data-action="overview-metric" data-metric="'+key+'" aria-label="'+label+' '+(hidden?'金额已隐藏':money(value)+' 元')+'，查看流水"><span class="metric-label"><i aria-hidden="true">'+({income:'↙',expense:'↗',net:'≈'})[key]+'</i>'+label+'<span class="metric-chevron" aria-hidden="true">›</span></span><strong class="metric-amount"><small class="metric-currency">¥</small><span class="metric-number" data-full-amount="'+esc(money(value))+'">'+money(value)+'</span></strong>'+trend(key,label)+'</button></td>').join('');
 return (state.demo?'<div class="demo-label">示例账本 · 数据与备份中可清空</div>':'')+
 '<section class="card overview-combined" aria-label="月度收支"><div class="home-layout"><div class="home-month-dial" aria-label="月份弧形转盘"><div class="dial-arc" aria-hidden="true"><span class="dial-hand" data-dial-angle="'+(Number(overviewMonth.slice(5))-1)*180/11+'"></span></div>'+btn('overview-month-step','‹','month-arrow dial-prev','data-delta="-1" aria-label="上个月" '+(overviewMonth==='1900-01'?'disabled':''))+btn('overview-month-picker','<small>'+overviewMonth.slice(0,4)+' 年</small><strong>'+Number(overviewMonth.slice(5))+'<small>月</small></strong>','month-picker-trigger dial-center','id="overview-month" aria-haspopup="dialog" aria-label="选择年月，当前 '+overviewMonth+'"')+btn('overview-month-step','›','month-arrow dial-next','data-delta="1" aria-label="下个月" '+(current?'disabled':''))+'</div><div class="home-summary"><div class="overview-top-actions"><div><h2>收支手账</h2><span class="muted">'+(current?'本月 · 截至今日':r.end)+(current?'': ' · '+btn('overview-current','回到本月','text-button'))+'</span></div>'+btn('add-entry','＋ 记一笔','primary overview-entry')+'</div><table class="overview-table"><caption>'+overviewMonth.replace('-',' 年 ')+' 月 · 收支概览</caption><tbody><tr class="overview-cash-row" aria-label="所选月份收支">'+cells([['收入',r.income,'income'],['支出',r.expense,'expense'],['结余',r.net,'net']])+'</tr></tbody></table></div></div><details class="overview-notes"><summary>统计口径与趋势说明</summary><p class="disclosure">折线是月内累计金额的抽样概略图，起点为月初零值，末点对应上方金额；三图使用相同纵轴尺度，日内细节不展示。未记账日期沿用前日累计，不表示实际没有收支。</p><p class="disclosure">收支按所选月份统计，当前月截至今日；仅包含已记录收入与消费支出，不含转账和投资资金。收支结余不代表投资收益或净资产变化，无记录不代表实际无收支。</p></details></section>'+overviewActivity();
 }
 const reportAmount=v=>v===null?'—':'¥ '+money(v);
 function dataTable(headers,rows,caption){return '<div class="data-table-wrap" tabindex="0" role="region" aria-label="'+esc(caption)+'"><table class="data-table"><caption>'+esc(caption)+'</caption><thead><tr>'+headers.map(h=>'<th scope="col">'+esc(h)+'</th>').join('')+'</tr></thead><tbody>'+(rows.length?rows.map(c=>'<tr>'+c.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join(''):'<tr><td colspan="'+headers.length+'" class="muted">暂无记录</td></tr>')+'</tbody></table></div>';}
 function assetPie(r){
 const parts=[['cash','现金',Math.max(0,r.totals.cash)],['investment','投资',Math.max(0,r.totals.investment)],['item','实物',Math.max(0,r.totals.item)]],total=parts.reduce((n,p)=>n+p[2],0);if(hidden)return '<div class="asset-chart-empty">防窥已开启，分布图已隐藏</div>';if(!total)return '<div class="asset-chart-empty">暂无正值资产可绘制饼图</div>';
 let angle=-Math.PI/2;const slices=parts.map(([key,label,value],i)=>{if(!value)return '';const delta=value/total*Math.PI*2,x1=100+82*Math.cos(angle),y1=100+82*Math.sin(angle);angle+=delta;const x2=100+82*Math.cos(angle),y2=100+82*Math.sin(angle),title='<title>'+label+' · '+pct(value/total)+' · ¥ '+money(value)+'</title>';return value===total?'<circle class="pie-'+i+'" cx="100" cy="100" r="82">'+title+'</circle>':'<path class="pie-'+i+'" d="M100 100 L'+x1.toFixed(2)+' '+y1.toFixed(2)+' A82 82 0 '+(delta>Math.PI?1:0)+' 1 '+x2.toFixed(2)+' '+y2.toFixed(2)+' Z">'+title+'</path>';}).join('');
 return '<div class="asset-pie-layout"><svg class="asset-pie" viewBox="0 0 200 200" role="img" aria-label="现金、投资和实物资产分布，不含负债">'+slices+'</svg><div class="asset-pie-legend">'+parts.map(([key,label,value],i)=>btn('filter','<span class="pie-dot pie-'+i+'" aria-hidden="true"></span><span>'+label+'<small>¥ '+money(value)+'</small></span><strong>'+pct(value/total)+'</strong>','pie-legend-row','data-filter="'+key+'" aria-pressed="'+(filter===key)+'"')).join('')+'</div></div>';
 }
 function assetTrend(h){
 if(hidden)return '<div class="asset-chart-empty">防窥已开启，走势已隐藏</div>';const values=h.points.flatMap(p=>[p.financial,p.net]).filter(v=>v!==null);if(!values.length)return '<div class="asset-chart-empty">暂无可核对的历史盘点</div>';
 let min=Math.min(...values),max=Math.max(...values);if(max===min){const pad=Math.max(100,Math.ceil(Math.abs(max)*.02));min-=pad;max+=pad;}
 const x=i=>60+i/(h.points.length-1)*284,y=v=>142-(v-min)/(max-min)*120,axis=v=>Math.abs(v)>=1000000?(v/1000000).toFixed(1)+'万':(v/100).toFixed(0);let marks='';
 for(const [key,cls] of [['financial','financial-line'],['net','net-line']]){let group=[];const flush=()=>{if(group.length>1)marks+='<polyline class="'+cls+'" points="'+group.join(' ')+'"/>';group=[];};h.points.forEach((p,i)=>{if(p[key]===null){flush();return;}group.push(x(i).toFixed(2)+','+y(p[key]).toFixed(2));marks+='<circle class="'+cls+' trend-point" cx="'+x(i).toFixed(2)+'" cy="'+y(p[key]).toFixed(2)+'" r="3"><title>'+p.date+' · '+(key==='financial'?'金融净资产':'含实物净资产')+' ¥ '+money(p[key])+'</title></circle>';});flush();}
 return '<svg class="asset-trend-svg" viewBox="0 0 360 184" role="img" aria-label="近'+h.months+'个月已登记净资产变化，历史缺失处不连接"><line class="trend-grid" x1="60" x2="344" y1="22" y2="22"/><line class="trend-grid" x1="60" x2="344" y1="142" y2="142"/><text class="trend-axis" x="52" y="26" text-anchor="end">'+axis(max)+'</text><text class="trend-axis" x="52" y="146" text-anchor="end">'+axis(min)+'</text>'+marks+h.points.map((p,i)=>h.months===6||i%2===0||i===h.points.length-1?'<text class="trend-axis" x="'+x(i).toFixed(2)+'" y="168" text-anchor="middle">'+p.date.slice(5,7)+'月</text>':'').join('')+'</svg><div class="asset-line-key"><span>● 金融净资产</span><span>● 含实物净资产</span></div>';
 }
 function assetVisuals(r){
 const h=Fin.assetHistory(state,today(),assetHistoryMonths),rank=r.rows.filter(v=>v.kind!=='debt'&&v.value>0).sort((a,b)=>b.value-a.value),rankTotal=rank.reduce((n,v)=>n+v.value,0);
 return '<div class="asset-visuals"><section class="card asset-pie-card"><div class="section-head"><h2>资产分布</h2><span class="muted">不含负债</span></div>'+assetPie(r)+'<p class="disclosure">按现金、投资和实物的非负合计绘图，实物残值不等于可取用现金；点选图例筛选下方台账。</p><details class="asset-rank"><summary>单项资产占比</summary>'+(hidden?'<p class="muted">防窥已隐藏分布</p>':rank.map(v=>{const a=state.assets.find(a=>a.id===v.id);return '<div class="asset-rank-row"><div>'+btn('detail',esc(a.name),'table-link','data-id="'+esc(v.id)+'"')+'<span>¥ '+money(v.value)+' · '+pct(v.value/rankTotal)+'</span></div><div class="progress"><span data-progress="'+v.value/rankTotal*100+'"></span></div></div>';}).join('')||'<p class="muted">暂无正值资产</p>')+'</details></section><section class="card asset-trend-card"><div class="section-head"><h2>净资产走势</h2><div class="tabs asset-period">'+[6,12].map(n=>btn('asset-history-period',n+'个月','tab '+(assetHistoryMonths===n?'active':''),'data-months="'+n+'" aria-pressed="'+(assetHistoryMonths===n)+'"')).join('')+'</div></div>'+assetTrend(h)+'<p class="disclosure">'+h.points[0].date+' — '+h.at+' · 纵轴自适应。历史取月末，本月截至今日；仅一个历史点时只标记该点，缺失处不连线。余额变化不是投资收益。</p><details class="report-details"><summary>逐月金额表</summary>'+dataTable(['日期','金融净资产','含实物净资产'],h.points.map(p=>[p.date,reportAmount(p.financial),reportAmount(p.net)]),'历史净资产')+'</details></section></div><p class="disclosure asset-history-note">历史按当前仍登记的资产及其盘点、流水重算；任一相关资产缺少当时盘点时，对应净资产显示 —，不回填为零，也不代表已删除资产的完整历史。</p>';
 }
 function assetAnalysis(){
 const r=Fin.assetReport(state,today()),t=r.totals,gross=Math.max(0,t.cash)+Math.max(0,t.investment)+Math.max(0,t.item),investments=r.rows.filter(a=>a.kind==='investment');
 let out='<section class="card asset-report"><div class="section-head"><h2>资产报表</h2><span class="muted">全账本 · '+r.at+'</span></div>'+dataTable(['类别','登记金额','占比'],[['现金',reportAmount(t.cash),pct(gross?Math.max(0,t.cash)/gross:null)],['投资',reportAmount(t.investment),pct(gross?Math.max(0,t.investment)/gross:null)],['实物残值',reportAmount(t.item),pct(gross?Math.max(0,t.item)/gross:null)],['负债',reportAmount(t.debt),'—'],['金融净资产',reportAmount(t.financial),'已扣负债'],['含实物净资产',reportAmount(t.net),'含残值']], '财富结构')+dataTable(['资产 / 更新日','当前金额','较上月末'],r.rows.map(v=>{const a=state.assets.find(a=>a.id===v.id);return [btn('detail',esc(a.name),'table-link','data-id="'+esc(v.id)+'"')+'<small>'+esc(v.lastDate||'无盘点')+(v.stale?' · 待更新':'')+'</small>',reportAmount(v.value),reportAmount(v.delta)];}),'资产余额变化')+dataTable(['投资 / 区间','已核验收益','收益率'],investments.map(v=>{const a=state.assets.find(a=>a.id===v.id),p=v.performance;return [btn('detail',esc(a.name),'table-link','data-id="'+esc(v.id)+'"')+(p?'<small>'+p.first.date+' → '+p.last.date+'</small>':''),p?.complete?reportAmount(p.gain):'待核验',p?.complete?(p.rate!==null?pct(p.rate)+'<small>持有期</small>':p.annual!==null?pct(p.annual)+'<small>历史年化 · XIRR</small>':'不可计算'):'不可计算'];}),'投资收益核验')+'<p class="disclosure">较上月末（'+r.previous+'）金额是余额变化，包含资金进出，不是收益。无历史盘点时显示 —；占比不含负债，仅按非负估值计算。收益按各自核验区间展示，历史年化不代表未来收益。</p></section>';
 return assetEnergyPanel(t)+assetVisuals(r)+out;
 }
 function assets(){return (state.demo?'<div class="demo-label">示例账本</div>':'')+'<div class="toolbar"><div class="tabs">'+[['all','全部'],['cash','现金'],['investment','投资'],['item','实物'],['debt','负债']].map(([f,l])=>btn('filter',l,'tab '+(filter===f?'active':''),'data-filter="'+f+'"')).join('')+'</div>'+btn('add-asset','＋ 登记')+'</div>'+assetAnalysis()+'<section class="card"><div class="section-head"><h2>资产台账</h2></div>'+ (state.assets.filter(a=>filter==='all'||a.kind===filter).map(row).join('')||empty('还没有这类资产','登记金额、位置和风险标签。','add-asset','登记资产'))+'</section>';}
 function reportChange(value,previous){if(hidden)return '••••';if(!previous)return value?'上期为零 · 不计算增幅':'两期均为零';const delta=(value-previous)/previous;return (delta>0?'增加 ':delta<0?'减少 ':'持平 ')+(Math.abs(delta)*100).toFixed(1)+'%';}
 function reportBars(entries,total){return entries.map(([label,value])=>`<div class="report-breakdown"><div class="legend-row"><span>${esc(label)}</span><span>¥ ${money(value)} · ${pct(total?value/total:null)}</span></div>${hidden?'':`<div class="progress"><span data-progress="${total?value/total*100:0}"></span></div>`}</div>`).join('')||'<p class="muted">此区间没有支出，记录后将显示构成。</p>';}
 function reportDrill(e){
 const r=Fin.ledgerReport(state,ledgerPeriod,ledgerDate,today()),kind=e.dataset.kind,key=e.dataset.key;
 const matches=t=>kind==='category'?t.type==='expense'&&(t.category||'未分类')===key:(t.asset||'')===key;
 const rows=r.rows.filter(matches).sort((a,b)=>b.date.localeCompare(a.date)),previous=r.previous.rows.filter(matches).sort((a,b)=>b.date.localeCompare(a.date));
 const entries=items=>items.map(t=>`<button class="analysis-row" data-action="tx-detail" data-id="${esc(t.id)}"><span><strong>${esc(t.note||t.category||types[t.type])}</strong><small>${t.date} · ${types[t.type]}</small></span><span class="money">${t.type==='income'?'+':'−'}¥ ${money(t.amount)}</span></button>`).join('');
 const label=kind==='category'?key:key?state.assets.find(a=>a.id===key)?.name||'未知账户':'未关联账户';
 modal(label+' · 区间收支',`<p class="muted">本期 ${r.start} — ${r.end} · ${hidden?'••••':rows.length} 笔</p>${entries(rows)||'<p class="muted">本期没有对应流水。</p>'}${previous.length?`<details class="report-details"><summary>查看上期同期流水 · ${hidden?'••••':previous.length} 笔</summary><p>${r.previous.start} — ${r.previous.end}</p>${entries(previous)}</details>`:''}`);
 }
 function ledgerPie(entries,total,title,drill=false){
  if(hidden)return '<div class="ledger-pie-empty">防窥已隐藏'+title+'分布</div>';
  const rows=entries.filter(([,v])=>v>0).sort((a,b)=>b[1]-a[1]);
  if(!total||!rows.length)return '<div class="ledger-pie-empty">此区间暂无支出，记录后显示构成。</div>';
  const colors=['#694B39','#C39B75','#738878','#E1C6A6','#916B5E','#455D60','#C1AC91','#84725D','#D6B3A1','#9EA98F','#785A47','#B3C2BC','#A98368'];
  let angle=-Math.PI/2;
  const sectors=rows.map(([label,value],i)=>{const next=angle+value/total*Math.PI*2,x=a=>(110+96*Math.cos(a)).toFixed(4),y=a=>(110+96*Math.sin(a)).toFixed(4),shape=rows.length===1?'<circle cx="110" cy="110" r="96"': '<path d="M110 110 L'+x(angle)+' '+y(angle)+' A96 96 0 '+(next-angle>Math.PI?1:0)+' 1 '+x(next)+' '+y(next)+' Z"';angle=next;return shape+' fill="'+colors[i%colors.length]+'"><title>'+esc(label)+' · ¥ '+money(value)+' · '+pct(value/total)+'</title>'+(rows.length===1?'</circle>':'</path>');}).join('');
  return '<div class="ledger-pie-layout"><figure><svg class="ledger-pie" viewBox="0 0 220 220" role="img" aria-label="'+title+'，具体金额和占比见图例">'+sectors+'</svg><figcaption>支出合计 <strong>'+reportAmount(total)+'</strong></figcaption></figure><div class="ledger-pie-legend">'+rows.map(([label,value],i)=>{const content='<svg class="ledger-pie-dot" viewBox="0 0 10 10" aria-hidden="true"><circle cx="5" cy="5" r="5" fill="'+colors[i%colors.length]+'"/></svg><span class="ledger-pie-label">'+esc(label)+'<small>'+reportAmount(value)+'</small></span><strong>'+pct(value/total)+(drill?' ›':'')+'</strong>';return drill?'<button class="ledger-pie-item" data-action="report-drill" data-kind="category" data-key="'+esc(label)+'">'+content+'</button>':'<div class="ledger-pie-item">'+content+'</div>';}).join('')+'</div></div>';
 }
 function ledgerAnalysis(r,view){
 let content='';
 if(view==='income')return dataTable(['收入来源','金额'],Object.entries(r.incomeSources).sort((a,b)=>b[1]-a[1]).map(([n,v])=>[esc(n),reportAmount(v)]),'收入来源汇总')+'<p class="disclosure">优先按所选收入来源汇总，旧记录沿用原分类或工资标记。</p>';
 if(view==='structure'){
  content=dataTable(['分类','本期','上期','变化'],r.categoryChanges.map(c=>[btn('report-drill',esc(c.category),'table-link','data-kind="category" data-key="'+esc(c.category)+'"'),reportAmount(c.current),reportAmount(c.previous),reportAmount(c.delta)]),'消费分类对照')+dataTable(['支出性质','金额'],Object.entries(r.natures).filter(([,v])=>v).map(([n,v])=>[Fin.expenseNatures[n]||'未分类',reportAmount(v)]),'支出性质');
 }else if(view==='rhythm'){
  content=dataTable(['星期','区间天数','日均支出'],r.weekdays.map(w=>[w.label,hidden?'••••':w.days,reportAmount(w.average)]),'消费节奏')+dataTable(['指标','本期'],[['工作日日均',reportAmount(r.workdays.average)],['周末日均',reportAmount(r.weekend.average)],['单笔支出中位数',reportAmount(r.medianExpense)],['前五笔占支出',pct(r.topExpenseShare)],['未记支出天数',hidden?'••••':r.noExpenseDays+' / '+r.days]],'消费习惯')+dataTable(['大额支出','金额'],r.topExpenses.map(t=>[btn('tx-detail',esc(t.note||t.category||'支出'),'table-link','data-id="'+esc(t.id)+'"')+'<small>'+t.date+'</small>',reportAmount(t.amount)]),'消费支出前五笔');
 }else{
  content=dataTable(['指标','本期'],[['日均消费支出',reportAmount(r.dailyExpense)],['平均每笔支出',reportAmount(r.averageExpense)],['收入 / 支出笔数',hidden?'••••':r.incomeCount+' / '+r.expenseCount],['支出最高日',r.peakDay?(hidden?'••••':r.peakDay.date)+' · '+reportAmount(r.peakDay.expense):'—']],'收支速览')+dataTable(['大额支出','金额'],r.topExpenses.map(t=>[btn('tx-detail',esc(t.note||t.category||'支出'),'table-link','data-id="'+esc(t.id)+'"')+'<small>'+t.date+'</small>',reportAmount(t.amount)]),'消费支出前五笔')+'<details class="report-details" open><summary>每日 / 每月收支表</summary>'+dataTable(['日期','收入','支出','结余'],r.buckets.map(b=>[esc(b.date),reportAmount(b.income),reportAmount(b.expense),reportAmount(b.income-b.expense)]),'日期收支变化')+'</details>';
 }
 if(view==='structure'){
  const categories=Object.entries(r.categories).sort((a,b)=>b[1]-a[1]),natures=Object.entries(r.natures).filter(([,v])=>v).map(([n,v])=>[Fin.expenseNatures[n]||'未分类',v]).sort((a,b)=>b[1]-a[1]);
  content='<div class="ledger-structure"><section><h3>支出去向</h3>'+ledgerPie(categories,r.expense,'支出去向',true)+'<p class="disclosure">点选分类图例查看对应流水。</p><details class="report-details"><summary>查看分类条形对比</summary>'+reportBars(categories,r.expense)+'</details></section><section><h3>支出性质</h3>'+ledgerPie(natures,r.expense,'支出性质')+'<details class="report-details"><summary>查看性质条形对比</summary>'+reportBars(natures,r.expense)+'</details></section></div><details class="report-details"><summary>支出分类同期对照</summary>'+content+'</details>';
 }
 return '<section class="ledger-analysis-detail">'+content+'<p class="disclosure">日均按区间覆盖的全部日期统计；未记支出不代表实际零消费，账户结余不等于余额变化。</p></section>';
 }

 function ledgerTrend(r){
  const unit=ledgerPeriod==='year'?'每月':'每日';
  if(hidden||!r.rows.length)return '<p class="ledger-trend-empty">'+(hidden?'防窥已开启，走势图已隐藏':'此区间暂无收支记录')+'</p>';
  const series=[['income','收入'],['expense','消费支出']],max=Math.max(1,...r.buckets.flatMap(b=>[b.income,b.expense]));
  const x=i=>r.buckets.length===1?191:48+i/(r.buckets.length-1)*286,y=v=>116-v/max*91;
  const axis=v=>new Intl.NumberFormat('zh-CN',{maximumFractionDigits:2,notation:'compact'}).format(v/100);
  const grid=[max,Math.round(max/2),0].filter((v,i,a)=>a.indexOf(v)===i).map(v=>'<line class="trend-grid" x1="48" x2="334" y1="'+y(v)+'" y2="'+y(v)+'"/><text class="trend-axis" x="42" y="'+(y(v)+4)+'" text-anchor="end">'+axis(v)+'</text>').join('');
  const step=Math.max(1,Math.ceil((r.buckets.length-1)/4));
  const labels=r.buckets.map((b,i)=>i===0||i===r.buckets.length-1||(i%step===0&&i<r.buckets.length-2)?'<text class="trend-axis" x="'+x(i)+'" y="136" text-anchor="middle">'+b.label+'</text>':'').join('');
  const lines=series.map(([key,label])=>{
   const points=r.buckets.map((b,i)=>x(i).toFixed(2)+','+y(b[key]).toFixed(2)).join(' ');
   return '<g class="ledger-trend-'+key+'">'+(r.buckets.length>1?'<polyline points="'+points+'"/>':'')+r.buckets.map((b,i)=>'<circle cx="'+x(i).toFixed(2)+'" cy="'+y(b[key]).toFixed(2)+'" r="2.5"><title>'+b.label+' · '+label+' ¥ '+money(b[key])+'</title></circle>').join('')+'</g>';
  }).join('');
  return '<figure class="ledger-compact-trend"><figcaption><span class="ledger-trend-income">收入</span><span class="ledger-trend-expense">消费支出</span><span class="muted">'+unit+'金额 · 元</span></figcaption><svg class="ledger-trend-svg" viewBox="0 0 360 145" role="img" aria-label="'+r.start+' 至 '+r.end+'，'+unit+'收支走势，共用金额刻度">'+grid+lines+labels+'</svg>'+btn('ledger-view','查看收支明细表','text-button','data-view="overview"')+'</figure>';
 }
 function ledgerSummary(r){
  const metrics=[['income','收入',r.income],['expense','支出',r.expense],['net','结余',r.net]];
  return '<div class="ledger-metrics">'+metrics.map(([key,label,value])=>{
   const content='<span>'+label+'</span><strong>'+money(value)+'</strong>';
   return key==='net'?'<div class="ledger-metric net">'+content+'</div>':btn('ledger-filter',content,'ledger-metric '+key,'data-filter="'+key+'" data-jump="true" aria-label="查看'+label+'流水，'+money(value)+'元"');
  }).join('')+'</div>';
 }
 function ledgerEntries(ts,wallet){
  if(!ts.length)return '<div class="ledger-empty"><strong>'+(ledgerQuery.trim()?'未找到匹配流水':'此区间暂无'+({all:'流水',income:'收入',expense:'支出',fixed:'固定支出'})[ledgerFilter])+'</strong><p class="muted">可切换区间或筛选，也可以记下新的一笔。</p></div>';
  const groups=new Map();ts.forEach(t=>{if(!groups.has(t.date))groups.set(t.date,[]);groups.get(t.date).push(t);});
  return [...groups].map(([date,items])=>'<section class="ledger-day"><div class="ledger-day-head"><h3>'+date+'</h3><span>'+(hidden?'••••':items.length)+' 笔</span></div>'+items.map(t=>{const a=state.assets.find(a=>a.id===t.asset),to=state.assets.find(a=>a.id===t.to),simple=!t.linked&&['income','expense'].includes(t.type),cls=simple?t.type:'movement',prefix=hidden?'':wallet?(Fin.flow(t,wallet.id)>0?'+':'−'):['income','deposit'].includes(t.type)?'+':t.type==='transfer'?'':'−';return '<button class="ledger-entry '+cls+'" data-action="tx-detail" data-id="'+esc(t.id)+'"'+(wallet?' data-wallet="'+esc(wallet.id)+'"':'')+'><span class="ledger-entry-icon" aria-hidden="true">'+(cls==='income'?(incomeIcons[t.incomeCategory]||'↙'):cls==='expense'?(categoryIcons[t.category]||categoryIcons['其他']):t.walletMovement?'👛':'⇄')+'</span><span class="ledger-entry-text"><strong>'+esc(t.note||(t.type==='income'?Fin.incomeSource(t):t.category)||txLabel(t))+'</strong><small>'+esc([t.linked?'关联转出':txLabel(t),({salary:'工资',commute:'上班通勤',meal:'工作餐',work:'工作成本'})[t.workTag],t.type==='income'?Fin.incomeSource(t):t.category,t.type==='expense'&&!t.linked?Fin.expenseNatures[t.nature]:'',t.walletBonus?'赠送 '+reportAmount(t.walletBonus):'',t.walletForfeit?'扣除 '+reportAmount(t.walletForfeit):'',a?.name].filter(Boolean).join(' · '))+(to?' → '+esc(to.name):'')+'</small>'+(state.lifeEnergy?.enabled&&t.type==='expense'&&!t.linked?'<small class="ledger-energy-inline">'+esc(energyText(t))+'</small>':'')+'</span><span class="ledger-entry-amount">'+prefix+reportAmount(wallet?Math.abs(Fin.flow(t,wallet.id)):t.amount)+'</span></button>';}).join('')+'</section>').join('');
 }
 function energyResult(r){return hidden?'••••':!r?'尚未开启换算':r.reason||energyTime(r);}
 const energyUnitNote='按 24 小时/天、7 天/周、365 天/年换算；是等值时长，不是工作日或寿命。';
 function energyHours(r){return r.underMinute?'不足 1 分钟':r.minutesRounded===0?'0 分钟':((Math.floor(r.minutesRounded/60)?new Intl.NumberFormat('zh-CN').format(Math.floor(r.minutesRounded/60))+' 小时 ':'')+(r.minutesRounded%60?r.minutesRounded%60+' 分':'')).trim();}
 function energyEquivalent(r,all=false){
  if(hidden||!r||r.reason||r.underMinute||!Number.isSafeInteger(r.minutesRounded)||r.minutesRounded<1440)return '';
  const m=r.minutesRounded,units=[[525600,'年'],[10080,'周'],[1440,'天']].filter(([base])=>m>=base),format=([base,unit])=>new Intl.NumberFormat('zh-CN',{maximumFractionDigits:2}).format(m/base)+' '+unit;
  if(!all)return '约 '+format(units[0]);
  const smaller=units.slice(1).map(format);return (smaller.length?'约 '+smaller.join(' · ')+' · ':'')+'明细 '+energyHours(r);
 }
 function energyEquivalentRow(r){const text=energyEquivalent(r,true);return text?'<small class="energy-units">'+esc(text)+'</small>':'';}
 function energyBasis(r){return hidden?'参考时薪 · ••••':!r?.profile?'请设置该日期可用的参考时薪':r.profile.month+' 参考月 · '+r.profile.effective+' 起生效'+(r.hourly===null?'':' · 约 ¥ '+money(r.hourly)+' / 小时');}
 function spendingEnabled(){return state.lifeEnergy?.enabled!==false;}
 function assetPace(){const w=Fin.spendingWindow(today(),assetSpendingWindow);return Fin.spendingPace(state,w.start,w.end);}
 function rateText(n){return hidden?'••••':n===null?'暂不可计算':n>0&&n<1?'不足 ¥ 0.01':'¥ '+money(n);}
 function supportText(r){return hidden?'••••':r.reason||energyTime(r);}
 function paceBasis(p){return p.start+' — '+p.end+' · '+p.days+' 个自然日';}
 function paceEvidence(p){return hidden?'支出数据已隐藏':'已记 '+p.count+' 笔支出，共 '+(p.expense===null?'超出显示范围':'¥ '+money(p.expense))+'；'+p.recordedDays+' 天有支出记录。';}
 function supportMetric(label,value,p){const r=Fin.spendingSupport(value,p);return '<section><span>'+label+'</span><strong>'+esc(supportText(r))+'</strong>'+energyEquivalentRow(r)+'<small>对应 '+(Number.isSafeInteger(value)?'¥ '+money(value):'金额超出范围')+'</small>'+(!hidden&&r.deficit?'<small>净额为负，暂无可支撑余额</small>':'')+'</section>';}
 function assetEnergyLine(a){if(!spendingEnabled())return '';const value=Fin.balance(state,a,today()),equivalent=a.kind==='debt'||value<0,r=Fin.spendingSupport(equivalent?Math.abs(value):value,assetPace());return '<small class="asset-energy-inline">'+(hidden?'开支换算：':a.kind==='debt'?'欠款相当于开支：':value<0?'缺口相当于开支：':a.kind==='cash'?'可支撑开支：':'变现后可支撑：')+esc(supportText(r))+'</small>';}
 function assetEnergyDetail(a){if(!spendingEnabled())return '';const value=Fin.balance(state,a,today()),p=assetPace(),equivalent=a.kind==='debt'||value<0,r=Fin.spendingSupport(equivalent?Math.abs(value):value,p);return '<section class="energy-asset-detail"><span class="energy-eyebrow">生命能量 · '+(equivalent?'欠款 / 缺口对应的开支时长':a.kind==='cash'?'现金可支撑时长':'按估值变现后的支撑时长')+'</span><strong>'+esc(supportText(r))+'</strong>'+energyEquivalentRow(r)+'<small>'+esc(paceBasis(p))+'</small><p class="disclosure">按已记支出速度估算。'+(equivalent?'欠款时长仅表示金额规模，不代表可用资金。':'假设不再有收入、支出速度不变；投资及实物需先变现，实际到账可能不同。')+'</p></section>';}
 function runwayText(r,unit){
  if(hidden)return '••••';if(r.reason)return r.reason;
  const n=r[unit];return n>0&&n<0.01?'不足 0.01 '+(unit==='days'?'天':'个月'):'约 '+new Intl.NumberFormat('zh-CN',{maximumFractionDigits:2}).format(n)+' '+(unit==='days'?'天':'个月');
 }
 function assetEnergyPanel(t){
  if(!spendingEnabled())return '';const p=assetPace(),hasAssets=state.assets.some(a=>a.snapshots.some(v=>v.date<=today())),r=Fin.spendingSupport(t.net,p);
  return '<section class="card energy-report asset-energy-report"><div class="energy-panel-heading"><div><span class="energy-eyebrow">生命能量 · 资产续航</span><h2>现有资产能撑多久</h2></div><span class="energy-state-badge">静态估算</span></div><label class="spending-window">支出基准<select id="asset-spending-window">'+[['month','本月截至今日'],['previous','上个完整月'],['quarter','近 3 个完整月']].map(([v,l])=>'<option value="'+v+'" '+(v===assetSpendingWindow?'selected':'')+'>'+l+'</option>').join('')+'</select></label><p class="muted">'+esc(paceBasis(p))+'</p><div class="energy-result-block"><div class="energy-result-label">'+(hidden?'全部净资产续航':hasAssets?'按含实物净资产 '+(Number.isSafeInteger(t.net)?'¥ '+money(t.net):'超出计算范围'):'先登记资产')+'</div><div class="energy-total">'+esc(hidden?'••••':!hasAssets?'尚未登记资产':runwayText(r,'days'))+'</div>'+(hasAssets?'<small class="energy-units">'+esc(runwayText(r,'months'))+'</small>':'')+(!hidden&&hasAssets&&r.deficit?'<p>净资产为负，暂无可支撑余额</p>':'')+'</div><div class="energy-metrics runway-spending"><section><span>平均每天消费</span><strong>'+rateText(p.daily)+'</strong></section><section><span>估算每月消费 · 30 天</span><strong>'+rateText(p.monthly)+'</strong></section></div><p class="disclosure">'+esc(paceEvidence(p))+'未记账的日子也计入分母；记录不完整可能高估续航。</p>'+(!hasAssets?btn('add-asset','登记资产','primary'):'')+'<details class="energy-report-details"><summary>现金对照与计算依据</summary><div class="energy-metrics">'+supportMetric('仅现金可支撑',t.cash,p)+supportMetric('金融净资产全部变现',t.financial,p)+'</div><p class="disclosure">主结果使用全部净资产 = 现金 + 投资 + 实物残值 − 负债，实物成本不重复计入。假设投资及实物可按登记估值变现并清偿负债，不等于随时可取用现金；实际到账可能不同。现金对照未一次性扣除全部负债。</p><p class="disclosure">平均每天消费 = 区间已记消费 ÷ 自然日数；估算每月消费 = 日均消费 × 30；可支撑天数 = 全部净资产 ÷ 日均消费，月数 = 天数 ÷ 30。月数为等值估算，不是日历月份。消费包含上班通勤等成本，排除转账和投资资金流动；本月按截至今日整日计算。</p></details><p class="disclosure">假设不再有收入、支出速度不变，不计未来收益。历史工作成本仍保留在基准中，不预测停工后的开支变化。</p></section>';
 }
 function ledgerEnergyPanel(r){
  if(!spendingEnabled())return '';const p=Fin.spendingPace(state,r.start,r.end),s=Fin.salaryComparison(state,p,r.end);
  const salary=s.profile?'<div class="energy-metrics salary-metrics"><section><span>工资时薪 · 每工作小时</span><strong>'+rateText(s.wageHourly)+'</strong><small>税后劳动收入 ÷ 工作时间</small></section><section><span>真实时薪 · 每投入小时</span><strong>'+rateText(s.realHourly)+'</strong><small>扣除工作成本，计入通勤与恢复</small></section></div><div class="salary-support"><span>一份参考月工资能覆盖</span><strong>'+esc(supportText(s.coverage))+'</strong>'+energyEquivalentRow(s.coverage)+'<p>每工作 1 小时，工资可覆盖 <b>'+esc(supportText(s.workCoverage))+'</b> 的生活开支</p></div>':'<div class="energy-next"><p>'+esc(s.reason)+'</p>'+btn('energy-home','设置工资与工时','primary')+'</div>';
  const basis=s.profile?'<dl class="energy-basis-grid"><div><dt>工资参考月</dt><dd>'+s.profile.month+'</dd></div><div><dt>档案生效日</dt><dd>'+s.profile.effective+'</dd></div><div><dt>税后劳动收入 / 工作成本</dt><dd>¥ '+money(s.income)+' / ¥ '+money(s.cost)+'</dd></div></dl><p class="disclosure">'+(hidden?'工时已隐藏。':'工作 '+s.profile.work/60+' 小时，通勤 '+s.profile.commute/60+' 小时，恢复 '+s.profile.recovery/60+' 小时。')+'工资参考月与支出基准独立；覆盖时长按整份参考月税后收入计算，不代表所选区间实际已到账工资。</p>':'';
  return '<section class="energy-report ledger-energy-report" aria-label="生命能量分析"><div class="energy-panel-heading"><div><span class="energy-eyebrow">生命能量 · 收入与生活</span><h3>每小时花多少，工作能换多少</h3></div>'+btn('energy-home','工资设置','text-button')+'</div><div class="energy-result-block"><div class="energy-result-label">支出时薪 · 每自然小时</div><div class="energy-total">'+rateText(p.hourly)+'</div><p class="muted">'+(hidden?'支出数据已隐藏':p.reason?esc(p.reason):'平均每天 ¥ '+money(p.hourly*24))+'</p></div>'+salary+'<details class="energy-report-details"><summary>支出基准与工资计算依据</summary><p>'+esc(paceBasis(p))+'</p><p class="disclosure">'+esc(paceEvidence(p))+'</p>'+basis+'<p class="disclosure">支出时薪 = 已记消费 ÷ 全区间自然小时，包含没有记账的日子和上班通勤等成本，排除转账、投资追加和取出。工资覆盖开支使用扣工作成本前的税后收入，避免重复扣成本；真实时薪用于衡量劳动投入，资产续航使用支出时薪。</p><p class="disclosure">所有时长均为估算；未记账可能低估支出速度。天按 24 小时、周按 7 天、年按 365 天，均为生活时长。</p></details></section>';
 }
 function energyTime(r){return hidden?'••••':energyEquivalent(r)||energyHours(r);}
 function energyText(t,source=state){const r=Fin.energyFor(source,t);return !r?'':hidden?'时间换算 · ••••':r.reason?r.reason:r.excludedCost===t.amount&&t.amount>0?'已计入工作成本，不重复换算':(r.excludedCost>0?'其余消费约合 ':'约合 ')+energyTime(r).replace(/^约 /,'')+'劳动投入';}
 function energyHome(){
  const e=state.lifeEnergy,profiles=[...(e?.profiles||[])].sort((a,b)=>b.effective.localeCompare(a.effective));
  modal('真实时薪',`<div class="energy-intro"><span class="energy-eyebrow">工资时薪与劳动投入</span><h3>收入与生活，分开衡量</h3><p class="muted">工资时薪 = 税后劳动收入 ÷ 工作时间；真实时薪 =（税后劳动收入 − 工作附加成本）÷（工作 + 通勤 + 恢复时间）</p></div>${profiles.length?`<div class="section-head"><span class="energy-status">${e.enabled?'时间换算已开启':'时间换算已关闭'}</span>${btn('energy-toggle',e.enabled?'关闭换算':'开启换算','secondary')}</div><div class="energy-profiles">${profiles.map(p=>{const r=Fin.energyRate(p,state);return `<section class="energy-profile"><div class="section-head"><strong>${p.effective} 起使用</strong>${btn('energy-edit','调整','text-button',`data-id="${esc(p.id)}"`)}</div><div class="energy-rate">${hidden?'••••':r.hourly===null?'暂不可换算':'¥ '+money(r.hourly)+' / 小时'}</div><small class="muted">${p.month} 参考月 · 估算</small>${r.reason?'<p class="disclosure">'+esc(r.reason)+'</p>':''}</section>`;}).join('')}</div>`:'<p class="callout">先在记一笔中标记工资、上班通勤等，再在这里关联汇总。也可手工填写，随时关闭换算。</p>'}${btn('energy-add',profiles.length?'新增生效档案':'设置参考时薪','primary energy-main')}<details class="energy-explanation"><summary>计算口径与使用说明</summary><p class="disclosure">资产续航与工资覆盖开支按已记消费的每自然小时支出计算，不用真实时薪作分母。没有工资档案也能估算资产续航。关闭换算会同时隐藏这些分析。</p><p class="disclosure">只扣除因工作额外发生且未获报销的成本；税后收入不再重复扣税。恢复时间仅填写工作额外带来的部分，三项时间不要重叠。</p><p class="disclosure">换算仅供参考，不代表实际可减少的工时，也不评价一笔消费是否值得。关联模式下，已扣除的同月工作成本不重复换算。手工总额无法逐笔区分，支出折合合计可能仍含工作成本，仅作参考。所有档案仅保存在本地，随明文 JSON 备份导出。</p><p class="disclosure">${energyUnitNote}</p><p class="disclosure">流水按交易日期匹配最近生效档案，首个档案生效日前不换算。调整历史档案或关联流水会重算其覆盖日期内的换算。建议用当前版本恢复含时薪档案的备份。</p></details>`);
 }
 function energySetup(id){
  const original=(state.lifeEnergy?.profiles||[]).find(p=>p.id===id),p=original||{id:uid(),month:today().slice(0,7),effective:today(),income:0,cost:0,incomeSource:'ledger',costSource:'ledger',daily:{days:22,work:480,commute:60,recovery:0},work:10560,commute:1320,recovery:0};
  const moneyField=(key,label)=>`<section class="energy-money-row"><div class="energy-row-title"><label for="field-${key}Source">${label}</label><small id="energy-${key}-sum"></small></div><div class="fields"><select name="${key}Source" aria-label="${label}来源"><option value="ledger" ${p[key+'Source']==='ledger'?'selected':''}>从记账汇总</option><option value="manual" ${p[key+'Source']!=='ledger'?'selected':''}>手工总额</option></select><div><input name="${key}" aria-label="${label}金额（元）" inputmode="decimal" required value="${(p[key]/100).toFixed(2)}"><small id="energy-${key}-hint"></small></div></div></section>`;
  const duration=(key,label,icon)=>`<div class="energy-clock-row"><label for="field-${key}"><span aria-hidden="true">${icon}</span> ${label}</label><div class="energy-stepper"><button type="button" data-clock="${key}" data-delta="-0.5" aria-label="${label}减少半小时">−</button><div class="energy-hours"><input name="${key}" inputmode="decimal" aria-label="${label}小时" required value="${p[key]===undefined?'':((p.daily?.[key]??p[key])/60).toFixed(2).replace(/\.?0+$/,'')}" placeholder="小时"><span aria-hidden="true">小时</span></div><button type="button" data-clock="${key}" data-delta="0.5" aria-label="${label}增加半小时">＋</button></div></div>`;
  form('我的真实时薪',`<div class="energy-single"><div class="energy-month-row"><label for="field-month">参考月</label><input type="month" name="month" required max="${today().slice(0,7)}" value="${p.month}"></div>${moneyField('income','税后工资')}${moneyField('cost','工作成本')}<div class="energy-clock-head"><strong>投入时间</strong><select name="timeMode" aria-label="时间填写方式"><option value="daily" ${!original||p.daily?'selected':''}>按每天估算</option><option value="monthly" ${original&&!p.daily?'selected':''}>按整月填写</option></select></div><div id="energy-days" class="energy-days"><label for="field-days">实际工作天数</label><input name="days" type="number" inputmode="numeric" min="1" max="31" step="1" value="${p.daily?.days||''}" placeholder="填天数" aria-label="实际工作天数"><span>天</span></div>${duration('work','工作','◷')}${duration('commute','通勤','↔')}${duration('recovery','恢复','☾')}${!original?'<small class="energy-default-note">时间为预设：22 天、每天工作 8 小时、通勤 1 小时、恢复 0 小时，请按实际调整。</small>':''}<div id="energy-preview" class="energy-preview" aria-live="polite"></div><small class="energy-live-note">按已标记流水估算，记录变动会同步更新。</small><details class="energy-more"><summary>生效日期与计算说明</summary><label>从哪天开始换算</label><input type="date" name="effective" required max="${today()}" value="${p.effective}"><p class="disclosure">仅汇总参考月明确标记的工资和工作成本，不能代表记账完整。关联模式金额框仅补充未记部分，勿重复填写。新增、编辑或删除该月流水，会重算使用该月的关联档案及其覆盖的历史支出。</p><p class="disclosure">每日时长 × 实际工作天数；小时可填小数，0.5 小时为 30 分钟，按分钟取整。成本只填工作额外发生且未报销部分，恢复不含普通睡眠，三项时间不重叠。${original?'保存调整会重新换算原档案与新生效日覆盖的流水。':'保存后从生效日使用，直至下一档案生效。'}</p></details></div>`,d=>{
   const next=read(d);checkDate(next.effective);if(next.month>today().slice(0,7))throw Error('参考月不能在未来');
   if((state.lifeEnergy?.profiles||[]).some(x=>x.id!==next.id&&x.effective===next.effective))throw Error('该生效日已有档案，请调整现有档案');
   Fin.energyRate(next,state);change(s=>{s.lifeEnergy??={schema:2,enabled:false,profiles:[]};s.lifeEnergy.schema=2;s.lifeEnergy.profiles=s.lifeEnergy.profiles.filter(x=>x.id!==next.id);s.lifeEnergy.profiles.push(next);s.lifeEnergy.enabled=true;});return energyHome;
  },original?'保存调整并重算':'保存并开启');
  $('modal').classList.add('energy-editor');const f=$('entry-form');let lastMode=f.elements.timeMode.value;const modeDrafts={};
  function read(d){
   const days=d.timeMode==='daily'?Number(d.days):1;if(!Number.isInteger(days)||days<1||days>new Date(Number(d.month.slice(0,4)),Number(d.month.slice(5)),0).getDate())throw Error('请填写该月有效的工作天数');
   const next={id:p.id,month:d.month,effective:d.effective,income:Fin.cents(d.income),cost:Fin.cents(d.cost),incomeSource:d.incomeSource,costSource:d.costSource};
   if(d.timeMode==='daily')next.daily={days};
   for(const k of ['work','commute','recovery']){if(!/^\d+(\.\d{1,2})?$/.test(d[k]))throw Error('点选或填写三项小时数，没有则填 0 小时');const perDay=Math.round(Number(d[k])*60);next[k]=perDay*days;if(next.daily)next.daily[k]=perDay;}
   if(d.timeMode==='daily'&&next.work+next.commute+next.recovery>days*1440)throw Error('每天三项投入合计不能超过 24 小时');
   Fin.validateEnergyProfile(next);return next;
  }
  const update=()=>{
   const d=Object.fromEntries(new FormData(f)),daily=d.timeMode==='daily';f.querySelector('.energy-clock-head strong').textContent=daily?'每天投入 · 小时':'整月投入 · 小时';$('energy-days').hidden=!daily;f.elements.days.disabled=!daily;f.elements.days.required=daily;
   for(const k of ['income','cost']){const linked=d[k+'Source']==='ledger';$('energy-'+k+'-hint').textContent=linked?'额外补录（元，无则保持 0）':'完整月度金额（元）';try{const inputs=Fin.energyInputs(state,{...p,month:d.month,work:p.work||1,commute:p.commute||0,recovery:p.recovery||0});$('energy-'+k+'-sum').textContent=linked?'已汇总 ¥ '+money(k==='income'?inputs.salary:inputs.costs):'手工参考';}catch{$('energy-'+k+'-sum').textContent='请选择参考月';}}
   try{const r=Fin.energyRate(read(Object.fromEntries(new FormData(f))),state);$('energy-preview').textContent=hidden?'真实时薪 · ••••':r.reason||'真实时薪 ≈ ¥ '+money(r.hourly)+' / 小时 · 估算';}catch(e){$('energy-preview').textContent=e.message;}
  };
  f.querySelectorAll('[data-clock]').forEach(b=>b.onclick=()=>{const input=f.elements[b.dataset.clock];input.value=String(Math.max(0,Math.round((Number(input.value||0)+Number(b.dataset.delta))*100)/100));update();});
  f.elements.timeMode.onchange=()=>{modeDrafts[lastMode]=Object.fromEntries(['work','commute','recovery'].map(k=>[k,f.elements[k].value]));lastMode=f.elements.timeMode.value;for(const k of ['work','commute','recovery'])f.elements[k].value=modeDrafts[lastMode]?.[k]??'';update();};
  for(const k of ['income','cost']){let source=p[k+'Source']||'manual';const amounts={[source]:f.elements[k].value};f.elements[k+'Source'].onchange=()=>{amounts[source]=f.elements[k].value;source=f.elements[k+'Source'].value;f.elements[k].value=amounts[source]??(source==='ledger'?'0':'');update();};}
  f.addEventListener('input',update);f.addEventListener('change',update);update();
 }

 const ledgerSections=[['summary','概览'],['analysis','分析'],['entries','流水']];
 const ledgerReports={income:'收入来源',structure:'支出去向',rhythm:'消费节奏',overview:'收支明细表'};
 const ledgerFilters=[['all','全部'],['income','收入'],['expense','支出'],['fixed','固定支出']];
 const ledgerData=()=>Fin.ledgerReport(state,ledgerPeriod,ledgerDate,today());
 function ledger(){
  const r=ledgerData();
  return '<div class="ledger-shell">'+(state.demo?'<div class="demo-label">示例账本 · 数据与备份中可清空</div>':'')+
   '<nav class="ledger-directory" aria-label="记账页目录">'+ledgerSections.map(([key,label])=>btn('ledger-jump','<span class="ledger-node" aria-hidden="true"></span><span>'+label+'</span>','ledger-directory-item','data-section="'+key+'" aria-controls="ledger-'+key+'"')).join('')+'</nav>'+
   '<div class="ledger-sections"><section id="ledger-summary" class="card ledger-dashboard" aria-labelledby="ledger-summary-title"><div class="section-head"><h2 id="ledger-summary-title" tabindex="-1">收支概览</h2><details class="ledger-more"><summary>更多</summary><div>'+btn('ledger-import','导入记账','text-button')+btn('ledger-energy','真实时薪','text-button')+((state.expenseTemplates||[]).length?btn('ledger-templates','管理常用支出','text-button'):'')+'</div></details></div>'+
   '<div class="report-controls"><div class="tabs" aria-label="报表周期">'+[['week','按周'],['month','按月'],['year','按年']].map(([v,l])=>btn('ledger-period',l,'tab '+(v===ledgerPeriod?'active':''),'data-period="'+v+'" aria-pressed="'+(v===ledgerPeriod)+'"')).join('')+'</div><input id="ledger-date" type="date" aria-label="选择区间内的日期" min="1900-01-01" value="'+ledgerDate+'" max="'+today()+'"></div><p class="muted">'+r.start+' — '+r.end+'</p>'+
   ledgerSummary(r)+'<details class="report-details"><summary>统计口径与同期</summary><p class="disclosure">金额单位为元。上期同期收入 '+reportAmount(r.previous.income)+'，支出 '+reportAmount(r.previous.expense)+'，结余 '+reportAmount(r.previous.net)+'。本期收入'+reportChange(r.income,r.previous.income)+'，支出'+reportChange(r.expense,r.previous.expense)+'。</p><p class="disclosure">收入和消费支出包含未关联账户的记录，排除转账、投资资金往来及关联资金转出。结余是收入减消费支出。上期同期为 '+r.previous.start+' — '+r.previous.end+'，按已过天数对齐，零基数不计算增幅。</p></details></section>'+
   '<section id="ledger-analysis" class="card ledger-analysis" aria-labelledby="ledger-analysis-title"><h2 id="ledger-analysis-title" tabindex="-1">收支分析</h2>'+ledgerTrend(r)+'<div class="ledger-report-links">'+['income','structure','rhythm'].map(key=>btn('ledger-view',ledgerReports[key],'secondary','data-view="'+key+'"')).join('')+'</div></section>'+
   '<section id="ledger-entries" class="card ledger-transactions" aria-labelledby="ledger-entries-title"><div class="section-head"><h2 id="ledger-entries-title" tabindex="-1">区间流水</h2></div><input id="ledger-search" type="search" aria-label="搜索区间流水" placeholder="搜索备注、分类、账户或日期" maxlength="100" value="'+esc(ledgerQuery)+'"><div class="tabs ledger-tabs" aria-label="流水类型">'+ledgerFilters.map(([v,l])=>btn('ledger-filter',l,'tab '+(v===ledgerFilter?'active':''),'data-filter="'+v+'" aria-pressed="'+(v===ledgerFilter)+'"')).join('')+'</div><div id="ledger-results">'+ledgerPreview(r)+'</div></section><div class="ledger-fab-spacer"></div></div>'+btn('add-tx','＋ 记一笔','primary ledger-fab','id="ledger-fab" aria-label="记一笔"')+'</div>';
 }
 function matchingLedgerEntries(r){
  const names=new Map(state.assets.map(a=>[a.id,a.name])),words=ledgerQuery.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return state.transactions.filter(t=>{
   if(t.date<r.start||t.date>r.end)return false;
   const typeMatches=ledgerFilter==='all'||ledgerFilter==='income'&&t.type==='income'||t.type==='expense'&&!t.linked&&(ledgerFilter==='expense'||ledgerFilter==='fixed'&&t.nature==='fixed');
   if(!typeMatches)return false;
   if(!words.length)return true;
   const fields=[t.note,t.type==='income'?Fin.incomeSource(t):t.category,t.sourceCategory,Fin.walletMovements[t.walletMovement],names.get(t.asset),names.get(t.to),t.date].filter(Boolean).join(' ').toLowerCase();
   return words.every(word=>fields.includes(word));
  }).reverse().sort((a,b)=>b.date.localeCompare(a.date)||(b.savedAt||0)-(a.savedAt||0));
 }
 function ledgerPreview(r){
  const rows=matchingLedgerEntries(r);
  return '<div class="muted" role="status">'+(hidden?'••••':rows.length)+' 笔流水</div>'+ledgerEntries(rows.slice(0,3))+(rows.length>3?btn('ledger-all','查看全部流水','secondary'): '');
 }
 const walletHistoryFilters=[['all','全部'],['recharge','充值'],['expense','消费'],['refund','退款']];
 let walletHistoryPage=1,walletHistoryFilter='all';
 function showWalletHistory(id,pageNumber=1,selected='all'){
  const wallet=state.assets.find(a=>a.id===id&&a.wallet);
  if(!wallet)return;
  walletHistoryFilter=selected;
  const rows=state.transactions.filter(t=>
   (t.asset===id||t.to===id)&&(
    selected==='all'||selected==='recharge'&&t.walletMovement==='recharge'||
    selected==='expense'&&t.asset===id&&t.type==='expense'&&!t.linked||
    selected==='refund'&&['balanceRefund','depositRefund'].includes(t.walletMovement)
   )).reverse()
   .sort((a,b)=>b.date.localeCompare(a.date)||(b.savedAt||0)-(a.savedAt||0));
  const size=20,pages=Math.max(1,Math.ceil(rows.length/size));
  walletHistoryPage=Math.max(1,Math.min(pageNumber,pages));
  const offset=(walletHistoryPage-1)*size,attrs='data-id="'+esc(id)+'"';
  const pagination=pages>1?'<nav class="activity-pagination" aria-label="钱包流水分页">'+
   btn('wallet-history-page','上一页','secondary',attrs+' data-page="'+(walletHistoryPage-1)+'" '+(walletHistoryPage===1?'disabled':''))+
   '<span>'+walletHistoryPage+' / '+pages+' 页</span>'+
   btn('wallet-history-page','下一页','secondary',attrs+' data-page="'+(walletHistoryPage+1)+'" '+(walletHistoryPage===pages?'disabled':''))+'</nav>':'';
  modal(wallet.name+' · 钱包流水',
   btn('wallet-back','返回钱包详情','text-button',attrs)+
   '<p class="muted">当前余额 '+reportAmount(Fin.balance(state,wallet,today()))+' · '+(hidden?'••••':rows.length)+' 笔</p>'+
   '<div class="tabs wallet-history-tabs" aria-label="钱包流水类型">'+walletHistoryFilters.map(([key,label])=>
    btn('wallet-history-filter',label,'tab '+(selected===key?'active':''),attrs+' data-filter="'+key+'" aria-pressed="'+(selected===key)+'"')).join('')+'</div>'+
   (rows.length?ledgerEntries(rows.slice(offset,offset+size),wallet):'<p class="muted">暂无'+(selected==='all'?'钱包流水':walletHistoryFilters.find(([key])=>key===selected)[1]+'记录')+'。</p>')+pagination);
 }
 function showLedgerList(){
  const r=ledgerData(),rows=matchingLedgerEntries(r),size=20,pages=Math.max(1,Math.ceil(rows.length/size));
  ledgerListPage=Math.min(ledgerListPage,pages);
  const start=(ledgerListPage-1)*size;
  modal('全部区间流水','<p class="muted">'+r.start+' — '+r.end+' · '+ledgerFilters.find(([key])=>key===ledgerFilter)[1]+(ledgerQuery.trim()?' · '+esc(ledgerQuery.trim()):'')+'</p>'+ledgerEntries(rows.slice(start,start+size))+(pages>1?'<nav class="activity-pagination" aria-label="流水分页">'+btn('ledger-list-page','上一页','secondary','data-delta="-1" '+(ledgerListPage===1?'disabled':''))+'<span>'+ledgerListPage+' / '+pages+' 页</span>'+btn('ledger-list-page','下一页','secondary','data-delta="1" '+(ledgerListPage===pages?'disabled':''))+'</nav>':''));
 }
 function jumpLedger(key,focus=true){
  const section=$('ledger-'+key);
  section.scrollIntoView({block:'start'});
  if(focus)section.querySelector('h2').focus({preventScroll:true});
  updateLedgerDirectory(key);
 }
 function updateLedgerDirectory(key){
  if(page!=='ledger')return;
  const items=[...document.querySelectorAll('.ledger-directory-item')];
  const atBottom=window.scrollY>0&&window.scrollY+innerHeight>=document.documentElement.scrollHeight-2;
  const current=typeof key==='string'?key:atBottom?'entries':items.filter(e=>$(e.getAttribute('aria-controls')).getBoundingClientRect().top<=Math.min(180,innerHeight/3)).at(-1)?.dataset.section||'summary';
  items.forEach(e=>{if(e.dataset.section===current)e.setAttribute('aria-current','location');else e.removeAttribute('aria-current');});
 }
 function showLedgerTemplates(){
  const templates=state.expenseTemplates||[];
  modal('常用支出',dataTable(['模板','金额','操作'],templates.map(t=>[esc(t.name)+'<small>'+esc(t.category)+' · '+(Fin.expenseNatures[t.nature]||'')+'</small>',reportAmount(t.amount),btn('use-template','使用','table-link','data-id="'+esc(t.id)+'"')+' '+btn('delete-template','删除','text-button danger','data-id="'+esc(t.id)+'"')]),'常用支出模板')+'<p class="disclosure">点选后需确认保存。</p>');
 }
 function txDetail(id,wallet){const t=state.transactions.find(t=>t.id===id),a=state.assets.find(a=>a.id===t.asset),locked=t.linked||state.transactions.some(x=>x.linked===id)||state.executions.some(e=>e.transaction===id||e.sourceTransaction===id)||state.assets.some(a=>a.sold===id);modal('流水详情',`<div class="muted">${txLabel(t)}${t.type==='income'?' · '+esc(Fin.incomeSource(t)):''} · ${t.date}${a?' · '+esc(a.name):''}</div><div class="detail-value">¥ ${money(t.amount)}</div><p class="energy-detail">${esc(energyText(t))}</p>${t.walletBonus?`<p>充值赠送：¥ ${money(t.walletBonus)} · 钱包到账 ¥ ${money(t.amount+t.walletBonus)}</p>`:''}${t.walletForfeit?`<p>退款扣除：¥ ${money(t.walletForfeit)} · 钱包扣减 ¥ ${money(t.amount+t.walletForfeit)}</p>`: ''}${energyEquivalentRow(Fin.energyFor(state,t))}${state.lifeEnergy?.enabled&&t.type==='expense'&&!t.linked?'<p class="disclosure">'+(hidden?'参考档案 · ••••':(Fin.energyFor(state,t)?.profile?Fin.energyFor(state,t).profile.month+' 参考月 · '+Fin.energyFor(state,t).profile.effective+' 起生效 · 估算':'仅在已有生效档案的日期换算'))+'；不代表实际可减少的工时。'+energyUnitNote+'</p>':''}${t.workTag?'<p class="disclosure">时薪关联：'+({salary:'工资 / 劳动收入',commute:'上班通勤',meal:'工作餐',work:'其他工作成本'})[t.workTag]+(t.workTag!=='salary'?' · 个人承担 ¥ '+money(t.workCost):'')+'</p>':''}<p>${esc(t.note||'无备注')}</p>${t.sourceCategory?`<p class="muted">原分类：${esc(t.sourceCategory)}</p>`:''}${t.type==='expense'&&!t.linked?`<p>${esc(t.category||'未分类')} · ${Fin.expenseNatures[t.nature]||'性质未分类'}</p>`:''}${t.to?`<p>转入：${esc(state.assets.find(a=>a.id===t.to).name)}</p>`:''}${locked?'<p class="disclosure">关联资金或出售记录需保持一致。</p>':btn('edit-tx','编辑记录','primary',`data-id="${esc(id)}"`)}<section class="inline-help"><h3>更多操作</h3>${btn('delete-tx','删除流水','text-button danger',`data-id="${esc(id)}"`)}</section>${wallet?btn('wallet-return','返回钱包流水','secondary','data-id="'+esc(wallet)+'"'):''}`);}
 function tips(){if(!state.assets.length)return '';const t=totals(),gross=t.cash+t.investment;const investments=state.assets.filter(a=>a.kind==='investment');const largest=investments.sort((a,b)=>Fin.balance(state,b,today())-Fin.balance(state,a,today()))[0];let advice='';if(gross>0)advice+=`<div class="callout">现金占已登记金融资产的 ${pct(t.cash/gross)}。结合近期支出检查应急资金是否足够；余额不等于所有资金都能立即取用。</div>`;if(largest&&gross>0)advice+=`<div class="callout">「${esc(largest.name)}」占已登记金融资产的 ${pct(Fin.balance(state,largest,today())/gross)}。定期检查单项资产集中度与自身风险承受能力。</div>`;if(t.debt>0)advice+=`<div class="callout">已登记负债 ¥ ${money(t.debt)}。核对到期时间与还款资金，避免只看资产余额。</div>`;if(!advice)advice='<div class="callout">按需登记资产、负债和估值，才能更准确地检查财富分布。</div>';return `<section class="card wealth-tips"><div class="section-head"><h2>财富小建议</h2><span class="muted">根据本地记录计算</span></div>${advice}<div class="disclosure">提醒依据仅来自已登记资产，不包含未记录的收入、支出或账户；风险标签由你填写。</div></section>`;}
 function alignReportTables(){document.querySelectorAll('.data-table-wrap').forEach(e=>e.classList.toggle('scrollable',e.clientWidth>0&&e.scrollWidth>e.clientWidth+1));}
 window.addEventListener('resize',()=>requestAnimationFrame(()=>{alignOverviewAmounts();alignReportTables();}));
 let lastDialAngle=null;
 function initMonthDial(){
  const dial=document.querySelector('.home-month-dial');if(!dial)return;dial.tabIndex=0;let start=null,accumulated=0,lock=0;
  dial.addEventListener('pointerdown',e=>{if(!e.target.closest('button'))start=e.clientX;});dial.addEventListener('pointerup',e=>{if(start!==null&&Math.abs(e.clientX-start)>25)stepOverviewMonth(e.clientX<start?1:-1,true);start=null;});dial.addEventListener('pointercancel',()=>start=null);
  dial.addEventListener('wheel',e=>{e.preventDefault();if(Date.now()<lock)return;accumulated+=e.deltaY||e.deltaX;if(Math.abs(accumulated)>32){const direction=accumulated>0?1:-1;accumulated=0;lock=Date.now()+200;stepOverviewMonth(direction,true);}},{passive:false});
  dial.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();stepOverviewMonth(e.key==='ArrowLeft'?-1:1,true);}});
  const needle=dial.querySelector('[data-dial-angle]'),angle=Number(needle.dataset.dialAngle)-90;needle.style.transform='rotate('+angle+'deg)';if(lastDialAngle!==null&&lastDialAngle!==angle&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches)needle.animate([{transform:'rotate('+lastDialAngle+'deg)'},{transform:'rotate('+angle+'deg)'}],{duration:240,easing:'ease-out'});lastDialAngle=angle;
 }
 function render(){nav();$('page-title').textContent={overview:'我的总览',assets:'资产台账',ledger:'收支分析'}[page];$('header-date').textContent=today().replaceAll('-',' / ')+' · SQUIRRELFIN';$('privacy').textContent=hidden?'🙈':'👀';$('privacy').setAttribute('aria-label',hidden?'关闭防窥，显示金额':'开启防窥，隐藏金额');$('privacy').setAttribute('aria-pressed',String(hidden));$('privacy').title=hidden?'防窥已开启':'开启防窥';$('content').innerHTML=({overview,assets,ledger})[page]();alignOverviewAmounts();alignReportTables();initMonthDial();updateLedgerDirectory();document.querySelectorAll('[data-progress]').forEach(e=>e.style.width=Math.min(100,Number(e.dataset.progress))+'%');document.querySelectorAll('[data-bar]').forEach(e=>e.style.height=e.dataset.bar+'%');document.querySelectorAll('[data-allocation]').forEach(e=>e.style.width=e.dataset.allocation+'%');}
 const options=as=>as.map(a=>`<option value="${esc(a.id)}">${esc(a.name)}</option>`).join('');
 const dateField=(name='date',value=today(),title='日期')=>`<label>${title}</label><input name="${name}" type="date" value="${esc(value)}" max="${today()}" required>`;
 function form(title,body,submit,label='保存记录'){modal(title,`<form id="entry-form"><div class="form-content">${body}</div><div class="submit-area"><div class="form-error" id="form-error" role="alert"></div><div class="form-actions">${btn('close','取消','secondary')}<button type="submit" class="primary">${label}</button></div></div></form>`);const f=$('entry-form');f.querySelectorAll('input,select,textarea').forEach(el=>{el.id='field-'+el.name;if(el.previousElementSibling?.tagName==='LABEL')el.previousElementSibling.htmlFor=el.id;});let submitting=false;f.addEventListener('submit',e=>{e.preventDefault();if(submitting)return;submitting=true;try{const next=submit(Object.fromEntries(new FormData(e.target)));close();if(!next?.silent)toast('已保存到本地');if(typeof next==='function')next();}catch(error){submitting=false;$('form-error').textContent=error.message;}});f.addEventListener('focusin',e=>{if(e.target.matches('input,select,textarea'))requestAnimationFrame(()=>e.target.scrollIntoView({block:'nearest'}));});}
 function toggleFields(selector,show){const section=$('entry-form').querySelector(selector);section.hidden=!show;section.querySelectorAll('input,select,textarea').forEach(e=>e.disabled=!show);}
 const more=(label,body)=>`<section class="inline-help"><h3>${label}</h3>${body}</section>`;
 function positive(v){const n=Fin.cents(v);if(n<=0)throw Error('金额需大于 0');return n;}
 function checkDate(d){if(!Fin.validDate(d)||d>today())throw Error('请选择有效日期，不能晚于今天');}
 function addEntry(){addTx();}
 function addAsset(config={}){
  if(!config||config instanceof Element)config={};
  const initial=config.kind||'cash',risks=['未知 / 未评估','低风险','中低风险','中风险','中高风险','高风险'];
  const presets={cash:[['工资卡','💳'],['储蓄卡','🏦'],['现金','💵'],['支付宝','alipay'],['微信余额','wechat'],['其他账户','📁']],investment:[['零钱通','👛'],['余额宝','🌱'],['定期存款','🏦'],['货币基金','💰'],['债券基金','📜'],['指数基金','📊'],['股票','📈'],['银行理财','🧾'],['黄金投资','🪙'],['其他投资','🧩']],item:[['黄金首饰','💍'],['手机数码','📱'],['电脑','💻'],['手表','⌚'],['汽车','🚗'],['房产','🏠'],['收藏品','🏺'],['其他实物','📦']],debt:[['信用卡','💳'],['房贷','🏠'],['车贷','🚗'],['消费贷款','🛍'],['花呗','🌸'],['白条','🧾'],['亲友借款','🤝'],['其他负债','📋']]};
  const platforms={cash:['银行卡','支付宝','微信','家中'],investment:['银行','证券账户','支付宝','基金平台'],item:['家中','保险柜','办公室','其他地点'],debt:['银行','支付宝','京东金融','亲友']};
  const platformIcon=p=>p==='alipay'||p==='支付宝'?'<svg class="platform-icon" viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="7" fill="#1677ff"/><text x="16" y="24" text-anchor="middle" fill="white" font-size="25" font-weight="600" font-family="sans-serif">支</text></svg>':p==='wechat'||p==='微信'||p==='微信余额'?'<svg class="platform-icon" viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="7" fill="#07c160"/><path d="M18 8c-7-3-16 1-13 8 1 2 2 3 4 4l-1 3 4-2 3 1c-3-6 0-10 7-11z" fill="white"/><path d="M21 13c-5 0-9 3-8 7 1 3 4 5 8 5l3-1 3 2-1-3c5-5 1-10-5-10z" fill="white" stroke="#07c160" stroke-width="1"/><g fill="#158747"><circle cx="10" cy="12" r="1"/><circle cx="17" cy="12" r="1"/><circle cx="18" cy="18" r="1"/><circle cx="24" cy="18" r="1"/></g></svg>':'';
  const chip=(attr,value,label,cls='nature-choice')=>'<button type="button" class="'+cls+'" '+attr+'="'+esc(value)+'" aria-pressed="false">'+label+'</button>';
  form('登记资产',
   '<div class="type-switch" role="group" aria-label="资产类型">'+Object.entries(meta).map(([k,m])=>chip('data-asset-kind',k,m[0], 'type-choice')).join('')+'</div>'+
   '<select name="kind" hidden aria-label="资产类型值">'+Object.entries(meta).map(([k,m])=>'<option value="'+k+'" '+(k===initial?'selected':'')+'>'+m[0]+'</option>').join('')+'</select>'+
   '<label id="asset-value-label" for="field-value">初始余额（元）</label><div class="money-entry"><span aria-hidden="true">¥</span><input name="value" inputmode="decimal" autocomplete="off" maxlength="16" placeholder="0.00" required aria-labelledby="asset-value-label"></div>'+
   '<div id="asset-presets" class="category-grid" role="group" aria-label="常用资产标签"></div>'+
   '<div class="tx-basic-fields"><section><label>备注（可选）</label><input name="note" maxlength="100" placeholder="例如：日常备用金"><input name="name" type="hidden"></section><section>'+dateField('date',config.date||today(),'初始盘点日期')+'</section></div>'+
   '<section class="asset-place"><label>存放平台 / 地点（可选）</label><input name="place" maxlength="80" placeholder="填写银行、平台或实际地点"><div id="asset-platforms" class="asset-chip-grid" role="group" aria-label="常用存放平台或地点"></div></section>'+
   '<div id="asset-risk"><label>风险标签（个人记录）</label><input name="risk" type="hidden" value="未知 / 未评估"><div class="asset-risk-grid" role="group" aria-label="个人风险标签">'+risks.map(r=>chip('data-asset-risk',r,esc(r==='未知 / 未评估'?'未评估':r))).join('')+'</div></div>'+
   '<div id="asset-cost"><label>购入成本（元，可选）</label><input name="cost" inputmode="decimal" placeholder="0.00"></div><p class="disclosure" id="asset-boundary"></p>',
   d=>{checkDate(d.date);if(config.kind&&d.kind!==config.kind)throw Error('请先登记'+meta[config.kind][0]+'，再继续原操作');const name=d.name.trim();if(!presets[d.kind]?.some(([label])=>label===name))throw Error('请选择一个资产标签');const value=Fin.cents(d.value),cost=d.cost?Fin.cents(d.cost):0;if(value<0||cost<0)throw Error('金额不能为负');change(s=>s.assets.push({id:uid(),name,note:(d.note||'').trim(),kind:d.kind,place:(d.place||'').trim(),risk:d.risk||'未知 / 未评估',cost,snapshots:[{date:d.date,value,confirmed:false,opening:true}]}));return config.next;},'保存资产');
  $('modal').classList.add('light-entry','asset-entry');const f=$('entry-form');
  const sync=()=>{for(const [attr,value] of [['data-asset-kind',$('field-kind').value],['data-asset-preset',$('field-name').value],['data-asset-platform',$('field-place').value],['data-asset-risk',$('field-risk').value]])f.querySelectorAll('['+attr+']').forEach(b=>{const selected=b.getAttribute(attr)===value;b.classList.toggle('active',selected);b.setAttribute('aria-pressed',String(selected));});};
  const update=()=>{const k=$('field-kind').value;$('asset-value-label').textContent={cash:'初始余额（元）',investment:'初始投资价值（元）',item:'预计变现净残值（元）',debt:'当前欠款（元）'}[k];$('asset-boundary').textContent=k==='item'?'残值扣除预计交易费用；购入成本不重复计入财富。':k==='investment'?'填写当天记账前的价值；风险标签仅为个人记录，不代表官方评级。':'填写当天后续记账前的金额，不据此推算更早收益。';toggleFields('#asset-risk',k==='investment');toggleFields('#asset-cost',k==='item');$('asset-presets').innerHTML=presets[k].map(([name,icon])=>chip('data-asset-preset',name,'<span aria-hidden="true">'+(platformIcon(icon)||icon)+'</span><small>'+esc(name)+'</small>','category-choice')).join('');$('asset-platforms').innerHTML=platforms[k].map(p=>chip('data-asset-platform',p,platformIcon(p)+esc(p))).join('');f.querySelectorAll('[data-asset-kind]').forEach(b=>b.disabled=!!config.kind&&b.getAttribute('data-asset-kind')!==config.kind);sync();};
  f.addEventListener('click',e=>{const b=e.target.closest('[data-asset-kind],[data-asset-preset],[data-asset-platform],[data-asset-risk]');if(!b||b.disabled)return;if(b.hasAttribute('data-asset-kind')){if(b.getAttribute('data-asset-kind')===$('field-kind').value)return;if(presets[$('field-kind').value].some(([name])=>name===$('field-name').value))$('field-name').value='';$('field-kind').value=b.getAttribute('data-asset-kind');$('field-risk').value='未知 / 未评估';update();}else{const [attr,field]=b.hasAttribute('data-asset-preset')?['data-asset-preset','name']:b.hasAttribute('data-asset-platform')?['data-asset-platform','place']:['data-asset-risk','risk'];$('field-'+field).value=b.getAttribute(attr);sync();}});
  f.addEventListener('input',sync);update();
 }
 function walletTransfer(config={}){
  const old=config.old,accounts=state.assets.filter(a=>a.kind==='cash'&&!a.wallet),wallets=state.assets.filter(a=>a.wallet);
  const date=old?.date||config.date||today();
  if(!accounts.length){
   modal('小钱包充值','<p class="muted">先登记实际付款的现金账户，再记充值或退款。</p><button id="wallet-add-account" class="primary">登记现金账户</button>');
   $('wallet-add-account').onclick=()=>addAsset({kind:'cash',date:Fin.validDate(date)&&date<=today()?date:today(),next:()=>walletTransfer(config)});
   return;
  }
  const movement=old?.walletMovement||config.movement||'recharge',recharge=movement==='recharge';
  const wallet=old?(recharge?old.to:old.asset):config.wallet;
  const account=old?(recharge?old.asset:old.to):'';
  form(old?'编辑小钱包流水':'小钱包充值 / 退款',
   '<div class="category-grid wallet-type-switch" role="group" aria-label="钱包操作">'+Object.keys(Fin.walletMovements).map(key=>'<button type="button" class="category-choice" data-wallet-movement="'+key+'" aria-pressed="false" '+(key!=='recharge'&&!wallets.length?'disabled':'')+'>'+walletTile(key,({recharge:'充值',balanceRefund:'退余额',depositRefund:'退押金'})[key])+'</button>').join('')+'</div><select name="walletMovement" hidden aria-label="操作">'+Object.entries(Fin.walletMovements).map(([key,label])=>'<option value="'+key+'" '+(movement===key?'selected':'')+'>'+label+'</option>').join('')+'</select>'+
   '<label>小钱包</label><select name="wallet">'+options(wallets)+'<option value="">＋ 新建小钱包</option></select>'+
   '<div id="wallet-new"><label>钱包名称</label><input name="walletName" maxlength="50" placeholder="例如：餐厅钱包、地铁卡" required></div>'+
   '<label id="wallet-account-label">付款账户</label><select name="account" required><option value="">请选择账户</option>'+options(accounts)+'</select>'+
   '<div class="fields wallet-money-fields"><section><label id="wallet-amount-label">实付金额（元）</label><input name="amount" inputmode="decimal" maxlength="16" placeholder="0.00" value="'+esc(old?(old.amount/100).toFixed(2):config.amount||'')+'" required></section><section id="wallet-bonus"><label>赠送金额（选填）</label><input name="bonus" inputmode="decimal" maxlength="16" placeholder="0.00" value="'+(old?.walletBonus?(old.walletBonus/100).toFixed(2):'')+'"></section><section id="wallet-forfeit"><label>扣回赠金（选填）</label><input name="forfeit" inputmode="decimal" maxlength="16" placeholder="例如退回赠金" value="'+(old?.walletForfeit?(old.walletForfeit/100).toFixed(2):'')+'"></section></div>'+
   '<div class="wallet-preview" id="wallet-preview" aria-live="polite"></div>'+
   '<div class="tx-basic-fields"><section>'+dateField('date',date)+'</section><section><label>备注（可选）</label><input name="note" maxlength="100" value="'+esc(old?.note||config.note||'')+'"></section></div>',
   d=>{
    checkDate(d.date);
    const amount=positive(d.amount),isRecharge=d.walletMovement==='recharge';
    const bonus=isRecharge&&d.bonus?Fin.cents(d.bonus):0,forfeit=!isRecharge&&d.forfeit?Fin.cents(d.forfeit):0;
    if(bonus<0||forfeit<0)throw Error('赠送和扣除金额不能为负');
    const existing=wallets.find(a=>a.id===d.wallet),cash=accounts.find(a=>a.id===d.account),name=(d.walletName||'').trim();
    if(!cash)throw Error('请选择'+(isRecharge?'付款':'退款到账')+'账户');
    if(!existing&&(!isRecharge||!name))throw Error('请选择小钱包或填写新钱包名称');
    if(!existing&&wallets.some(a=>a.name===name))throw Error('已存在同名小钱包，请在列表中选择');
    if(!cash.snapshots.some(v=>v.date<=d.date)||existing&&!existing.snapshots.some(v=>v.date<=d.date))throw Error('日期不能早于所选账户的初始盘点');
    change(s=>{
     if(old){s.transactions=s.transactions.filter(t=>t.id!==old.id);invalidate(s,old);}
     if(!isRecharge&&amount+forfeit>Fin.balance(s,existing,d.date))throw Error('退款到账及扣回赠金合计超过当日钱包余额');
     const id=existing?.id||uid();
     if(!existing)s.assets.push({id,name,kind:'cash',wallet:true,place:'',risk:'',snapshots:[{date:d.date,value:0,confirmed:false,opening:true}]});
     const tx={id:old?.id||uid(),type:'transfer',walletMovement:d.walletMovement,asset:isRecharge?cash.id:id,to:isRecharge?id:cash.id,amount,date:d.date,note:(d.note||'').trim()};
     if(bonus)tx.walletBonus=bonus;
     if(forfeit)tx.walletForfeit=forfeit;
     s.transactions.push(tx);
     if(old)invalidate(s,tx);
    });
    return()=>{ledgerDate=d.date;render();if(config.wallet)detail(config.wallet);};
   },old?'保存修改':'保存充值');
  $('modal').classList.add('light-entry','wallet-entry');
  $('field-wallet').value=wallet||'';
  $('field-account').value=account;
  const update=()=>{
   const charging=$('field-walletMovement').value==='recharge',select=$('field-wallet');
   select.options[select.options.length-1].disabled=!charging;
   if(!charging&&!select.value)select.value=wallets[0]?.id||'';
   select.required=!charging;
   toggleFields('#wallet-new',charging&&!select.value);
   toggleFields('#wallet-bonus',charging);
   toggleFields('#wallet-forfeit',!charging);
   $('wallet-account-label').textContent=charging?'付款账户':'退款到账账户';
   $('wallet-amount-label').textContent=charging?'实付金额（元）':'实际到账（元）';
   $('entry-form').querySelectorAll('[data-wallet-movement]').forEach(b=>{const active=b.dataset.walletMovement===$('field-walletMovement').value;b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active));});
   const existing=wallets.find(a=>a.id===select.value),at=$('field-date').value;
   const source={...state,transactions:state.transactions.filter(t=>t.id!==old?.id)};
   const balance=existing&&Fin.validDate(at)?Fin.balance(source,existing,at):0;
   let description=charging?'充值时只划转实付款，赠送金额计入钱包。':'填写实际到账及商家收回的赠送金额。';
   try{
    const amount=positive($('field-amount').value),extra=Fin.cents($(charging?'field-bonus':'field-forfeit').value||'0');
    if(extra<0)throw Error('金额无效');
    const delta=amount+extra;
    description=(charging?'钱包到账 ':'钱包扣减 ')+reportAmount(delta)+' · '+(charging?'付款 ':'现金到账 ')+reportAmount(amount)+(existing?' · 操作后余额 '+reportAmount(balance+(charging?delta:-delta)):'');
   }catch{}
   $('wallet-preview').textContent=(existing?'当日余额 '+reportAmount(balance)+'。':'')+description;
   $('entry-form').querySelector('[type="submit"]').textContent=old?'保存修改':charging?'保存充值':'保存退款';
  };
  $('field-walletMovement').addEventListener('change',update);
  $('field-wallet').addEventListener('change',update);
  $('entry-form').querySelectorAll('[data-wallet-movement]').forEach(b=>b.onclick=()=>{$('field-walletMovement').value=b.dataset.walletMovement;update();});
  for(const field of ['amount','bonus','forfeit','date'])$('field-'+field).addEventListener('input',update);
  update();
 }
 function addTx(config={}){
  if(!config||config instanceof Element)config={};
  const old=config.edit?state.transactions.find(t=>t.id===config.edit):null,template=config.template?(state.expenseTemplates||[]).find(t=>t.id===config.template):null,seed=config.draft||old||template||{};
  if(old&&(old.linked||state.transactions.some(x=>x.linked===old.id)||state.executions.some(e=>e.transaction===old.id||e.sourceTransaction===old.id)||state.assets.some(a=>a.sold===old.id)))return toast('关联记录请通过原操作处理');
  if(old?.walletMovement)return walletTransfer({old});
  const as=state.assets.filter(a=>['cash','investment'].includes(a.kind));

  const choice=(values,value)=>values.map(([v,l])=>`<option value="${esc(v)}" ${v===value?'selected':''}>${esc(l)}</option>`).join('');
  const tile=(c,income=false)=>btn(income?'tx-income-category':'tx-category','<span aria-hidden="true">'+(income?incomeIcons[c]:categoryIcons[c])+'</span><small>'+esc(c)+'</small>','category-choice','data-category="'+esc(c)+'" aria-label="'+(income?'来源：':'用途：')+esc(c)+'" aria-pressed="false"');
  form(old?'编辑流水':config.draft?.asset&&as.some(a=>a.id===config.draft.asset&&a.wallet)?'记钱包消费':'记一笔',`
   <div class="type-switch" role="group" aria-label="交易类型">${[['expense','支出'],['income','收入'],['transfer','转账'],['deposit','追加'],['withdraw','取出']].map(([v,l])=>btn('tx-type',l,'type-choice',`data-type="${v}" aria-label="${types[v]}" aria-pressed="false"`)).join('')}</div>
   <select name="type" hidden aria-label="交易类型值">${choice(Object.entries(types),seed.type||'expense')}</select>
   <div class="money-entry"><span>¥</span><input name="amount" aria-label="金额（元）" inputmode="decimal" autocomplete="off" maxlength="16" required placeholder="0.00" value="${config.draft?esc(seed.amount||''):seed.amount?(seed.amount/100).toFixed(2):''}">${btn('tx-clear','清空','amount-clear','aria-label="清空金额"')}</div>
   <p id="tx-energy" class="energy-inline" aria-live="polite" hidden></p>
   <div id="tx-expense"><input name="category" type="hidden" value="${esc(seed.category||'')}"><input name="nature" type="hidden" value="${esc(seed.nature||'variable')}">
    <div class="category-grid" role="group" aria-label="支出用途">${Fin.expenseCategories.map(c=>tile(c)).join('')}</div>
    ${!old?btn('wallet-from-expense','<span aria-hidden="true">'+walletIcons.expense+'</span> 小钱包充值 / 退款','tx-wallet-shortcut'):''}
   </div>
   <div id="tx-income"><input name="incomeCategory" type="hidden" value="${esc(seed.incomeCategory||'')}"><div class="category-grid" role="group" aria-label="收入来源">${Fin.incomeCategories.map(c=>tile(c,true)).join('')}</div>${old?.type==='income'&&old.sourceCategory?'<p class="muted">原分类：'+esc(old.sourceCategory)+'</p>':''}</div>
   <section id="tx-work-link" class="tx-work-link"><label for="field-workTag">时薪关联</label><select name="workTag" aria-label="时薪关联"></select><div id="tx-work-cost"><input name="workCost" inputmode="decimal" aria-label="个人承担的工作成本（元）" placeholder="额外且未报销金额" value="${seed.workCost===undefined?'':(seed.workCost/100).toFixed(2)}"><button type="button" id="tx-work-full" class="secondary">整笔自付</button><small>只计工作额外且未报销部分；报销后可编辑此金额。会重算参考月关联时薪。</small></div><small id="tx-work-hint"></small></section>
   <div class="tx-basic-fields"><section>${dateField('date',seed.date||today())}</section><section><label>备注（可选）</label><input name="note" maxlength="100" value="${esc(seed.note||template?.name||'')}" placeholder="输入关键词检索历史备注" autocomplete="off" aria-controls="tx-note-history" aria-expanded="false"></section></div>
   <section id="tx-note-history" class="tx-note-history" aria-label="历史备注" hidden><div class="tx-note-heading"><small id="tx-note-status" role="status"></small><button type="button" class="text-button" id="tx-note-close" aria-label="收起历史备注">收起</button></div><div id="tx-note-results" class="tx-note-results"></div></section>
    <section id="tx-account-picker"><label id="tx-account-label">付款账户（可选）</label><select name="asset"><option value="">不关联账户（不影响资产余额）</option>${choice(as.map(a=>[a.id,a.name]),seed.asset||'')}</select></section>
   <p id="tx-wallet-balance" class="wallet-preview" hidden aria-live="polite"></p>
   <details id="tx-options" class="tx-options"><summary>${['income','expense'].includes(seed.type||'expense')?'更多选项':'资金账户'}</summary>
    <div id="tx-nature" class="nature-switch" role="group" aria-label="支出性质">${[['variable','日常'],['fixed','固定'],['occasional','偶发']].map(([v,l])=>btn('tx-nature',l,'nature-choice',`data-nature="${v}" aria-label="性质：${Fin.expenseNatures[v]}" aria-pressed="false"`)).join('')}</div>

    <div id="tx-missing" hidden><p class="disclosure">请先在资产页登记${['deposit','withdraw'].includes(seed.type)?'投资资产':'资金账户'}，再记录资金进出。</p></div>
    <div id="tx-to"><label>转入账户</label><select name="to" required><option value="">请选择</option>${choice(as.map(a=>[a.id,a.name]),seed.to)}</select></div>
    ${!old&&(state.expenseTemplates||[]).length?'<div id="tx-use-template"><label>使用常用支出</label><select name="useTemplate">'+choice([["","选择模板"],...state.expenseTemplates.map(t=>[t.id,t.name])],template?.id||"")+'</select></div>':''}
    <div id="tx-template"><label class="check-label"><input type="checkbox" name="saveTemplate"><span>保存为常用支出模板</span></label><div id="tx-template-fields" hidden><label>模板名称（可选）</label><input name="templateName" maxlength="80" placeholder="默认使用备注或用途"><label>重复频率（仅标记）</label><select name="frequency">${choice([['none','不固定'],['monthly','每月'],['yearly','每年']],seed.frequency||'none')}</select><p class="disclosure">模板不会自动记账。</p></div></div>
   </details>
  `,d=>{
   checkDate(d.date);const amount=positive(d.amount);
   if(d.type==='expense'&&!Fin.expenseCategories.includes(d.category))throw Error('点选一个支出用途，再保存');
   if(d.type==='transfer'&&(!d.to||d.to===d.asset))throw Error('请选择不同的转入账户');
   const account=state.assets.find(a=>a.id===d.asset);if(!account&&!['income','expense'].includes(d.type))throw Error('请选择账户');
   if(['deposit','withdraw'].includes(d.type)&&account?.kind!=='investment')throw Error('投资追加或取出请选择投资账户');
   if(['income','expense'].includes(d.type)&&account&&account.kind!=='cash')throw Error('收入或消费请选择现金账户');
   change(s=>{const t={id:old?.id||uid(),type:d.type,asset:d.asset||null,to:d.type==='transfer'?d.to:null,amount,date:d.date,note:(d.note||'').trim()};
    if(d.type==='income'&&d.incomeCategory)t.incomeCategory=d.incomeCategory;
    if(d.type==='expense'){t.category=d.category;t.nature=d.nature;}
    if(d.workTag){t.workTag=d.workTag;if(d.workTag!=='salary'){t.workCost=Fin.cents(d.workCost);if(t.workCost<0||t.workCost>amount)throw Error('工作成本须在 0 与本笔金额之间');}}
    if(old?.sourceCategory&&['income','expense'].includes(d.type))t.sourceCategory=old.sourceCategory;
    if(old){invalidate(s,old);s.transactions=s.transactions.filter(t=>t.id!==old.id);invalidate(s,t);}
    if(d.type==='expense'&&account?.wallet&&amount>Fin.balance(s,account,d.date))throw Error('钱包余额不足，请核对充值和消费');
    s.transactions.push(t);
    if(d.type==='expense'&&d.saveTemplate){s.expenseTemplates??=[];s.expenseTemplates.push({id:uid(),name:(d.templateName||d.note||d.category).trim(),asset:d.asset||null,amount,category:d.category,nature:d.nature,frequency:d.frequency});}
   });
   return()=>{ledgerDate=d.date;render();if(old)return toast('已保存修改');toast('已记好');$('toast').innerHTML='已记好 '+btn('add-tx','再记一笔','toast-action');$('toast').style.pointerEvents='auto';};
  },old?'保存修改':'保存支出');
  $('modal').classList.add('light-entry');const f=$('entry-form');f.dataset.edit=config.edit||'';f.dataset.template=config.template||'';
  initTxNoteHistory(f);
  let workType='';const workTags={income:[['','普通收入'],['salary','工资 / 劳动收入']],expense:[['','普通消费'],['commute','上班通勤'],['meal','工作餐'],['work','其他工作成本']]};
  const update=()=>{
   const type=$('field-type').value;
   if(workType!==type){$('field-workTag').innerHTML=choice(workTags[type]||[['','不参与时薪']],workType?'':seed.workTag||'');workType=type;}
   toggleFields('#tx-work-link',['income','expense'].includes(type));const tag=$('field-workTag').value,workCost=type==='expense'&&!!tag;toggleFields('#tx-work-cost',workCost);$('field-workCost').required=workCost;$('tx-work-hint').textContent=tag==='salary'?'按本笔到手金额计入参考月工资；不含报销、借款或资产出售。':'';
   const energy=$('tx-energy');energy.hidden=!state.lifeEnergy?.enabled||type!=='expense';try{const draft={type,date:$('field-date').value,amount:Fin.cents($('field-amount').value||'0'),workTag:tag,workCost:workCost?Fin.cents($('field-workCost').value||'0'):undefined};if(workCost&&(draft.workCost<0||draft.workCost>draft.amount))throw Error('工作成本超过本笔金额');const source={...state,transactions:[...state.transactions.filter(t=>t.id!==old?.id),...(draft.amount>0?[draft]:[])]};energy.textContent=energyText(draft,source);}catch{energy.textContent='输入金额后查看折合时间';}f.querySelectorAll('[data-action="tx-type"]').forEach(b=>{b.setAttribute('aria-pressed',String(b.dataset.type===type));b.classList.toggle('active',b.dataset.type===type);});
   toggleFields('#tx-to',type==='transfer');toggleFields('#tx-expense',type==='expense');toggleFields('#tx-income',type==='income');toggleFields('#tx-nature',type==='expense');toggleFields('#tx-template',type==='expense');if($('tx-use-template'))toggleFields('#tx-use-template',type==='expense');
   f.querySelectorAll('[data-action="tx-category"],[data-action="tx-income-category"]').forEach(b=>{const selected=b.dataset.category===$(b.dataset.action==='tx-category'?'field-category':'field-incomeCategory').value;b.setAttribute('aria-pressed',String(selected));b.classList.toggle('active',selected);});
   f.querySelectorAll('[data-action="tx-nature"]').forEach(b=>{const selected=b.dataset.nature===$('field-nature').value;b.setAttribute('aria-pressed',String(selected));b.classList.toggle('active',selected);});
   $('tx-account-label').textContent={expense:'付款账户（可选）',income:'收款账户（可选）',transfer:'转出账户',deposit:'投入资产',withdraw:'取出资产'}[type];
   const select=$('field-asset');[...select.options].forEach(o=>{if(!o.value){o.disabled=!['income','expense'].includes(type);return;}const a=as.find(a=>a.id===o.value);o.disabled=['expense','income'].includes(type)?a.kind!=='cash':['deposit','withdraw'].includes(type)?a.kind!=='investment':false;});
   const enabled=[...select.options].filter(o=>!o.disabled),simple=['income','expense'].includes(type),canSave=type==='transfer'?as.length>=2:enabled.length>0;f.querySelector('[type="submit"]').disabled=!canSave;$('tx-missing').hidden=canSave;
   $('tx-missing').querySelector('p').textContent=type==='transfer'?'转账需要两个不同的资金账户，请先在资产页登记。':'请先在资产页登记投资资产，再记录追加或取出。';
   $('tx-account-picker').hidden=simple&&!as.some(a=>a.kind==='cash');
   $('tx-options').classList.toggle('required-accounts',!simple);$('tx-options').querySelector('summary').textContent=simple?'更多选项'+(select.value?' · 已关联资产':''):'资金账户';
   if(!simple)$('tx-options').open=true;
   select.options[0].textContent=simple?'不关联账户（不影响资产余额）':'请选择已登记资产';
   $('tx-options').querySelector('summary').hidden=!simple;
   if(!enabled.length)select.value='';else if(select.selectedOptions[0]?.disabled){const recent=state.transactions.slice().reverse().find(t=>enabled.some(o=>o.value===t.asset));select.value=recent?.asset||enabled[0].value;}

   const wallet=as.find(a=>a.id===select.value&&a.wallet),preview=$('tx-wallet-balance');
   preview.hidden=!(wallet&&type==='expense');
   if(!preview.hidden){
    const source={...state,transactions:state.transactions.filter(t=>t.id!==old?.id)},at=$('field-date').value;
    const balance=Fin.validDate(at)?Fin.balance(source,wallet,at):0;
    let after='';try{const value=positive($('field-amount').value);after=' · 消费后 '+reportAmount(balance-value)+(value>balance?'（余额不足）':'');}catch{}
    preview.textContent='钱包余额 '+reportAmount(balance)+after;
   }
   f.querySelector('[type="submit"]').textContent=old?'保存修改':type==='transfer'?'保存转账':'保存'+types[type];
  };
  $('field-useTemplate')?.addEventListener('change',e=>{
   const selected=state.expenseTemplates.find(t=>t.id===e.target.value);
   if(!selected)return;
   $('field-amount').value=(selected.amount/100).toFixed(2);
   $('field-category').value=selected.category;
   $('field-nature').value=selected.nature;
   $('field-asset').value=selected.asset||'';
   if(!$('field-note').value)$('field-note').value=selected.name;
   update();
  });
  $('tx-work-full').onclick=()=>{$('field-workCost').value=$('field-amount').value;update();};
  $('field-workTag').addEventListener('change',()=>{const tag=$('field-workTag').value;if(tag&&tag!=='salary'&&!$('field-category').value)$('field-category').value={commute:'交通',meal:'餐饮',work:'其他'}[tag];update();});
  $('field-workCost').addEventListener('input',update);
  $('field-amount').addEventListener('input',update);
  $('field-type').addEventListener('change',()=>{if(['income','expense'].includes($('field-type').value)&&!$('field-asset').value)$('tx-options').open=false;});
  for(const name of ['type','asset','date','category','incomeCategory','nature'])$('field-'+name).addEventListener('change',update);

  f.elements.saveTemplate.addEventListener('change',()=>toggleFields('#tx-template-fields',f.elements.saveTemplate.checked));

  if(config.draft){for(const name of ['templateName','frequency','saveTemplate']){const el=f.elements.namedItem(name);if(el&&config.draft[name]!==undefined){if(el.type==='checkbox')el.checked=!!config.draft[name];else el.value=config.draft[name];}}}toggleFields('#tx-template-fields',f.elements.saveTemplate.checked);update();
 }
 function initTxNoteHistory(f){
  const input=f.elements.note,panel=$('tx-note-history'),results=$('tx-note-results'),seen=new Set();
  const notes=state.transactions.map((t,i)=>({...t,index:i})).sort((a,b)=>b.date.localeCompare(a.date)||b.index-a.index).filter(t=>t.id!==f.dataset.edit).map(t=>(t.note||'').trim()).filter(note=>note&&!seen.has(note)&&seen.add(note));
  const hide=()=>{panel.hidden=true;input.setAttribute('aria-expanded','false');};
  const show=()=>{
   const query=input.value.trim().toLocaleLowerCase(),matches=notes.filter(note=>note.toLocaleLowerCase().includes(query));
   results.replaceChildren();
   for(const note of matches.slice(0,20)){const button=document.createElement('button');button.type='button';button.className='tx-note-choice';button.textContent=note;button.addEventListener('pointerdown',e=>e.preventDefault());button.addEventListener('click',()=>{input.value=note;input.focus();hide();});results.append(button);}
   $('tx-note-status').textContent=matches.length?(query?'匹配的历史备注':'最近使用的备注')+' · '+(matches.length>20?'前 20 条，可输入关键词筛选':matches.length+' 条'):notes.length?'没有匹配的历史备注，可直接填写':'暂无历史备注，保存后可在下次复用';
   panel.hidden=false;input.setAttribute('aria-expanded','true');
   requestAnimationFrame(()=>input.scrollIntoView({block:'nearest'}));
  };
  input.addEventListener('focus',show);input.addEventListener('input',show);
  input.addEventListener('keydown',e=>{if(e.key==='ArrowDown'){e.preventDefault();if(panel.hidden)show();results.querySelector('button')?.focus();}});
  f.addEventListener('keydown',e=>{if(e.key==='Escape'&&!panel.hidden){e.preventDefault();e.stopPropagation();input.focus();hide();}});
  f.addEventListener('focusin',e=>{if(e.target!==input&&!panel.contains(e.target))hide();});
  f.addEventListener('focusout',e=>{if(e.relatedTarget&&e.relatedTarget!==input&&!panel.contains(e.relatedTarget))hide();});
  $('tx-note-close').addEventListener('click',()=>{input.focus();hide();});
 }
 function setTxField(name,value){const field=$('field-'+name);field.value=value;field.dispatchEvent(new Event('change'));}
 function editAsset(aid){const a=state.assets.find(a=>a.id===aid);form('编辑资产资料',`<label>资产名称</label><input name="name" maxlength="50" value="${esc(a.name)}" required><label>备注（可选）</label><input name="note" maxlength="100" value="${esc(a.note||'')}"><label>存放平台 / 地点</label><input name="place" maxlength="80" value="${esc(a.place)}">${a.kind==='investment'?`<label>风险标签（个人记录）</label><select name="risk">${['未知 / 未评估','低风险','中低风险','中风险','中高风险','高风险'].map(r=>`<option ${r===a.risk?'selected':''}>${r}</option>`).join('')}</select>`:''}${a.kind==='item'?`<label>购入成本（元）</label><input name="cost" inputmode="decimal" value="${((a.cost||0)/100).toFixed(2)}" required>`:''}`,d=>change(s=>{const x=s.assets.find(a=>a.id===aid);x.name=d.name.trim();x.note=(d.note||'').trim();x.place=d.place.trim();if(d.risk)x.risk=d.risk;if(d.cost!==undefined){x.cost=Fin.cents(d.cost);if(x.cost<0)throw Error('成本不能为负');}}),'保存资料');}
 function detail(aid){const a=state.assets.find(a=>a.id===aid);if(!a)return;const p=Fin.performance(state,a),snaps=[...a.snapshots].sort((x,y)=>y.date.localeCompare(x.date));modal(a.name,`<div class="muted">${meta[a.kind][0]} · ${esc(a.place||'未填写位置')}${a.kind==='investment'?' · '+esc(a.risk):''}${a.sold?' · 已出售':''}</div><div class="detail-value">¥ ${money(Fin.balance(state,a,today()))}</div>${assetEnergyDetail(a)}${a.wallet?'<div class="wallet-actions">'+btn('wallet-spend',walletTile('expense','记消费'),'category-choice wallet-action-primary','data-id="'+esc(a.id)+'"')+btn('wallet-management',walletTile('recharge','充值'),'category-choice','data-id="'+esc(a.id)+'"')+btn('wallet-refund',walletTile('balanceRefund','退款'),'category-choice','data-id="'+esc(a.id)+'"')+btn('wallet-history','查看钱包流水','secondary','data-id="'+esc(a.id)+'"')+'</div>':''}${a.note?`<p class="asset-note">备注：${esc(a.note)}</p>`:''}${!a.sold?`<div class="form-actions">${btn('snapshot','更新'+(a.kind==='item'?'残值':a.kind==='debt'?'欠款':'余额'),'primary',`data-id="${esc(a.id)}"`)}${a.kind==='item'?btn('sell','出售登记','secondary',`data-id="${esc(a.id)}"`):''}</div>`:''}${p?`<div class="detail-grid"><div><small>${p.complete?'区间收益':'余额变化（未核验）'}</small><strong>¥ ${money(p.complete?p.gain:p.last.value-p.first.value)}</strong></div><div><small>${p.rate===null?'历史年化 · XIRR':'持有期收益率'}</small><strong>${pct(p.rate===null?p.annual:p.rate)}</strong></div></div><p class="disclosure">${p.first.date} → ${p.last.date} · ${p.complete?'已扣除净投入，年化不代表未来收益。':'现金流未核验完整，收益率不可计算。'}</p>${more('收益计算依据',`<p>历史年化 · XIRR：${p.annual===null?'不可计算':pct(p.annual)}</p><p>持有期收益率：${p.rate===null?'不可计算（存在现金流或数据不足）':pct(p.rate)}</p><p class="disclosure">区间 ${p.days} 天。无解、非唯一解或数据不足时不展示确定的收益率。</p>`)}`:''}${a.kind==='item'?`<p class="muted">购入成本 ¥ ${money(a.cost||0)} · 残值变化 ¥ ${money(Fin.balance(state,a,today())-(a.cost||0))}</p><p class="disclosure">残值为手工估计，并非平台报价。</p>`:''}${more('估值历史 · '+snaps.length+' 条',`${snaps.map((v,i)=>`<div class="row"><div class="row-main"><h3>${v.date}</h3><span class="muted">${v.opening?'初始盘点（记账前）':v.confirmed?'日末 · 已核验':'日末 · 未核验'}</span></div><div class="row-right"><div class="money">¥ ${money(v.value)}</div>${i<snaps.length-1&&!a.sold?btn('remove-snapshot','删除','text-button danger',`data-id="${esc(a.id)}" data-date="${v.date}"`):''}</div></div>`).join('')}`)}${more('资产管理',`${btn('edit-asset','编辑资料','secondary',`data-id="${esc(a.id)}"`)} ${btn('delete-asset','删除资产','text-button danger',`data-id="${esc(a.id)}"`)}`)}`);}
 function snapshot(aid){const a=state.assets.find(a=>a.id===aid);if(a.sold)return toast('已售物品不能再更新残值');form('定期总结 · '+a.name,`${dateField()}<label>当天结束时金额（元）</label><input name="value" inputmode="decimal" required value="${(Fin.balance(state,a,today())/100).toFixed(2)}">${a.kind==='investment'?'<div id="balance-review" class="disclosure" aria-live="polite"></div><label>期间是否有额外投入、取出或分红？</label><select name="review" required><option value="">请选择核对结果</option><option value="none">没有资金进出</option><option value="recorded">有，且已全部记账</option><option value="missing">有，需补记 / 暂不确定</option></select><p class="disclosure">需补记时先保存余额，再通过记一笔登记追加、取出或转账，之后重新更新余额核验。</p>':''}<div class="callout">同日估值将被替换。同日流水视为已包含在金额中；之后日期的流水才会继续影响余额。</div>`,d=>{checkDate(d.date);const first=[...a.snapshots].sort((x,y)=>x.date.localeCompare(y.date))[0];if(d.date<first.date)throw Error('不能早于初始盘点');const value=Fin.cents(d.value);if(value<0)throw Error('金额不能为负');if(a.kind==='investment'&&d.date<=first.date)throw Error('总结日期需晚于初始盘点');if(d.review==='none'&&Fin.snapshotReview(state,a,d.date,value).hasFlows)throw Error('期间已有资金进出，请核对后选择已全部记账');d.confirmed=['none','recorded'].includes(d.review);change(s=>{const x=s.assets.find(x=>x.id===aid),v=x.snapshots.find(v=>v.date===d.date);if(v){v.value=value;v.confirmed=!!d.confirmed;v.opening=false;v.savedAt=Date.now();}else x.snapshots.push({date:d.date,value,confirmed:!!d.confirmed});x.snapshots.filter(v=>v.date>d.date).forEach(v=>v.confirmed=false);});},'保存总结');if(a.kind==='investment'){const update=()=>{try{const r=Fin.snapshotReview(state,a,$('field-date').value,Fin.cents($('field-value').value));$('balance-review').textContent=r.unusual?'余额变化较大：是否有额外投入（含定投）、取出或分红？请核对。':'核对期间资金进出后计算收益，余额增加本身不等于收益。';}catch(e){$('balance-review').textContent='请输入有效日期和金额';}};['date','value'].forEach(k=>$('field-'+k).addEventListener('input',update));update();}}
 function confirm(title,text,fn){modal(title,`<div class="callout">${text}</div><div class="form-actions">${btn('close','取消','secondary')}<button type="button" id="confirm-action" class="primary">确认</button></div>`);$('confirm-action').onclick=()=>{try{fn();close();toast('操作完成');}catch(e){toast(e.message);}};}
 function sell(aid){const a=state.assets.find(a=>a.id===aid),cash=state.assets.filter(a=>a.kind==='cash');if(!cash.length)return toast('请先登记用于收款的现金账户');form('出售 · '+a.name,`<label>实际到账净额（元）</label><input name="amount" inputmode="decimal" required placeholder="扣除运费及手续费"><label>到账账户</label><select name="account">${options(cash)}</select>${dateField()}<div class="callout">按出售日将实物残值归零，并记一笔到账收入。保留物品历史。</div>`,d=>{checkDate(d.date);const amount=positive(d.amount),last=[...a.snapshots].sort((x,y)=>x.date.localeCompare(y.date)).at(-1);if(d.date<last.date)throw Error('出售日期不能早于最新估值');if(a.sold)throw Error('此物品已经出售');change(s=>{const x=s.assets.find(x=>x.id===aid);x.snapshots=x.snapshots.filter(v=>v.date!==d.date);x.snapshots.push({date:d.date,value:0,confirmed:true});const tid=uid();x.sold=tid;s.transactions.push({id:tid,type:'income',asset:d.account,to:null,amount,date:d.date,note:'出售：'+a.name});});});}

 let updateView=false,updateTimer,updateLast="";
 function updates(){updateView=true;updateLast="";$('modal-title').textContent="应用更新";updateStatus(typeof DeviceUpdater==='undefined'?{current:'0.1.33',phase:'browser',message:'请在安卓应用中检测和下载更新。'}:JSON.parse(DeviceUpdater.status()));clearInterval(updateTimer);if(typeof DeviceUpdater!=='undefined')updateTimer=setInterval(()=>{if(!$('modal').open||$('modal-title').textContent!=='应用更新'){clearInterval(updateTimer);updateView=false;return;}updateStatus(JSON.parse(DeviceUpdater.status()));},1000);}
 function updateStatus(s){if(!updateView||($('modal').open&&$('modal-title').textContent!=='应用更新'))return;const serialized=JSON.stringify(s);if(serialized===updateLast)return;updateLast=serialized;const r=s.release,busy=['checking','downloading','verifying'].includes(s.phase),percent=s.total?Math.min(100,Math.floor(s.downloaded/s.total*100)):0;modal('应用更新',`<p class="muted">当前版本 ${esc(s.current)} · GitHub Release</p><div class="callout" role="status">${esc(s.message)}</div>${r?`<h3>新版本 ${esc(r.version)}</h3><p class="muted">安装包 ${(r.size/1048576).toFixed(1)} MB</p>`:''}${['downloading','paused','verifying'].includes(s.phase)&&s.total?`<progress max="100" value="${percent}" aria-label="下载进度"></progress><p class="muted">${percent}% · ${(s.downloaded/1048576).toFixed(1)} / ${(s.total/1048576).toFixed(1)} MB</p>`:''}<div class="backup-buttons">${s.phase==='browser'?'':s.phase==='ready'?btn('update-install','安装更新'):s.phase==='downloading'?btn('update-pause','暂停下载'):!busy&&r&&s.phase!=='latest'?btn('update-download',s.downloaded?'继续下载':'下载更新'):''}${!busy&&s.phase!=='browser'?btn('update-check','检测更新','secondary'):''}${s.phase!=='browser'?btn('update-release','查看 GitHub Release','text-button'):'<a href="https://github.com/tyrantqiao/SquirrelFin/releases" target="_blank" rel="noopener">查看 GitHub Release</a>'}</div><p class="disclosure">仅检测和下载更新时联网，不上传账本。下载可断点继续；安装前核验 SHA-256、包名、版本与签名，由系统确认安装。开发签名包仅供试用。</p>${r?.notes?`<section class="inline-help"><h3>更新说明</h3><p class="release-notes">${esc(r.notes)}</p></section>`:''}`);}
 const themes={oat:'燕麦栗棕',mist:'雾海蓝',sage:'鼠尾草',lilac:'暮光紫',rose:'玫瑰木',graphite:'石墨灰'};
 const themeKey='squirrelfin.theme';
 function applyTheme(key){
  const root=document.documentElement;
  root.dataset.theme=Object.hasOwn(themes,key)?key:'oat';
  document.querySelector('meta[name="theme-color"]').content=getComputedStyle(root).getPropertyValue('--paper').trim();
 }
 try{applyTheme(localStorage.getItem(themeKey));}catch{applyTheme('oat');}
 function themePicker(){
  const buttons=Object.entries(themes).map(([key,name])=>btn('theme',
   '<span class="theme-swatch" aria-hidden="true"></span>'+name,'theme-option',
   'data-theme="'+key+'" aria-pressed="'+(document.documentElement.dataset.theme===key)+'"'));
  return '<section class="theme-picker"><h3>主题色</h3><div class="theme-grid" role="group" aria-label="主题色">'+buttons.join('')+'</div><p id="theme-status" role="status" class="muted"></p></section>';
 }
 function selectTheme(button){
  const key=button.dataset.theme;
  applyTheme(key);
  document.querySelectorAll('.theme-option').forEach(item=>item.setAttribute('aria-pressed',String(item===button)));
  try{
   localStorage.setItem(themeKey,key);
   $('theme-status').textContent='已选用'+themes[key];
  }catch{
   $('theme-status').textContent='本机存储不可用，主题仅本次生效';
  }
 }
 function settings(){modal('设置',`${themePicker()}<h3>数据与备份</h3><div class="callout">数据只保存在当前${native?'设备应用私有目录':'浏览器'}。${native?'卸载应用':'清除浏览器数据'}会删除记录，请定期导出。备份为明文 JSON，请妥善保存。</div><div class="backup-buttons">${btn('updates','应用更新','secondary')}${btn('export','↓ 导出完整备份')}${btn('import','↑ 从备份恢复','secondary')}${btn('clear','清空全部数据','secondary danger')}</div><div class="disclosure">0.1.39 · 无登录、无服务器、无交易功能。备份恢复将替换当前记录，建议先导出。金额隐藏仅遮挡界面，不是应用锁。</div>`);}
 function importText(text){try{if(text.length>5000000)throw Error('文件过大');const next=Fin.validate(JSON.parse(text));confirm('恢复本地备份',`包含 ${next.assets.length} 项资产、${next.transactions.length} 笔流水。确认后替换全部当前记录。`,()=>persist(next));}catch(e){toast('恢复失败：'+e.message);}}
 function exportData(){if(storageError)return toast('本地读取失败，不能导出空备份');const json=JSON.stringify(state,null,2);if(native)LocalDevice.exportBackup(json);else{const url=URL.createObjectURL(new Blob([json],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='SquirrelFin-'+today()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);toast('备份已生成');}}
 function ledgerImportText(){
  form('导入记账',`<p class="muted">粘贴文字账单，先预览，再保存。</p><label>账单文字</label><textarea name="ledgerText" rows="9" maxlength="150000" required placeholder="2026-09-01 支出❌ 日常 早餐 12">${esc(ledgerImportDraft.text)}</textarea><div class="import-file-action">${btn('ledger-file','选择 TXT / Markdown 文件','secondary')}</div><p class="disclosure">支持列表符号、表情和多余空格。格式：日期 收入/支出 原分类 备注 金额。</p><p class="disclosure">这是追加流水，不会替换账本。收入来源「投资」不会当作投资追加；默认仅在本地记录收支，不改变资产余额。</p>`,d=>{const parsed=Fin.parseLedgerText(d.ledgerText,today());ledgerImportDraft={text:d.ledgerText,...parsed};return()=>ledgerImportPreview();},'预览账单');
 }
 function importLedgerText(text){if(typeof text!=='string'||text.length>150000)return toast('账单文字最多 15 万字');ledgerImportDraft={text,rows:[],errors:[]};ledgerImportText();}
 function ledgerImportPreview(){
  const rows=ledgerImportDraft.rows,choice=(values,value)=>values.map(([v,l])=>`<option value="${esc(v)}" ${v===value?'selected':''}>${esc(l)}</option>`).join('');
  form('核对导入账单',`
   <div class="toolbar"><span class="muted">识别 ${rows.length} 笔</span>${btn('ledger-import-edit','返回修改','text-button')}</div>
   <p class="disclosure">本地直接记收支，不绑定账户。已按原分类与备注预分类，可逐笔或批量调整。疑似重复默认不勾选。</p>
   <details class="import-batch"><summary>批量调整分类</summary><label>原分类范围</label><select name="batchSource"><option value="">全部支出</option>${choice([...new Set(rows.filter(r=>r.type==='expense').map(r=>r.sourceCategory))].map(c=>[c,c]),'')}</select><label>备注包含（可选）</label><input name="batchKeyword" placeholder="例如：房租、ChatGPT"><div class="fields"><div><label>改为用途</label><select name="batchCategory"><option value="">保持用途</option>${choice(Fin.expenseCategories.map(c=>[c,c]),'')}</select></div><div><label>改为性质</label><select name="batchNature"><option value="">保持性质</option>${choice(Object.entries(Fin.expenseNatures),'')}</select></div></div><button type="button" id="import-batch-apply" class="secondary">应用到匹配的已选支出</button><p id="import-batch-result" role="status"></p></details>
   <label>查看记录</label><select name="importView"><option value="all">全部记录</option><option value="other">待核对：其他分类</option><option value="duplicate">疑似重复</option></select>
   ${ledgerImportDraft.errors.length?`<div class="import-errors" role="alert">${ledgerImportDraft.errors.map(e=>`<p>第 ${e.line} 行：${esc(e.message)}</p>`).join('')}<p>请返回修改；有错误时不会导入任何一笔。</p></div>`:''}
   <div class="import-entries">${rows.map((r,i)=>`<section class="import-entry" data-index="${i}"><label class="import-row-select"><input type="checkbox" name="row${i}"><span class="row-main"><strong>${esc(r.note)}</strong><small>${r.date} · ${r.type==='income'?'收入':'支出'} · 原分类 ${esc(r.sourceCategory)}</small></span><span class="money">${r.type==='income'?'+':'−'}¥ ${money(r.amount)}</span></label><p class="import-row-status" role="status"></p>${r.type==='expense'?`<details class="import-adjust"><summary>调整分类</summary><div class="fields"><div><label>支出用途</label><select name="category${i}">${choice(Fin.expenseCategories.map(c=>[c,c]),r.category)}</select></div><div><label>支出性质</label><select name="nature${i}">${choice(Object.entries(Fin.expenseNatures),r.nature)}</select></div></div></details>`:''}</section>`).join('')}</div>
  `,d=>{
   if(ledgerImportDraft.errors.length)throw Error('请先返回修正格式错误');
   const selected=collect().filter((r,i)=>d['row'+i]);if(!selected.length)throw Error('请选择至少一笔有效账单');
   const next=Fin.importLedger(state,selected,today(),uid);page='ledger';ledgerDate=selected.map(r=>r.date).sort().at(-1);ledgerPeriod='month';ledgerFilter='all';Fin.markActivitySaved(state,next);overviewPage=1;persist(next);const count=selected.length;ledgerImportDraft={text:'',rows:[],errors:[]};return()=>toast('已导入 '+count+' 笔记账');
  },'确认导入');
  const f=$('entry-form'),submit=f.querySelector('[type="submit"]'),summary=document.createElement('p');summary.className='import-summary';f.querySelector('.submit-area').prepend(summary);
  const collect=()=>rows.map((r,i)=>({...r,asset:null,...(r.type==='expense'?{category:f.elements.namedItem('category'+i).value,nature:f.elements.namedItem('nature'+i).value}:{})}));
  const update=()=>{
   const preview=Fin.ledgerImportPreview(state,collect(),today());let income=0,expense=0,count=0,duplicates=0;
   preview.forEach((r,i)=>{const entry=f.querySelector('[data-index="'+i+'"]'),box=f.elements.namedItem('row'+i);box.disabled=!!r.error;if(!box.dataset.manual)box.checked=!r.error&&!r.duplicate;if(r.error)box.checked=false;entry.querySelector('.import-row-status').textContent=r.error||((r.duplicate?'疑似重复 · ':'')+(r.type==='expense'?r.category+' · '+Fin.expenseNatures[r.nature]: '收入来源：'+r.sourceCategory));entry.hidden=f.elements.importView.value==='other'&&r.category!=='其他'||f.elements.importView.value==='duplicate'&&!r.duplicate;entry.classList.toggle('has-error',!!r.error);entry.classList.toggle('is-duplicate',r.duplicate);if(box.checked){count++;if(r.type==='income')income+=r.amount;else expense+=r.amount;if(r.duplicate)duplicates++;}});
   summary.textContent='已选 '+count+' 笔 · 收入 ¥ '+money(income)+' · 支出 ¥ '+money(expense)+(duplicates?' · 含 '+duplicates+' 笔重复候选':'');submit.textContent='确认导入 '+count+' 笔';submit.disabled=!count||!!ledgerImportDraft.errors.length;
  };
  $('import-batch-apply').onclick=()=>{const source=f.elements.batchSource.value,keyword=f.elements.batchKeyword.value.trim().toLowerCase(),category=f.elements.batchCategory.value,nature=f.elements.batchNature.value;let count=0;if(!category&&!nature){$('import-batch-result').textContent='请先选择用途或性质';return;}rows.forEach((r,i)=>{if(r.type!=='expense'||!f.elements.namedItem('row'+i).checked||(source&&r.sourceCategory!==source)||(keyword&&!r.note.toLowerCase().includes(keyword)))return;if(category)f.elements.namedItem('category'+i).value=category;if(nature)f.elements.namedItem('nature'+i).value=nature;count++;});update();$('import-batch-result').textContent='已调整 '+count+' 笔，可展开逐笔修改检查';};
  f.addEventListener('change',e=>{if(e.target.type==='checkbox')e.target.dataset.manual='1';update();});update();
 }

 const actions={theme:selectTheme,'energy-basis':e=>{const details=e.closest('.ledger-energy-report').querySelector('.energy-report-details');details.open=true;details.scrollIntoView({block:'nearest'});},'energy-home':energyHome,'energy-add':()=>energySetup(),'energy-edit':e=>energySetup(e.dataset.id),'energy-toggle':()=>{change(s=>s.lifeEnergy.enabled=!s.lifeEnergy.enabled);energyHome();},updates:updates,'update-check':()=>DeviceUpdater.check(),'update-download':()=>DeviceUpdater.download(),'update-pause':()=>DeviceUpdater.pause(),'update-install':()=>DeviceUpdater.install(),'update-release':()=>DeviceUpdater.openRelease(),nav:e=>{if(page===e.dataset.page)return;page=e.dataset.page;render();window.scrollTo(0,0);updateLedgerDirectory();},filter:e=>{filter=e.dataset.filter;render();},'ledger-import':()=>ledgerImportText(),'ledger-import-edit':()=>ledgerImportText(),'ledger-file':()=>native?LocalDevice.importLedger():$('ledger-file').click(),'asset-history-period':e=>{assetHistoryMonths=Number(e.dataset.months);render();},'overview-month-step':e=>stepOverviewMonth(Number(e.dataset.delta)),'overview-current':()=>{overviewMonth=today().slice(0,7);render();$('overview-month').focus();},'overview-metric':overviewMetric,'overview-month-picker':chooseOverviewMonth,'month-picker-apply':()=>applyMonthPicker?.(),'overview-report':()=>{ledgerPeriod=activityPeriod;ledgerDate=activityDate||today();ledgerFilter='all';ledgerQuery='';page='ledger';render();jumpLedger('summary',false);},'overview-filter':e=>{overviewFilter=e.dataset.filter;overviewPage=1;render();},'overview-page':e=>{overviewPage=Number(e.dataset.page);render();document.querySelector('.overview-activity').scrollIntoView({block:'start'});},'add-entry':()=>addEntry(),'add-asset':()=>addAsset(),'add-tx':()=>addTx(),'tx-type':e=>setTxField('type',e.dataset.type),'tx-category':e=>setTxField('category',e.dataset.category),'tx-income-category':e=>setTxField('incomeCategory',$('field-incomeCategory').value===e.dataset.category?'':e.dataset.category),'wallet-from-expense':()=>walletTransfer({amount:$('field-amount').value,date:$('field-date').value,note:$('field-note').value}),'wallet-management':e=>walletTransfer({wallet:e.dataset.id}),'wallet-refund':e=>walletTransfer({wallet:e.dataset.id,movement:'balanceRefund'}),'wallet-spend':e=>addTx({draft:{type:'expense',asset:e.dataset.id}}),'tx-nature':e=>setTxField('nature',e.dataset.nature),'tx-clear':()=>{$('field-amount').value='';$('field-amount').dispatchEvent(new Event('input'));$('field-amount').focus();},'edit-tx':e=>addTx({edit:e.dataset.id}),'tx-detail':e=>txDetail(e.dataset.id,e.dataset.wallet),'wallet-history':e=>showWalletHistory(e.dataset.id),'wallet-history-page':e=>showWalletHistory(e.dataset.id,Number(e.dataset.page),walletHistoryFilter),'wallet-history-filter':e=>{showWalletHistory(e.dataset.id,1,e.dataset.filter);document.querySelector('.wallet-history-tabs [aria-pressed="true"]').focus();},'wallet-return':e=>showWalletHistory(e.dataset.id,walletHistoryPage,walletHistoryFilter),'wallet-back':e=>detail(e.dataset.id),'ledger-view':e=>{const key=e.dataset.view;modal(ledgerReports[key],ledgerAnalysis(ledgerData(),key));alignReportTables();},'ledger-jump':e=>jumpLedger(e.dataset.section),'ledger-all':()=>{ledgerListPage=1;showLedgerList();},'ledger-list-page':e=>{ledgerListPage+=Number(e.dataset.delta);showLedgerList();},'ledger-energy':()=>{modal('真实时薪',ledgerEnergyPanel(ledgerData())+btn('energy-home','时薪档案','text-button'));$('modal-body').querySelectorAll('[data-progress]').forEach(e=>e.style.width=Math.min(100,Number(e.dataset.progress))+'%');},'ledger-templates':showLedgerTemplates,'report-drill':reportDrill,'ledger-period':e=>{ledgerPeriod=e.dataset.period;render();},'ledger-filter':e=>{ledgerFilter=e.dataset.filter;if(e.dataset.jump){ledgerQuery='';render();jumpLedger('entries');return;}document.querySelectorAll('.ledger-tabs .tab').forEach(b=>{const active=b===e;b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active));});$('ledger-results').innerHTML=ledgerPreview(ledgerData());},'use-template':e=>addTx({template:e.dataset.id}),'delete-template':e=>confirm('删除常用模板','仅删除模板，已记支出保留。',()=>change(s=>s.expenseTemplates=s.expenseTemplates.filter(t=>t.id!==e.dataset.id))),detail:e=>detail(e.dataset.id),'edit-asset':e=>editAsset(e.dataset.id),snapshot:e=>snapshot(e.dataset.id),sell:e=>sell(e.dataset.id),close,export:exportData,import:()=>native?LocalDevice.importBackup():$('import-file').click(),clear:()=>confirm('清空本地数据','全部资产与流水记录都会删除，无法撤销。请先导出备份。',()=>persist(Fin.blank())), 'delete-asset':e=>{const aid=e.dataset.id;if((state.expenseTemplates||[]).some(t=>t.asset===aid)||state.transactions.some(t=>t.asset===aid||t.to===aid)||state.plans.some(p=>p.asset===aid)||state.assets.find(a=>a.id===aid).sold)return toast('请先处理关联流水、常用模板、计划或出售记录');confirm('删除资产','该资产及全部估值历史将删除。',()=>change(s=>s.assets=s.assets.filter(a=>a.id!==aid)));},'delete-tx':e=>{if(state.assets.some(a=>a.sold===e.dataset.id))return toast('出售到账记录需要保留，以维持实物与资金一致');confirm('删除流水','余额和收益重新计算；关联的投入和转出会一起删除。',()=>change(s=>{const tx=s.transactions.find(t=>t.id===e.dataset.id),ex=s.executions.find(x=>x.transaction===tx.id||x.sourceTransaction===tx.id),ids=new Set([tx.id]);if(ex){if(ex.transaction)ids.add(ex.transaction);if(ex.sourceTransaction)ids.add(ex.sourceTransaction);}s.transactions.forEach(t=>{if(t.linked===tx.id)ids.add(t.id);if(tx.linked)ids.add(tx.linked);});s.transactions.filter(t=>ids.has(t.id)).forEach(t=>invalidate(s,t));s.transactions=s.transactions.filter(t=>!ids.has(t.id));s.executions=s.executions.filter(x=>!ids.has(x.transaction)&&!ids.has(x.sourceTransaction));}));},'remove-snapshot':e=>confirm('删除估值','使用较早估值与后续流水重新计算，后续投资估值需重新核验。',()=>change(s=>{const a=s.assets.find(a=>a.id===e.dataset.id);if(a.sold)throw Error('已售物品估值不能删除');a.snapshots=a.snapshots.filter(v=>v.date!==e.dataset.date);a.snapshots.filter(v=>v.date>e.dataset.date).forEach(v=>v.confirmed=false);} ))};
 document.addEventListener('click',e=>{const el=e.target.closest('[data-action]');if(!el)return;e.preventDefault();try{if(storageError&&!['close','clear','import'].includes(el.dataset.action))return toast('本地数据读取失败，请先恢复备份或明确清空');actions[el.dataset.action]?.(el);}catch(err){toast(err.message);}});
 window.addEventListener('scroll',updateLedgerDirectory,{passive:true});
 window.addEventListener('resize',updateLedgerDirectory);
 function updateLedgerSearch(value){ledgerQuery=value;$('ledger-results').innerHTML=ledgerPreview(ledgerData());}
 document.addEventListener('input',e=>{if(e.isComposing)return;if(e.target.id==='activity-search')updateActivitySearch(e.target.value);if(e.target.id==='ledger-search')updateLedgerSearch(e.target.value);});
 document.addEventListener('compositionend',e=>{if(e.target.id==='activity-search')updateActivitySearch(e.target.value);if(e.target.id==='ledger-search')updateLedgerSearch(e.target.value);});
 function updateActivitySearch(value){
  activityQuery=value;overviewPage=1;
  $('activity-results').innerHTML=activityResults(getActivity());
 }
 document.addEventListener('change',e=>{
  if(e.target.id==='activity-period'){activityPeriod=e.target.value;overviewPage=1;render();$('activity-period').focus();}
  if(e.target.id==='activity-date'){
   const value=e.target.value;
   if(!Fin.validDate(value)||value>today()){e.target.value=activityDate||today();return;}
   activityDate=value;overviewPage=1;render();$('activity-date').focus();
  }
  if(e.target.id==='asset-spending-window'){assetSpendingWindow=e.target.value;render();}if(e.target.id==='ledger-date'&&Fin.validDate(e.target.value)&&e.target.value<=today()){ledgerDate=e.target.value;render();}});
 document.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.matches('[role="button"]')){e.preventDefault();e.target.click();}});
 $('settings').onclick=settings;$('privacy').onclick=()=>{hidden=!hidden;render();};$('close-modal').onclick=close;
 $('import-file').onchange=async e=>{try{const f=e.target.files[0];if(f){if(f.size>5000000)toast('文件过大');else importText(await f.text());}}catch(err){toast('文件读取失败');}e.target.value='';};
 try{const raw=native?LocalDevice.read():localStorage.getItem('squirrelfin.v1');if(raw==='__READ_ERROR__')throw Error('文件读取失败');if(raw)state=Fin.validate(JSON.parse(raw));}catch(e){storageError=true;setTimeout(()=>{settings();toast('本地数据无法读取，原数据未覆盖。请恢复备份或明确清空。');},100);}
 function fitViewport(){document.documentElement.style.setProperty('--view-height',(window.visualViewport?.height||window.innerHeight)+'px');}
 window.visualViewport?.addEventListener('resize',fitViewport);window.addEventListener('resize',fitViewport);fitViewport();
 $('ledger-file').onchange=async e=>{try{const f=e.target.files[0];if(f){if(f.size>600000)toast('账单文件不能超过 600 KB');else importLedgerText(await f.text());}}catch(error){toast('读取账单失败，请重试');}e.target.value='';};
 const route=location.hash.slice(1);if(['overview','assets','ledger'].includes(route))page=route;render();
 return {toast,importText,importLedgerText,back,updateStatus};
})();
