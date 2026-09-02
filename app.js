/* FM Storage App - localStorage based */
const LS_HUDUDIY = 'fm_hududiy_v1';
const LS_DILLER = 'fm_diller_v1';
const LS_STOCK = 'fm_stock_v1';
const LS_OMBOR = 'fm_ombor_v1';

let hududiyData = [];
let dillerData = [];
let omborData = [];
let stockData = { fm: 0, adapter: 0 };
let pendingFile = null; // {name,type,size,data}
let editingId = null;
let currentType = null;

function load() {
  try { hududiyData = JSON.parse(localStorage.getItem(LS_HUDUDIY) || '[]'); } catch { hududiyData = [] }
  try { dillerData = JSON.parse(localStorage.getItem(LS_DILLER) || '[]'); } catch { dillerData = [] }
  try { omborData = JSON.parse(localStorage.getItem(LS_OMBOR) || '[]'); } catch { omborData = [] }
  try { stockData = JSON.parse(localStorage.getItem(LS_STOCK) || 'null') || { fm: 0, adapter: 0 }; } catch { stockData = { fm: 0, adapter: 0 } }
}
function saveHududiy(){ localStorage.setItem(LS_HUDUDIY, JSON.stringify(hududiyData)); }
function saveDiller(){ localStorage.setItem(LS_DILLER, JSON.stringify(dillerData)); }
function saveOmbor(){ localStorage.setItem(LS_OMBOR, JSON.stringify(omborData)); }
function saveStock(){ localStorage.setItem(LS_STOCK, JSON.stringify(stockData)); }

function uid(){ return Date.now().toString(36)+Math.random().toString(36).slice(2,6); }
function fmtDate(iso){
  if(!iso) return '-';
  const d = new Date(iso);
  if(isNaN(d)) return iso;
  return d.toLocaleDateString('uz-UZ', {year:'numeric', month:'2-digit', day:'2-digit'});
}
function parseFMCount(text){
  if(!text) return 0;
  const tokens = text.split(/[,\s;]+/).map(s=>s.trim()).filter(Boolean);
  return tokens.length;
}
function countFMHint(){
  const txt = document.getElementById('fieldFM').value;
  const c = parseFMCount(txt);
  document.getElementById('fmCountHint').textContent = c ? `${c} ta FM aniqlandi` : '0 ta FM aniqlandi';
}

function showToast(msg, type=''){
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.className = 'toast show';
  if(type) t.style.background = type==='error'?'#e11d48': type==='success'?'#059669':'#0f172a';
  else t.style.background = '#0f172a';
  clearTimeout(t._timer);
  t._timer = setTimeout(()=> t.classList.remove('show'), 2500);
}

// Stats
function updateStats(){
  const totalSentFM = [...hududiyData, ...dillerData].reduce((s,r)=> s + (Number(r.fmCount)||0), 0);
  const totalSentAdapter = [...hududiyData, ...dillerData].reduce((s,r)=> s + (Number(r.adapter)||0), 0);
  const total = hududiyData.length + dillerData.length;

  // ombor stock: if omborData has entries use its sum, else fallback to stockData
  let stockFM = stockData.fm;
  let stockAdapter = stockData.adapter;
  if(omborData.length>0){
    stockFM = omborData.reduce((s,r)=> s + (Number(r.fmCount)||0), 0);
    stockAdapter = omborData.reduce((s,r)=> s + (Number(r.adapter)||0), 0);
  }
  const withFile = [...hududiyData, ...dillerData].filter(r=> !!r.fileData).length;
  const without = total - withFile;

  document.getElementById('valSentFM').textContent = totalSentFM;
  document.getElementById('valSentAdapter').textContent = totalSentAdapter;
  document.getElementById('valStockFM').textContent = stockFM;
  document.getElementById('valStockAdapter').textContent = stockAdapter;
  document.getElementById('valDalolatnoma').textContent = withFile;
  document.getElementById('valDalolatnomaMissing').textContent = without;
}

// Render Hududiy
function renderHududiy(){
  const tbody = document.getElementById('tbodyHududiy');
  const empty = document.getElementById('emptyHududiy');
  const q = document.getElementById('searchHududiy').value.trim().toLowerCase();
  const f = document.getElementById('filterHududiy').value;

  let filtered = hududiyData.slice().sort((a,b)=> new Date(b.sana)-new Date(a.sana) || b.createdAt - a.createdAt);
  if(q){
    filtered = filtered.filter(r=>
      (r.hudud||'').toLowerCase().includes(q) ||
      (r.fmText||'').toLowerCase().includes(q) ||
      String(r.adapter).includes(q) ||
      (r.sana||'').includes(q)
    );
  }
  if(f==='withFile') filtered = filtered.filter(r=> !!r.fileData);
  if(f==='withoutFile') filtered = filtered.filter(r=> !r.fileData);

  tbody.innerHTML = '';
  if(filtered.length===0){
    empty.classList.add('show');
    document.getElementById('tableHududiy').style.display = filtered.length===0 && hududiyData.length===0 ? 'none' : 'table';
    if(hududiyData.length===0) document.getElementById('tableHududiy').style.display='none';
    else if(filtered.length===0){
      // show empty with no results message but keep table hidden? Keep empty visible
      empty.querySelector('h4').textContent = q||f!=='all' ? 'Hech narsa topilmadi' : "Ma'lumot yo'q";
      empty.querySelector('p').textContent = q||f!=='all' ? 'Qidiruv yoki filtrni o\'zgartirib ko\'ring' : 'Hududiy bo\'lim uchun yozuv qo\'shing';
      document.getElementById('tableHududiy').style.display = hududiyData.length? 'table':'none';
      if(hududiyData.length && filtered.length===0){
        tbody.innerHTML = `<tr><td colspan="7" style="text-align:center;padding:28px;color:#94a3b8">Hech narsa topilmadi</td></tr>`;
        empty.classList.remove('show');
        document.getElementById('tableHududiy').style.display='table';
        return;
      }
    }
    if(hududiyData.length===0) {empty.classList.add('show'); return;}
  } else {
    empty.classList.remove('show');
    document.getElementById('tableHududiy').style.display='table';
  }

  filtered.forEach((r,i)=>{
    const fmTags = (r.fmText||'').split(/[,\s;]+/).filter(Boolean).slice(0,6).map(v=> `<span class="fm-tag">${escapeHtml(v)}</span>`).join('');
    const more = parseFMCount(r.fmText) > 6 ? `<span class="fm-tag">+${parseFMCount(r.fmText)-6}</span>` : '';
    const hasFile = !!r.fileData;
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td style="color:#64748b;font-weight:600">${i+1}</td>
      <td><strong>${escapeHtml(r.hudud)}</strong></td>
      <td><div class="fm-list">${fmTags}${more}</div><small style="color:#64748b">${r.fmCount} ta</small></td>
      <td><span class="badge-count adapter">${r.adapter}</span></td>
      <td>${fmtDate(r.sana)}</td>
      <td>${hasFile ? `<span class="badge-file yes"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><polyline points="14 2 14 8 20 8"/></svg> Bor</span>` : `<span class="badge-file no">Yo'q</span>`}</td>
      <td>
        <div class="actions">
          <button class="btn-detail" data-action="details" data-id="${r.id}" title="Batafsil">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8Z"/><circle cx="12" cy="12" r="3"/></svg>
            Batafsil
          </button>
          <button class="icon-btn" data-action="edit" data-id="${r.id}" title="Tahrirlash">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.12 2.12 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5Z"/></svg>
          </button>
          <button class="icon-btn danger" data-action="delete" data-id="${r.id}" title="O'chirish">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
          </button>
        </div>
      </td>
    `;
    tbody.appendChild(tr);
  });
  // bind
  tbody.querySelectorAll('button').forEach(btn=>{
    btn.addEventListener('click', handleHududiyAction);
  });
}

function renderDiller(){
  const tbody = document.getElementById('tbodyDiller');
  const empty = document.getElementById('emptyDiller');
  const q = document.getElementById('searchDiller').value.trim().toLowerCase();
  const f = document.getElementById('filterDiller').value;

  let filtered = dillerData.slice().sort((a,b)=> new Date(b.sana)-new Date(a.sana) || b.createdAt - a.createdAt);
  if(q){
    filtered = filtered.filter(r=>
      (r.korxona||'').toLowerCase().includes(q) ||
      (r.stir||'').toLowerCase().includes(q) ||
      (r.fmText||'').toLowerCase().includes(q) ||
      String(r.adapter).includes(q)
    );
  }
  if(f==='withFile') filtered = filtered.filter(r=> !!r.fileData);
  if(f==='withoutFile') filtered = filtered.filter(r=> !r.fileData);

  tbody.innerHTML='';
  if(dillerData.length===0){
    empty.classList.add('show');
    document.getElementById('tableDiller').style.display='none';
    return;
  }
  if(filtered.length===0){
    empty.classList.remove('show');
    document.getElementById('tableDiller').style.display='table';
    tbody.innerHTML = `<tr><td colspan="8" style="text-align:center;padding:28px;color:#94a3b8">Hech narsa topilmadi</td></tr>`;
    return;
  }
  empty.classList.remove('show');
  document.getElementById('tableDiller').style.display='table';

  filtered.forEach((r,i)=>{
    const fmTags = (r.fmText||'').split(/[,\s;]+/).filter(Boolean).slice(0,5).map(v=> `<span class="fm-tag">${escapeHtml(v)}</span>`).join('');
    const more = parseFMCount(r.fmText) > 5 ? `<span class="fm-tag">+${parseFMCount(r.fmText)-5}</span>` : '';
    const hasFile = !!r.fileData;
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td style="color:#64748b;font-weight:600">${i+1}</td>
      <td><strong>${escapeHtml(r.korxona)}</strong></td>
      <td><span style="font-family:monospace;background:#f1f5f9;padding:3px 7px;border-radius:6px;border:1px solid #e2e8f0">${escapeHtml(r.stir)}</span></td>
      <td><div class="fm-list">${fmTags}${more}</div><small style="color:#64748b">${r.fmCount} ta</small></td>
      <td><span class="badge-count adapter">${r.adapter}</span></td>
      <td>${fmtDate(r.sana)}</td>
      <td>${hasFile ? `<span class="badge-file yes"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><polyline points="14 2 14 8 20 8"/></svg> Bor</span>` : `<span class="badge-file no">Yo'q</span>`}</td>
      <td>
        <div class="actions">
          <button class="btn-detail" data-action="details" data-id="${r.id}">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8Z"/><circle cx="12" cy="12" r="3"/></svg>
            Batafsil
          </button>
          <button class="icon-btn" data-action="edit" data-id="${r.id}" title="Tahrirlash">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.12 2.12 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5Z"/></svg>
          </button>
          <button class="icon-btn danger" data-action="delete" data-id="${r.id}" title="O'chirish">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
          </button>
        </div>
      </td>
    `;
    tbody.appendChild(tr);
  });
  tbody.querySelectorAll('button').forEach(btn=>{
    btn.addEventListener('click', handleDillerAction);
  });
}

function renderOmbor(){
  const tbody = document.getElementById('tbodyOmbor');
  const empty = document.getElementById('emptyOmbor');
  const table = document.getElementById('tableOmbor');
  if(!tbody) return;
  const q = (document.getElementById('searchOmbor')?.value || '').trim().toLowerCase();
  let filtered = omborData.slice().sort((a,b)=> new Date(b.sana)-new Date(a.sana) || b.createdAt - a.createdAt);
  if(q){
    filtered = filtered.filter(r=>
      (r.fmText||'').toLowerCase().includes(q) ||
      String(r.adapter).includes(q) ||
      (r.sana||'').includes(q)
    );
  }
  tbody.innerHTML='';
  if(omborData.length===0){
    empty.classList.add('show');
    table.style.display='none';
    return;
  }
  if(filtered.length===0){
    empty.classList.remove('show');
    table.style.display='table';
    tbody.innerHTML = `<tr><td colspan="5" style="text-align:center;padding:28px;color:#94a3b8">Hech narsa topilmadi</td></tr>`;
    return;
  }
  empty.classList.remove('show');
  table.style.display='table';
  filtered.forEach((r,i)=>{
    const fmTags = (r.fmText||'').split(/[,\s;]+/).filter(Boolean).slice(0,6).map(v=> `<span class="fm-tag">${escapeHtml(v)}</span>`).join('');
    const more = parseFMCount(r.fmText) > 6 ? `<span class="fm-tag">+${parseFMCount(r.fmText)-6}</span>` : '';
    const fmCell = r.fmCount>0 ? `<div class="fm-list">${fmTags}${more}</div><small style="color:#64748b">${r.fmCount} ta</small>` : `<span style="color:#94a3b8">—</span>`;
    const adapterCell = r.adapter>0 ? `<span class="badge-count adapter">${r.adapter}</span>` : `<span style="color:#94a3b8">—</span>`;
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td style="color:#64748b;font-weight:600">${i+1}</td>
      <td>${fmCell}</td>
      <td>${adapterCell}</td>
      <td>${fmtDate(r.sana)}</td>
      <td>
        <div class="actions">
          <button class="icon-btn" data-action="edit" data-id="${r.id}" title="Tahrirlash">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.12 2.12 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5Z"/></svg>
          </button>
          <button class="icon-btn danger" data-action="delete" data-id="${r.id}" title="O'chirish">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
          </button>
        </div>
      </td>
    `;
    tbody.appendChild(tr);
  });
  tbody.querySelectorAll('button').forEach(btn=> btn.addEventListener('click', handleOmborAction));
}

function escapeHtml(s){
  return String(s||'').replace(/[&<>"']/g, c=> ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}

// Actions
function handleHududiyAction(e){
  const id = e.currentTarget.dataset.id;
  const act = e.currentTarget.dataset.action;
  const rec = hududiyData.find(x=> x.id===id);
  if(!rec) return;
  if(act==='edit') openModal('hududiy', rec);
  else if(act==='delete') doDelete('hududiy', id);
  else if(act==='details') openDetails(rec, 'hududiy');
}
function handleDillerAction(e){
  const id = e.currentTarget.dataset.id;
  const act = e.currentTarget.dataset.action;
  const rec = dillerData.find(x=> x.id===id);
  if(!rec) return;
  if(act==='edit') openModal('diller', rec);
  else if(act==='delete') doDelete('diller', id);
  else if(act==='details') openDetails(rec, 'diller');
}
function handleOmborAction(e){
  const id = e.currentTarget.dataset.id;
  const act = e.currentTarget.dataset.action;
  const rec = omborData.find(x=> x.id===id);
  if(!rec) return;
  if(act==='edit') openModal('ombor', rec);
  else if(act==='delete') doDelete('ombor', id);
}
function doDelete(type, id){
  if(!confirm('Haqiqatan ham o\'chirmoqchimisiz?')) return;
  if(type==='hududiy'){
    hududiyData = hududiyData.filter(x=> x.id!==id);
    saveHududiy();
    renderHududiy();
  } else if(type==='diller'){
    dillerData = dillerData.filter(x=> x.id!==id);
    saveDiller();
    renderDiller();
  } else if(type==='ombor'){
    omborData = omborData.filter(x=> x.id!==id);
    saveOmbor();
    renderOmbor();
  }
  updateStats();
  showToast("O'chirildi");
}

// Modal form
function openModal(type, rec=null){
  currentType = type;
  editingId = rec ? rec.id : null;
  pendingFile = null;
  document.getElementById('fieldFile').value='';
  document.getElementById('filePreview').style.display='none';
  document.getElementById('fileDropInner').style.display='flex';
  document.getElementById('fileNameLabel').textContent = 'Faylni tanlang yoki shu yerga tashlang';

  document.getElementById('fieldType').value = type;
  document.getElementById('fieldId').value = rec ? rec.id : '';
  let title = 'Yozuv qo\'shish';
  if(rec) title='Yozuvni tahrirlash';
  else if(type==='hududiy') title='Hududiy qo\'shish';
  else if(type==='diller') title='Diller qo\'shish';
  else if(type==='ombor') title='Omborga qo\'shish';
  document.getElementById('modalFormTitle').textContent = title;

  // show/hide fields
  document.getElementById('groupHudud').style.display = type==='hududiy' ? 'block' : 'none';
  document.getElementById('groupKorxona').style.display = type==='diller' ? 'block' : 'none';
  document.getElementById('groupStir').style.display = type==='diller' ? 'block' : 'none';
  document.getElementById('groupFile').style.display = type==='ombor' ? 'none' : 'block';

  const isOmbor = type==='ombor';
  document.getElementById('labelFMReq').style.display = isOmbor ? 'none' : 'inline';
  document.getElementById('labelAdapterReq').style.display = isOmbor ? 'none' : 'inline';
  document.getElementById('hintFM').textContent = isOmbor ? '— FM yoki Adapterdan kamida bittasini kiriting' : '— vergul bilan bir nechta raqam kiritish mumkin';
  document.getElementById('fieldFM').placeholder = isOmbor ? 'Masalan: FM001, FM002 (ixtiyoriy)' : 'Masalan: FM001, FM002, FM003 yoki 001 002 003';
  document.getElementById('fieldAdapter').placeholder = isOmbor ? '0 (ixtiyoriy)' : '0';

  // required toggles
  document.getElementById('fieldHudud').required = type==='hududiy';
  document.getElementById('fieldKorxona').required = type==='diller';
  document.getElementById('fieldStir').required = type==='diller';

  if(rec){
    document.getElementById('fieldHudud').value = rec.hudud||'';
    document.getElementById('fieldKorxona').value = rec.korxona||'';
    document.getElementById('fieldStir').value = rec.stir||'';
    document.getElementById('fieldFM').value = rec.fmText||'';
    document.getElementById('fieldAdapter').value = rec.adapter||'';
    if(isOmbor && !rec.adapter) document.getElementById('fieldAdapter').value='';
    document.getElementById('fieldSana').value = rec.sana||'';
    if(rec.fileData && !isOmbor){
      pendingFile = { name: rec.fileName, type: rec.fileType, size: rec.fileSize, data: rec.fileData };
      showFilePreview(pendingFile);
    }
  } else {
    document.getElementById('fieldHudud').value='';
    document.getElementById('fieldKorxona').value='';
    document.getElementById('fieldStir').value='';
    document.getElementById('fieldFM').value='';
    document.getElementById('fieldAdapter').value='';
    document.getElementById('fieldSana').valueAsDate = new Date();
  }
  countFMHint();
  document.getElementById('modalForm').classList.add('open');
}
function closeModal(){
  document.getElementById('modalForm').classList.remove('open');
  editingId=null; currentType=null; pendingFile=null;
}
function showFilePreview(file){
  document.getElementById('fileDropInner').style.display='none';
  document.getElementById('filePreview').style.display='flex';
  document.getElementById('filePreviewName').textContent = file.name;
  document.getElementById('filePreviewSize').textContent = file.size ? (file.size/1024).toFixed(1)+' KB' : '';
}
function clearFile(){
  pendingFile=null;
  document.getElementById('fieldFile').value='';
  document.getElementById('filePreview').style.display='none';
  document.getElementById('fileDropInner').style.display='flex';
}

function handleFile(file){
  if(!file) return;
  if(file.size > 10*1024*1024){
    showToast('Fayl hajmi 10MB dan oshmasligi kerak', 'error');
    return;
  }
  const reader = new FileReader();
  reader.onload = e=>{
    pendingFile = { name: file.name, type: file.type, size: file.size, data: e.target.result };
    showFilePreview(pendingFile);
  };
  reader.readAsDataURL(file);
}

// Details
function openDetails(rec, type){
  const title = type==='hududiy' ? rec.hudud : rec.korxona;
  document.getElementById('detailsTitle').textContent = title || 'Batafsil';
  const fmTokens = (rec.fmText||'').split(/[,\s;]+/).filter(Boolean);
  const fmHtml = fmTokens.map(v=> `<span class="fm-tag">${escapeHtml(v)}</span>`).join('') || '<span style="color:#94a3b8">—</span>';
  const hasFile = !!rec.fileData;
  let fileSection = '';
  if(hasFile){
    const isImage = rec.fileType && rec.fileType.startsWith('image/');
    const isPdf = rec.fileType === 'application/pdf' || rec.fileName?.toLowerCase().endsWith('.pdf');
    let preview = '';
    if(isImage){
      preview = `<div class="file-preview-box"><img src="${rec.fileData}" alt="preview"></div>`;
    } else if(isPdf){
      preview = `<div class="file-preview-box"><iframe src="${rec.fileData}"></iframe></div>`;
    } else {
      preview = `<div class="file-preview-box" style="padding:24px;flex-direction:column;gap:8px"><svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="#64748b" stroke-width="1.5"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><polyline points="14 2 14 8 20 8"/></svg><span style="font-size:14px;color:#334155">${escapeHtml(rec.fileName)}</span></div>`;
    }
    fileSection = `
      <div class="detail-file">
        <h4><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#0ea5e9" stroke-width="1.8"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><polyline points="14 2 14 8 20 8"/></svg> Dalolatnoma fayli</h4>
        <div style="font-size:13px;color:#334155;margin-bottom:8px"><strong>${escapeHtml(rec.fileName)}</strong> • ${(rec.fileSize/1024).toFixed(1)} KB • ${escapeHtml(rec.fileType||'')}</div>
        ${preview}
        <div class="file-actions">
          ${isImage||isPdf ? `<a class="btn btn-ghost btn-sm" href="${rec.fileData}" target="_blank">Yangi oynada ochish</a>` : ''}
          <a class="btn btn-primary btn-sm" href="${rec.fileData}" download="${escapeHtml(rec.fileName)}">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
            Yuklab olish
          </a>
        </div>
      </div>
    `;
  } else {
    fileSection = `<div class="detail-file" style="text-align:center;padding:28px"><svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" stroke-width="1.5"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><polyline points="14 2 14 8 20 8"/><line x1="12" y1="13" x2="12" y2="17"/><line x1="9" y1="15" x2="15" y2="15" transform="rotate(90 12 15)"/></svg><div style="margin-top:8px;color:#64748b;font-size:14px">Dalolatnoma fayli yuklanmagan</div></div>`;
  }

  const body = document.getElementById('detailsBody');
  if(type==='hududiy'){
    body.innerHTML = `
      <div class="details-grid">
        <div class="detail-item"><label>Hudud</label><div>${escapeHtml(rec.hudud)}</div></div>
        <div class="detail-item"><label>Sana</label><div>${fmtDate(rec.sana)}</div></div>
        <div class="detail-item"><label>Adapter soni</label><div>${rec.adapter} ta</div></div>
        <div class="detail-item"><label>FM soni (hisoblangan)</label><div>${rec.fmCount} ta</div></div>
        <div class="detail-item full"><label>FM raqamlari</label><div style="margin-top:6px">${fmHtml}</div></div>
      </div>
      ${fileSection}
    `;
  } else {
    body.innerHTML = `
      <div class="details-grid">
        <div class="detail-item"><label>Korxona nomi</label><div>${escapeHtml(rec.korxona)}</div></div>
        <div class="detail-item"><label>STIR</label><div style="font-family:monospace">${escapeHtml(rec.stir)}</div></div>
        <div class="detail-item"><label>Sana</label><div>${fmtDate(rec.sana)}</div></div>
        <div class="detail-item"><label>Adapter soni</label><div>${rec.adapter} ta</div></div>
        <div class="detail-item full"><label>FM raqamlari (${rec.fmCount} ta)</label><div style="margin-top:6px">${fmHtml}</div></div>
      </div>
      ${fileSection}
    `;
  }
  document.getElementById('modalDetails').classList.add('open');
}
function closeDetails(){ document.getElementById('modalDetails').classList.remove('open'); }

// Init
document.addEventListener('DOMContentLoaded', ()=>{
  load();

  // tabs
  document.querySelectorAll('.tab-btn').forEach(btn=>{
    btn.addEventListener('click', ()=>{
      document.querySelectorAll('.tab-btn').forEach(b=> b.classList.remove('active'));
      document.querySelectorAll('.tab-panel').forEach(p=> p.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById('tab-'+btn.dataset.tab).classList.add('active');
    });
  });

  // search/filter
  document.getElementById('searchHududiy').addEventListener('input', renderHududiy);
  document.getElementById('filterHududiy').addEventListener('change', renderHududiy);
  document.getElementById('searchDiller').addEventListener('input', renderDiller);
  document.getElementById('filterDiller').addEventListener('change', renderDiller);
  const searchOmborEl = document.getElementById('searchOmbor');
  if(searchOmborEl) searchOmborEl.addEventListener('input', renderOmbor);

  // add buttons
  document.getElementById('btnAddHududiy').addEventListener('click', ()=> openModal('hududiy'));
  document.getElementById('btnAddDiller').addEventListener('click', ()=> openModal('diller'));
  const btnAddOmbor = document.getElementById('btnAddOmbor');
  if(btnAddOmbor) btnAddOmbor.addEventListener('click', ()=> openModal('ombor'));

  // modal close
  document.getElementById('btnCloseModal').addEventListener('click', closeModal);
  document.getElementById('btnCancelModal').addEventListener('click', closeModal);
  document.getElementById('modalForm').addEventListener('click', e=>{ if(e.target===e.currentTarget) closeModal(); });
  document.getElementById('btnCloseDetails').addEventListener('click', closeDetails);
  document.getElementById('modalDetails').addEventListener('click', e=>{ if(e.target===e.currentTarget) closeDetails(); });

  // file
  document.getElementById('fieldFM').addEventListener('input', countFMHint);
  document.getElementById('fieldFile').addEventListener('change', e=> handleFile(e.target.files[0]));
  document.getElementById('btnRemoveFile').addEventListener('click', clearFile);
  const drop = document.getElementById('fileDrop');
  const inner = document.getElementById('fileDropInner');
  inner.addEventListener('click', ()=> document.getElementById('fieldFile').click());
  drop.addEventListener('dragover', e=>{ e.preventDefault(); drop.classList.add('dragover'); });
  drop.addEventListener('dragleave', ()=> drop.classList.remove('dragover'));
  drop.addEventListener('drop', e=>{
    e.preventDefault(); drop.classList.remove('dragover');
    handleFile(e.dataTransfer.files[0]);
  });

  // form submit
  document.getElementById('formEntry').addEventListener('submit', e=>{
    e.preventDefault();
    const type = document.getElementById('fieldType').value;
    const hudud = document.getElementById('fieldHudud').value.trim();
    const korxona = document.getElementById('fieldKorxona').value.trim();
    const stir = document.getElementById('fieldStir').value.trim();
    const fmText = document.getElementById('fieldFM').value.trim();
    const adapterRaw = document.getElementById('fieldAdapter').value.trim();
    const adapter = parseInt(adapterRaw)||0;
    const sana = document.getElementById('fieldSana').value;

    if(type==='hududiy' && !hudud){ showToast('Hudud nomini kiriting','error'); return; }
    if(type==='diller'){
      if(!korxona){ showToast('Korxona nomini kiriting','error'); return; }
      if(!stir){ showToast('STIR ni kiriting','error'); return; }
      if(stir.length<5){ showToast('STIR noto\'g\'ri','error'); return; }
    }
    if(type==='ombor'){
      const fmCountTmp = parseFMCount(fmText);
      if(!fmText && !adapterRaw){ showToast('FM yoki Adapter dan bittasini kiriting','error'); return; }
      if(fmText && fmCountTmp===0){ showToast('FM raqamlari noto\'g\'ri','error'); return; }
      if(fmCountTmp===0 && adapter===0){ showToast('FM yoki Adapter dan bittasini kiriting','error'); return; }
    } else {
      if(!fmText){ showToast('FM sonini kiriting','error'); return; }
    }
    if(!sana){ showToast('Sanani tanlang','error'); return; }
    if(adapter<0){ showToast('Adapter soni noto\'g\'ri','error'); return; }
    if(type!=='ombor' && adapter===0 && parseFMCount(fmText)===0){ showToast('FM yoki Adapter kiriting','error'); return; }

    const fmCount = parseFMCount(fmText);

    const base = {
      fmText, fmCount, adapter, sana,
      fileName: pendingFile?.name || null,
      fileType: pendingFile?.type || null,
      fileSize: pendingFile?.size || null,
      fileData: pendingFile?.data || null,
      updatedAt: Date.now()
    };

    if(editingId){
      if(type==='hududiy'){
        const idx = hududiyData.findIndex(x=> x.id===editingId);
        if(idx>-1){
          const old = hududiyData[idx];
          hududiyData[idx] = { id: editingId, hudud, createdAt: old.createdAt, ...base };
        }
        saveHududiy(); renderHududiy();
      } else if(type==='diller'){
        const idx = dillerData.findIndex(x=> x.id===editingId);
        if(idx>-1){
          const old = dillerData[idx];
          dillerData[idx] = { id: editingId, korxona, stir, createdAt: old.createdAt, ...base };
        }
        saveDiller(); renderDiller();
      } else if(type==='ombor'){
        const idx = omborData.findIndex(x=> x.id===editingId);
        if(idx>-1){
          const old = omborData[idx];
          omborData[idx] = { id: editingId, createdAt: old.createdAt, fmText, fmCount, adapter: adapter||0, sana, updatedAt: Date.now() };
        }
        saveOmbor(); renderOmbor();
      }
      showToast('Yozuv yangilandi','success');
    } else {
      if(type==='hududiy'){
        hududiyData.push({ id: uid(), hudud, createdAt: Date.now(), ...base });
        saveHududiy(); renderHududiy();
      } else if(type==='diller'){
        dillerData.push({ id: uid(), korxona, stir, createdAt: Date.now(), ...base });
        saveDiller(); renderDiller();
      } else if(type==='ombor'){
        omborData.push({ id: uid(), createdAt: Date.now(), fmText, fmCount, adapter: adapter||0, sana });
        saveOmbor(); renderOmbor();
      }
      showToast('Yozuv qo\'shildi','success');
    }
    updateStats();
    closeModal();
  });

  // esc
  document.addEventListener('keydown', e=>{
    if(e.key==='Escape'){
      closeModal(); closeDetails();
    }
  });

  // initial render
  updateStats();
  renderHududiy();
  renderDiller();
  renderOmbor();

  // demo seed if empty (optional) - keep empty to show empty state, but add helper
  // if both empty, show small hint toast?
});
