// R.B Samba | Central de Prospecção
// Supabase Auth + banco de dados. A chave Publishable pode ficar no frontend;
// nunca coloque aqui uma chave Secret/service_role.
const SUPABASE_URL = "https://onkxxcjdttgzjhpwsiee.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_-wDPqbesdjqoef-SF52WnQ_lBg5fjNT";
const STORAGE_KEY = "rbsamba_prospeccao_leads_v1";
const stages = ["Encontrado","Contato identificado","Abordagem realizada","Em negociação","Proposta enviada","Show fechado","Sem interesse"];
const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
let leads = [];
let supabaseClient = null;
let currentUser = null;
let busy = false;
let activeLeadId = null;
let interactions = [];
let editingLeadId = null;
let partnerships = [];
let partnershipEvents = [];
let editingPartnershipId = null;

const esc = (v="") => String(v).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function toast(msg){const t=$("#toast"); if(!t)return; t.textContent=msg;t.classList.add("show");setTimeout(()=>t.classList.remove("show"),2400)}
function showAuth(show=true){$("#authGate").hidden=!show;$("#appShell").hidden=show}
function setAuthMessage(msg, isError=false){const el=$("#authMessage");el.textContent=msg;el.classList.toggle("error",isError)}
function toIsoOrNull(value){if(!value)return null;const date=new Date(value);return Number.isNaN(date.getTime())?null:date.toISOString();}
function toDateTimeLocal(value){if(!value)return "";const date=new Date(value);if(Number.isNaN(date.getTime()))return "";return new Date(date.getTime()-date.getTimezoneOffset()*60000).toISOString().slice(0,16);}
function formatDateTime(value){if(!value)return "Sem data definida";const date=new Date(value);return Number.isNaN(date.getTime())?"Data inválida":date.toLocaleString("pt-BR",{dateStyle:"short",timeStyle:"short"});}
function isOverdue(value){return !!value&&new Date(value).getTime()<Date.now();}
function parseDateOnly(value){if(!value)return null;const p=String(value).slice(0,10).split("-").map(Number);return p.length===3?new Date(p[0],p[1]-1,p[2]):null;}
function dateOnlyString(date){return date.getFullYear()+"-"+String(date.getMonth()+1).padStart(2,"0")+"-"+String(date.getDate()).padStart(2,"0");}
function formatDateOnly(value){const d=parseDateOnly(value);return d?d.toLocaleDateString("pt-BR"):"—";}
function formatMoney(value){return new Intl.NumberFormat("pt-BR",{style:"currency",currency:"BRL"}).format(Number(value)||0);}
function todayDateOnly(){return dateOnlyString(new Date());}
function monthlyDate(year,month,day){return new Date(year,month,Math.min(Number(day),new Date(year,month+1,0).getDate()));}
function leadForPartnership(partner){return leads.find(lead=>lead.id===partner.lead_id)||null;}
function mapFromDb(row){return {id:row.id,name:row.name,city:row.city,state:row.state||"SP",type:row.type||"Bar / Restaurante",potential:row.potential||"Médio",contact:row.contact_name||"",phone:row.phone||"",instagram:row.instagram||"",website:row.website||"",stage:row.stage,notes:row.notes||"",nextFollowUpAt:row.next_follow_up_at||"",createdAt:row.created_at};}
function mapToDb(x){return {name:x.name,city:x.city,state:x.state||"SP",type:x.type||"Bar / Restaurante",potential:x.potential||"Médio",contact_name:x.contact||null,phone:x.phone||null,instagram:x.instagram||null,website:x.website||null,stage:x.stage||"Encontrado",notes:x.notes||null,next_follow_up_at:toIsoOrNull(x.nextFollowUpAt)};}
async function loadLeads(){const {data,error}=await supabaseClient.from("leads").select("*").order("created_at",{ascending:true});if(error)throw error;leads=(data||[]).map(mapFromDb);render();}
async function saveLead(data){const {data:row,error}=await supabaseClient.from("leads").insert({...mapToDb(data),user_id:currentUser.id}).select().single();if(error)throw error;leads.push(mapFromDb(row));render();}
async function updateLeadRecord(id,data){
const payload={...mapToDb(data),updated_at:new Date().toISOString()};
const {data:row,error}=await supabaseClient.from("leads").update(payload).eq("id",id).eq("user_id",currentUser.id).select().single();
if(error)throw error;
if(!row)throw new Error("O contratante não foi encontrado ou você não tem permissão para editá-lo.");
const index=leads.findIndex(item=>item.id===id);
if(index>=0)leads[index]=mapFromDb(row);
render();
}
function setLeadFormMode(editing){
$("#prospectingHeading").textContent=editing?"Editar contratante":"Novo contratante";
$("#prospectingDescription").textContent=editing?"Atualize os dados do estabelecimento e salve as alterações.":"Registre uma oportunidade encontrada para o R.B Samba.";
$("#pageTitle").textContent=editing?"Editar contratante":"Nova prospecção";
$("#leadSubmitBtn").textContent=editing?"Salvar alterações":"Salvar contratante";
$("#leadResetBtn").hidden=editing;
$("#leadCancelEditBtn").hidden=!editing;
}
function startNewLead(){
editingLeadId=null;
$("#leadForm").reset();
setLeadFormMode(false);
navigate("prospecting");
}
function beginEditLead(id){
const lead=leads.find(item=>item.id===id);
if(!lead){toast("Contratante não encontrado.");return;}
editingLeadId=id;
const form=$("#leadForm");
const values={
name:lead.name,city:lead.city,state:lead.state||"SP",type:lead.type||"Bar / Restaurante",
potential:lead.potential||"Médio",contact:lead.contact||"",phone:lead.phone||"",
instagram:lead.instagram||"",website:lead.website||"",stage:lead.stage||"Encontrado",
nextFollowUpAt:toDateTimeLocal(lead.nextFollowUpAt),notes:lead.notes||""
};
Object.entries(values).forEach(([name,value])=>{const field=form.elements.namedItem(name);if(field)field.value=value;});
navigate("prospecting");
setLeadFormMode(true);
}
function cancelLeadEdit(){
editingLeadId=null;
$("#leadForm").reset();
setLeadFormMode(false);
navigate("leads");
toast("Edição cancelada.");
}
async function updateLead(id,patch){const {error}=await supabaseClient.from("leads").update(patch).eq("id",id);if(error)throw error;const item=leads.find(x=>x.id===id);if(item)Object.assign(item,patch);render();}
async function deleteLead(id){const {error}=await supabaseClient.from("leads").delete().eq("id",id);if(error)throw error;leads=leads.filter(x=>x.id!==id);render();}
function navigate(view){$$(".view").forEach(x=>x.classList.remove("active"));$("#"+view+"View").classList.add("active");$$(".nav-item").forEach(x=>x.classList.toggle("active",x.dataset.view===view));$("#pageTitle").textContent=({dashboard:"Visão geral",leads:"Contratantes",pipeline:"Negociações",partnerships:"Parcerias recorrentes",prospecting:"Novo contratante"})[view];if(view==="leads")renderLeads();if(view==="pipeline")renderPipeline();if(view==="partnerships")renderPartnerships();window.scrollTo(0,0)}
function render(){
const count=s=>leads.filter(x=>x.stage===s).length;
$("#statLeads").textContent=leads.length;
$("#statNegotiation").textContent=count("Em negociação");
$("#statProposal").textContent=count("Proposta enviada");
$("#statWon").textContent=count("Show fechado");
$("#navLeadCount").textContent=leads.length;
$("#funnel").innerHTML=stages.slice(0,6).map(s=>`<div class="funnel-row"><span>${esc(s)}</span><div class="funnel-track"><div class="funnel-fill" style="width:${leads.length?Math.max(0,count(s)/leads.length*100):0}%"></div></div><b>${count(s)}</b></div>`).join("");
const recent=[...leads].reverse().slice(0,5);
$("#recentTable").innerHTML=recent.length?recent.map(rowHtml).join(""):'<tr><td colspan="5" class="empty-cell">Ainda não há contratantes cadastrados.</td></tr>';
const follow=[...leads].filter(x=>x.nextFollowUpAt).sort((a,b)=>new Date(a.nextFollowUpAt)-new Date(b.nextFollowUpAt)).slice(0,5);
$("#followups").className=follow.length?"followups":"followups empty-state";
$("#followups").innerHTML=follow.length?follow.map(x=>`<div class="follow-item ${isOverdue(x.nextFollowUpAt)?"overdue":""}"><div><strong>${esc(x.name)}</strong><small>${isOverdue(x.nextFollowUpAt)?"Atrasado":"Retorno"} · ${esc(formatDateTime(x.nextFollowUpAt))}</small></div><button class="text-button" data-followup-history="${x.id}">Abrir histórico</button></div>`).join(""):"Nenhum retorno agendado. Defina uma data ao cadastrar ou no histórico do contratante.";
$$("[data-followup-history]").forEach(button=>button.addEventListener("click",()=>openHistory(button.dataset.followupHistory)));
}
function rowHtml(x){return `<tr><td><strong>${esc(x.name)}</strong></td><td>${esc(x.city)}${x.state?", "+esc(x.state):""}</td><td>${esc(x.type)}</td><td><span class="pill">${esc(x.stage)}</span></td><td>${esc(x.phone||x.instagram||"—")}</td></tr>`}
function renderLeads(){
const q=($("#leadSearch").value||"").toLowerCase(),stage=$("#stageFilter").value;
const rows=leads.filter(x=>(!stage||x.stage===stage)&&[x.name,x.city,x.contact,x.instagram].join(" ").toLowerCase().includes(q));
$("#leadsTable").innerHTML=rows.length?rows.map(x=>`<tr><td><strong>${esc(x.name)}</strong></td><td>${esc(x.city)}, ${esc(x.state||"")}</td><td>${esc(x.type)}</td><td><select aria-label="Etapa de ${esc(x.name)}" data-stage-id="${x.id}">${stages.map(s=>`<option ${s===x.stage?"selected":""}>${esc(s)}</option>`).join("")}</select></td><td>${x.phone?`<a href="https://wa.me/${x.phone.replace(/\\D/g,"")}" target="_blank" rel="noopener">${esc(x.phone)}</a>`:"—"} ${x.instagram?`<a href="https://instagram.com/${esc(x.instagram.replace("@",""))}" target="_blank" rel="noopener">${esc(x.instagram)}</a>`:""}</td><td><button class="text-button" data-history="${x.id}">Histórico</button></td><td><div class="lead-row-actions"><button class="text-button" data-edit="${x.id}">Editar</button><button class="text-button danger-text" data-delete="${x.id}">Excluir</button></div></td></tr>`).join(""):'<tr><td colspan="7" class="empty-cell">Nenhum resultado encontrado.</td></tr>';
$$("[data-stage-id]").forEach(el=>el.addEventListener("change",async()=>{try{await updateLead(el.dataset.stageId,{stage:el.value});toast("Etapa atualizada.");}catch(e){toast("Não foi possível atualizar: "+e.message);renderLeads();}}));
$$("[data-edit]").forEach(el=>el.addEventListener("click",()=>beginEditLead(el.dataset.edit)));
$$("[data-delete]").forEach(el=>el.addEventListener("click",async()=>{if(confirm("Excluir este contratante?")){try{await deleteLead(el.dataset.delete);renderLeads();toast("Contratante excluído.");}catch(e){toast("Erro ao excluir: "+e.message);}}}));
$$("[data-history]").forEach(el=>el.addEventListener("click",()=>openHistory(el.dataset.history)));
}

async function ensureUpcomingPartnershipEvents(){
 const today=parseDateOnly(todayDateOnly()),pending=[];
 for(const partner of partnerships){
  if(partner.status!=="Ativa")continue;
  const start=parseDateOnly(partner.start_date);
  if(!start)continue;
  for(let offset=0;offset<=6;offset++){
   const month=new Date(today.getFullYear(),today.getMonth()+offset,1);
   const date=monthlyDate(month.getFullYear(),month.getMonth(),partner.day_of_month);
   if(date<start||date<today)continue;
   pending.push({user_id:currentUser.id,partnership_id:partner.id,show_date:dateOnlyString(date),show_time:partner.show_time||null,show_value:Number(partner.monthly_value)||0,status:"Agendado"});
  }
 }
 if(!pending.length)return;
 const {error}=await supabaseClient.from("partnership_events").upsert(pending,{onConflict:"partnership_id,show_date",ignoreDuplicates:true});
 if(error)throw error;
}
async function loadPartnershipData(){
 const {data,error}=await supabaseClient.from("partnerships").select("*").eq("user_id",currentUser.id).order("start_date",{ascending:false});
 if(error)throw error;
 partnerships=data||[];
 await ensureUpcomingPartnershipEvents();
 const {data:eventData,error:eventError}=await supabaseClient.from("partnership_events").select("*").eq("user_id",currentUser.id).order("show_date",{ascending:true});
 if(eventError)throw eventError;
 partnershipEvents=eventData||[];
 renderPartnerships();
}
function renderDashboardShows(){
 const target=$("#dashboardShows");if(!target)return;
 const today=todayDateOnly();
 const next=partnershipEvents.filter(e=>e.status==="Agendado"&&e.show_date>=today).sort((a,b)=>a.show_date.localeCompare(b.show_date)).slice(0,5);
 if(!next.length){target.innerHTML="<div class='empty-state'>Nenhuma apresentação recorrente agendada.</div>";return;}
 target.innerHTML=next.map(event=>{
  const partner=partnerships.find(item=>item.id===event.partnership_id);
  const lead=partner?leadForPartnership(partner):null;
  return "<div class='dashboard-show-item'><div><strong>"+esc(lead?lead.name:"Contratante")+"</strong><small>"+esc(formatDateOnly(event.show_date))+(event.show_time?" · "+esc(event.show_time.slice(0,5)):"")+" · "+esc(lead?lead.city:"")+"</small></div><b>"+esc(formatMoney(event.show_value))+"</b></div>";
 }).join("");
}
function renderPartnerships(){
 const list=$("#partnershipList");if(!list)return;
 const active=partnerships.filter(p=>p.status==="Ativa"),today=todayDateOnly();
 const total=active.reduce((sum,p)=>sum+(Number(p.monthly_value)||0),0);
 const nextEvent=partnershipEvents.filter(e=>e.status==="Agendado"&&e.show_date>=today).sort((a,b)=>a.show_date.localeCompare(b.show_date))[0];
 $("#partnershipActiveCount").textContent=active.length;
 $("#partnershipMonthlyValue").textContent=formatMoney(total);
 $("#partnershipNextDate").textContent=nextEvent?formatDateOnly(nextEvent.show_date):"—";
 if(!partnerships.length){
  list.innerHTML="<div class='panel empty-state partnership-empty'>Nenhuma parceria cadastrada. Cadastre um contratante primeiro.<br><button type='button' class='primary' data-empty-create>Ver contratantes</button></div>";
  const emptyButton=$("[data-empty-create]");
  if(emptyButton)emptyButton.addEventListener("click",()=>navigate("leads"));
  renderDashboardShows();return;
 }
 const rank={Ativa:0,Pausada:1,Encerrada:2};
 const ordered=[...partnerships].sort((a,b)=>(rank[a.status]??9)-(rank[b.status]??9)||String(a.start_date).localeCompare(String(b.start_date)));
 list.innerHTML=ordered.map(partner=>{
  const lead=leadForPartnership(partner);
  const items=partnershipEvents.filter(e=>e.partnership_id===partner.id);
  const upcoming=items.filter(e=>e.status==="Agendado"&&e.show_date>=today).sort((a,b)=>a.show_date.localeCompare(b.show_date)).slice(0,3);
  const history=items.filter(e=>e.status!=="Agendado"||e.show_date<today).sort((a,b)=>b.show_date.localeCompare(a.show_date)).slice(0,2);
  const rows=events=>events.map(event=>{
   let line="<div class='partnership-event-row'><div><strong>"+esc(formatDateOnly(event.show_date))+(event.show_time?" · "+esc(event.show_time.slice(0,5)):"")+"</strong><small>"+esc(formatMoney(event.show_value))+"</small></div><span class='event-status "+(event.status==="Realizado"?"done":event.status==="Cancelado"?"cancelled":"")+"'>"+esc(event.status)+"</span>";
   if(event.status==="Agendado")line+="<div class='event-actions'><button class='text-button' data-event-status='Realizado' data-event-id='"+event.id+"'>Realizada</button><button class='text-button danger-text' data-event-status='Cancelado' data-event-id='"+event.id+"'>Cancelar</button></div>";
   return line+"</div>";
  }).join("");
  const location=[lead?lead.city:"",lead?lead.state:""].filter(Boolean).join(" / ");
  return "<article class='panel partnership-card'><div class='partnership-card-header'><div><span class='partnership-status "+partner.status.toLowerCase()+"'>"+esc(partner.status)+"</span><h3>"+esc(lead?lead.name:"Contratante removido")+"</h3><p>"+esc(location)+"</p></div><div class='partnership-value'><strong>"+esc(formatMoney(partner.monthly_value))+"</strong><small>por mês</small></div></div>"+
   "<div class='partnership-facts'><span>Todo dia <b>"+partner.day_of_month+"</b> de cada mês</span><span>Horário <b>"+(partner.show_time?esc(partner.show_time.slice(0,5)):"A combinar")+"</b></span><span>Início <b>"+esc(formatDateOnly(partner.start_date))+"</b></span></div>"+
   (partner.notes?"<p class='partnership-notes'>"+esc(partner.notes)+"</p>":"")+
   "<div class='partnership-toolbar'><button type='button' class='text-button' data-edit-partnership='"+partner.id+"'>Editar parceria</button><label class='partnership-state-control'>Situação <select data-partnership-status='"+partner.id+"'><option "+(partner.status==="Ativa"?"selected":"")+">Ativa</option><option "+(partner.status==="Pausada"?"selected":"")+">Pausada</option><option "+(partner.status==="Encerrada"?"selected":"")+">Encerrada</option></select></label></div>"+
   "<div class='partnership-agenda'><h4>Próximas apresentações</h4>"+(upcoming.length?rows(upcoming):"<p class='empty-state'>Nenhuma apresentação futura agendada.</p>")+"</div>"+
   (history.length?"<div class='partnership-agenda partnership-history'><h4>Histórico recente</h4>"+rows(history)+"</div>":"")+"</article>";
 }).join("");
 $$("[data-edit-partnership]").forEach(button=>button.addEventListener("click",()=>openPartnershipForm(button.dataset.editPartnership)));
 $$("[data-partnership-status]").forEach(select=>select.addEventListener("change",async()=>{
  try{await updatePartnershipStatus(select.dataset.partnershipStatus,select.value);}
  catch(error){toast("Não foi possível alterar a parceria: "+error.message);renderPartnerships();}
 }));
 $$("[data-event-status]").forEach(button=>button.addEventListener("click",async()=>{
  try{await updatePartnershipEventStatus(button.dataset.eventId,button.dataset.eventStatus);}
  catch(error){toast("Não foi possível atualizar a apresentação: "+error.message);}
 }));
 renderDashboardShows();
}
function populatePartnershipLeadOptions(selectedId=""){
 const select=$("#partnershipLeadSelect");
 const occupied=new Set(partnerships.filter(p=>p.id!==editingPartnershipId&&p.status!=="Encerrada").map(p=>p.lead_id));
 const available=leads.filter(lead=>!occupied.has(lead.id)||lead.id===selectedId);
 select.innerHTML="<option value=''>Selecione o contratante</option>"+available.map(lead=>"<option value='"+lead.id+"'>"+esc(lead.name)+" — "+esc(lead.city)+"</option>").join("");
 if(selectedId)select.value=selectedId;
 if(!available.length)select.innerHTML="<option value=''>Nenhum contratante disponível</option>";
}
function openPartnershipForm(id=null){
 editingPartnershipId=id;
 const form=$("#partnershipForm");form.reset();
 const existing=id?partnerships.find(p=>p.id===id):null;
 populatePartnershipLeadOptions(existing?existing.lead_id:"");
 $("#partnershipModalTitle").textContent=existing?"Editar parceria":"Nova parceria recorrente";
 $("#partnershipSubmitBtn").textContent=existing?"Salvar alterações":"Salvar parceria";
 if(existing){
  form.elements.namedItem("startDate").value=existing.start_date;
  form.elements.namedItem("dayOfMonth").value=existing.day_of_month;
  form.elements.namedItem("showTime").value=existing.show_time?existing.show_time.slice(0,5):"";
  form.elements.namedItem("monthlyValue").value=existing.monthly_value;
  form.elements.namedItem("notes").value=existing.notes||"";
 }else{
  const now=new Date();form.elements.namedItem("startDate").value=dateOnlyString(now);form.elements.namedItem("dayOfMonth").value=now.getDate();
 }
 $("#partnershipModal").hidden=false;
}
function closePartnershipForm(){
 $("#partnershipModal").hidden=true;editingPartnershipId=null;$("#partnershipForm").reset();
}
async function savePartnership(event){
 event.preventDefault();if(!currentUser)return;
 const form=event.currentTarget,data=Object.fromEntries(new FormData(form).entries());
 const payload={lead_id:data.leadId,start_date:data.startDate,day_of_month:Number(data.dayOfMonth),show_time:data.showTime||null,monthly_value:Number(data.monthlyValue)||0,notes:data.notes.trim()||null,updated_at:new Date().toISOString()};
 const submit=$("#partnershipSubmitBtn");submit.disabled=true;const editingId=editingPartnershipId;
 try{
  if(editingId){
   const {error}=await supabaseClient.from("partnerships").update(payload).eq("id",editingId).eq("user_id",currentUser.id);if(error)throw error;
   const {error:deleteError}=await supabaseClient.from("partnership_events").delete().eq("partnership_id",editingId).eq("user_id",currentUser.id).eq("status","Agendado").gte("show_date",todayDateOnly());if(deleteError)throw deleteError;
  }else{
   const {error}=await supabaseClient.from("partnerships").insert({...payload,user_id:currentUser.id,status:"Ativa"});if(error)throw error;
  }
  closePartnershipForm();await loadPartnershipData();toast(editingId?"Parceria atualizada.":"Parceria mensal cadastrada.");
 }catch(error){
  const duplicate=/duplicate key|unique constraint/i.test(error.message||"");
  toast(duplicate?"Este contratante já possui uma parceria ativa ou pausada.":"Não foi possível salvar a parceria: "+error.message);
 }finally{submit.disabled=false;}
}
async function updatePartnershipStatus(id,status){
 const {error}=await supabaseClient.from("partnerships").update({status,updated_at:new Date().toISOString()}).eq("id",id).eq("user_id",currentUser.id);if(error)throw error;
 await loadPartnershipData();toast("Situação da parceria atualizada.");
}
async function updatePartnershipEventStatus(id,status){
 const {error}=await supabaseClient.from("partnership_events").update({status,updated_at:new Date().toISOString()}).eq("id",id).eq("user_id",currentUser.id);if(error)throw error;
 const item=partnershipEvents.find(e=>e.id===id);if(item)item.status=status;
 renderPartnerships();toast(status==="Realizado"?"Apresentação marcada como realizada.":"Apresentação cancelada.");
}

function renderPipeline(){const visible=stages.slice(0,6);$("#pipelineBoard").innerHTML=visible.map(s=>`<div class="pipeline-column"><h3>${s} <span>(${leads.filter(x=>x.stage===s).length})</span></h3>${leads.filter(x=>x.stage===s).map(x=>`<div class="pipeline-card"><strong>${esc(x.name)}</strong><small>${esc(x.city)} · ${esc(x.type)}</small>${x.contact?`<small>Contato: ${esc(x.contact)}</small>`:""}</div>`).join("")||'<div class="empty-state">Sem oportunidades</div>'}</div>`).join("")}
async function loadInteractions(leadId){
const {data,error}=await supabaseClient.from("interactions").select("*").eq("lead_id",leadId).order("created_at",{ascending:false});
if(error)throw error;
interactions=data||[];
renderInteractions();
}
function renderInteractions(){
const list=$("#interactionList");
if(!interactions.length){list.innerHTML='<div class="empty-state">Nenhuma interação registrada. Adicione a primeira conversa abaixo.</div>';return;}
list.innerHTML=interactions.map(item=>`<article class="interaction-item"><div class="interaction-meta"><strong>${esc(item.channel)} · ${esc(item.direction)}</strong><time>${esc(formatDateTime(item.created_at))}</time></div>${item.message?`<p>${esc(item.message)}</p>`:""}${item.outcome?`<small>Resultado: ${esc(item.outcome)}</small>`:""}</article>`).join("");
}
async function openHistory(leadId){
const lead=leads.find(item=>item.id===leadId);if(!lead)return;
activeLeadId=leadId;interactions=[];
$("#interactionLeadName").textContent=lead.name;
$("#interactionLeadSummary").textContent=[lead.city,lead.state,lead.contact].filter(Boolean).join(" · ");
$("#followUpInput").value=toDateTimeLocal(lead.nextFollowUpAt);
$("#interactionForm").reset();
$("#interactionModal").hidden=false;
$("#interactionList").innerHTML='<div class="empty-state">Carregando histórico…</div>';
try{await loadInteractions(leadId);}catch(error){$("#interactionList").innerHTML=`<div class="inline-error">Não foi possível carregar o histórico: ${esc(error.message)}</div>`;}
}
function closeHistory(){ $("#interactionModal").hidden=true;activeLeadId=null;interactions=[]; }
async function saveFollowUp(){
if(!activeLeadId)return;
const value=toIsoOrNull($("#followUpInput").value);
const {error}=await supabaseClient.from("leads").update({next_follow_up_at:value}).eq("id",activeLeadId);
if(error)throw error;
const lead=leads.find(item=>item.id===activeLeadId);if(lead)lead.nextFollowUpAt=value||"";
render();toast(value?"Próximo retorno atualizado.":"Retorno removido.");
}
async function submitInteraction(event){
event.preventDefault();if(!activeLeadId||!currentUser)return;
const form=event.currentTarget;const data=Object.fromEntries(new FormData(form).entries());
if(!data.message.trim()&&!data.outcome.trim()){toast("Informe a mensagem ou o resultado da interação.");return;}
const {error}=await supabaseClient.from("interactions").insert({
lead_id:activeLeadId,user_id:currentUser.id,channel:data.channel,direction:data.direction,
message:data.message.trim()||null,outcome:data.outcome.trim()||null
});
if(error){toast("Não foi possível registrar: "+error.message);return;}
form.reset();await loadInteractions(activeLeadId);toast("Interação registrada no histórico.");
}
async function handleAuth(e){e.preventDefault();if(busy)return;busy=true;const btn=$("#authSubmit");btn.disabled=true;const email=$("#authEmail").value.trim(),password=$("#authPassword").value;const mode=$('input[name="authMode"]:checked').value;setAuthMessage("Conectando ao Supabase…");
try{if(mode==="signup"){const {data,error}=await supabaseClient.auth.signUp({email,password});if(error)throw error;if(data.session){currentUser=data.user;await afterLogin();}else{setAuthMessage("Cadastro iniciado. Confira seu e-mail para confirmar a conta e depois entre.");}}else{const {data,error}=await supabaseClient.auth.signInWithPassword({email,password});if(error)throw error;currentUser=data.user;await afterLogin();}}
catch(err){setAuthMessage(err.message||"Não foi possível autenticar.",true);}finally{busy=false;btn.disabled=false;}}
async function afterLogin(){
 try{await loadLeads();}
 catch(e){showAuth(true);setAuthMessage("Login realizado, mas não foi possível carregar os contratantes: "+e.message,true);return;}
 $("#userEmail").textContent=currentUser.email||"Conta conectada";
 showAuth(false);
 setAuthMessage("");
 try{await loadPartnershipData();}
 catch(e){
  console.error("Falha ao carregar as parcerias recorrentes:",e);
  const list=$("#partnershipList");
  if(list)list.innerHTML="<div class='panel inline-error'>Não foi possível carregar as parcerias agora. A carteira de contratantes e o histórico continuam disponíveis. ("+esc(e.message)+")</div>";
  toast("O painel principal abriu, mas a agenda de parcerias não carregou.");
 }
}
async function init(){if(!SUPABASE_PUBLISHABLE_KEY||SUPABASE_PUBLISHABLE_KEY.startsWith("COLE_AQUI")){showAuth(true);setAuthMessage("Falta configurar a Publishable key no arquivo app.js.");return;}
supabaseClient=window.supabase.createClient(SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY);
$("#authForm").addEventListener("submit",handleAuth);
$("#newPartnershipBtn").addEventListener("click",()=>{if(!leads.length){toast("Cadastre um contratante antes de criar uma parceria.");navigate("prospecting");return;}openPartnershipForm();});
$("#partnershipForm").addEventListener("submit",savePartnership);
$("#closePartnershipModal").addEventListener("click",closePartnershipForm);
$("#partnershipModal").addEventListener("click",event=>{if(event.target.dataset.closePartnership==="true")closePartnershipForm();});
document.addEventListener("keydown",event=>{if(event.key==="Escape"&&!$("#partnershipModal").hidden)closePartnershipForm();});
$("#leadForm").addEventListener("submit",async e=>{
e.preventDefault();
const form=e.currentTarget;
const data=Object.fromEntries(new FormData(form).entries());
const duplicate=leads.some(x=>x.id!==editingLeadId&&x.name.trim().toLowerCase()===data.name.trim().toLowerCase()&&x.city.trim().toLowerCase()===data.city.trim().toLowerCase());
if(duplicate){toast("Esse estabelecimento já está cadastrado nesta cidade.");return;}
const submit=$("#leadSubmitBtn");submit.disabled=true;
try{
if(editingLeadId){
await updateLeadRecord(editingLeadId,data);
editingLeadId=null;form.reset();setLeadFormMode(false);
toast("Contratante atualizado no banco de dados.");
}else{
await saveLead(data);
form.reset();toast("Contratante salvo no banco de dados.");
}
navigate("leads");
}catch(err){toast("Erro ao salvar: "+err.message);}
finally{submit.disabled=false;}
});
$("#leadResetBtn").addEventListener("click",()=>{editingLeadId=null;setLeadFormMode(false);});
$("#leadCancelEditBtn").addEventListener("click",cancelLeadEdit);
$("#leadSearch").addEventListener("input",renderLeads);$("#stageFilter").addEventListener("change",renderLeads);
$("#interactionForm").addEventListener("submit",submitInteraction);
$("#saveFollowUpBtn").addEventListener("click",async()=>{try{await saveFollowUp();}catch(error){toast("Não foi possível salvar o retorno: "+error.message);}});
$("#closeInteractionModal").addEventListener("click",closeHistory);
$("#interactionModal").addEventListener("click",event=>{if(event.target.dataset.close==="true")closeHistory();});
document.addEventListener("keydown",event=>{if(event.key==="Escape"&&!$("#interactionModal").hidden)closeHistory();});
$$("[data-view]").forEach(b=>b.addEventListener("click",()=>{if(b.dataset.view==="prospecting"){startNewLead();}else{navigate(b.dataset.view);}}));$$("[data-go]").forEach(b=>b.addEventListener("click",()=>{if(b.dataset.go==="prospecting"){startNewLead();}else{navigate(b.dataset.go);}}));
$("#signOutBtn").addEventListener("click",async()=>{await supabaseClient.auth.signOut();currentUser=null;leads=[];partnerships=[];partnershipEvents=[];showAuth(true);});
const {data:{session}}=await supabaseClient.auth.getSession();if(session){currentUser=session.user;await afterLogin();}else showAuth(true);
supabaseClient.auth.onAuthStateChange(async(_event,session)=>{if(session&&!currentUser){currentUser=session.user;await afterLogin();}else if(!session){currentUser=null;leads=[];showAuth(true);}});
}
init().catch(error=>{
  console.error("Falha ao iniciar a Central de Prospecção:", error);
  const gate=$("#authGate");
  const shell=$("#appShell");
  if(gate && shell){
    gate.hidden=false;
    shell.hidden=true;
    const message=$("#authMessage");
    if(message){
      message.textContent="Não foi possível iniciar o sistema. Atualize a página; se o problema continuar, avise o suporte. ("+(error?.message||"erro de inicialização")+")";
      message.classList.add("error");
    }
  }else{
    document.body.textContent="Não foi possível iniciar a Central de Prospecção. Atualize a página.";
  }
});
