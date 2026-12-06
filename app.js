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

const esc = (v="") => String(v).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function toast(msg){const t=$("#toast"); if(!t)return; t.textContent=msg;t.classList.add("show");setTimeout(()=>t.classList.remove("show"),2400)}
function showAuth(show=true){$("#authGate").hidden=!show;$("#appShell").hidden=show}
function setAuthMessage(msg, isError=false){const el=$("#authMessage");el.textContent=msg;el.classList.toggle("error",isError)}
function toIsoOrNull(value){if(!value)return null;const date=new Date(value);return Number.isNaN(date.getTime())?null:date.toISOString();}
function toDateTimeLocal(value){if(!value)return "";const date=new Date(value);if(Number.isNaN(date.getTime()))return "";return new Date(date.getTime()-date.getTimezoneOffset()*60000).toISOString().slice(0,16);}
function formatDateTime(value){if(!value)return "Sem data definida";const date=new Date(value);return Number.isNaN(date.getTime())?"Data inválida":date.toLocaleString("pt-BR",{dateStyle:"short",timeStyle:"short"});}
function isOverdue(value){return !!value&&new Date(value).getTime()<Date.now();}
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
function navigate(view){$$(".view").forEach(x=>x.classList.remove("active"));$("#"+view+"View").classList.add("active");$$(".nav-item").forEach(x=>x.classList.toggle("active",x.dataset.view===view));$("#pageTitle").textContent=({dashboard:"Visão geral",leads:"Contratantes",pipeline:"Negociações",prospecting:"Novo contratante"})[view];if(view==="leads")renderLeads();if(view==="pipeline")renderPipeline();window.scrollTo(0,0)}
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
async function afterLogin(){try{await loadLeads();$("#userEmail").textContent=currentUser.email||"Conta conectada";showAuth(false);setAuthMessage("");}catch(e){setAuthMessage("Login realizado, mas não foi possível carregar os dados: "+e.message,true);}}
async function init(){if(!SUPABASE_PUBLISHABLE_KEY||SUPABASE_PUBLISHABLE_KEY.startsWith("COLE_AQUI")){showAuth(true);setAuthMessage("Falta configurar a Publishable key no arquivo app.js.");return;}
supabaseClient=window.supabase.createClient(SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY);
$("#authForm").addEventListener("submit",handleAuth);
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
$("#signOutBtn").addEventListener("click",async()=>{await supabaseClient.auth.signOut();currentUser=null;leads=[];showAuth(true);});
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
