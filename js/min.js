'use strict';

let currentUser = null;
let analyticsInited = false;
let dashChartInst   = null;
let dealsView = 'kanban';

const pageMeta = {
  dashboard:     {title:'لوحة التحكم',sub:'نظرة عامة على أداء المعهد'},
  customers:     {title:'إدارة العملاء',sub:'إضافة ومتابعة بيانات العملاء'},
  deals:         {title:'إدارة الصفقات',sub:'متابعة الصفقات في كل مراحلها'},
  complaints:    {title:'إدارة الشكاوي',sub:'متابعة ومعالجة شكاوي العملاء'},
  tasks:         {title:'إدارة المهام',sub:'توزيع ومتابعة مهام الفريق'},
  team:          {title:'أداء الفريق',sub:'متابعة أداء أعضاء فريق العمل'},
  users:         {title:'إدارة المستخدمين',sub:'إضافة وإدارة صلاحيات المستخدمين'},
  notifications: {title:'الإشعارات والتنبيهات',sub:'متابعة كل أحداث النظام'},
  analytics:     {title:'التحليلات والتقارير',sub:'تحليل شامل لأداء المعهد'},
  settings:      {title:'الإعدادات',sub:'تخصيص النظام والحساب الشخصي'},
};

const roleLabels = {admin:'مدير النظام',supervisor:'مشرف',employee:'موظف',support:'دعم فني'};
const permsData = {
  admin:      {view:1,add:1,edit:1,del:1,export:1,reports:1},
  supervisor: {view:1,add:1,edit:1,del:0,export:1,reports:1},
  employee:   {view:1,add:1,edit:0,del:0,export:0,reports:0},
  support:    {view:1,add:0,edit:0,del:0,export:0,reports:0},
};
const permsLabels = ['عرض','إضافة','تعديل','حذف','تصدير','التقارير'];
const permsKeys   = ['view','add','edit','del','export','reports'];
const sections    = ['العملاء','الصفقات','الشكاوي','المهام','المستخدمين','الإعدادات'];

/* ══ HELPERS ══ */
const av  = n => {const c=['#1565C0','#2E7D32','#7B1FA2','#E65100','#00796B','#C62828','#0277BD','#F57F17'];return c[(n||'').charCodeAt(0)%c.length];};
const ini = n => (n||'').trim().charAt(0)||'؟';
const fDate = d => {if(!d)return'—';try{return new Date(d).toLocaleDateString('ar-EG',{year:'numeric',month:'short',day:'numeric'});}catch{return d;}};
const fMoney = v => (+v||0).toLocaleString('ar-EG');
const timeAgo = t => {if(!t)return'—';const s=Math.floor((Date.now()-new Date(t))/1000);if(s<60)return'الآن';if(s<3600)return`منذ ${Math.floor(s/60)} دقيقة`;if(s<86400)return`منذ ${Math.floor(s/3600)} ساعة`;return`منذ ${Math.floor(s/86400)} يوم`;};

const stageMap  = {new:'جديدة',negotiation:'تفاوض',proposal:'اقتراح',won:'مكتملة',lost:'خسرنا'};
const stageBack = {جديدة:'new',تفاوض:'negotiation',اقتراح:'proposal',مكتملة:'won',خسرنا:'lost'};
const statusMap = {active:'نشط',pending:'معلق',closed:'مغلق'};
const statusBack= {نشط:'active',معلق:'pending',مغلق:'closed'};
const prioMap   = {low:'منخفضة',medium:'متوسطة',high:'عالية'};
const prioBack  = {منخفضة:'low',متوسطة:'medium',عالية:'high'};
const compStatusMap = {open:'مفتوحة',in_progress:'قيد المعالجة',resolved:'محلولة',closed:'مغلقة'};
const compStatusBack= {مفتوحة:'open','قيد المعالجة':'in_progress',محلولة:'resolved',مغلقة:'closed'};
const typeMap   = {student:'طالب',parent:'ولي أمر',company:'شركة',other:'أخرى'};
const typeBack  = {طالب:'student','ولي أمر':'parent',شركة:'company',أخرى:'other'};

function statusBadge(s){
  const v=statusMap[s]||s;
  const m={نشط:'b-green',معلق:'b-orange',مغلق:'b-red'};
  return `<span class="badge ${m[v]||'b-gray'}">${v}</span>`;
}
function prioClass(p){const v=prioMap[p]||p;return v==='عالية'?'b-red':v==='متوسطة'?'b-orange':'b-gray';}
function dealStageColor(s){const v=stageMap[s]||s;const m={جديدة:'b-blue',تفاوض:'b-orange',اقتراح:'b-teal',مكتملة:'b-green',خسرنا:'b-red'};return m[v]||'b-gray';}
function compStatusBadge(s){const v=compStatusMap[s]||s;const m={مفتوحة:'b-orange','قيد المعالجة':'b-blue',محلولة:'b-green',مغلقة:'b-gray'};return`<span class="badge ${m[v]||'b-gray'}">${v}</span>`;}
function taskStatusLabel(s){return s==='done'?'مكتملة':s==='inprogress'?'جارية':'معلقة';}
function taskStatusClass(s){return s==='done'?'b-green':s==='inprogress'?'b-blue':'b-gray';}
function roleBadge(r){const m={admin:'b-red',supervisor:'b-blue',employee:'b-gray',support:'b-teal'};return`<span class="badge ${m[r]||'b-gray'}">${roleLabels[r]||r}</span>`;}
function typeBadge(t){const v=typeMap[t]||t;const m={طالب:'b-blue','ولي أمر':'b-teal',شركة:'b-gray'};return`<span class="badge ${m[v]||'b-gray'}">${v}</span>`;}

function toast(msg,type='ok',dur=3200){
  const icons={ok:'fa-check-circle',danger:'fa-times-circle',warn:'fa-exclamation-triangle'};
  const el=document.createElement('div');
  el.className=`toast ${type}`;
  el.innerHTML=`<i class="fas ${icons[type]||icons.ok}"></i><p>${msg}</p>`;
  document.getElementById('toast-box').appendChild(el);
  setTimeout(()=>{el.style.cssText='opacity:0;transform:translateX(-14px);transition:all .3s';setTimeout(()=>el.remove(),320);},dur);
}

function openModal(id){document.getElementById(id)?.classList.add('show');}
function closeModal(id){document.getElementById(id)?.classList.remove('show');}
document.querySelectorAll('.modal-overlay').forEach(o=>{o.addEventListener('click',e=>{if(e.target===o)o.classList.remove('show');});});

function showLogin(){
  const sc=document.getElementById('login-screen');
  sc.style.display='flex';sc.style.opacity='1';sc.style.transform='scale(1)';
}

/* ══ NAVIGATION ══ */
function navigate(page){
   if (currentUser && currentUser.role !== 'admin' && page !== 'dashboard') {
    const p = getPerms(currentUser.role);
    if (!p[page]) {
      toast('ليس لديك صلاحية لهذه الصفحة 🔒', 'danger');
      return;
    }
  }
  document.querySelectorAll('.page').forEach(p=>p.classList.remove('on'));
  document.getElementById('page-'+page)?.classList.add('on');
  document.querySelectorAll('.nav-item').forEach(n=>n.classList.remove('on'));
  document.querySelectorAll(`.nav-item[data-page="${page}"]`).forEach(n=>n.classList.add('on'));
  const m=pageMeta[page]||{title:page,sub:''};
  document.getElementById('page-title').textContent=m.title;
  document.getElementById('page-sub').textContent=m.sub;
  const inits={
    dashboard:  renderDashboard,
    customers:  renderCustomers,
    deals:      renderDeals,
    complaints: renderComplaints,
    tasks:      ()=>renderTasks('all'),
    team:       renderTeam,
    users:      ()=>{renderUsers();renderPerms();},
    notifications:()=>renderNotifsPage('all'),
    analytics:  initAnalytics,
    settings:   ()=>{},
  };
  if(inits[page]) inits[page]();
}
document.querySelectorAll('.nav-item[data-page]').forEach(item=>{item.addEventListener('click',()=>navigate(item.dataset.page));});

/* ══ NOTIF BADGE ══ */
async function updateNotifBadge(){
  const res = await API.notifs.list({limit:1});
  if(!res?.success) return;
  const n = res.data?.unread_count || 0;
  const el=document.getElementById('nb-notifs');if(el)el.textContent=n>0?n:'';
  const dot=document.getElementById('notif-dot');if(dot)dot.style.display=n>0?'block':'none';
}

/* ══════════════════════
   LOGIN
══════════════════════ */
function switchLTab(t){
  ['login','reg'].forEach(k=>{
    document.getElementById('ltab-'+k).classList.toggle('on',k===t);
    document.getElementById('lwrap-'+k).style.display=k===t?'block':'none';
  });
  document.getElementById('login-err').classList.remove('show');
}
function toggleEye(inputId,icon){
  const inp=document.getElementById(inputId);if(!inp)return;
  inp.type=inp.type==='password'?'text':'password';
  icon.classList.toggle('fa-eye');icon.classList.toggle('fa-eye-slash');
}
async function doLogin(){
  const email=document.getElementById('l-email').value.trim();
  const pass =document.getElementById('l-pass').value;
  const btn  =document.getElementById('login-btn');
  const err  =document.getElementById('login-err');
  err.classList.remove('show');
  if(!email||!pass){document.getElementById('login-err-msg').textContent='يرجى ملء الحقول';err.classList.add('show');return;}
  btn.disabled=true;btn.innerHTML='<i class="fas fa-spinner fa-spin"></i> جاري الدخول...';
  const res = await API.login(email, pass);
  btn.disabled=false;btn.innerHTML='<i class="fas fa-sign-in-alt"></i> دخول';
  if(!res?.success){
    document.getElementById('login-err-msg').textContent=res?.message||'بيانات غير صحيحة';
    err.classList.add('show');return;
  }
  currentUser=res.data;
  setUserUI(currentUser);
  const sc=document.getElementById('login-screen');
  sc.style.cssText='transition:opacity .5s ease;opacity:0;pointer-events:none';
  setTimeout(()=>{sc.style.display='none';},500);
  toast(`أهلاً ${currentUser.name}! 👋`,'ok');
  navigate('dashboard');
  setInterval(updateNotifBadge, 30000);
  updateNotifBadge();
}
async function doLogout(){
  if(!confirm('هل تريد تسجيل الخروج؟'))return;
  await API.logout();
  currentUser=null;
  showLogin();
  document.getElementById('l-pass').value='';
}
async function doRegister(){
  const fn=document.getElementById('r-fn').value.trim();
  const em=document.getElementById('r-em').value.trim();
  const p1=document.getElementById('r-pass').value;
  const p2=document.getElementById('r-pass2').value;
  if(!fn||!em||!p1){toast('يرجى ملء الحقول المطلوبة','warn');return;}
  if(p1!==p2){toast('كلمتا المرور غير متطابقتين','danger');return;}
  const ln=document.getElementById('r-ln').value.trim();
  const role=document.getElementById('r-role').value;
  const res=await API.users.create({name:`${fn} ${ln}`.trim(),email:em,password:p1,role,phone:''});
  if(res?.success){toast('تم إنشاء الحساب! يمكنك الدخول الآن','ok');switchLTab('login');document.getElementById('l-email').value=em;}
  else toast(res?.message||'فشل إنشاء الحساب','danger');
}
function setUserUI(u){
  if(!u)return;
  document.getElementById('sb-av').textContent=(u.name||'؟').charAt(0);
  document.getElementById('hdr-av').textContent=(u.name||'؟').charAt(0);
  document.getElementById('sb-name').textContent=u.name||'';
  document.getElementById('sb-role').textContent=roleLabels[u.role]||u.role||'';
   applyPerms(u.role);
}

/* ══════════════════════
   DASHBOARD
══════════════════════ */
async function renderDashboard(){
  document.getElementById('dash-stats').innerHTML='<div style="grid-column:1/-1;text-align:center"><div class="spinner"></div></div>';
  const res = await API.dashboard();
  if(!res?.success){toast('فشل تحميل البيانات','danger');return;}
  const d=res.data;
  const s=d.stats||{};

  // Stats cards
  document.getElementById('dash-stats').innerHTML=`
    <div class="stat-card sc-blue"><div class="stat-icon"><i class="fas fa-users"></i></div><div class="stat-val">${s.customers_total||0}</div><div class="stat-label">إجمالي العملاء</div><div class="stat-change up"><i class="fas fa-arrow-up"></i> ${s.customers_active||0} نشط</div></div>
    <div class="stat-card sc-gold"><div class="stat-icon"><i class="fas fa-handshake"></i></div><div class="stat-val">${s.deals_total||0}</div><div class="stat-label">الصفقات</div><div class="stat-change up"><i class="fas fa-coins"></i> ${fMoney(s.deals_won_value||0)} ج</div></div>
    <div class="stat-card sc-orange"><div class="stat-icon"><i class="fas fa-exclamation-circle"></i></div><div class="stat-val">${s.complaints_open||0}</div><div class="stat-label">شكاوي مفتوحة</div></div>
    <div class="stat-card sc-green"><div class="stat-icon"><i class="fas fa-check-circle"></i></div><div class="stat-val">${s.tasks_done||0}</div><div class="stat-label">مهام مكتملة</div><div class="stat-change up">من ${s.tasks_total||0} مهمة</div></div>
  `;

  // أحدث العملاء
  const custs=d.recent_customers||[];
  document.getElementById('dash-cust-tbl').innerHTML=custs.map((c,i)=>`
    <tr><td>${i+1}</td>
    <td><div style="display:flex;align-items:center;gap:7px"><div class="av" style="background:${av(c.first_name)}">${ini(c.first_name)}</div><span style="font-weight:600">${c.first_name} ${c.last_name||''}</span></div></td>
    <td>${c.phone}</td><td>${typeBadge(c.type)}</td><td>${statusBadge(c.status)}</td>
    <td style="color:var(--t3)">${fDate(c.created_at)}</td></tr>`).join('')
    ||'<tr><td colspan="6" style="text-align:center;color:var(--t3)">لا يوجد عملاء</td></tr>';

  // آخر الصفقات كـ activity
  const dealsList=d.recent_deals||[];
  document.getElementById('dash-activity').innerHTML=dealsList.map(d2=>`
    <div class="activity-item">
      <div class="act-dot" style="background:var(--gold-l)"><i class="fas fa-handshake" style="color:var(--gold);font-size:13px"></i></div>
      <div class="act-info"><h4>${d2.title}</h4><p>${d2.first_name||''} ${d2.last_name||''} — ${fMoney(d2.value)} ج</p><span>${fDate(d2.created_at)}</span></div>
    </div>`).join('')||'<div style="text-align:center;color:var(--t3);padding:20px">لا يوجد نشاط</div>';

  // Chart
  const months=['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
  const custData=Array(12).fill(0);
  (d.monthly_customers||[]).forEach(r=>{custData[(r.m||1)-1]=+r.cnt;});
  const dealsData=Array(12).fill(0);
  (d.monthly_deals||[]).forEach(r=>{dealsData[(r.m||1)-1]=+r.cnt;});
  const ctx=document.getElementById('dashChart');
  if(ctx){
    if(dashChartInst)dashChartInst.destroy();
    dashChartInst=new Chart(ctx,{
      type:'line',
      data:{labels:months,datasets:[
        {label:'عملاء جدد',data:custData,borderColor:'#1565C0',backgroundColor:'rgba(21,101,192,.08)',tension:.4,fill:true,pointBackgroundColor:'#1565C0',pointRadius:4},
        {label:'صفقات مكتملة',data:dealsData,borderColor:'#F57F17',backgroundColor:'rgba(245,127,23,.06)',tension:.4,fill:true,pointBackgroundColor:'#F57F17',pointRadius:4}
      ]},
      options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{rtl:true,labels:{font:{family:'Cairo',size:12}}}},scales:{y:{beginAtZero:true,ticks:{font:{family:'Cairo',size:11}}},x:{grid:{display:false},ticks:{font:{family:'Cairo',size:11}}}}}
    });
  }
  document.getElementById('nb-customers').textContent=s.customers_total||'';
  document.getElementById('nb-complaints').textContent=s.complaints_open||'';
}

/* ══════════════════════
   CUSTOMERS
══════════════════════ */
let custPage=1;
async function renderCustomers(){
  const tbody=document.getElementById('cust-tbl');
  if(!tbody)return;
  tbody.innerHTML='<tr><td colspan="8" style="text-align:center"><div class="spinner"></div></td></tr>';
  const params={page:custPage};
  const s=(document.getElementById('cust-search')||{value:''}).value;
  const sf=(document.getElementById('cust-status')||{value:''}).value;
  const tf=(document.getElementById('cust-type')||{value:''}).value;
  if(s)params.search=s;
  if(sf)params.status=sf;
  if(tf)params.type=tf;

  const res=await API.customers.list(params);
  if(!res?.success){tbody.innerHTML='<tr><td colspan="8" style="text-align:center;color:var(--danger)">فشل التحميل</td></tr>';return;}
  const {items,total,page,last_page}=res.data;

  tbody.innerHTML=(items||[]).map((c,i)=>`
    <tr>
      <td>${((page-1)*20)+i+1}</td>
      <td><div style="display:flex;align-items:center;gap:8px"><div class="av" style="background:${av(c.first_name)}">${ini(c.first_name)}</div><span style="font-weight:600">${c.first_name} ${c.last_name||''}</span></div></td>
      <td>${c.phone}</td>
      <td style="color:var(--t3)">${c.email||'—'}</td>
      <td>${typeBadge(c.type)}</td>
      <td>${statusBadge(c.status)}</td>
      <td style="color:var(--t3)">${fDate(c.created_at)}</td>
      <td><div style="display:flex;gap:4px">
        <button class="btn btn-sm btn-outline btn-icon" onclick="viewCustomer(${c.id})" title="عرض"><i class="fas fa-eye"></i></button>
        <button class="btn btn-sm btn-danger btn-icon" onclick="deleteCustomer(${c.id},'${c.first_name}')" title="حذف"><i class="fas fa-trash"></i></button>
      </div></td>
    </tr>`).join('')||'<tr><td colspan="8"><div class="empty-state"><i class="fas fa-users"></i><h3>لا يوجد عملاء</h3></div></td></tr>';

  document.getElementById('cust-count').textContent=`إجمالي: ${total||0} عميل`;
  // pagination
  const pg=document.getElementById('cust-pagination');
  let html='';
  for(let i=1;i<=(last_page||1);i++)html+=`<button class="btn btn-sm ${i===custPage?'btn-primary':'btn-outline'}" onclick="custPage=${i};renderCustomers()">${i}</button>`;
  if(pg)pg.innerHTML=html;
}
function openAddCustomer(){
  ['c-fn','c-ln','c-ph','c-em','c-addr','c-notes'].forEach(id=>{const el=document.getElementById(id);if(el)el.value='';});
  document.getElementById('mc-title').textContent='إضافة عميل جديد';
  openModal('modal-customer');
}
async function saveCustomer(){
  const fn=document.getElementById('c-fn').value.trim();
  const ph=document.getElementById('c-ph').value.trim();
  if(!fn||!ph){toast('الاسم الأول والهاتف مطلوبان','warn');return;}
  const typeAr=document.getElementById('c-tp').value;
  const res=await API.customers.create({
    first_name:fn,last_name:document.getElementById('c-ln').value.trim(),
    phone:ph,email:document.getElementById('c-em').value,
    type:typeBack[typeAr]||'student',
    source:document.getElementById('c-src').value,
    address:document.getElementById('c-addr').value,
    notes:document.getElementById('c-notes').value,
  });
  if(res?.success){toast('تم إضافة العميل بنجاح ✓','ok');closeModal('modal-customer');custPage=1;renderCustomers();renderDashboard();}
  else toast(res?.message||'فشل الحفظ','danger');
}
async function viewCustomer(id){
  const res=await API.customers.get(id);
  if(!res?.success){toast('فشل التحميل','danger');return;}
  const c=res.data;
  document.getElementById('view-cust-body').innerHTML=`
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:18px">
      <div>
        <div style="text-align:center;padding:20px;background:var(--bg);border-radius:12px;margin-bottom:14px">
          <div style="width:68px;height:68px;border-radius:16px;background:${av(c.first_name)};color:#fff;font-size:26px;font-weight:900;display:flex;align-items:center;justify-content:center;margin:0 auto 9px">${ini(c.first_name)}</div>
          <h3 style="font-size:17px;font-weight:800">${c.first_name} ${c.last_name||''}</h3>
          ${statusBadge(c.status)}
        </div>
        ${[['fa-phone','الهاتف',c.phone],['fa-envelope','البريد',c.email||'—'],['fa-map-marker-alt','العنوان',c.address||'—'],['fa-tag','النوع',typeMap[c.type]||c.type],['fa-calendar','التسجيل',fDate(c.created_at)],['fa-user-tie','المسؤول',c.assigned_name||'—']].map(([ic,lb,vl])=>`
          <div style="display:flex;align-items:center;gap:9px;padding:8px 10px;background:#fff;border-radius:8px;border:1px solid var(--border);margin-bottom:6px">
            <i class="fas ${ic}" style="color:var(--p);width:15px;text-align:center"></i>
            <span style="font-size:12px;color:var(--t3);min-width:70px">${lb}</span>
            <span style="font-size:13px;font-weight:600">${vl}</span>
          </div>`).join('')}
      </div>
      <div>
        <h4 style="font-size:13.5px;font-weight:700;margin-bottom:10px">ملاحظات</h4>
        <div style="background:var(--bg);border-radius:10px;padding:13px;min-height:80px;font-size:13px;color:var(--t3)">${c.notes||'لا توجد ملاحظات'}</div>
      </div>
    </div>`;
  openModal('modal-view-customer');
}
async function deleteCustomer(id,name){
  if(!confirm(`حذف العميل "${name}"؟`))return;
  const res=await API.customers.delete(id);
  if(res?.success){toast('تم الحذف','danger');renderCustomers();}
  else toast(res?.message||'فشل الحذف','danger');
}

/* ══════════════════════
   DEALS
══════════════════════ */
async function renderDeals(){
  await renderDealsStats();
  if(dealsView==='kanban') await renderDealsKanban();
  else await renderDealsTable();
}
async function renderDealsStats(){
  const res=await API.deals.list();
  if(!res?.success)return;
  const all=res.data||[];
  const won=all.filter(d=>d.stage==='won');
  const totalVal=all.filter(d=>d.stage!=='lost').reduce((s,d)=>s+(+d.value||0),0);
  const wonVal=won.reduce((s,d)=>s+(+d.value||0),0);
  document.getElementById('deals-stats').innerHTML=`
    <div class="stat-card sc-blue" style="padding:15px"><div class="stat-icon"><i class="fas fa-handshake"></i></div><div class="stat-val">${all.length}</div><div class="stat-label">إجمالي الصفقات</div></div>
    <div class="stat-card sc-gold" style="padding:15px"><div class="stat-icon"><i class="fas fa-dollar-sign"></i></div><div class="stat-val">${fMoney(totalVal)}</div><div class="stat-label">إجمالي القيمة (ج)</div></div>
    <div class="stat-card sc-green" style="padding:15px"><div class="stat-icon"><i class="fas fa-trophy"></i></div><div class="stat-val">${won.length}</div><div class="stat-label">مكتملة</div><div class="stat-change up"><i class="fas fa-coins"></i> ${fMoney(wonVal)} ج</div></div>
    <div class="stat-card sc-orange" style="padding:15px"><div class="stat-icon"><i class="fas fa-fire"></i></div><div class="stat-val">${all.filter(d=>d.stage==='negotiation').length}</div><div class="stat-label">قيد التفاوض</div></div>`;
}
async function renderDealsKanban(){
  const res=await API.deals.list();
  if(!res?.success)return;
  const all=res.data||[];
  const stages=['new','negotiation','proposal','won','lost'];
  const stColors={new:'var(--p)',negotiation:'var(--warn)',proposal:'var(--info)',won:'var(--ok)',lost:'var(--danger)'};
  document.getElementById('deals-kanban').innerHTML=stages.map(stage=>{
    const sd=all.filter(d=>d.stage===stage);
    const label=stageMap[stage];
    return`<div class="deal-col">
      <div class="deal-col-head">
        <div class="deal-col-title"><span style="width:9px;height:9px;border-radius:50%;background:${stColors[stage]};display:inline-block"></span>${label}</div>
        <span class="deal-col-count">${sd.length}</span>
      </div>
      ${sd.map(d=>`
        <div class="deal-card">
          <h4>${d.title}</h4>
          <div class="deal-val">${fMoney(d.value)} ج</div>
          <div class="deal-customer"><i class="fas fa-user" style="font-size:10px;margin-left:4px"></i>${d.customer_name||'—'}</div>
          <div style="margin-top:8px">
            <div style="display:flex;justify-content:space-between;font-size:11px;margin-bottom:4px;color:var(--t3)"><span>الاحتمال</span><span style="font-weight:700;color:var(--p)">${d.probability||0}%</span></div>
            <div class="pbar"><div class="pfill" style="width:${d.probability||0}%;background:${(d.probability||0)>=70?'var(--ok)':(d.probability||0)>=40?'var(--warn)':'var(--danger)'}"></div></div>
          </div>
          <div class="deal-footer">
            <span style="font-size:11px;color:var(--t3)">${d.owner_name||'—'}</span>
            <div style="display:flex;gap:4px">
              <button class="btn btn-sm btn-danger btn-icon" onclick="deleteDeal(${d.id},'${d.title}')"><i class="fas fa-trash"></i></button>
            </div>
          </div>
        </div>`).join('')}
    </div>`;
  }).join('');
}
async function renderDealsTable(){
  const s=(document.getElementById('deal-search')||{value:''}).value;
  const sf=(document.getElementById('deal-stage')||{value:''}).value;
  const params={};if(s)params.search=s;if(sf)params.stage=stageBack[sf]||sf;
  const res=await API.deals.list(params);
  if(!res?.success)return;
  const all=res.data||[];
  document.getElementById('deals-tbl').innerHTML=all.map((d,i)=>`
    <tr><td>${i+1}</td><td style="font-weight:600">${d.title}</td><td>${d.customer_name||'—'}</td>
    <td style="font-weight:800;color:var(--p)">${fMoney(d.value)} ج</td>
    <td><span class="badge ${dealStageColor(d.stage)}">${stageMap[d.stage]||d.stage}</span></td>
    <td><div style="display:flex;align-items:center;gap:5px"><div class="pbar" style="width:60px"><div class="pfill" style="width:${d.probability||0}%"></div></div><span style="font-size:12px;font-weight:700">${d.probability||0}%</span></div></td>
    <td style="color:var(--t3)">${d.owner_name||'—'}</td>
    <td><button class="btn btn-sm btn-danger btn-icon" onclick="deleteDeal(${d.id},'${d.title}')"><i class="fas fa-trash"></i></button></td></tr>`)
    .join('')||'<tr><td colspan="8"><div class="empty-state"><i class="fas fa-handshake"></i><h3>لا توجد صفقات</h3></div></td></tr>';
}
function switchDealsView(v,btn){
  dealsView=v;
  document.querySelectorAll('#page-deals .tab-btn').forEach(b=>b.classList.remove('on'));btn.classList.add('on');
  document.getElementById('deals-kanban-view').style.display=v==='kanban'?'block':'none';
  document.getElementById('deals-table-view').style.display=v==='table'?'block':'none';
  renderDeals();
}
async function openAddDeal(){
  const cr=await API.customers.list({per_page:100});
  const opts=(cr?.data?.items||[]).map(c=>`<option value="${c.id}">${c.first_name} ${c.last_name||''}</option>`).join('');
  document.getElementById('d-customer').innerHTML='<option value="">-- اختر عميل --</option>'+opts;
  document.getElementById('md-title').textContent='إضافة صفقة جديدة';
  ['d-title','d-value','d-prob','d-notes'].forEach(id=>{const el=document.getElementById(id);if(el)el.value='';});
  openModal('modal-deal');
}
async function saveDeal(){
  const title=document.getElementById('d-title').value.trim();
  const custId=document.getElementById('d-customer').value;
  const value=+document.getElementById('d-value').value;
  if(!title||!custId){toast('يرجى ملء الحقول المطلوبة','warn');return;}
  const stageAr=document.getElementById('d-stage').value;
  const res=await API.deals.create({
    title,customer_id:custId,value,
    stage:stageBack[stageAr]||'new',
    probability:+document.getElementById('d-prob').value||0,
    close_date:document.getElementById('d-close').value||null,
    source:document.getElementById('d-source').value,
    notes:document.getElementById('d-notes').value,
  });
  if(res?.success){toast('تم إضافة الصفقة 💰','ok');closeModal('modal-deal');renderDeals();}
  else toast(res?.message||'فشل','danger');
}
async function deleteDeal(id,title){
  if(!confirm(`حذف صفقة "${title}"؟`))return;
  const res=await API.deals.delete(id);
  if(res?.success){toast('تم الحذف','danger');renderDeals();}
  else toast(res?.message||'فشل','danger');
}

/* ══════════════════════
   COMPLAINTS
══════════════════════ */
async function renderComplaints(){
  const params={};
  const s=(document.getElementById('comp-search')||{value:''}).value;
  const sf=(document.getElementById('comp-status')||{value:''}).value;
  const pf=(document.getElementById('comp-priority')||{value:''}).value;
  if(s)params.search=s;
  if(sf)params.status=compStatusBack[sf]||sf;
  if(pf)params.priority=prioBack[pf]||pf;

  const res=await API.complaints.list(params);
  if(!res?.success)return;
  const {items,stats}=res.data||{};

  // Stats
  const el=document.getElementById('comp-stats');
  if(el&&stats){
    el.innerHTML=`
      <div class="stat-card sc-orange" style="padding:15px"><div style="font-size:24px;font-weight:900;color:var(--warn)">${stats.open||0}</div><div style="font-size:12px;color:var(--t3)">مفتوحة</div></div>
      <div class="stat-card sc-blue" style="padding:15px"><div style="font-size:24px;font-weight:900;color:var(--p)">${stats.in_progress||0}</div><div style="font-size:12px;color:var(--t3)">قيد المعالجة</div></div>
      <div class="stat-card sc-green" style="padding:15px"><div style="font-size:24px;font-weight:900;color:var(--ok)">${stats.resolved||0}</div><div style="font-size:12px;color:var(--t3)">محلولة</div></div>
      <div class="stat-card" style="padding:15px"><div style="font-size:24px;font-weight:900;color:var(--t3)">${stats.closed||0}</div><div style="font-size:12px;color:var(--t3)">مغلقة</div></div>`;
  }

  document.getElementById('comp-tbl').innerHTML=(items||[]).map((c,i)=>`
    <tr><td>${i+1}</td>
    <td style="font-weight:600">${c.customer_name||'—'}</td>
    <td>${c.subject}</td>
    <td><span class="badge ${prioClass(c.priority)}">${prioMap[c.priority]||c.priority}</span></td>
    <td>${c.assigned_name||'—'}</td>
    <td>${compStatusBadge(c.status)}</td>
    <td style="color:var(--t3)">${fDate(c.created_at)}</td>
    <td><div style="display:flex;gap:4px">
      <button class="btn btn-sm btn-outline btn-icon" onclick="cycleComp(${c.id},'${c.status}')" title="تغيير الحالة"><i class="fas fa-sync-alt"></i></button>
      <button class="btn btn-sm btn-danger btn-icon" onclick="deleteComp(${c.id})"><i class="fas fa-trash"></i></button>
    </div></td></tr>`)
    .join('')||'<tr><td colspan="8"><div class="empty-state"><i class="fas fa-exclamation-circle"></i><h3>لا توجد شكاوي</h3></div></td></tr>';

  document.getElementById('nb-complaints').textContent=(items||[]).filter(c=>c.status==='open').length||'';
}
async function openAddComplaint(){
  const cr=await API.customers.list({per_page:100});
  const opts=(cr?.data?.items||[]).map(c=>`<option value="${c.id}">${c.first_name} ${c.last_name||''}</option>`).join('');
  document.getElementById('cp-cust').innerHTML='<option value="">-- اختر --</option>'+opts;
  ['cp-subj','cp-details'].forEach(id=>{const el=document.getElementById(id);if(el)el.value='';});
  openModal('modal-complaint');
}
async function saveComplaint(){
  const custId=document.getElementById('cp-cust').value;
  const subj=document.getElementById('cp-subj').value.trim();
  if(!custId||!subj){toast('يرجى ملء الحقول المطلوبة','warn');return;}
  const prioAr=document.getElementById('cp-prio').value;
  const res=await API.complaints.create({
    customer_id:custId,subject:subj,
    details:document.getElementById('cp-details').value,
    category:document.getElementById('cp-cat').value,
    priority:prioBack[prioAr]||'medium',
  });
  if(res?.success){toast('تم تسجيل الشكوى','ok');closeModal('modal-complaint');renderComplaints();}
  else toast(res?.message||'فشل','danger');
}
const compCycle={open:'in_progress',in_progress:'resolved',resolved:'closed',closed:'open'};
async function cycleComp(id,status){
  const next=compCycle[status]||'open';
  const res=await API.complaints.update(id,{status:next});
  if(res?.success){toast(`الحالة: ${compStatusMap[next]}`,'ok');renderComplaints();}
  else toast(res?.message||'فشل','danger');
}
async function deleteComp(id){
  if(!confirm('حذف الشكوى؟'))return;
  const res=await API.complaints.delete(id);
  if(res?.success){toast('تم الحذف','danger');renderComplaints();}
}

/* ══════════════════════
   TASKS
══════════════════════ */
async function renderTasks(filter='all'){
  const grid=document.getElementById('tasks-grid');if(!grid)return;
  grid.innerHTML='<div style="grid-column:1/-1;text-align:center"><div class="spinner"></div></div>';
  const params={};if(filter!=='all')params.status=filter;
  const res=await API.tasks.list(params);
  if(!res?.success){grid.innerHTML='<div style="grid-column:1/-1;color:var(--danger);text-align:center">فشل التحميل</div>';return;}
  const {items}=res.data||{};
  if(!(items||[]).length){grid.innerHTML='<div style="grid-column:1/-1"><div class="empty-state"><i class="fas fa-tasks"></i><h3>لا توجد مهام</h3></div></div>';return;}
  grid.innerHTML=(items||[]).map(t=>`
    <div class="card" style="padding:16px">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:9px">
        <span class="badge ${prioClass(t.priority)}">${prioMap[t.priority]||t.priority}</span>
        <span class="badge ${taskStatusClass(t.status)}">${taskStatusLabel(t.status)}</span>
      </div>
      <h4 style="font-size:13.5px;font-weight:700;margin-bottom:4px">${t.title}</h4>
      <p style="font-size:12px;color:var(--t3);margin-bottom:11px">${t.description||'—'}</p>
      <div class="pbar" style="margin-bottom:6px"><div class="pfill ${+t.progress===100?'g':+t.progress>50?'':'o'}" style="width:${t.progress||0}%"></div></div>
      <div style="display:flex;justify-content:space-between;font-size:11.5px;color:var(--t3);margin-bottom:11px">
        <span>${t.progress||0}% مكتمل</span>
        <span>${fDate(t.due_date)}</span>
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center;padding-top:10px;border-top:1px solid var(--border)">
        <div style="display:flex;align-items:center;gap:6px">
          <div class="av" style="background:${av(t.assigned_name||'')};width:28px;height:28px;font-size:11px">${ini(t.assigned_name||'')}</div>
          <span style="font-size:12px;color:var(--t2)">${t.assigned_name||'—'}</span>
        </div>
        ${t.status!=='done'
          ?`<button class="btn btn-primary btn-sm" onclick="doneTask(${t.id})">إنهاء</button>`
          :`<span style="font-size:12px;color:var(--ok);font-weight:700">✓ مكتملة</span>`}
      </div>
    </div>`).join('');
}
function filterTasks(f,btn){document.querySelectorAll('#page-tasks .tab-btn').forEach(b=>b.classList.remove('on'));btn.classList.add('on');renderTasks(f);}
function openAddTask(){openModal('modal-task');}
async function saveTask(){
  const title=document.getElementById('t-title').value.trim();
  if(!title){toast('عنوان المهمة مطلوب','warn');return;}
  const prioAr=document.getElementById('t-prio').value;
  const res=await API.tasks.create({
    title,description:document.getElementById('t-desc').value,
    priority:prioBack[prioAr]||'medium',
    category:document.getElementById('t-cat').value,
    due_date:document.getElementById('t-due').value||null,
  });
  if(res?.success){toast('تم إضافة المهمة','ok');closeModal('modal-task');renderTasks('all');document.querySelectorAll('#page-tasks .tab-btn')[0].classList.add('on');}
  else toast(res?.message||'فشل','danger');
}
async function doneTask(id){
  const res=await API.tasks.update(id,{status:'done',progress:100});
  if(res?.success){toast('مهمة مكتملة ✓','ok');renderTasks('all');}
}

/* ══════════════════════
   TEAM
══════════════════════ */
async function renderTeam(){
  const res=await API.tasks.list();
  if(!res?.success)return;
  const team=res.data?.team||[];
  document.getElementById('team-grid').innerHTML=team.map(m=>{
    const pct=m.total>0?Math.round((m.done/m.total)*100):0;
    const color=av(m.name||'');
    return`<div class="team-card">
      <div class="team-av" style="background:${color}">${ini(m.name)}</div>
      <div class="team-name">${m.name}</div>
      <div class="team-role">${roleLabels[m.role]||m.role}</div>
      <div style="margin-bottom:8px">
        <div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:4px"><span style="color:var(--t3)">الأداء</span><span style="font-weight:800;color:var(--p)">${pct}%</span></div>
        <div class="pbar"><div class="pfill ${pct>=80?'g':pct>=50?'':'r'}" style="width:${pct}%"></div></div>
      </div>
      <div class="team-stats">
        <div class="ts"><div class="v">${m.total||0}</div><div class="l">المهام</div></div>
        <div class="ts"><div class="v">${m.done||0}</div><div class="l">مكتملة</div></div>
        <div class="ts"><div class="v">${m.total-m.done||0}</div><div class="l">باقية</div></div>
        <div class="ts"><div class="v">${pct}%</div><div class="l">معدل</div></div>
      </div>
    </div>`;
  }).join('')||'<div class="empty-state"><i class="fas fa-user-tie"></i><h3>لا يوجد بيانات</h3></div>';
}

/* ══════════════════════
   USERS
══════════════════════ */
async function renderUsers(){
  const res=await API.users.list();
  if(!res?.success)return;
  document.getElementById('users-tbl').innerHTML=(res.data||[]).map((u,i)=>`
    <tr><td>${i+1}</td>
    <td><div style="display:flex;align-items:center;gap:8px"><div class="av" style="background:${av(u.name)}">${ini(u.name)}</div><span style="font-weight:600">${u.name}</span></div></td>
    <td style="color:var(--t3)">${u.email}</td>
    <td>${roleBadge(u.role)}</td>
    <td><span class="badge ${u.status==='active'?'b-green':'b-gray'}">${u.status==='active'?'نشط':'غير نشط'}</span></td>
    <td style="color:var(--t3);font-size:12px">${fDate(u.last_login)||'لم يسجل'}</td>
    <td><div style="display:flex;gap:4px">
      <button class="btn btn-sm btn-danger btn-icon" onclick="deleteUser(${u.id},'${u.name}')"><i class="fas fa-trash"></i></button>
    </div></td></tr>`)
    .join('')||'<tr><td colspan="7" style="text-align:center;color:var(--t3)">لا يوجد مستخدمون</td></tr>';
}
function showUsersTab(tab,btn){
  document.querySelectorAll('#page-users .tab-btn').forEach(b=>b.classList.remove('on'));btn.classList.add('on');
  document.getElementById('users-list-tab').style.display=tab==='list'?'block':'none';
  document.getElementById('users-perms-tab').style.display=tab==='perms'?'block':'none';
}
function openAddUser(){openModal('modal-user');}
async function saveUser(){
  const name=document.getElementById('u-name').value.trim();
  const email=document.getElementById('u-email').value.trim();
  const pass=document.getElementById('u-pass').value;
  if(!name||!email||!pass){toast('يرجى ملء الحقول المطلوبة','warn');return;}
  const res=await API.users.create({name,email,password:pass,phone:document.getElementById('u-phone').value,role:document.getElementById('u-role').value});
  if(res?.success){toast('تم إضافة المستخدم','ok');closeModal('modal-user');renderUsers();}
  else toast(res?.message||'فشل','danger');
}
async function deleteUser(id,name){
  if(!confirm(`حذف المستخدم "${name}"؟`))return;
  const res=await API.users.delete(id);
  if(res?.success){toast('تم الحذف','danger');renderUsers();}
  else toast(res?.message||'فشل','danger');
}

/* ══════════════════════
   NOTIFICATIONS
══════════════════════ */
function toggleNotifPanel(){document.getElementById('notif-panel').classList.toggle('show');renderNotifPanel();}
async function renderNotifPanel(){
  const res=await API.notifs.list({limit:5});
  if(!res?.success)return;
  const items=res.data?.items||[];
  document.getElementById('np-list').innerHTML=items.map(n=>`
    <div class="np-item ${n.is_read?'':'unread'}" onclick="markRead(${n.id},this)">
      <div class="np-icon ${n.color==='blue'?'npi-blue':n.color==='gold'?'npi-gold':n.color==='orange'?'npi-orange':n.color==='green'?'npi-green':'npi-red'}">
        <i class="${n.icon}"></i>
      </div>
      <div class="np-content"><h4>${n.title}</h4><p>${n.message}</p><span>${timeAgo(n.created_at)}</span></div>
    </div>`).join('')||'<div style="padding:20px;text-align:center;color:var(--t3)">لا توجد إشعارات</div>';
  updateNotifBadge();
}
async function renderNotifsPage(filter='all'){
  const cont=document.getElementById('notif-page-list');if(!cont)return;
  const params={limit:50};if(filter==='unread')params.unread=1;
  const res=await API.notifs.list(params);
  if(!res?.success)return;
  let items=res.data?.items||[];
  if(filter!=='all'&&filter!=='unread')items=items.filter(n=>n.type===filter);
  cont.innerHTML=items.map(n=>`
    <div class="np-item ${n.is_read?'':'unread'}" onclick="markRead(${n.id},this)" style="padding:15px 20px">
      <div class="np-icon ${n.color==='blue'?'npi-blue':n.color==='gold'?'npi-gold':n.color==='orange'?'npi-orange':n.color==='green'?'npi-green':'npi-red'}" style="width:42px;height:42px">
        <i class="${n.icon}"></i>
      </div>
      <div class="np-content" style="flex:1"><h4>${n.title}</h4><p>${n.message}</p><span>${timeAgo(n.created_at)}</span></div>
      ${!n.is_read?'<div style="width:8px;height:8px;border-radius:50%;background:var(--p);flex-shrink:0;margin-top:5px"></div>':''}
    </div>`).join('')||'<div class="empty-state"><i class="fas fa-bell-slash"></i><h3>لا توجد إشعارات</h3></div>';
}
function filterNotifs(f,btn){document.querySelectorAll('#page-notifications .tab-btn').forEach(b=>b.classList.remove('on'));btn.classList.add('on');renderNotifsPage(f);}
async function markRead(id,el){
  await API.notifs.read(id);
  el?.classList.remove('unread');
  updateNotifBadge();
}
async function markAllRead(){
  await API.notifs.readAll();
  toast('تم تعليم الكل كمقروء','ok');
  renderNotifsPage('all');
  updateNotifBadge();
}

/* ══════════════════════
   PERMISSIONS
══════════════════════ */

const defaultPerms = {
  admin:      { customers:1, deals:1, complaints:1, tasks:1, team:1, users:1, notifications:1, analytics:1, settings:1 },
  supervisor: { customers:1, deals:1, complaints:1, tasks:1, team:1, users:0, notifications:1, analytics:1, settings:0 },
  employee:   { customers:1, deals:0, complaints:1, tasks:1, team:0, users:0, notifications:1, analytics:0, settings:0 },
  support:    { customers:1, deals:0, complaints:1, tasks:0, team:0, users:0, notifications:1, analytics:0, settings:0 },
};

const pageLabels = {
  customers:'العملاء', deals:'الصفقات', complaints:'الشكاوي',
  tasks:'المهام', team:'أداء الفريق', users:'المستخدمون',
  notifications:'الإشعارات', analytics:'التحليلات', settings:'الإعدادات',
};

function getPerms(role) {
  const saved = localStorage.getItem('perms_' + role);
  return saved ? JSON.parse(saved) : { ...defaultPerms[role] };
}

function savePerms(role, perms) {
  localStorage.setItem('perms_' + role, JSON.stringify(perms));
}

function pageIcon(pg) {
  const icons = {
    customers:'fa-users', deals:'fa-handshake', complaints:'fa-exclamation-circle',
    tasks:'fa-tasks', team:'fa-user-tie', users:'fa-user-cog',
    notifications:'fa-bell', analytics:'fa-chart-bar', settings:'fa-cog',
  };
  return icons[pg] || 'fa-circle';
}

function renderPerms() {
  const role = (document.getElementById('perm-role-sel') || {value:'admin'}).value;
  const p    = getPerms(role);
  const pages = Object.keys(pageLabels);

  document.getElementById('perms-container').innerHTML = `
    <div style="overflow-x:auto">
      <table style="width:100%;border-collapse:collapse">
        <thead>
          <tr>
            <th style="text-align:right;padding:10px 14px;background:var(--bg);font-size:12px;font-weight:700;color:var(--t2);border-bottom:1px solid var(--border)">الصفحة</th>
            <th style="padding:10px;background:var(--bg);font-size:12px;font-weight:700;color:var(--t2);border-bottom:1px solid var(--border);text-align:center">الوصول</th>
          </tr>
        </thead>
        <tbody>
          ${pages.map(pg => `
            <tr style="${role==='admin' ? 'opacity:.6;pointer-events:none' : ''}">
              <td style="padding:12px 14px;border-bottom:1px solid var(--border);font-size:13px;font-weight:600">
                <i class="fas ${pageIcon(pg)}" style="color:var(--p);margin-left:8px;width:16px;text-align:center"></i>
                ${pageLabels[pg]}
              </td>
              <td style="padding:12px;border-bottom:1px solid var(--border);text-align:center">
                <button
                  class="toggle ${p[pg] ? 'on' : ''}"
                  id="perm-toggle-${pg}"
                  onclick="togglePerm('${role}','${pg}',this)"
                  ${role==='admin' ? 'disabled' : ''}
                ></button>
              </td>
            </tr>`).join('')}
        </tbody>
      </table>
      ${role === 'admin'
        ? `<div style="padding:12px;background:var(--p-xxl);border-radius:8px;font-size:12.5px;color:var(--p);margin-top:12px;display:flex;align-items:center;gap:8px">
             <i class="fas fa-info-circle"></i> المدير لديه صلاحية الوصول لكل الصفحات دائماً
           </div>`
        : `<div style="padding:12px;background:var(--ok-l);border-radius:8px;font-size:12.5px;color:var(--ok);margin-top:12px;display:flex;align-items:center;gap:8px">
             <i class="fas fa-check-circle"></i> التغييرات تُطبَّق فوراً على كل المستخدمين بهذا الدور
           </div>`
      }
    </div>`;
}

function togglePerm(role, page, btn) {
  const p  = getPerms(role);
  p[page]  = p[page] ? 0 : 1;
  btn.classList.toggle('on');
  savePerms(role, p);
  if (currentUser && currentUser.role === role) {
    applyPerms(currentUser.role);
  }
  toast(`تم ${p[page] ? 'تفعيل' : 'إلغاء'} صلاحية "${pageLabels[page]}"`, 'ok');
}

function applyPerms(role) {
  if (role === 'admin') return;
  const p = getPerms(role);
  document.querySelectorAll('.nav-item[data-page]').forEach(item => {
    const page = item.dataset.page;
    if (page === 'dashboard') return;
    item.style.display = p[page] ? '' : 'none';
  });
}

/* ══════════════════════
   ANALYTICS
══════════════════════ */
async function initAnalytics(){
  const res=await API.dashboard();
  if(!res?.success)return;
  const s=res.data?.stats||{};
  const el=document.getElementById('analytics-stats');
  if(el){
    el.innerHTML=`
      <div class="stat-card sc-blue"><div class="stat-icon"><i class="fas fa-users"></i></div><div class="stat-val">${s.customers_total||0}</div><div class="stat-label">إجمالي العملاء</div></div>
      <div class="stat-card sc-gold"><div class="stat-icon"><i class="fas fa-dollar-sign"></i></div><div class="stat-val">${fMoney(s.deals_won_value||0)}</div><div class="stat-label">إجمالي الإيرادات (ج)</div></div>
      <div class="stat-card sc-green"><div class="stat-icon"><i class="fas fa-percent"></i></div><div class="stat-val">${s.deals_total>0?Math.round(((s.deals_won||0)/s.deals_total)*100):0}%</div><div class="stat-label">معدل إغلاق الصفقات</div></div>
      <div class="stat-card sc-teal"><div class="stat-icon"><i class="fas fa-tasks"></i></div><div class="stat-val">${s.tasks_done||0}</div><div class="stat-label">مهام مكتملة</div></div>`;
  }
  if(analyticsInited)return;
  analyticsInited=true;
  const months=['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
  const custData=Array(12).fill(0);(res.data?.monthly_customers||[]).forEach(r=>{custData[(r.m||1)-1]=+r.cnt;});
  const dealsData=Array(12).fill(0);(res.data?.monthly_deals||[]).forEach(r=>{dealsData[(r.m||1)-1]=+r.cnt;});
  const opts={responsive:true,maintainAspectRatio:false,plugins:{legend:{rtl:true,labels:{font:{family:'Cairo',size:12}}}}};
  new Chart(document.getElementById('anChart1'),{type:'bar',data:{labels:months,datasets:[{label:'عملاء جدد',data:custData,backgroundColor:'rgba(21,101,192,.7)',borderRadius:7}]},options:{...opts,scales:{y:{beginAtZero:true,ticks:{font:{family:'Cairo'}}},x:{grid:{display:false},ticks:{font:{family:'Cairo'}}}}}});
  new Chart(document.getElementById('anChart2'),{type:'doughnut',data:{labels:['مفتوحة','قيد المعالجة','محلولة','مغلقة'],datasets:[{data:[s.complaints_open||0,0,0,0],backgroundColor:['#E65100','#1565C0','#2E7D32','#777'],borderWidth:0}]},options:{...opts}});
  new Chart(document.getElementById('anChart3'),{type:'line',data:{labels:months,datasets:[{label:'صفقات مكتملة',data:dealsData,borderColor:'#F57F17',backgroundColor:'rgba(245,127,23,.08)',tension:.4,fill:true}]},options:{...opts,scales:{y:{beginAtZero:true,ticks:{font:{family:'Cairo'}}},x:{grid:{display:false},ticks:{font:{family:'Cairo'}}}}}});
  new Chart(document.getElementById('anChart4'),{type:'doughnut',data:{labels:['مكتملة','جارية','معلقة'],datasets:[{data:[s.tasks_done||0,0,(s.tasks_total||0)-(s.tasks_done||0)],backgroundColor:['#2E7D32','#1565C0','#E65100'],borderWidth:0}]},options:{...opts}});
}

/* ══════════════════════
   SETTINGS
══════════════════════ */
function showSettPanel(panel,btn){
  document.querySelectorAll('.sett-nav-item').forEach(i=>i.classList.remove('on'));
  document.querySelectorAll('.sett-panel').forEach(p=>p.classList.remove('on'));
  btn.classList.add('on');
  document.getElementById('sp-'+panel).classList.add('on');
}
function setColor(el,color){
  document.querySelectorAll('.cswatch').forEach(s=>s.classList.remove('on'));
  el.classList.add('on');
  document.documentElement.style.setProperty('--p',color);
  toast('تم تغيير اللون ✓','ok');
}

/* ══════════════════════
   INIT
══════════════════════ */
document.addEventListener('DOMContentLoaded', async () => {
  // تحقق لو في session نشطة
  const res = await API.me();
  if(res?.success){
    currentUser = res.data;
    setUserUI(currentUser);
    const sc=document.getElementById('login-screen');
    sc.style.display='none';
    navigate('dashboard');
    setInterval(updateNotifBadge, 30000);
    updateNotifBadge();
  }
  // إغلاق notif panel بالضغط خارجه
  document.addEventListener('click',e=>{
    const p=document.getElementById('notif-panel');
    if(p&&p.classList.contains('show')&&!p.contains(e.target)&&!e.target.closest('.hdr-btn'))p.classList.remove('show');
  });
});
