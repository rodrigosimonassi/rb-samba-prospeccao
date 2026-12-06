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

const esc = (v="") => String(v).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function toast(msg){const t=$("#toast"); if(!t)return; t.textContent=msg;t.classList.add("show");setTimeout(()=>t.classList.remove("show"),2400)}
function showAuth(show=true){$("#authGate").hidden=!show;$("#appShell").hidden=show}
function setAuthMessage(msg, isError=false){const el=$("#authMessage");el.textContent=msg;el.classList.toggle("error",isError)}
function mapFromDb(row){return {id:row.id,name:row.name,city:row.city,state:row.state||"SP",type:row.type||"Bar / Restaurante",potential:row.potential||"Médio",contact:row.contact_name||"",phone:row.phone||"",instagram:row.instagram||"",website:row.website||"",stage:row.stage,notes:row.notes||"",createdAt:row.created_at};}
function mapToDb(x){return {name:x.name,city:x.city,state:x.state||"SP",type:x.type||"Bar / Restaurante",potential:x.potential||"Médio",contact_name:x.contact||null,phone:x.phone||null,instagram:x.instagram||null,website:x.website||null,stage:x.stage||"Encontrado",notes:x.notes||null};}
async function loadLeads(){const {data,error}=await supabaseClient.from("leads").select("*").order("created_at",{ascending:true});if(error)throw error;leads=(data||[]).map(mapFromDb);render();}
async function saveLead(data){const {data:row,error}=await supabaseClient.from("leads").insert({...mapToDb(data),user_id:currentUser.id}).select().single();if(error)throw error;leads.push(mapFromDb(row));render();}
async function updateLead(id,patch){const {error}=await supabaseClient.from("leads").update(patch).eq("id",id);if(error)throw error;const item=leads.find(x=>x.id===id);if(item)Object.assign(item,patch);render();}
async function deleteLead(id){const {error}=await supabaseClient.from("leads").delete().eq("id",id);if(error)throw error;leads=leads.filter(x=>x.id!==id);render();}
function navigate(view){$$(".view").forEach(x=>x.classList.remove("active"));$("#"+view+"View").classList.add("active");$$(".nav-item").forEach(x=>x.classList.toggle("active",x.dataset.view===view));$("#pageTitle").textContent=({dashboard:"Visão geral",leads:"Contratantes",pipeline:"Negociações",prospecting:"Novo contratante"})[view];if(view==="leads")renderLeads();if(view==="pipeline")renderPipeline();window.scrollTo(0,0)}
function render(){const count=s=>leads.filter(x=>x.stage===s).length;$("#statLeads").textContent=leads.length;$("#statNegotiation").textContent=count("Em negociação");$("#statProposal").textContent=count("Proposta enviada");$("#statWon").textContent=count("Show fechado");$("#navLeadCount").textContent=leads.length;
$("#funnel").innerHTML=stages.slice(0,6).map(s=>`<div class="funnel-row"><span>${s}</span><div class="funnel-track"><div class="funnel-fill" style="width:${leads.length?Math.max(0,count(s)/leads.length*100):0}%"></div></div><b>${count(s)}</b></div>`).join("");
const recent=[...leads].reverse().slice(0,5);$("#recentTable").innerHTML=recent.length?recent.map(rowHtml).join(""):'<tr><td colspan="5" class="empty-cell">Ainda não há contratantes cadastrados.</td></tr>';
const follow=leads.filter(x=>["Abordagem realizada","Em negociação","Proposta enviada"].includes(x.stage)).slice(0,4);$("#followups").className=follow.length?"followups":"followups empty-state";$("#followups").innerHTML=follow.length?follow.map(x=>`<div class="follow-item"><strong>${esc(x.name)}</strong><small>${esc(x.city)} · ${esc(x.stage)}</small></div>`).join(""):"Nenhum acompanhamento pendente.";}
function rowHtml(x){return `<tr><td><strong>${esc(x.name)}</strong></td><td>${esc(x.city)}${x.state?", "+esc(x.state):""}</td><td>${esc(x.type)}</td><td><span class="pill">${esc(x.stage)}</span></td><td>${esc(x.phone||x.instagram||"—")}</td></tr>`}
function renderLeads(){const q=($("#leadSearch").value||"").toLowerCase(),stage=$("#stageFilter").value;const rows=leads.filter(x=>(!stage||x.stage===stage)&&[x.name,x.city,x.contact,x.instagram].join(" ").toLowerCase().includes(q));$("#leadsTable").innerHTML=rows.length?rows.map((x)=>`<tr><td><strong>${esc(x.name)}</strong></td><td>${esc(x.city)}, ${esc(x.state||"")}</td><td>${esc(x.type)}</td><td><select aria-label="Etapa de ${esc(x.name)}" data-stage-id="${x.id}">${stages.map(s=>`<option ${s===x.stage?"selected":""}>${s}</option>`).join("")}</select></td><td>${x.phone?`<a href="https://wa.me/${x.phone.replace(/\D/g,"")}" target="_blank" rel="noopener">${esc(x.phone)}</a>`:"—"} ${x.instagram?`<a href="https://instagram.com/${esc(x.instagram.replace("@",""))}" target="_blank" rel="noopener">${esc(x.instagram)}</a>`:""}</td><td><button class="text-button" data-delete="${x.id}">Excluir</button></td></tr>`).join(""):'<tr><td colspan="6" class="empty-cell">Nenhum resultado encontrado.</td></tr>';
$$("[data-stage-id]").forEach(el=>el.addEventListener("change",async()=>{try{await updateLead(el.dataset.stageId,{stage:el.value});toast("Etapa atualizada.");}catch(e){toast("Não foi possível atualizar: "+e.message);renderLeads();}}));
$$("[data-delete]").forEach(el=>el.addEventListener("click",async()=>{if(confirm("Excluir este contratante?")){try{await deleteLead(el.dataset.delete);renderLeads();toast("Contratante excluído.");}catch(e){toast("Erro ao excluir: "+e.message);}}}));}
function renderPipeline(){const visible=stages.slice(0,6);$("#pipelineBoard").innerHTML=visible.map(s=>`<div class="pipeline-column"><h3>${s} <span>(${leads.filter(x=>x.stage===s).length})</span></h3>${leads.filter(x=>x.stage===s).map(x=>`<div class="pipeline-card"><strong>${esc(x.name)}</strong><small>${esc(x.city)} · ${esc(x.type)}</small>${x.contact?`<small>Contato: ${esc(x.contact)}</small>`:""}</div>`).join("")||'<div class="empty-state">Sem oportunidades</div>'}</div>`).join("")}
async function handleAuth(e){e.preventDefault();if(busy)return;busy=true;const btn=$("#authSubmit");btn.disabled=true;const email=$("#authEmail").value.trim(),password=$("#authPassword").value;const mode=$('input[name="authMode"]:checked').value;setAuthMessage("Conectando ao Supabase…");
try{if(mode==="signup"){const {data,error}=await supabaseClient.auth.signUp({email,password});if(error)throw error;if(data.session){currentUser=data.user;await afterLogin();}else{setAuthMessage("Cadastro iniciado. Confira seu e-mail para confirmar a conta e depois entre.");}}else{const {data,error}=await supabaseClient.auth.signInWithPassword({email,password});if(error)throw error;currentUser=data.user;await afterLogin();}}
catch(err){setAuthMessage(err.message||"Não foi possível autenticar.",true);}finally{busy=false;btn.disabled=false;}}
async function afterLogin(){try{await loadLeads();$("#userEmail").textContent=currentUser.email||"Conta conectada";showAuth(false);setAuthMessage("");}catch(e){setAuthMessage("Login realizado, mas não foi possível carregar os dados: "+e.message,true);}}
async function init(){if(!SUPABASE_PUBLISHABLE_KEY||SUPABASE_PUBLISHABLE_KEY.startsWith("COLE_AQUI")){showAuth(true);setAuthMessage("Falta configurar a Publishable key no arquivo app.js.");return;}
supabaseClient=window.supabase.createClient(SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY);
$("#authForm").addEventListener("submit",handleAuth);
$("#leadForm").addEventListener("submit",async e=>{e.preventDefault();const data=Object.fromEntries(new FormData(e.currentTarget).entries());if(leads.some(x=>x.name.toLowerCase()===data.name.trim().toLowerCase()&&x.city.toLowerCase()===data.city.trim().toLowerCase())){toast("Esse estabelecimento já está cadastrado nesta cidade.");return;}try{await saveLead(data);e.currentTarget.reset();toast("Contratante salvo no banco de dados.");navigate("leads");}catch(err){toast("Erro ao salvar: "+err.message);}});
$("#leadSearch").addEventListener("input",renderLeads);$("#stageFilter").addEventListener("change",renderLeads);
$$("[data-view]").forEach(b=>b.addEventListener("click",()=>navigate(b.dataset.view)));$$("[data-go]").forEach(b=>b.addEventListener("click",()=>navigate(b.dataset.go)));
$("#signOutBtn").addEventListener("click",async()=>{await supabaseClient.auth.signOut();currentUser=null;leads=[];showAuth(true);});
const {data:{session}}=await supabaseClient.auth.getSession();if(session){currentUser=session.user;await afterLogin();}else showAuth(true);
supabaseClient.auth.onAuthStateChange(async(_event,session)=>{if(session&&!currentUser){currentUser=session.user;await afterLogin();}else if(!session){currentUser=null;leads=[];showAuth(true);}});
}
init();
