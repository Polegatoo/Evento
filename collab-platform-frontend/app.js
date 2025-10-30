
// util
const $ = (sel, el=document) => el.querySelector(sel);
const $$ = (sel, el=document) => Array.from(el.querySelectorAll(sel));
const toast = (msg) => { const t=$('#toast'); t.textContent=msg; t.style.display='block'; setTimeout(()=>t.style.display='none', 2300); }
const STORAGE_KEY = 'pic_mvp_v1';

const ROLES = ['Dev/Software','Design/UX','Negócios','Data/IA','Hardware/IoT','Marketing'];
const PROPOSAL_STATUS = ['Draft','Submitted','Approved','Rejected'];

let state = {
  event: {
    name: 'HackaMack 2025',
    organizer: 'Mackenzie - Escola de Engenharia',
    location: 'São Paulo - Higienópolis',
    start: '2025-11-22',
    end: '2025-11-23',
    website: 'https://example.com/hackamack',
    teamSize: '3-5',
    tracks: ['Sustentabilidade','Saúde','Educação','Finanças'],
    rules: 'Respeito, ética, originalidade. Código autoral ou permissões claras.',
    judging: 'Impacto, Viabilidade, Inovação, Execução, Pitch.',
    submissionDeadline: '2025-11-23T15:00:00.000Z'
  },
  participants: [],
  teams: [],
  proposals: []
};

function save(){ localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }
function load(){ const raw=localStorage.getItem(STORAGE_KEY); if(raw){ try{ state=JSON.parse(raw);}catch(e){} }}

// nav
const TABS = [
  { id:'overview', label:'Visão Geral' },
  { id:'event', label:'Evento' },
  { id:'teams', label:'Equipes' },
  { id:'proposals', label:'Projetos' },
  { id:'participants', label:'Colaboradores' },
  { id:'ai', label:'Laboratório de IA' }
];
let currentTab = 'overview';

function renderNav(){
  const nav = $('#nav'); nav.innerHTML='';
  TABS.forEach(t=>{
    const b=document.createElement('button');
    b.textContent=t.label; b.className = t.id===currentTab ? 'active' : '';
    b.onclick = ()=>{ currentTab=t.id; render(); };
    nav.appendChild(b);
  });
}

function render(){
  renderNav();
  const c = $('#content');
  if(currentTab==='overview') return renderOverview(c);
  if(currentTab==='event') return renderEvent(c);
  if(currentTab==='teams') return renderTeams(c);
  if(currentTab==='proposals') return renderProposals(c);
  if(currentTab==='participants') return renderParticipants(c);
  if(currentTab==='ai') return renderAI(c);
}

// IA heuristics
function tokenize(text){
  return (text || '').toLowerCase().normalize('NFD').replace(/[^\w, ]+/g,' ').split(/[\s,]+/).filter(Boolean);
}
function jaccard(a,b){
  const A=new Set(a), B=new Set(b);
  const inter=[...A].filter(x=>B.has(x)).length;
  const uni=new Set([...A, ...B]).size;
  return uni===0?0: inter/uni;
}
function enrichSkillsFromBio(bio){
  const tokens = tokenize(bio);
  const dict = [
    ['react','next','frontend','javascript','typescript'],
    ['figma','ui','ux','prototipagem','design'],
    ['negócios','modelo','b2b','b2c','growth','vendas'],
    ['python','pandas','ml','ia','dados','data','aprendizado'],
    ['arduino','esp32','iot','hardware','sensor','firmware'],
    ['marketing','seo','social','conteúdo','copy','ads']
  ];
  const map = {
    0:['React','TypeScript','Next.js'],
    1:['Figma','Design System','UX Research'],
    2:['Modelagem de Negócio','Pitch','Go-to-Market'],
    3:['Python','Pandas','ML Ops'],
    4:['ESP32','MQTT','Eletrônica'],
    5:['SEO','Copywriting','Meta Ads']
  };
  const out=new Set();
  dict.forEach((bag,i)=>{ if(bag.some(w=>tokens.includes(w))) map[i].forEach(s=>out.add(s)); });
  return [...out];
}
function feedbackForProposal(p){
  const issues=[];
  const text=(p.summary||'').toLowerCase();
  const needs=tokenize(p.needs);
  const hasProblem=/(problema|dor|pain)/.test(text);
  const hasSolution=/(soluç|solution|abordagem)/.test(text);
  const hasTarget=/(público|cliente|segmento|usuario|usuário)/.test(text);
  const hasMetric=/(kpi|métrica|resultado|meta)/.test(text);
  if(!hasProblem) issues.push('Explique o problema do usuário.');
  if(!hasSolution) issues.push('Descreva a solução e tecnologia.');
  if(!hasTarget) issues.push('Defina o público alvo.');
  if(!hasMetric) issues.push('Inclua KPIs para avaliar impacto.');
  if(needs.length===0) issues.push('Liste 3 a 6 habilidades necessárias.');
  const score = Math.max(40, 70 - issues.length*8) + Math.min(30, (p.summary||'').length/8);
  return { score: Math.round(Math.min(100, score)), issues };
}
function matchForProject(project, participants){
  const needs = tokenize(project.needs);
  return participants.map(p=>{
    const pskills = tokenize(p.skills.join(','));
    const score = Math.round(100 * jaccard(needs, pskills));
    return { p, score };
  }).sort((a,b)=>b.score-a.score).slice(0,5);
}
function fillTeamSuggestions(team){
  const missing = team.roles.filter(r=>!team.members.some(m=>m.role===r));
  const pool = state.participants.filter(p=>!team.members.some(m=>m.id===p.id));
  const res = missing.map(role=>{
    const candidates = pool.map(p=>{
      const roleBonus = (p.role===role)?30:0;
      const skills = tokenize(p.skills.join(','));
      const projNeeds = tokenize(state.proposals.map(x=>x.needs).join(','));
      const s = Math.round(roleBonus + 70*jaccard(skills, projNeeds));
      return { role, p, s };
    }).sort((a,b)=>b.s-a.s).slice(0,1);
    return candidates[0];
  });
  return res.filter(Boolean);
}
function uid(){ return Math.random().toString(36).slice(2,10); }

// overview
function formatDate(iso){ if(!iso) return '—'; const d=new Date(iso+'T00:00:00'); return d.toLocaleDateString('pt-BR'); }
function formatDateTime(iso){ if(!iso) return '—'; const d=new Date(iso); return d.toLocaleString('pt-BR'); }

function avgProposalScore(){
  if(!state.proposals.length) return 0;
  let s=0; state.proposals.forEach(p=>{ s+= feedbackForProposal(p).score; });
  return Math.round(s/state.proposals.length);
}

function renderOverview(c){
  const totalRolesFilled = state.teams.reduce((acc,t)=>acc + t.members.length, 0);
  const totalWanted = state.teams.reduce((acc,t)=>acc + t.roles.length, 0);
  const pctFill = totalWanted ? Math.round(100*totalRolesFilled/totalWanted) : 0;
  c.innerHTML = `
    <div class="grid cols-3">
      <div class="card"><div class="muted">Participantes</div><div class="kpi">${state.participants.length}</div></div>
      <div class="card"><div class="muted">Equipes</div><div class="kpi">${state.teams.length}</div></div>
      <div class="card"><div class="muted">Propostas</div><div class="kpi">${state.proposals.length}</div></div>
    </div>
    <div class="panel">
      <h2>${state.event.name} <span class="muted">• ${state.event.location}</span></h2>
      <div class="grid cols-2">
        <div>
          <p class="muted">${formatDate(state.event.start)} a ${formatDate(state.event.end)} • Tamanho de equipe: ${state.event.teamSize}</p>
          <p><strong>Trilhas:</strong> ${state.event.tracks.map(t=>`<span class='tag'>${t}</span>`).join(' ')}</p>
          <p><strong>Regras:</strong> ${state.event.rules}</p>
          <p><strong>Critérios:</strong> ${state.event.judging}</p>
          <p><strong>Prazo de submissão:</strong> ${formatDateTime(state.event.submissionDeadline)}</p>
          <div class="row">
            <a class="btn" href="${state.event.website}" target="_blank" rel="noopener">Página do evento</a>
            <button class="btn" onclick="currentTab='event'; render()">Editar</button>
          </div>
        </div>
        <div>
          <div class="card">
            <h4>Formação de equipes</h4>
            <p class="muted">${totalRolesFilled}/${totalWanted} funções preenchidas</p>
            <div class="progress"><i style="width:${pctFill}%"></i></div>
          </div>
          <div class="card mt-1">
            <h4>Qualidade das propostas IA</h4>
            <p class="muted">Média heurística</p>
            <div class="kpi">${avgProposalScore()}%</div>
          </div>
        </div>
      </div>
    </div>
  `;
}

// event
function esc(s){ return (s||'').replace(/[&<>\"']/g, m=>({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[m])); }
function toLocalDT(iso){ if(!iso) return ''; const d=new Date(iso); const pad=n=>String(n).padStart(2,'0'); return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`; }
function fromLocalDT(local){ if(!local) return ''; const d=new Date(local); return d.toISOString(); }

function renderEvent(c){
  c.innerHTML = `
    <div class="panel">
      <h2>Configuração do Evento</h2>
      <div class="grid cols-2">
        <p><label>Nome<input id="evName" value="${esc(state.event.name)}" /></label></p>
        <p><label>Organizador<input id="evOrg" value="${esc(state.event.organizer)}" /></label></p>
        <p><label>Local<input id="evLoc" value="${esc(state.event.location)}" /></label></p>
        <p class="grid cols-2" style="gap:10px; grid-template-columns: 1fr 1fr;">
          <span><label>Início<input id="evStart" type="date" value="${esc(state.event.start)}" /></label></span>
          <span><label>Fim<input id="evEnd" type="date" value="${esc(state.event.end)}" /></label></span>
        </p>
        <p><label>Website<input id="evSite" value="${esc(state.event.website)}" /></label></p>
        <p><label>Tamanho da equipe<input id="evTeamSize" value="${esc(state.event.teamSize)}" /></label></p>
      </div>
      <p><label>Trilhas (vírgulas)<input id="evTracks" value="${esc(state.event.tracks.join(', '))}" /></label></p>
      <p><label>Regras<textarea id="evRules">${esc(state.event.rules)}</textarea></label></p>
      <p><label>Critérios de avaliação<textarea id="evJudging">${esc(state.event.judging)}</textarea></label></p>
      <p><label>Prazo de submissão<input id="evDeadline" type="datetime-local" value="${toLocalDT(state.event.submissionDeadline)}" /></label></p>
      <div class="row">
        <button class="btn success" id="btnSaveEvent">Salvar</button>
      </div>
    </div>
  `;
  $('#btnSaveEvent').onclick = ()=>{
    state.event = {
      name: $('#evName').value.trim(),
      organizer: $('#evOrg').value.trim(),
      location: $('#evLoc').value.trim(),
      start: $('#evStart').value,
      end: $('#evEnd').value,
      website: $('#evSite').value.trim(),
      teamSize: $('#evTeamSize').value.trim(),
      tracks: $('#evTracks').value.split(',').map(s=>s.trim()).filter(Boolean),
      rules: $('#evRules').value.trim(),
      judging: $('#evJudging').value.trim(),
      submissionDeadline: fromLocalDT($('#evDeadline').value)
    };
    save(); toast('Evento atualizado');
  };
}

// teams
function renderTeams(c){
  c.innerHTML = `
    <div class="panel">
      <div class="row" style="justify-content: space-between;">
        <h2>Equipes</h2>
        <div class="row">
          <button class="btn" id="btnNewTeam">Nova equipe</button>
        </div>
      </div>
      <table class="table" aria-label="Tabela de equipes">
        <thead><tr><th>Equipe</th><th>Membros</th><th>Funções desejadas</th><th>Progresso</th><th>Ações</th></tr></thead>
        <tbody id="tbTeams"></tbody>
      </table>
    </div>
  `;
  $('#btnNewTeam').onclick = openTeamDialog;
  const tbody = $('#tbTeams');
  if(state.teams.length===0){ tbody.innerHTML = `<tr><td colspan="5" class="muted">Nenhuma equipe criada.</td></tr>`; return; }
  tbody.innerHTML = '';
  state.teams.forEach(t=>{
    const total=t.roles.length; const filled=t.members.length; const pct= total? Math.round(100*filled/total):0;
    const tr=document.createElement('tr');
    tr.innerHTML = `
      <td><strong>${esc(t.name)}</strong><div class="muted">${esc(t.desc||'')}</div></td>
      <td>${t.members.map(m=>`<span class='tag' title='${esc(m.skills.join(', '))}'>${esc(m.name)} • ${esc(m.role)}</span>`).join(' ') || '<span class="muted">sem membros</span>'}</td>
      <td>${t.roles.map(r=>`<span class='pill'>${esc(r)}</span>`).join(' ')}</td>
      <td class="progress-bar"><div class="progress"><i style="width:${pct}%"></i></div><div class="help">${filled}/${total}</div></td>
      <td class="row">
        <button class="btn" onclick="addMembersToTeam('${t.id}')">Adicionar</button>
        <button class="btn" onclick="autoFillTeam('${t.id}')">Auto-sugerir IA</button>
        <button class="btn danger" onclick="delTeam('${t.id}')">Excluir</button>
      </td>
    `;
    tbody.appendChild(tr);
  });
}

function openTeamDialog(){
  $('#tName').value='';
  $('#tDesc').value='';
  const pool = $('#tPool'); 
  pool.innerHTML = state.participants.map(p=>`
    <label style="display:block; margin:6px 0;">
      <input type="checkbox" value="${p.id}" /> ${esc(p.name)} <span class="muted">• ${esc(p.role)}</span>
    </label>`).join('') || '<div class="muted">Sem participantes.</div>';
  const roles = $('#tRoles'); roles.innerHTML = ROLES.map(r=>`<label class="pill"><input type="checkbox" value="${r}" /> ${r}</label>`).join(' ');
  $('#tSug').textContent='';
  $('#btnSuggestMembers').onclick = ()=>{
    const temp = { roles: ROLES.filter((_,i)=>i<3), members: [] };
    const sug = fillTeamSuggestions(temp);
    $('#tSug').textContent = sug.length? ('Sugestões: ' + sug.map(x=>x.p.name + ' ('+x.role+')').join(', ')) : 'Sem sugestões';
  };
  $('#btnSaveTeam').onclick = ()=>{
    const name = $('#tName').value.trim(); if(!name){ toast('Informe o nome da equipe'); return; }
    const desc = $('#tDesc').value.trim();
    const selMembers = $$('#tPool input:checked').map(x=>x.value);
    const selRoles = $$('#tRoles input:checked').map(x=>x.value);
    const team = { id: uid(), name, desc, roles: selRoles.length? selRoles : [...ROLES], members: state.participants.filter(p=>selMembers.includes(p.id)) };
    state.teams.push(team); save(); closeDialog('dlgTeam'); toast('Equipe criada'); render();
  };
  openDialog('dlgTeam');
}

function addMembersToTeam(teamId){
  const team = state.teams.find(t=>t.id===teamId); if(!team) return;
  openTeamDialog();
  $('#tName').value = team.name;
  $('#tDesc').value = team.desc || '';
  $('#btnSaveTeam').onclick = ()=>{
    const selMembers = $$('#tPool input:checked').map(x=>x.value);
    const selRoles = $$('#tRoles input:checked').map(x=>x.value);
    team.roles = selRoles.length? selRoles : team.roles;
    const add = state.participants.filter(p=>selMembers.includes(p.id) && !team.members.some(m=>m.id===p.id));
    team.members.push(...add);
    save(); closeDialog('dlgTeam'); toast('Membros adicionados'); render();
  };
}

function autoFillTeam(teamId){
  const team = state.teams.find(t=>t.id===teamId); if(!team) return;
  const suggestions = fillTeamSuggestions(team);
  suggestions.forEach(s=>{ if(s && !team.members.some(m=>m.id===s.p.id)) team.members.push(s.p); });
  save(); toast('Sugestões aplicadas'); render();
}
function delTeam(id){ state.teams = state.teams.filter(t=>t.id!==id); save(); render(); }

// proposals
function renderProposals(c){
  c.innerHTML = `
    <div class="panel">
      <div class="row" style="justify-content: space-between;">
        <h2>Projetos e Propostas</h2>
        <div class="row"><button class="btn" id="btnNewProp">Nova proposta</button></div>
      </div>
      <table class="table" aria-label="Tabela de propostas">
        <thead><tr><th>Título</th><th>Necessidades</th><th>Status</th><th>Match sugerido</th><th>Avaliação IA</th><th>Ações</th></tr></thead>
        <tbody id="tbProps"></tbody>
      </table>
    </div>
  `;
  $('#btnNewProp').onclick = openProposalDialog;
  const tb = $('#tbProps');
  if(state.proposals.length===0){ tb.innerHTML = `<tr><td colspan="6" class="muted">Nenhuma proposta cadastrada.</td></tr>`; return; }
  tb.innerHTML = '';
  state.proposals.forEach(p=>{
    const fb = feedbackForProposal(p);
    const matches = matchForProject(p, state.participants).slice(0,3);
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td><strong>${esc(p.title)}</strong><div class="muted">${esc(p.summary.slice(0,140))}${p.summary.length>140?'...':''}</div></td>
      <td>${p.needs.split(',').map(x=>x.trim()).filter(Boolean).map(n=>`<span class='tag'>${esc(n)}</span>`).join(' ')||'<span class="muted">—</span>'}</td>
      <td><span class="status ${p.status}">${p.status}</span></td>
      <td>${matches.map(m=>`<span class='tag' title='${esc(m.p.skills.join(', '))}'>${esc(m.p.name)} • ${m.score}</span>`).join(' ')||'<span class="muted">—</span>'}</td>
      <td>${fb.score}%<div class="help">${fb.issues[0]||'OK'}</div></td>
      <td class="row">
        <button class="btn" onclick="reviewProposal('${p.id}')">Revisar</button>
        <button class="btn warn" onclick="setProposalStatus('${p.id}','Approved')">Aprovar</button>
        <button class="btn danger" onclick="setProposalStatus('${p.id}','Rejected')">Rejeitar</button>
      </td>
    `;
    tb.appendChild(tr);
  });
}

function openProposalDialog(){
  fillSelect($('#prStatus'), PROPOSAL_STATUS);
  $('#prTitle').value=''; $('#prSummary').value=''; $('#prNeeds').value=''; $('#prFB').textContent='';
  $('#btnAIReview').onclick = ()=>{
    const temp = { summary: $('#prSummary').value, needs: $('#prNeeds').value };
    const fb = feedbackForProposal(temp);
    $('#prFB').textContent = `Score ${fb.score}% - ${fb.issues.join(' ') || 'Muito bom'}`;
  };
  $('#btnSaveProposal').onclick = ()=>{
    const p = { id: uid(), title: $('#prTitle').value.trim(), summary: $('#prSummary').value.trim(), needs: $('#prNeeds').value.trim(), status: $('#prStatus').value };
    if(!p.title){ toast('Informe um título'); return; }
    state.proposals.push(p); save(); closeDialog('dlgProposal'); toast('Proposta salva'); render();
  };
  openDialog('dlgProposal');
}
function reviewProposal(id){
  const p = state.proposals.find(x=>x.id===id); if(!p) return;
  openProposalDialog();
  $('#prTitle').value=p.title; $('#prSummary').value=p.summary; $('#prNeeds').value=p.needs; $('#prStatus').value=p.status;
  $('#btnSaveProposal').onclick = ()=>{
    p.title = $('#prTitle').value.trim();
    p.summary = $('#prSummary').value.trim();
    p.needs = $('#prNeeds').value.trim();
    p.status = $('#prStatus').value;
    save(); closeDialog('dlgProposal'); toast('Proposta atualizada'); render();
  };
}
function setProposalStatus(id, status){ const p=state.proposals.find(x=>x.id===id); if(!p) return; p.status=status; save(); render(); }

// participants
function renderParticipants(c){
  c.innerHTML = `
    <div class="panel">
      <div class="row" style="justify-content: space-between;">
        <h2>Colaboradores</h2>
        <div class="row"><button class="btn" id="btnNewPart">Novo</button></div>
      </div>
      <table class="table" aria-label="Tabela de colaboradores">
        <thead><tr><th>Nome</th><th>Área</th><th>Skills</th><th>Ações</th></tr></thead>
        <tbody id="tbPart"></tbody>
      </table>
    </div>
  `;
  $('#btnNewPart').onclick = openParticipantDialog;
  const tb = $('#tbPart');
  if(state.participants.length===0){ tb.innerHTML = `<tr><td colspan="4" class="muted">Nenhum colaborador cadastrado.</td></tr>`; return; }
  tb.innerHTML = '';
  state.participants.forEach(p=>{
    const tr=document.createElement('tr');
    tr.innerHTML = `
      <td><strong>${esc(p.name)}</strong><div class="muted">${esc(p.bio||'')}</div></td>
      <td>${esc(p.role)}</td>
      <td>${p.skills.map(s=>`<span class='tag'>${esc(s)}</span>`).join(' ')||'<span class="muted">—</span>'}</td>
      <td class="row">
        <button class="btn" onclick="editParticipant('${p.id}')">Editar</button>
        <button class="btn danger" onclick="delParticipant('${p.id}')">Excluir</button>
      </td>
    `;
    tb.appendChild(tr);
  });
}

function fillSelect(sel, items){ sel.innerHTML = items.map(x=>`<option>${x}</option>`).join(''); }
function openDialog(id){ const d=$('#'+id); d.showModal(); }
function closeDialog(id){ const d=$('#'+id); d.close(); }

function openParticipantDialog(){
  fillSelect($('#pRole'), ROLES);
  $('#pName').value=''; $('#pBio').value=''; $('#pSkills').value=''; $('#pSug').textContent='';
  $('#btnSuggestSkills').onclick = ()=>{
    const out = enrichSkillsFromBio($('#pBio').value);
    $('#pSug').textContent = out.length? ('Sugestões: ' + out.join(', ')) : 'Nada identificado';
  };
  $('#btnSaveParticipant').onclick = ()=>{
    const p = { id: uid(), name: $('#pName').value.trim(), role: $('#pRole').value, bio: $('#pBio').value.trim(), skills: $('#pSkills').value.split(',').map(s=>s.trim()).filter(Boolean) };
    if(!p.name){ toast('Informe o nome'); return; }
    state.participants.push(p); save(); closeDialog('dlgParticipant'); toast('Colaborador adicionado'); render();
  };
  openDialog('dlgParticipant');
}
function editParticipant(id){
  const p=state.participants.find(x=>x.id===id); if(!p) return;
  openParticipantDialog();
  $('#pName').value=p.name; $('#pRole').value=p.role; $('#pBio').value=p.bio||''; $('#pSkills').value=p.skills.join(', ');
  $('#btnSaveParticipant').onclick = ()=>{
    p.name=$('#pName').value.trim();
    p.role=$('#pRole').value;
    p.bio=$('#pBio').value.trim();
    p.skills=$('#pSkills').value.split(',').map(s=>s.trim()).filter(Boolean);
    save(); closeDialog('dlgParticipant'); toast('Colaborador atualizado'); render();
  };
}
function delParticipant(id){ state.participants = state.participants.filter(p=>p.id!==id); save(); render(); }

// AI lab
function renderAI(c){
  c.innerHTML = `
    <div class="panel">
      <h2>Laboratório de IA</h2>
      <div class="grid cols-2">
        <div class="card">
          <h4>Assistente de Brainstorming</h4>
          <label>Ideia inicial<textarea id="aiIdea" placeholder="Ex: Plataforma que conecta doadores a ONGs locais"></textarea></label>
          <div class="row"><button class="btn" id="btnAIdea">Gerar sugestões</button></div>
          <div id="aiIdeaOut" class="help mt-1"></div>
        </div>
        <div class="card">
          <h4>Matchmaking Inteligente</h4>
          <label>Selecione uma proposta<select id="aiPropSel"></select></label>
          <div class="row mt-1"><button class="btn" id="btnAMatch">Sugerir participantes</button></div>
          <div id="aiMatchOut" class="help mt-1"></div>
        </div>
        <div class="card">
          <h4>Avaliação e Feedback</h4>
          <label>Resumo<textarea id="aiRevText" placeholder="Cole aqui a descrição do projeto"></textarea></label>
          <label>Necessidades<input id="aiRevNeeds" placeholder="IA, UX, Mobile, APIs" /></label>
          <div class="row"><button class="btn" id="btnAReview">Avaliar</button></div>
          <div id="aiRevOut" class="help mt-1"></div>
        </div>
        <div class="card">
          <h4>Enriquecimento de Perfil</h4>
          <label>Bio<textarea id="aiBio" placeholder="Sou estudante de Eng. de Computação, trabalhei com ESP32 e dashboards"></textarea></label>
          <div class="row"><button class="btn" id="btnAEnrich">Sugerir habilidades</button></div>
          <div id="aiEnrichOut" class="help mt-1"></div>
        </div>
      </div>
      <div class="hr"></div>
      <p class="help">Pontos de integração: substitua as funções feedbackForProposal, matchForProject e enrichSkillsFromBio por chamadas a uma API de IA.</p>
    </div>
  `;
  const sel = $('#aiPropSel'); sel.innerHTML = state.proposals.map(p=>`<option value="${p.id}">${esc(p.title)}</option>`).join('') || '<option disabled>Sem propostas</option>';
  $('#btnAMatch').onclick = ()=>{
    const id = sel.value; const p = state.proposals.find(x=>x.id===id); if(!p){ toast('Cadastre uma proposta'); return; }
    const matches = matchForProject(p, state.participants).slice(0,5);
    $('#aiMatchOut').innerHTML = matches.length ? matches.map(m=>`${esc(m.p.name)} — ${esc(m.p.role)} • ${m.score}`).join('<br/>') : 'Sem participantes suficientes';
  };
  $('#btnAIdea').onclick = ()=>{ const idea=$('#aiIdea').value.trim(); $('#aiIdeaOut').innerHTML = brainstorm(idea); };
  $('#btnAReview').onclick = ()=>{
    const fb = feedbackForProposal({ summary: $('#aiRevText').value, needs: $('#aiRevNeeds').value });
    $('#aiRevOut').innerHTML = `<strong>Score:</strong> ${fb.score}%<br/>${fb.issues.join('<br/>') || 'Excelente'}`;
  };
  $('#btnAEnrich').onclick = ()=>{
    const out = enrichSkillsFromBio($('#aiBio').value);
    $('#aiEnrichOut').textContent = out.length? out.join(', ') : 'Nenhuma habilidade identificada';
  };
}

function brainstorm(idea){
  const base = idea || 'Projeto';
  const names = [`${base.split(' ')[0]}Lab`, `${base.split(' ')[0]}Forge`, `${base.split(' ')[0]}X`, 'NovaSpark', 'IdeaMesh', 'CrewCraft'];
  const steps = [
    'Mapear dor com entrevistas',
    'Definir escopo do MVP e métrica de sucesso',
    'Escolher stack e integrar auth e banco',
    'Criar landing e lista de espera',
    'Testar com 5 equipes em 48 horas'
  ];
  const tech = ['Next.js + Postgres + Prisma', 'FastAPI + MongoDB', 'NestJS + Neo4j', 'LangChain + RAG'];
  return `<strong>Nomes:</strong> ${names.slice(0,4).join(', ')}<br/><strong>Passos:</strong> ${steps.join(' → ')}<br/><strong>Stack:</strong> ${tech[0]}`;
}

// helpers
function download(filename, text){
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], {type:'application/json'})); a.download = filename; a.click(); URL.revokeObjectURL(a.href);
}
function seed(){
  state.participants = [
    {id: uid(), name:'Ana Souza', role:'Design/UX', bio:'UX Research e prototipagem Figma.', skills:['Figma','Design System','UX Writing']},
    {id: uid(), name:'Bruno Lima', role:'Dev/Software', bio:'Fullstack JS e TS, APIs REST.', skills:['React','Node','Postgres']},
    {id: uid(), name:'Carla Nunes', role:'Negócios', bio:'Modelos B2B e pitch.', skills:['Pitch','Canvas','Go-to-Market']},
    {id: uid(), name:'Diego Alves', role:'Data/IA', bio:'Modelos clássicos de ML e MLOps.', skills:['Python','Pandas','ML']},
    {id: uid(), name:'Eduarda Reis', role:'Hardware/IoT', bio:'ESP32, sensores, MQTT.', skills:['ESP32','C++','MQTT']},
    {id: uid(), name:'Felipe Prado', role:'Marketing', bio:'Aquisição orgânica e anúncios.', skills:['SEO','Copy','Ads']}
  ];
  state.teams = [
    { id: uid(), name: 'ByteBuddies', desc: 'Educação inclusiva', roles:[...ROLES], members:[ state.participants[0], state.participants[1] ] },
    { id: uid(), name: 'AgroChain', desc: 'Rastreabilidade IoT', roles:[...ROLES], members:[ state.participants[4] ] }
  ];
  state.proposals = [
    { id: uid(), title:'MentorMatch', summary:'Problema: estudantes sem mentoria. Solução: conectar mentores por trilha. Público: universitários. KPI: retenção e NPS.', needs:'Frontend, UX, Node, Data' , status:'Submitted' },
    { id: uid(), title:'IoT Safra', summary:'Solução para monitorar umidade do solo com ESP32 e dashboards; meta de reduzir 20% de água.', needs:'IoT, Data, Dashboards', status:'Draft' }
  ];
  save(); render(); toast('Base de demonstração carregada');
}

function boot(){
  load(); render();
  $('#btnSeed').onclick = seed;
  $('#btnExportJSON').onclick = ()=>download('plataforma_inovacao_mvp.json', JSON.stringify(state, null, 2));
  $('#btnPrint').onclick = ()=>window.print();
  $$('button[data-close]').forEach(b=> b.onclick = ()=>closeDialog(b.getAttribute('data-close')));
}
boot();
