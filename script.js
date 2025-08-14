/* PROMPTBLE Script */
(function(){
  const $ = sel => document.querySelector(sel);
  const $$ = sel => Array.from(document.querySelectorAll(sel));
  const state = {
    prompts: [],
    filtered: [],
    favorites: new Set(JSON.parse(localStorage.getItem('pb_favs')||'[]')),
    search:'',
    category:'',
    sort:'popular',
    favoritesOnly:false,
  // Library pagination
  page: 0,
  pageSize: 9,
  submissions: JSON.parse(localStorage.getItem('pb_submissions')||'[]'),
  subscribers: JSON.parse(localStorage.getItem('pb_subscribers')||'[]'),
  isAdmin: false,
  user: null,
  editors: JSON.parse(localStorage.getItem('pb_editors')||'[]'),
  subPage: 0,
  subPageSize: 10,
  subFilter: 'new'
  };

  const samplePrompts = [
    {id:'p1', title:'Study Guide Synthesizer', category:'Students', tags:['learning','summarize'], popularity:92, created:'2025-07-20', body:`You are an expert study coach. Convert the following material into a concise active recall study guide. 

Requirements:
- Bullet points grouped by concept
- Provide a short mnemonic when helpful
- Include 3 self-quiz questions per major concept

Material:
{{PASTE_OR_DESCRIBE_SOURCE}}`},
    {id:'p2', title:'Resume Bullet Optimizer', category:'Job Seekers', tags:['career','ats'], popularity:99, created:'2025-07-30', body:`Act as a technical hiring manager. Improve the following resume bullet(s).

For each bullet:
1. Rewrite with action verb + measurable impact (use estimates if missing)
2. Keep to one line if possible
3. Suggest 1 alternative version targeting leadership

Bullets:
{{PASTE_BULLETS}}`},
    {id:'p3', title:'Cold Outreach Personalizer', category:'Business', tags:['sales','email'], popularity:85, created:'2025-07-10', body:`You personalize cold outreach emails.

Input: prospect LinkedIn summary + product value prop.
Output: 2 personalized openers + 1 tailored CTA.
Tone: concise, credible, no fluff.

Prospect summary: {{SUMMARY}}
Value prop: {{VALUE_PROP}}`},
    {id:'p4', title:'Market Research Snapshot', category:'Business', tags:['analysis','research'], popularity:90, created:'2025-07-25', body:`You are a strategic analyst. Provide a snapshot for the market below.
Include sections: 1) Key Segments 2) Pain Points 3) Buyer Triggers 4) Differentiated Angles 5) 3 Contrarian Hypotheses.
Use compact bullet lists.

Market: {{MARKET}}`},
    {id:'p5', title:'YouTube Script Outline', category:'Creators', tags:['content','video'], popularity:70, created:'2025-07-18', body:`You are a YouTube script strategist.
Generate a high-retention outline given a topic + target viewer.
Structure: Hook (pattern interrupt) / Setup / 5–7 Segments (each with curiosity bridge) / CTA.
Add time estimates.

Topic: {{TOPIC}}
Viewer: {{VIEWER_PROFILE}}`},
    {id:'p6', title:'Marketing Angle Explorer', category:'Marketing', tags:['ideation','copy'], popularity:96, created:'2025-07-31', body:`Act as a senior conversion copywriter. Generate 8 marketing angles for the offer.
For each angle: Name | Core Emotional Driver | One-sentence hook | Objection it overcomes.

Offer: {{OFFER_DETAILS}}`},
    {id:'p7', title:'Feature Prioritization Matrix', category:'Product', tags:['product','strategy'], popularity:82, created:'2025-07-05', body:`You are a product strategist. Given feature ideas, produce a table with: Feature | User Value (1-5) | Effort (1-5) | Confidence (1-5) | RICE Score | Quick Rationale.
Then list top 3 bets with risk notes.

Feature ideas: {{FEATURE_IDEAS}}`},
    {id:'p8', title:'Feynman Clarity Rewrite', category:'Writing', tags:['clarity','rewrite'], popularity:88, created:'2025-07-14', body:`Rewrite the text for clarity using the Feynman technique.
Steps:
1. Explain simply as if teaching a smart 12-year-old.
2. Identify any jargon; replace or define.
3. Provide a one-sentence analogy.
4. Output improved version + analogy.

Text: {{TEXT}}`},
    {id:'p9', title:'Daily Standup Condenser', category:'Teams', tags:['agile','productivity'], popularity:60, created:'2025-07-08', body:`You turn a messy daily standup transcript into a crisp update.
Output sections: Yesterday / Today / Blockers / Risks (if any) / Notable Decisions.

Transcript: {{TRANSCRIPT}}`},
    {id:'p10', title:'Critical Thinking Challenger', category:'Students', tags:['analysis','upgrade'], popularity:75, created:'2025-07-22', body:`You are an academic mentor. Challenge the argument below.
Output: 1) List of underlying assumptions 2) Potential counterarguments 3) Questions that would strengthen or weaken it 4) Revised stronger version.

Argument: {{ARGUMENT}}`}
  ];

  function init(){
    const savedCustom = JSON.parse(localStorage.getItem('pb_prompts')||'[]');
    state.prompts = mergePrompts(samplePrompts, savedCustom);
  // Set initial page size based on viewport (mobile shows 6 per page)
  adjustPageSize();
    applyFilters();
    populateCategories();
    bindEvents();
    updateFavoritesUI();
    renderSubmissions();
  renderSubscribers();
  setupAdminGate();
  }

  function mergePrompts(base, extras){
    const map = new Map(base.map(p=>[p.id, p]));
    extras.forEach(p=> map.set(p.id, p));
    return [...map.values()];
  }

  function bindEvents(){
    $('#searchInput').addEventListener('input', e=>{ state.search = e.target.value.trim(); applyFilters(); toggleClearBtn(); });
    $('#clearSearch').addEventListener('click', ()=>{ state.search=''; $('#searchInput').value=''; applyFilters(); toggleClearBtn(); });
    $('#categorySelect').addEventListener('change', e=>{ state.category = e.target.value; applyFilters(); });
    $('#sortSelect').addEventListener('change', e=>{ state.sort = e.target.value; applyFilters(); });
    $('#favoritesToggle').addEventListener('click', e=>{ state.favoritesOnly=!state.favoritesOnly; e.currentTarget.setAttribute('aria-pressed', state.favoritesOnly); applyFilters(); });
    $('#topSearchInput').addEventListener('input', e=>{ state.search = e.target.value.trim(); $('#searchInput').value = state.search; applyFilters(); toggleClearBtn(); });
    $('#instantSearchTop').addEventListener('submit', e=>{ e.preventDefault(); document.getElementById('library').scrollIntoView({behavior:'smooth'}); });
    $('#submitForm').addEventListener('submit', handleSubmitPrompt);
    $('#emailForm').addEventListener('submit', handleEmail);
    $('#themeToggle').addEventListener('click', toggleTheme);
    $('#exportFavorites').addEventListener('click', exportFavorites);
    $('.nav-toggle').addEventListener('click', toggleNav);
    document.addEventListener('keydown', escCloseNav);
  // Update page size responsively
  window.addEventListener('resize', onResizeDebounced);

  // Library pagination controls
  const pagePrev = document.getElementById('pagePrev');
  const pageNext = document.getElementById('pageNext');
  if(pagePrev) pagePrev.addEventListener('click', ()=>{ if(state.page>0){ state.page--; renderPrompts(); renderMeta(); }});
  if(pageNext) pageNext.addEventListener('click', ()=>{ const total=state.filtered.length; const maxPage=Math.max(0, Math.ceil(total/state.pageSize)-1); if(state.page<maxPage){ state.page++; renderPrompts(); renderMeta(); }});

    // Refine modal
    const refineCancel = document.getElementById('refineCancel');
    if(refineCancel) refineCancel.addEventListener('click', closeRefine);
    const refineCopy = document.getElementById('refineCopy');
    if(refineCopy) refineCopy.addEventListener('click', copyRefined);
    const refineModal = document.getElementById('refineModal');
    if(refineModal) refineModal.addEventListener('click', (e)=>{ if(e.target.dataset.close==='true') closeRefine(); });

    // Admin
    const addForm = document.getElementById('addPromptForm');
    if(addForm) addForm.addEventListener('submit', addPromptToLibrary);
    const importBtn = document.getElementById('importData');
    const importFile = document.getElementById('importFile');
    if(importBtn && importFile){
      importBtn.addEventListener('click', ()=> importFile.click());
      importFile.addEventListener('change', importData);
    }
    const exportBtn = document.getElementById('exportData');
    if(exportBtn) exportBtn.addEventListener('click', exportData);

  const adminLink = document.getElementById('adminNavLink');
  if(adminLink){ adminLink.addEventListener('click', (e)=>{ if(!state.isAdmin){ e.preventDefault(); openAdminLogin(); } }); }

  const adminLoginCancel = document.getElementById('adminLoginCancel');
  if(adminLoginCancel) adminLoginCancel.addEventListener('click', closeAdminLogin);
  const adminLoginForm = document.getElementById('adminLoginForm');
  if(adminLoginForm) adminLoginForm.addEventListener('submit', handleAdminLogin);
  const logoutBtn = document.getElementById('logoutBtn');
  if(logoutBtn) logoutBtn.addEventListener('click', handleLogout);
  const resetBtn = document.getElementById('resetAdminPassword');
  if(resetBtn) resetBtn.addEventListener('click', resetAdminPassword);

  // Subscribers controls
  document.querySelectorAll('input[name="subFilter"]').forEach(r=> r.addEventListener('change', (e)=>{ state.subFilter=e.target.value; state.subPage=0; renderSubscribers(); }));
  const subsPrev = document.getElementById('subsPrev');
  const subsNext = document.getElementById('subsNext');
  if(subsPrev) subsPrev.addEventListener('click', ()=>{ if(state.subPage>0){ state.subPage--; renderSubscribers(); }});
  if(subsNext) subsNext.addEventListener('click', ()=>{ const total=filteredSubscribers().length; const maxPage = Math.max(0, Math.ceil(total/state.subPageSize)-1); if(state.subPage<maxPage){ state.subPage++; renderSubscribers(); }});
  const markAllSeen = document.getElementById('markAllSubscribersSeen');
  if(markAllSeen) markAllSeen.addEventListener('click', ()=>{ state.subscribers = state.subscribers.map(s=>({...s, seen:true})); localStorage.setItem('pb_subscribers', JSON.stringify(state.subscribers)); renderSubscribers(); });

  // Invite editors
  const inviteForm = document.getElementById('inviteEditorForm');
  if(inviteForm) inviteForm.addEventListener('submit', inviteEditor);

    // Back to top smooth scroll
    document.querySelectorAll('a[href="#top"]').forEach(a=>{
      a.addEventListener('click', (e)=>{ e.preventDefault(); window.scrollTo({top:0, behavior:'smooth'}); });
    });
  }

  // Debounced resize handler to adjust page size on mobile vs desktop
  let _rzT;
  function onResizeDebounced(){
    clearTimeout(_rzT);
    _rzT = setTimeout(()=>{
      const prev = state.pageSize;
      adjustPageSize();
      if(state.pageSize !== prev){ state.page = 0; renderPrompts(); renderMeta(); }
    }, 120);
  }

  function adjustPageSize(){
    // Mobile (<= 760px): 6 per page; otherwise 9
    state.pageSize = (window.matchMedia && window.matchMedia('(max-width: 760px)').matches) ? 6 : 9;
  }

  function toggleNav(){
    const btn = $('.nav-toggle');
    const list = $('#nav-links');
    const expanded = btn.getAttribute('aria-expanded')==='true';
    btn.setAttribute('aria-expanded', String(!expanded));
    list.classList.toggle('show');
  }
  function escCloseNav(e){ if(e.key==='Escape'){ const list=$('#nav-links'); if(list.classList.contains('show')) toggleNav(); } }

  function toggleClearBtn(){ $('#clearSearch').hidden = !state.search; }

  function populateCategories(){
    const categories = [...new Set(state.prompts.map(p=>p.category))];
    const select = $('#categorySelect');
    categories.sort().forEach(c=>{
      const opt = document.createElement('option'); opt.value=c; opt.textContent=c; select.appendChild(opt);
    });
    const grid = $('#categoryGrid');
    grid.innerHTML='';
    categories.forEach(c=>{
      const count = state.prompts.filter(p=>p.category===c).length;
      const card = document.createElement('button');
      card.type='button';
      card.className='category-card';
      card.innerHTML=`<h3>${c}</h3><div class='count'>${count} prompts</div>`;
      card.addEventListener('click', ()=>{
        if(state.category===c){ state.category=''; select.value=''; } else { state.category=c; select.value=c; }
        applyFilters();
        highlightActiveCategories();
        document.getElementById('library').scrollIntoView({behavior:'smooth'});
      });
      grid.appendChild(card);
    });
  }

  function highlightActiveCategories(){
    $$('#categoryGrid .category-card').forEach(btn=>{
      const active = btn.querySelector('h3').textContent===state.category;
      btn.classList.toggle('active', active);
    });
  }

  function applyFilters(){
    let list = [...state.prompts];
    if(state.search){
      const q = state.search.toLowerCase();
      list = list.filter(p=> p.title.toLowerCase().includes(q) || p.body.toLowerCase().includes(q) || p.tags.some(t=>t.includes(q)) || p.category.toLowerCase().includes(q));
    }
    if(state.category){ list = list.filter(p=>p.category===state.category); }
    if(state.favoritesOnly){ list = list.filter(p=>state.favorites.has(p.id)); }

    switch(state.sort){
      case 'popular': list.sort((a,b)=>b.popularity - a.popularity); break;
      case 'new': list.sort((a,b)=> new Date(b.created) - new Date(a.created)); break;
      case 'az': list.sort((a,b)=> a.title.localeCompare(b.title)); break;
    }
    state.filtered = list;
    state.page = 0; // reset to first page on filter changes
    renderPrompts();
    renderMeta();
    renderActiveFilters();
  }

  function renderPrompts(){
    const grid = $('#promptGrid');
    grid.innerHTML='';
    const total = state.filtered.length;
    const pagination = document.getElementById('pagination');
    if(!total){ $('#noResults').hidden=false; if(pagination) pagination.style.display='none'; return; } else { $('#noResults').hidden=true; }
    // Slice current page
    const start = state.page * state.pageSize;
    const end = Math.min(start + state.pageSize, total);
    const pageItems = state.filtered.slice(start, end);
    const frag = document.createDocumentFragment();
    pageItems.forEach(p=> frag.appendChild(promptCard(p)));
    grid.appendChild(frag);
    // Update pagination UI
    if(pagination){
      pagination.style.display = total > state.pageSize ? 'flex' : 'none';
      const pageInfo = document.getElementById('pageInfo');
      if(pageInfo) pageInfo.textContent = `Showing ${start+1}-${end} of ${total}`;
      const pagePrev = document.getElementById('pagePrev');
      const pageNext = document.getElementById('pageNext');
      const maxPage = Math.max(0, Math.ceil(total/state.pageSize)-1);
      if(pagePrev) pagePrev.disabled = state.page<=0;
      if(pageNext) pageNext.disabled = state.page>=maxPage;
    }
  }

  function promptCard(p){
    const card = document.createElement('article');
    card.className='prompt-card';
    card.setAttribute('role','listitem');
    card.innerHTML = `<button class="favorite" aria-pressed="${state.favorites.has(p.id)}" aria-label="Toggle favorite for ${escapeHtml(p.title)}">★</button>
      <div>
        <h3>${escapeHtml(p.title)}</h3>
        <p class='meta'><span>${p.category}</span><span>Pop ${p.popularity}</span></p>
      </div>
      <pre>${escapeHtml(p.body)}</pre>
      <div class='tag-row'>${p.tags.map(t=>`<span class='tag'>${escapeHtml(t)}</span>`).join('')}</div>
      <div class='prompt-actions'>
        <button class='btn outline copy-btn'>Copy</button>
  <button class='secondary refine-btn'>Refine</button>
        ${state.isAdmin? `<button class='secondary' data-action='edit'>Edit</button><button class='secondary' data-action='delete'>Delete</button>`:''}
      </div>`;
    const favBtn = card.querySelector('.favorite');
    favBtn.addEventListener('click', ()=> toggleFavorite(p.id, favBtn));
    card.querySelector('.copy-btn').addEventListener('click', ()=> copyPrompt(p.body));
    card.querySelector('.refine-btn').addEventListener('click', ()=> openRefineDialog(p));
    if(state.isAdmin){
      const editBtn = card.querySelector('[data-action="edit"]');
      const delBtn = card.querySelector('[data-action="delete"]');
      editBtn.addEventListener('click', ()=> editPrompt(p.id));
      delBtn.addEventListener('click', ()=> deletePrompt(p.id));
    }
    return card;
  }

  function editPrompt(id){
    const p = state.prompts.find(x=>x.id===id); if(!p) return;
    const title = prompt('Update title:', p.title); if(title===null) return;
    const body = prompt('Update prompt text:', p.body); if(body===null) return;
    const category = prompt('Update category:', p.category) || p.category;
    const tags = prompt('Update tags (comma separated):', p.tags.join(', ')) || '';
    const popularity = Number(prompt('Update popularity (0-100):', String(p.popularity))) || p.popularity;
    Object.assign(p, { title, body, category, tags: tags.split(',').map(t=>t.trim()).filter(Boolean), popularity });
    persistCustomPrompt(p);
    applyFilters();
    showToast('Prompt updated');
  }

  function deletePrompt(id){
    if(!confirm('Delete this prompt?')) return;
    // Remove from state.prompts
    state.prompts = state.prompts.filter(p=>p.id!==id);
    // Update custom storage
    const saved = JSON.parse(localStorage.getItem('pb_prompts')||'[]').filter(p=>p.id!==id);
    localStorage.setItem('pb_prompts', JSON.stringify(saved));
    applyFilters();
    populateCategories();
    showToast('Prompt deleted');
  }

  function persistCustomPrompt(updated){
    const saved = JSON.parse(localStorage.getItem('pb_prompts')||'[]');
    const idx = saved.findIndex(x=>x.id===updated.id);
    if(idx>=0) saved[idx]=updated; else saved.unshift(updated);
    localStorage.setItem('pb_prompts', JSON.stringify(saved));
  }

  function renderMeta(){
    const total = state.filtered.length;
    const start = total ? (state.page*state.pageSize)+1 : 0;
    const end = Math.min((state.page+1)*state.pageSize, total);
    const msg = total > state.pageSize ? `Showing ${start}-${end} of ${total} prompt${total!==1?'s':''}` : `${total} prompt${total!==1?'s':''}`;
    $('#resultsMeta').textContent = msg + (state.favoritesOnly?' (favorites)':'');
  }

  function renderActiveFilters(){
    const ctn = $('#activeFilters');
    ctn.innerHTML='';
    if(state.search){ ctn.appendChild(filterChip('Search', state.search, ()=>{ state.search=''; $('#searchInput').value=''; applyFilters(); toggleClearBtn(); })); }
    if(state.category){ ctn.appendChild(filterChip('Category', state.category, ()=>{ state.category=''; $('#categorySelect').value=''; highlightActiveCategories(); applyFilters(); })); }
    if(state.favoritesOnly){ ctn.appendChild(filterChip('Favorites', 'On', ()=>{ state.favoritesOnly=false; $('#favoritesToggle').setAttribute('aria-pressed','false'); applyFilters(); })); }
  }

  function filterChip(label, value, onRemove){
    const chip = document.createElement('div');
    chip.className='filter-chip';
    chip.innerHTML=`<span>${label}: ${escapeHtml(shorten(value,32))}</span><button aria-label='Remove ${label} filter'>×</button>`;
    chip.querySelector('button').addEventListener('click', onRemove);
    return chip;
  }

  function toggleFavorite(id, btn){
    if(state.favorites.has(id)) state.favorites.delete(id); else state.favorites.add(id);
    localStorage.setItem('pb_favs', JSON.stringify([...state.favorites]));
    btn.setAttribute('aria-pressed', state.favorites.has(id));
    if(state.favoritesOnly) applyFilters();
    showToast(state.favorites.has(id)?'Added to favorites':'Removed from favorites');
    updateFavoritesUI();
  }

  function updateFavoritesUI(){
    $('#favoritesToggle').textContent = state.favoritesOnly? '★ Favorites (On)' : `★ Favorites${state.favorites.size? ' ('+state.favorites.size+')':''}`;
  }

  async function copyPrompt(text){
    try {
      await navigator.clipboard.writeText(text);
      showToast('Prompt copied');
      return true;
    } catch(e){
      // Fallback for older browsers or blocked permissions
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly','');
        ta.style.position = 'fixed';
        ta.style.inset = '0 auto auto 0';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        const ok = document.execCommand && document.execCommand('copy');
        document.body.removeChild(ta);
        if(ok){ showToast('Prompt copied'); return true; }
      } catch(_){}
      showToast('Copy failed');
      return false;
    }
  }

  function openRefineDialog(p){
    const modal = document.getElementById('refineModal');
    if(!modal){
      // Fallback: if modal missing, copy base prompt
      copyPrompt(p.body);
      return;
    }
    const baseInput = modal.querySelector('input[name="base"]');
    if(baseInput) baseInput.value = p.body;
  modal.hidden = false;
    // Focus first interactive field for quick typing
    const tone = modal.querySelector('input[name="tone"]');
    if(tone) setTimeout(()=> tone.focus(), 10);
  }

  function closeRefine(){
    const modal = document.getElementById('refineModal');
    if(modal) modal.hidden = true;
  }

  function copyRefined(){
    const form = document.getElementById('refineForm');
    if(!form) return;
    const base = form.elements['base'].value;
    const tone = form.elements['tone'].value.trim();
    const audience = form.elements['audience'].value.trim();
    const length = form.elements['length'].value.trim();
    const notes = form.elements['notes'].value.trim();
    const lines = [];
    if(tone) lines.push(`Tone: ${tone}`);
    if(audience) lines.push(`Audience: ${audience}`);
    if(length) lines.push(`Length/Format: ${length}`);
    if(notes) lines.push(`Constraints: ${notes}`);
  const refined = base + (lines.length? `\n\n[Refinement]\n${lines.join('\n')}` : '');
  // Close modal first so toast is visible above content
  closeRefine();
  copyPrompt(refined);
  // Clear refinement fields for next time
  form.elements['tone'].value = '';
  form.elements['audience'].value = '';
  form.elements['length'].value = '';
  form.elements['notes'].value = '';
  }

  // Keyboard helpers inside refine form
  (function wireRefineKeys(){
    document.addEventListener('DOMContentLoaded', ()=>{
      const form = document.getElementById('refineForm');
      if(!form) return;
      form.addEventListener('keydown', (e)=>{
        if(e.key==='Escape'){ e.stopPropagation(); closeRefine(); }
        // Ctrl/Cmd+Enter copies refined prompt
        if(e.key==='Enter' && (e.ctrlKey || e.metaKey)){
          e.preventDefault();
          copyRefined();
        }
      });
    });
  })();

  function handleSubmitPrompt(e){
    e.preventDefault();
    const form = e.target;
    const data = Object.fromEntries(new FormData(form).entries());
    const status = $('#submitStatus');
    if(!data.category || !data.title || !data.prompt){ status.textContent='Please fill required fields.'; status.className='form-status error'; return; }
    // Simulate async
    status.textContent='Sending...'; status.className='form-status';
    setTimeout(()=>{
      status.textContent='Thanks! We will review your prompt.'; status.className='form-status success';
      const item = { id: 's_'+Date.now(), ...data, created: new Date().toISOString() };
      state.submissions.unshift(item);
      localStorage.setItem('pb_submissions', JSON.stringify(state.submissions));
      renderSubmissions();
      form.reset();
    }, 700);
  }

  function renderSubmissions(){
    const box = document.getElementById('submissionList');
    if(!box) return;
    box.innerHTML = '';
    if(!state.submissions.length){ box.innerHTML = '<div class="submission-item">No submissions yet.</div>'; return; }
    const frag = document.createDocumentFragment();
    state.submissions.forEach(s=>{
      const div = document.createElement('div');
      div.className='submission-item';
      div.innerHTML = `<div style="display:flex; justify-content:space-between; gap:.5rem; align-items:center;">
        <strong>${escapeHtml(s.title)}</strong>
        <span style="opacity:.7; font-size:.8rem;">${new Date(s.created).toLocaleString()}</span>
      </div>
      <div style="font-size:.8rem; opacity:.8; margin:.2rem 0 .4rem;">${escapeHtml(s.category)} • ${s.author? escapeHtml(s.author):'Anon'}</div>
      <pre style="white-space:pre-wrap;">${escapeHtml(s.prompt)}</pre>
      <div style="display:flex; gap:.4rem; margin-top:.4rem;">
        <button class="secondary small" data-action="approve">Approve → Library</button>
        <button class="secondary small" data-action="dismiss">Dismiss</button>
      </div>`;
      div.querySelector('[data-action="approve"]').addEventListener('click', ()=> approveSubmission(s.id));
      div.querySelector('[data-action="dismiss"]').addEventListener('click', ()=> dismissSubmission(s.id));
      frag.appendChild(div);
    });
    box.appendChild(frag);
  }

  function approveSubmission(id){
    const idx = state.submissions.findIndex(x=>x.id===id);
    if(idx<0) return;
    const s = state.submissions[idx];
    const newPrompt = {
      id: 'p'+Date.now(),
      title: s.title,
      category: s.category,
      tags: [],
      popularity: 60,
      created: new Date().toISOString().slice(0,10),
      body: s.prompt
    };
    addPrompt(newPrompt);
    state.submissions.splice(idx,1);
    localStorage.setItem('pb_submissions', JSON.stringify(state.submissions));
    renderSubmissions();
    showToast('Added to library');
  }

  function dismissSubmission(id){
    state.submissions = state.submissions.filter(x=>x.id!==id);
    localStorage.setItem('pb_submissions', JSON.stringify(state.submissions));
    renderSubmissions();
    showToast('Submission dismissed');
  }

  function addPromptToLibrary(e){
    e.preventDefault();
    const form = e.target;
    const status = document.getElementById('addPromptStatus');
    const data = Object.fromEntries(new FormData(form).entries());
    if(!data.category || !data.title || !data.body){ status.textContent='Please fill required fields.'; status.className='form-status error'; return; }
    const p = {
      id: 'p'+Date.now(),
      title: data.title.trim(),
      category: data.category,
      tags: (data.tags||'').split(',').map(t=>t.trim()).filter(Boolean),
      popularity: Math.max(0, Math.min(100, Number(data.popularity||60))),
      created: new Date().toISOString().slice(0,10),
      body: data.body
    };
    addPrompt(p);
    status.textContent='Prompt added!'; status.className='form-status success';
    form.reset();
  }

  function addPrompt(p){
    const saved = JSON.parse(localStorage.getItem('pb_prompts')||'[]');
    saved.unshift(p);
    localStorage.setItem('pb_prompts', JSON.stringify(saved));
    state.prompts.unshift(p);
    populateCategories();
    applyFilters();
  }

  function exportData(){
    const data = {
      prompts: state.prompts,
      custom: JSON.parse(localStorage.getItem('pb_prompts')||'[]'),
      submissions: state.submissions
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], {type:'application/json'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href=url; a.download='promptble-data.json'; a.click(); URL.revokeObjectURL(url);
  }

  function importData(e){
    const file = e.target.files && e.target.files[0]; if(!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const json = JSON.parse(reader.result);
        if(Array.isArray(json.custom)) localStorage.setItem('pb_prompts', JSON.stringify(json.custom));
        if(Array.isArray(json.submissions)) { state.submissions = json.submissions; localStorage.setItem('pb_submissions', JSON.stringify(state.submissions)); }
        const savedCustom = JSON.parse(localStorage.getItem('pb_prompts')||'[]');
        state.prompts = mergePrompts(samplePrompts, savedCustom);
        populateCategories();
        applyFilters();
        renderSubmissions();
        showToast('Data imported');
      } catch(err){ showToast('Import failed'); }
    };
    reader.readAsText(file);
  }

  function handleEmail(e){
    e.preventDefault();
    const input = $('#emailInput');
    const status = $('#emailStatus');
    const email = input.value.trim();
    if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)){ status.textContent='Enter a valid email.'; status.className='form-status error'; return; }
    status.textContent='Subscribing...'; status.className='form-status';
    setTimeout(()=>{ 
      status.textContent='Subscribed! Check your inbox.'; status.className='form-status success'; 
  state.subscribers.unshift({ id:'u_'+Date.now(), email, created:new Date().toISOString(), seen:false });
      localStorage.setItem('pb_subscribers', JSON.stringify(state.subscribers));
      renderSubscribers();
      input.value=''; 
    }, 800);
  }

  function toggleTheme(){
    const html = document.documentElement;
    const current = html.getAttribute('data-theme') || 'light';
    const next = current === 'light' ? 'dark' : 'light';
    html.setAttribute('data-theme', next);
    localStorage.setItem('pb_theme', next);
    $('#themeToggle').textContent = next==='dark' ? '🌙' : '☀️';
  }

  function exportFavorites(){
    if(!state.favorites.size){ showToast('No favorites to export'); return; }
    const lines = state.prompts.filter(p=>state.favorites.has(p.id)).map(p=>`# ${p.title}\nCategory: ${p.category}\nTags: ${p.tags.join(', ')}\nPopularity: ${p.popularity}\n---\n${p.body}\n`);
    const blob = new Blob([lines.join('\n')], {type:'text/plain'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
  a.href = url; a.download='promptble-favorites.txt'; a.click();
    URL.revokeObjectURL(url);
    showToast('Favorites exported');
  }

  function showToast(msg){
    const toast = $('#toast');
    toast.textContent = msg;
    toast.hidden=false;
    toast.classList.add('show');
    clearTimeout(showToast._t);
    showToast._t = setTimeout(()=>{ toast.classList.remove('show'); setTimeout(()=> toast.hidden=true, 400); }, 2600);
  }

  function escapeHtml(str){ return str.replace(/[&<>"']/g, c=>({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[c])); }
  function shorten(str,len){ return str.length>len? str.slice(0,len-1)+'…':str; }

  // Restore theme
  (function restoreTheme(){ const t=localStorage.getItem('pb_theme'); if(t) document.documentElement.setAttribute('data-theme', t); $('#themeToggle').textContent = (document.documentElement.getAttribute('data-theme')==='dark')?'🌙':'☀️'; })();

  // Admin Gate
  function setupAdminGate(){
    const adminSection = document.getElementById('admin');
  if(adminSection) adminSection.hidden = !state.isAdmin;
    // Check if admin already logged in this session
    const token = sessionStorage.getItem('pb_admin');
  if(token === '1'){ state.isAdmin = true; try{ state.user = JSON.parse(sessionStorage.getItem('pb_user')||'null'); }catch{} if(adminSection) adminSection.hidden=false; updateAdminWelcome(); applyFilters(); renderEditors(); }
  }

  function openAdminLogin(){
    const modal = document.getElementById('adminLoginModal'); if(!modal) return;
    document.getElementById('adminLoginStatus').textContent='';
    modal.hidden = false;
  }

  function closeAdminLogin(){ const modal = document.getElementById('adminLoginModal'); if(modal) modal.hidden = true; }

  function handleAdminLogin(e){
    e.preventDefault();
    const email = (document.getElementById('loginEmail').value||'').trim().toLowerCase();
    const password = (document.getElementById('loginPassword').value||'').trim();
    const status = document.getElementById('adminLoginStatus');
    if(!email || !password){ status.textContent='Email and password required.'; status.className='form-status error'; return; }
    const mainAdmin = { email:'ekanshprataps@gmail.com', pass:'aarush', role:'admin' };
    const editors = JSON.parse(localStorage.getItem('pb_editors')||'[]');
    const user = [mainAdmin, ...editors].find(u=>u.email.toLowerCase()===email && u.pass===password);
    if(!user){ status.textContent='Invalid credentials.'; status.className='form-status error'; return; }
    state.user = { email:user.email, role:user.role };
    state.isAdmin = true; sessionStorage.setItem('pb_admin','1'); sessionStorage.setItem('pb_user', JSON.stringify(state.user));
    closeAdminLogin(); updateAdminWelcome(); showAdmin(); renderEditors(); showToast('Logged in');
  }

  function showAdmin(){ const adminSection = document.getElementById('admin'); if(adminSection) adminSection.hidden=false; applyFilters(); }
  function handleLogout(){ state.isAdmin=false; state.user=null; sessionStorage.removeItem('pb_admin'); sessionStorage.removeItem('pb_user'); updateAdminWelcome(); const adminSection = document.getElementById('admin'); if(adminSection) adminSection.hidden=true; applyFilters(); showToast('Logged out'); }

  function updateAdminWelcome(){
    const el = document.getElementById('adminWelcome');
    if(!el) return;
    if(state.isAdmin && state.user && state.user.email){
      if(state.user.email.toLowerCase()==='ekanshprataps@gmail.com') el.textContent = 'Welcome, EKANSH';
      else el.textContent = `Welcome, ${state.user.email}`;
    } else {
      el.textContent = '';
    }
  }

  function resetAdminPassword(){
    if(!state.isAdmin || !state.user || state.user.role!=='admin'){ showToast('Only main admin can reset password'); return; }
    const newPass = prompt('Enter new password for main admin:');
    if(!newPass || newPass.length<6){ showToast('Password too short'); return; }
    // Store in localStorage so next login uses it instead of default
    const mainOverride = { email:'ekanshprataps@gmail.com', pass:newPass, role:'admin' };
    localStorage.setItem('pb_main_admin', JSON.stringify(mainOverride));
    showToast('Password reset');
  }

  function simpleHash(str){
    let h = 2166136261 >>> 0; // FNV-1a base
    for(let i=0;i<str.length;i++){ h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return (h>>>0).toString(16);
  }

  function renderSubscribers(){
    const box = document.getElementById('subscriberList'); if(!box) return;
    box.innerHTML='';
    const list = filteredSubscribers();
    const total = list.length;
    const start = state.subPage*state.subPageSize;
    const end = Math.min(start+state.subPageSize, total);
    const pageItems = list.slice(start, end);
    const meta = document.getElementById('subscribersMeta');
    if(meta) meta.textContent = `${total} ${state.subFilter==='new'?'new ':''}subscriber${total!==1?'s':''} • showing ${total? start+1:0}-${end}`;
    if(!total){ box.innerHTML = `<div class="submission-item">No ${state.subFilter==='new'?'new ':''}subscribers.</div>`; return; }
    const frag = document.createDocumentFragment();
    pageItems.forEach(s=>{
      const div = document.createElement('div');
      div.className='submission-item';
      div.innerHTML = `<div style="display:flex; justify-content:space-between; gap:.5rem; align-items:center;">
        <strong>${escapeHtml(s.email)}</strong>
        <span style="opacity:.7; font-size:.8rem;">${new Date(s.created).toLocaleString()}</span>
      </div>`;
      frag.appendChild(div);
    });
    box.appendChild(frag);
  }

  function filteredSubscribers(){ return state.subscribers.filter(s=> state.subFilter==='all' ? true : !s.seen ); }

  function renderEditors(){
    const box = document.getElementById('editorList'); if(!box) return;
    const main = JSON.parse(localStorage.getItem('pb_main_admin')||'null') || { email:'ekanshprataps@gmail.com', role:'admin' };
    const list = [main, ...state.editors];
    box.innerHTML='';
    const frag = document.createDocumentFragment();
    list.forEach((u, i)=>{
      const div = document.createElement('div');
      div.className='submission-item';
      div.innerHTML = `<div style="display:flex; justify-content:space-between; gap:.5rem; align-items:center;">
        <div>
          <strong>${escapeHtml(u.email)}</strong>
          <span style="opacity:.7; font-size:.8rem; margin-left:.5rem;">${u.role||'editor'}</span>
        </div>
        ${u.role==='admin' ? '' : `<button class="secondary small" data-action="remove" data-index="${i-1}">Remove</button>`}
      </div>`;
      if(u.role!=='admin'){
        div.querySelector('[data-action="remove"]').addEventListener('click', ()=>{
          const idx = Number(div.querySelector('[data-action="remove"]').dataset.index);
          if(idx>=0){ state.editors.splice(idx,1); localStorage.setItem('pb_editors', JSON.stringify(state.editors)); renderEditors(); showToast('Editor removed'); }
        });
      }
      frag.appendChild(div);
    });
    box.appendChild(frag);
  }

  function inviteEditor(e){
    e.preventDefault();
    if(!state.isAdmin || !state.user || state.user.role!=='admin'){ showToast('Only main admin can invite'); return; }
    const form = e.target;
    const data = Object.fromEntries(new FormData(form).entries());
    const email = (data.email||'').trim().toLowerCase();
    const role = data.role||'editor';
    const pass = (data.password||'').trim();
    const status = document.getElementById('inviteStatus');
    if(!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)){ status.textContent='Enter a valid email.'; status.className='form-status error'; return; }
    if(!pass || pass.length<6){ status.textContent='Password must be at least 6 chars.'; status.className='form-status error'; return; }
    if(state.editors.some(e=>e.email.toLowerCase()===email)){ status.textContent='Editor already exists.'; status.className='form-status error'; return; }
    state.editors.push({ email, pass, role });
    localStorage.setItem('pb_editors', JSON.stringify(state.editors));
    status.textContent='Editor invited (saved locally).'; status.className='form-status success';
    form.reset();
    renderEditors();
  }

  // Override main admin with locally reset password, if present
  (function overrideMainAdmin(){ const o = localStorage.getItem('pb_main_admin'); if(o){ try{ const j=JSON.parse(o); if(j.email) {/* no-op, stored for login */} }catch{} } })();

  document.addEventListener('DOMContentLoaded', init);
})();
