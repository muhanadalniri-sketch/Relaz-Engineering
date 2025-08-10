// ====== Rekaz Dashboard (No external deps) ======
(function(){
  const $ = s=>document.querySelector(s);
  const $$ = s=>document.querySelectorAll(s);
  const fmtCur = n => (Number(n||0)).toFixed(3).replace(/\B(?=(\d{3})+(?!\d))/g, ",")+" ر.ع";
  const daysBetween = (a,b)=> Math.max(1, Math.ceil((new Date(b)-new Date(a))/(1000*60*60*24))+1);
  const uid = ()=>"J"+Math.random().toString(36).slice(2,10);
  const todayISO = ()=> new Date().toISOString().slice(0,10);

  const store = {
    key: "rekazData.v1",
    load(){ try{ return JSON.parse(localStorage.getItem(this.key))||{jobs:[]} }catch{ return {jobs:[]} } },
    save(data){ localStorage.setItem(this.key, JSON.stringify(data)); }
  };
  let DB = store.load();

  // ----- Tabs
  $$('.tab').forEach(btn=>{
    btn.addEventListener('click', ()=>{
      $$('.tab').forEach(b=>b.classList.remove('active'));
      btn.classList.add('active');
      const id = btn.dataset.tab;
      ['dash','add','list','settings'].forEach(t => {
        $('#tab-'+t).classList.toggle('hidden', t!==id);
      });
      if(id==='dash'){ renderDashboard(); }
      if(id==='list'){ renderTable(); }
    });
  });
  $('#fab').onclick=()=>{ $$('.tab[data-tab="add"]')[0].click(); }

  // ----- Category blocks
  const fCategory = $('#f-category');
  const blockOO = $('#block-omanoil');
  const blockNama = $('#block-nama');
  fCategory.addEventListener('change', ()=>{
    blockOO.classList.toggle('hidden', fCategory.value!=='OmanOil');
    blockNama.classList.toggle('hidden', fCategory.value!=='Nama');
  });

  // ----- Files preview
  const readFiles = async (files)=> Promise.all( [...files].map(f=>new Promise(res=>{
    const r=new FileReader(); r.onload=e=>res(e.target.result); r.readAsDataURL(f);
  })));
  const prev = (el, urls)=>{ el.innerHTML = urls.map(u=>`<img src="${u}">`).join('') }
  $('#f-before').addEventListener('change', async e=>{
    const urls = await readFiles(e.target.files); prev($('#prev-before'), urls);
  });
  $('#f-after').addEventListener('change', async e=>{
    const urls = await readFiles(e.target.files); prev($('#prev-after'), urls);
  });

  // ----- Parsing
  const parseLines = (txt)=> (txt||"").split('\n').map(s=>s.trim()).filter(Boolean);
  const parseMaterials = (txt)=> parseLines(txt).map(line=>{
    const [name, qty, unit, unitCost] = line.split(',').map(s=>s? s.trim(): '');
    return {name, qty: +qty||0, unit: unit||'', unitCost: +unitCost||0};
  });
  const parseLabor = (txt)=> parseLines(txt).map(line=>{
    const [name, role, hours, rate] = line.split(',').map(s=>s? s.trim(): '');
    return {name, role, hours:+hours||0, rate:+rate||0};
  });
  const sumMaterials = (arr)=> arr.reduce((a,m)=>a+(m.qty*m.unitCost),0);
  const sumLabor = (arr)=> arr.reduce((a,l)=>a+(l.hours*l.rate),0);

  // ----- Submit
  $('#job-form').addEventListener('submit', async (e)=>{
    e.preventDefault();
    const bf = await readFiles($('#f-before').files);
    const af = await readFiles($('#f-after').files);
    const materials = parseMaterials($('#f-materials').value);
    const labor = parseLabor($('#f-labor').value);

    const job = {
      id: uid(),
      createdAt: todayISO(),
      category: $('#f-category').value,
      title: $('#f-title').value,
      location: $('#f-location').value,
      status: $('#f-status').value,
      start: $('#f-start').value || todayISO(),
      end: $('#f-end').value || $('#f-start').value || todayISO(),
      omanoil: {
        wo: $('#f-wo').value||'',
        ptw: $('#f-ptw').value||'',
        report: $('#f-report').value||'',
        signed: $('#f-sign').value||'No'
      },
      nama: {
        trench: +$('#f-trench').value||0,
        pipe: +$('#f-pipe').value||0,
        bcc: +$('#f-bcc').value||0,
        rebar: +$('#f-rebar').value||0,
        cadBefore: $('#f-cad-before').value||'',
        cadAfter: $('#f-cad-after').value||'',
      },
      cost:{
        mat: +$('#f-mat').value||0,
        lab: +$('#f-lab').value||0,
        materials, labor
      },
      photos:{ before: bf, after: af },
      notes: $('#f-notes').value||''
    };
    job.cost.total = (job.cost.mat||0)+(job.cost.lab||0)+sumMaterials(materials)+sumLabor(labor);

    DB.jobs.unshift(job);
    store.save(DB);
    e.target.reset();
    $('#prev-before').innerHTML=''; $('#prev-after').innerHTML='';
    renderDashboard(); renderTable();
    alert('تم حفظ الشغل 👌');
  });

  // ----- Quick search
  $('#quick-search').addEventListener('input', ()=>{
    const q = $('#quick-search').value.trim().toLowerCase();
    if(!q){ $('#quick-results').textContent='—'; return; }
    const res = DB.jobs.filter(j =>
      [j.title,j.location,j.omanoil?.wo,j.omanoil?.ptw].join(' ').toLowerCase().includes(q)
    ).slice(0,6);
    $('#quick-results').innerHTML = res.length? res.map(j=>`<div>• ${j.title} — <span class="muted">${j.location||'—'}</span></div>`).join('') : 'لا نتائج';
  });

  // ----- Table
  function renderTable(){
    const type = $('#flt-type').value;
    const st = $('#flt-status').value;
    const from = $('#flt-from').value ? new Date($('#flt-from').value) : null;
    const to = $('#flt-to').value ? new Date($('#flt-to').value) : null;

    const list = DB.jobs.filter(j=>{
      if(type && j.category!==type) return false;
      if(st && j.status!==st) return false;
      const sd = new Date(j.start);
      if(from && sd<from) return false;
      if(to && sd>to) return false;
      return true;
    });

    const tbody = $('#jobs-body'); tbody.innerHTML = '';
    list.forEach(j=>{
      const tr = document.createElement('tr');
      const dur = daysBetween(j.start, j.end);
      const state = j.status==='Done' ? 'ok' : (j.status==='In-Progress'?'warn':'bad');
      tr.innerHTML = `
        <td>${j.start}</td>
        <td><span class="chip">${j.category==='OmanOil'?'WO نفط عُمان':'Nama صرف صحي'}</span></td>
        <td>${j.title||'—'}</td>
        <td>${j.location||'—'}</td>
        <td>${dur} يوم</td>
        <td><span class="pill ${state}">${j.status}</span></td>
        <td>${fmtCur(j.cost.total||0)}</td>
        <td>${(j.omanoil?.wo||'—')} / ${(j.omanoil?.ptw||'—')}</td>
        <td>
          <button class="btn ghost" onclick="printJob('${j.id}')">طباعة</button>
          <button class="btn danger" onclick="delJob('${j.id}')">حذف</button>
        </td>`;
      tbody.appendChild(tr);
    });
    $('#badge-count').textContent = list.length + ' عنصر';
  }
  $('#btn-apply').onclick=renderTable;
  $('#btn-clear').onclick=()=>{ $('#flt-type').value=''; $('#flt-status').value=''; $('#flt-from').value=''; $('#flt-to').value=''; renderTable(); };

  // ----- Delete & Print
  window.delJob = function(id){
    if(!confirm('حذف هذا الشغل؟')) return;
    DB.jobs = DB.jobs.filter(j=>j.id!==id); store.save(DB); renderDashboard(); renderTable();
  }
  function jobById(id){ return DB.jobs.find(j=>j.id===id) }
  window.printJob = function(id){
    const j = jobById(id) || DB.jobs[0];
    if(!j){ alert('لا يوجد بيانات'); return; }
    const tpl = document.getElementById('detail-template').content.cloneNode(true);
    const head = tpl.querySelector('#d-head');
    head.textContent = `${j.title} — ${j.location||'—'} • ${j.start} → ${j.end} • الحالة: ${j.status}`;
    const d = tpl.querySelector('#d-body');
    const base = `
      <div class="grid cols-2" style="gap:12px">
        <div class="card"><h3>عام</h3>
          <div>النوع: <b>${j.category==='OmanOil'?'WO نفط عُمان':'Nama صرف صحي'}</b></div>
          <div>الأيام: <b>${daysBetween(j.start,j.end)}</b></div>
          <div>الموقع: <b>${j.location||'—'}</b></div>
        </div>
        <div class="card"><h3>التكلفة</h3>
          <div>مواد: <b>${fmtCur(j.cost.mat||0)}</b> + تفاصيل: <b>${fmtCur(sumMaterials(j.cost.materials||[]))}</b></div>
          <div>عمالة: <b>${fmtCur(j.cost.lab||0)}</b> + تفاصيل: <b>${fmtCur(sumLabor(j.cost.labor||[]))}</b></div>
          <div>إجمالي: <b>${fmtCur(j.cost.total||0)}</b></div>
        </div>
      </div>
      <div class="grid cols-2" style="gap:12px; margin-top:10px">
        <div class="card"><h3>WO / PTW</h3>
          <div>WO: <b>${j.omanoil?.wo||'—'}</b>, PTW: <b>${j.omanoil?.ptw||'—'}</b>, تقرير: <b>${j.omanoil?.report||'—'}</b>, توقيع: <b>${j.omanoil?.signed||'No'}</b></div>
        </div>
        <div class="card"><h3>Nama — صرف صحي</h3>
          <div>حفر: <b>${j.nama?.trench||0} م</b>, أنبوب: <b>${j.nama?.pipe||0} مم</b>, BCC: <b>${j.nama?.bcc||0} سم</b>, حديد: <b>${j.nama?.rebar||0} كجم</b></div>
          <div>CAD قبل/بعد: <b>${j.nama?.cadBefore||'—'}</b> / <b>${j.nama?.cadAfter||'—'}</b></div>
        </div>
      </div>
      <div class="grid cols-2" style="gap:12px; margin-top:10px">
        <div class="card"><h3>تفاصيل المواد</h3>
          ${ (j.cost.materials||[]).length ? `
            <ul>${j.cost.materials.map(m=>`<li>${m.name} — ${m.qty} ${m.unit||''} × ${m.unitCost} = <b>${fmtCur(m.qty*m.unitCost)}</b></li>`).join('')}</ul>
          ` : '<div class="muted">—</div>'}
        </div>
        <div class="card"><h3>تفاصيل العمالة</h3>
          ${ (j.cost.labor||[]).length ? `
            <ul>${j.cost.labor.map(l=>`<li>${l.name} (${l.role}) — ${l.hours} س × ${l.rate} = <b>${fmtCur(l.hours*l.rate)}</b></li>`).join('')}</ul>
          ` : '<div class="muted">—</div>'}
        </div>
      </div>
      <div class="card" style="margin-top:10px">
        <h3>صور قبل / بعد</h3>
        <div class="thumbs" style="margin-bottom:6px">${(j.photos.before||[]).map(u=>`<img src="${u}">`).join('')}</div>
        <div class="thumbs">${(j.photos.after||[]).map(u=>`<img src="${u}">`).join('')}</div>
      </div>
      <div class="card" style="margin-top:10px">
        <h3>ملاحظات</h3>
        <div>${j.notes||'—'}</div>
      </div>
    `;
    d.innerHTML = base;

    const w = window.open('', '_blank');
    w.document.write(`<html dir="rtl"><head><title>طباعة ملخص</title><style>body{font-family:ui-sans-serif; padding:16px} .card{border:1px solid #e5e7eb; border-radius:12px; padding:12px; margin-bottom:8px}</style></head><body>${tpl.firstElementChild.outerHTML}</body></html>`);
    w.document.close(); w.focus(); w.print();
  }
  $('#btn-print').onclick=()=>printJob();

  // ----- CSV Export
  function toCSV(){
    const head = ["id","category","title","location","status","start","end","days","wo","ptw","report","signed","trench_m","pipe_mm","bcc_cm","rebar_kg","mat_est","lab_est","materials_sum","labor_sum","total","notes"];
    const rows = DB.jobs.map(j=>[
      j.id, j.category, j.title, j.location, j.status, j.start, j.end, daysBetween(j.start,j.end),
      j.omanoil?.wo||'', j.omanoil?.ptw||'', j.omanoil?.report||'', j.omanoil?.signed||'',
      j.nama?.trench||0, j.nama?.pipe||0, j.nama?.bcc||0, j.nama?.rebar||0,
      j.cost.mat||0, j.cost.lab||0, sumMaterials(j.cost.materials||[]), sumLabor(j.cost.labor||[]), j.cost.total||0,
      (j.notes||'').replace(/\n/g,' ')
    ]);
    const csv = [head, ...rows].map(r=>r.map(x=>`"${String(x).replace(/"/g,'""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], {type:'text/csv;charset=utf-8;'});
    const a = document.createElement('a'); a.href=URL.createObjectURL(blob); a.download='rekaz_jobs.csv'; a.click();
  }
  $('#btn-export').onclick=toCSV;

  // ----- JSON backup
  $('#btn-json-export').onclick=()=>{
    const blob = new Blob([JSON.stringify(DB,null,2)], {type:'application/json'});
    const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download='rekaz_backup.json'; a.click();
  };
  $('#btn-json-import').onclick=()=>$('#json-import').click();
  $('#json-import').addEventListener('change', async e=>{
    const file = e.target.files[0]; if(!file) return;
    const txt = await file.text(); try{
      DB = JSON.parse(txt); store.save(DB); renderDashboard(); renderTable();
      alert('تم استيراد البيانات ✅');
    }catch{ alert('ملف غير صالح'); }
  });

  // ----- Reset
  $('#btn-reset').onclick=()=>{
    if(!confirm('متأكد من حذف كل البيانات؟')) return;
    DB={jobs:[]}; store.save(DB); renderDashboard(); renderTable();
  };

  // ===== Minimal Charts (Canvas) =====
  const colors = ['#5eead4','#93c5fd','#fda4af','#fde68a','#86efac','#c4b5fd'];
  function legend(el, items){
    el.innerHTML = items.map(it=>`<span class="lg"><span class="sw" style="background:${it.color}"></span>${it.label}</span>`).join('');
  }
  function clearCanvas(ctx){
    const {width,height} = ctx.canvas;
    ctx.clearRect(0,0,width,height);
    // soft bg
    const g = ctx.createLinearGradient(0,0,0,height);
    g.addColorStop(0,'rgba(255,255,255,0.9)');
    g.addColorStop(1,'rgba(255,255,255,0.7)');
    ctx.fillStyle = g;
    ctx.fillRect(0,0,width,height);
  }
  function drawStackedBar(ctx, labels, datasets){
    clearCanvas(ctx);
    const W = ctx.canvas.width, H = ctx.canvas.height;
    const left = 50, right = 20, top = 20, bottom = 40;
    const innerW = W-left-right, innerH = H-top-bottom;

    const sums = labels.map((_,i)=> datasets.reduce((a,ds)=>a+(ds.data[i]||0),0));
    const maxV = Math.max(1, Math.max(...sums));
    // grid
    ctx.strokeStyle = '#e5e7eb'; ctx.lineWidth=1;
    for(let y=0;y<=5;y++){
      const yy = top + innerH - (y/5)*innerH;
      ctx.beginPath(); ctx.moveTo(left,yy); ctx.lineTo(left+innerW,yy); ctx.stroke();
      const val = Math.round((y/5)*maxV);
      ctx.fillStyle='#94a3b8'; ctx.font='12px system-ui'; ctx.fillText(val, 10, yy+4);
    }
    const barW = innerW/labels.length*0.6;
    labels.forEach((lab, i)=>{
      let acc=0;
      const x = left + (i+0.5)*(innerW/labels.length) - barW/2;
      datasets.forEach((ds,di)=>{
        const v = ds.data[i]||0;
        const h = (v/maxV)*innerH;
        const y = top + innerH - acc - h;
        ctx.fillStyle = ds.color;
        const r=6;
        // rounded rect
        const rx=x, ry=y, rw=barW, rh=h;
        if(rh>0){
          ctx.beginPath();
          ctx.moveTo(rx, ry+r);
          ctx.arcTo(rx, ry, rx+r, ry, r);
          ctx.arcTo(rx+rw, ry, rx+rw, ry+r, r);
          ctx.lineTo(rx+rw, ry+rh);
          ctx.lineTo(rx, ry+rh);
          ctx.closePath();
          ctx.fill();
        }
        acc += h;
      });
      // label
      ctx.fillStyle='#334155'; ctx.font='12px system-ui';
      ctx.save(); ctx.translate(x+barW/2, H-bottom+16); ctx.rotate(-0.2); ctx.textAlign='center'; ctx.fillText(lab,0,0); ctx.restore();
    });
  }
  function drawPie(ctx, data, labels, opts={doughnut:false}){
    clearCanvas(ctx);
    const W=ctx.canvas.width, H=ctx.canvas.height;
    const cx=W/2, cy=H/2, R=Math.min(W,H)/2-20;
    const total = data.reduce((a,b)=>a+b,0) || 1;
    let ang=-Math.PI/2;
    data.forEach((v,i)=>{
      const a = (v/total)*Math.PI*2;
      ctx.beginPath();
      ctx.moveTo(cx,cy);
      ctx.fillStyle = colors[i%colors.length];
      ctx.arc(cx,cy,R,ang,ang+a);
      ctx.closePath();
      ctx.fill();
      ang+=a;
    });
    if(opts.doughnut){
      ctx.globalCompositeOperation='destination-out';
      ctx.beginPath(); ctx.arc(cx,cy,R*0.55,0,Math.PI*2); ctx.fill();
      ctx.globalCompositeOperation='source-over';
    }
    // labels (simple)
    ctx.fillStyle='#334155'; ctx.font='12px system-ui';
    let ly=20;
    labels.forEach((lb,i)=>{
      const txt = `${lb}: ${data[i]||0}`;
      ctx.fillText(txt, 12, ly);
      ly+=16;
    });
  }

  // ----- Dashboard
  let ctxMonth, ctxCost, ctxStatus;
  function renderDashboard(){
    const total = DB.jobs.length;
    const sum = DB.jobs.reduce((a,j)=>a+(j.cost.total||0),0);
    const days = DB.jobs.reduce((a,j)=>a+daysBetween(j.start,j.end),0);
    $('#stat-total').textContent = total;
    $('#stat-cost').textContent = fmtCur(sum);
    $('#stat-days').textContent = days;

    // اليوم
    const t = todayISO();
    const today = DB.jobs.filter(j=> j.start<=t && j.end>=t);
    $('#today-jobs').innerHTML = today.length? today.map(j=>`<div>• ${j.title} <span class="muted">(${j.location||'—'})</span></div>`).join('') : 'لا يوجد.';

    // Work log (60d)
    const logDays = Array.from({length:60},(_,i)=>{
      const d = new Date(); d.setDate(d.getDate()-i);
      const iso = d.toISOString().slice(0,10);
      const cnt = DB.jobs.filter(j=> j.start<=iso && j.end>=iso).length;
      return {iso,cnt};
    }).reverse();
    $('#work-log').innerHTML = logDays.map(x=>`<span class="chip" title="${x.iso}" style="margin:2px; display:inline-block">${x.cnt}</span>`).join('');

    // Charts data
    const months = [...new Set(DB.jobs.map(j=>j.start.slice(0,7)))].sort();
    const perMonth = m=> DB.jobs.filter(j=> j.start.slice(0,7)===m);
    const mOO = months.map(m=> perMonth(m).filter(j=>j.category==='OmanOil').length );
    const mNm = months.map(m=> perMonth(m).filter(j=>j.category==='Nama').length );

    const matSum = DB.jobs.reduce((a,j)=>a + (j.cost.mat||0) + sumMaterials(j.cost.materials||[]),0);
    const labSum = DB.jobs.reduce((a,j)=>a + (j.cost.lab||0) + sumLabor(j.cost.labor||[]),0);

    const stPl = DB.jobs.filter(j=>j.status==='Planned').length;
    const stIp = DB.jobs.filter(j=>j.status==='In-Progress').length;
    const stDn = DB.jobs.filter(j=>j.status==='Done').length;

    // Canvas ctx
    ctxMonth = ctxMonth || document.getElementById('chart-month').getContext('2d');
    ctxCost  = ctxCost  || document.getElementById('chart-cost').getContext('2d');
    ctxStatus= ctxStatus|| document.getElementById('chart-status').getContext('2d');

    drawStackedBar(ctxMonth, months.length? months : [new Date().toISOString().slice(0,7)], [
      {label:'WO نفط عُمان', data:mOO, color:colors[1]},
      {label:'Nama صرف صحي', data:mNm, color:colors[0]}
    ]);
    legend(document.getElementById('legend-month'), [
      {label:'WO نفط عُمان', color:colors[1]},
      {label:'Nama صرف صحي', color:colors[0]},
    ]);

    drawPie(ctxCost, [matSum, labSum], ['مواد','عمالة'], {doughnut:true});
    legend(document.getElementById('legend-cost'), [
      {label:'مواد', color:colors[0]},
      {label:'عمالة', color:colors[1]},
    ]);

    drawPie(ctxStatus, [stPl, stIp, stDn], ['Planned','In-Progress','Done'], {doughnut:false});
    legend(document.getElementById('legend-status'), [
      {label:'Planned', color:colors[2]},
      {label:'In-Progress', color:colors[3]},
      {label:'Done', color:colors[4]},
    ]);
  }

  // initial seed
  if(!DB.jobs.length){
    const sample = {
      id: uid(),
      createdAt: todayISO(),
      category:'OmanOil',
      title:'استبدال فلتر مضخة وقود',
      location:'محطة عمان أويل — ولاية السيب',
      status:'Done',
      start: todayISO(),
      end: todayISO(),
      omanoil:{ wo:'WO-12345', ptw:'PTW-7788', report:'IMR-2025-001', signed:'Yes' },
      nama:{ trench:0, pipe:0, bcc:0, rebar:0, cadBefore:'', cadAfter:'' },
      cost:{
        mat: 28.000, lab: 18.000,
        materials:[{name:'فلتر', qty:1, unit:'قطعة', unitCost:28}],
        labor:[{name:'سالم', role:'فني', hours:4, rate:4.5}]
      },
      photos:{ before:[], after:[] },
      notes:'تم الاستبدال والاختبار بنجاح.'
    };
    DB.jobs=[sample]; store.save(DB);
  }
  renderDashboard(); renderTable();

  // Export buttons titles (small touches)
  $('#btn-export').title='تصدير ملف CSV للكل';
})();