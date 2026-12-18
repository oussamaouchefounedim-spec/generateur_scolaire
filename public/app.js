'use strict'
const $ = id => document.getElementById(id)
const scholarships = ['','','','Summer School programme']
const known = x => x && x !== 'Not specified' ? x : ''
const norm = x => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
const number = n => n.toLocaleString('en-US')
const distinct = (rows,key) => [...new Set(rows.map(r=>known(r[key])).filter(Boolean))].sort((a,b)=>a.localeCompare(b))
const icons = [
'M2 8L12 3 22 8 12 13Z M6 10V16Q12 21 18 16V10M22 8V16',
'M21 12A9 9 0 1 1 3 12A9 9 0 1 1 21 12M3 12H21M12 3Q4 12 12 21Q20 12 12 3',
'M12 22S4 14 4 9A8 8 0 1 1 20 9Q20 14 12 22ZM15 9A3 3 0 1 1 9 9A3 3 0 1 1 15 9',
'M21 12A9 9 0 1 1 3 12A9 9 0 1 1 21 12M12 7V12L16 14']
let study, db, rows, countryMode, active, show, page, lastFocus
const saved = new Set(JSON.parse(localStorage.getItem('applySavedProgrammes') || '[]'))
const saveKey=r=>r.program_id || r.program_url.split('/').pop().split('-')[0]
function bookmark(card,r){
  const key=saveKey(r)
  const control=button(card,'',()=>{
    if(saved.has(key)) saved.delete(key)
    else saved.add(key)
    localStorage.setItem('applySavedProgrammes',JSON.stringify([...saved]))
    $('savedCount').textContent=saved.size
    update()
    if(active.get('view')==='saved') render()
  },'bookmark')
  control.innerHTML='<svg viewBox="0 0 24 24"><path d="M5 4Q5 3 6 3H18Q19 3 19 4V21L12 16 5 21Z"/></svg>'
  function update(){
    control.title=tr(saved.has(key)?'Remove bookmark':'Save programme')
    control.setAttribute('aria-label',control.title+' · '+r.program_name)
    control.setAttribute('aria-pressed',String(saved.has(key)))
  }
  update()
}
function add(parent,tag,text='',cls='') {
  const element = document.createElement(tag)
  element.textContent = text
  element.className = cls
  parent.append(element)
  return element
}
function button(parent,label,click,cls) {
  const b = add(parent,'button',label,cls)
  b.type = 'button'
  b.onclick = click
  return b
}
function link(parent,label,url) {
  if (!/^(https?:\/\/|mailto:)/i.test(url)) return
  const a = add(parent,'a',label,url.startsWith('mailto:')?'email':'')
  a.href = url
  a.target = '_blank'
  a.rel = 'noopener'
}
function select(key,label,values) {
  const el = add(add($('options'),'label',label),'select')
  el.name = key
  el.dataset.facet=key
  el.add(new Option('All',''))
  for (const v of values) el.add(new Option(v,v))
  el.value = active.get(key) || ''
  return el
}
function filters() {
  $('options').replaceChildren()
  if (countryMode) {
    select('country','Sending country or option',distinct(db.Countries,'country'))
  } else select('institution','Institution',distinct(rows,'institution'))
  select('level','Level of studies',distinct(rows,'level'))
  select('field','Study field',distinct(rows,'field'))
  if (!countryMode) {
    select('study_language','Language of instruction',distinct(rows,'study_language'))
    select('city','Location',distinct(rows,'city'))
    select('mode','Study mode',distinct(rows,'mode'))
    let group
    scholarships.forEach((value,i)=>{
      if(!value) return
      if (i===0 || i===3) {
        group = add($('options'),'fieldset')
        add(group,'legend',i===0?'Scholarship programmes':'Programme type')
      }
      const label = add(group,'label','','check')
      const box = add(label,'input')
      box.type = 'checkbox'
      box.name = 'badge'
      box.value = value
      box.checked = active.getAll('badge').includes(value)
      add(label,'span',value)
      add(label,'small')
    })
    profileControls()
  }
}
// Count each facet with the other filters applied, keeping alternatives visible.
function countLabel(n,label){
  const singular={programmes:'programme',institutions:'institution',cities:'city'}
  return number(n)+' '+(n===1 && !ar?singular[label]:tr(label))
}
function updateCounts(){
  const candidates=(...omit)=>{
    const params=new URLSearchParams(active)
    for(const key of omit) params.delete(key)
    return rows.filter(r=>match(r,params))
  }
  function totals(list){
    const institutions=new Set(), cities=new Set()
    for(const row of list){
      if(known(row.institution)) institutions.add(row.institution)
      if(known(row.city)) cities.add(row.city)
    }
    return [list.length,institutions.size,cities.size]
  }
  const stats=$('stats')
  stats.replaceChildren()
  const labels=countryMode?['programmes']:['programmes','institutions','cities']
  const counts=totals(show)
  labels.forEach((name,i)=>{
    const stat=add(stats,'span')
    add(stat,'b',number(counts[i]))
    stat.append(countLabel(counts[i],name).slice(number(counts[i]).length))
  })
  const hint=$('facetHint')
  hint.textContent=countryMode?tr('Counts show programmes.'):tr('Counts show programmes and distinct institutions.')
  for(const el of $('options').querySelectorAll('[data-facet]')){
    const key=el.dataset.facet
    const base=key==='cert'?candidates('cert','noCert'):candidates(key)
    const groups=new Map([['',base]])
    for(const r of base){
      let values=[r[key]]
      if(key==='country') values=r.eligible || db.Country_Fields.filter(c=>c.field===r.field).map(c=>c.country)
      if(key==='cert') values=Object.keys(r.exams||{})
      for(const value of values){
        if(!value) continue
        if(!groups.has(value)) groups.set(value,[])
        groups.get(value).push(r)
      }
    }
    const selected=active.getAll('cert')
    for(const option of el.options){
      const v=option.value
      if(!v && key==='cert') continue
      let matches=groups.get(v)||[]
      if(key==='cert' && selected.includes(v)){
        const only=new URLSearchParams(active)
        only.delete('noCert')
        only.set('cert',v)
        matches=matches.filter(r=>profileMatch(r,only))
      }
      const [n,u]=totals(matches)
      const extra=countryMode || key==='institution' && v || !n?'':' · '+u+' '+(ar?'جامعة':'univ.')
      option.text=tr(v||'All')+' ('+n+extra+')'
      option.disabled=!!v && ((!n && !option.selected) || (key==='cert' && selected.includes(v)))
    }
    if(key==='cert') setCheckCount($('filters').elements.noCert,base.filter(r=>r.no_certificate_evidence))
  }
  if(countryMode) return
  const funding=new URLSearchParams(active)
  const summer=new URLSearchParams(active)
  for(const badge of scholarships.slice(0,3)) funding.delete('badge',badge)
  summer.delete('badge',scholarships[3])
  for(const box of $('options').querySelectorAll('[name=badge]')){
    const params=box.value===scholarships[3]?summer:funding
    setCheckCount(box,rows.filter(r=>r.badges.includes(box.value) && match(r,params)))
  }
  function setCheckCount(box,list){
    const [n,u]=totals(list)
    const output=box.parentElement.querySelector('small')
    output.textContent=n+' · '+u
    output.title=countLabel(n,'programmes')+' · '+countLabel(u,'institutions')
    box.disabled=!n && !box.checked
  }
}
function match(r,params) {
  for (const k of ['institution','city','field','level','study_language','mode']) {
    if (params.get(k) && r[k]!==params.get(k)) return false
  }
  const country=params.get('country')
  if (country && !(r.eligible ? r.eligible.includes(country) : db.Country_Fields.some(c=>c.country===country && c.field===r.field))) return false
  const badges=params.getAll('badge')
  if (badges.includes(scholarships[3]) && !r.badges.includes(scholarships[3])) return false
  const funding=badges.filter(b=>b!==scholarships[3])
  if (funding.length && !funding.some(b=>r.badges.includes(b))) return false
  if (!profileMatch(r,params)) return false
  return norm(params.get('q')).trim().split(/\s+/).every(word=>r.search.includes(word))
}
function summary(parent,r) {
  add(parent,'p',known(r.institution) || r.official_area || '')
  const meta=add(parent,'div','','meta')
  ;[r.level,r.study_language,r.city,r.duration].forEach((value,i)=>{
    if (!known(value)) return
    const span=add(meta,'span')
    span.innerHTML='<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="'+icons[i]+'"/></svg>'
    span.append(value)
  })
  const tags=add(parent,'div','','tags')
  if(r.status) add(tags,'span',tr(r.status),'b3')
  profileTags(tags,r)
  for (const b of r.badges) add(tags,'span',b,'b'+scholarships.indexOf(b))
  for (const [label,key] of [['IELTS','min_ielts'],['TOEFL iBT','min_toefl_ibt']]) {
    if(known(r[key])) add(tags,'span',label+' ≥ '+r[key])
  }
}
function info(parent,data) {
  for(const [k,v] of Object.entries(data)) {
    if(!known(v) || typeof v!=='string' || ['search','program_name','program_url','digest'].includes(k) || k.endsWith('_id')) continue
    const p=add(parent,'p')
    add(p,'strong',k.replaceAll('_',' ')+': ')
    if(/^https?:\/\//i.test(v)) link(p,v,v)
    else p.append(v)
  }
}
function details(r) {
  const body=$('body')
  body.replaceChildren()
  $('source').href=r.program_url
  add(body,'h2',r.program_name)
  summary(body,r)
  if (r.program_id) {
    info(body,r)
    if(r.university) info(body,r.university)
    if(r.eligible) add(body,'p','Sending options: '+r.eligible.join(', '))
  } else {
    add(body,'p','Stipendium Hungaricum Apply · '+r.checked_on)
    if(!r.sections) add(body,'p','Full details are still syncing. Visit the official source above.')
    for (const key of ['min_ielts_evidence','min_toefl_ibt_evidence']) {
      if(r[key]) add(body,'p','Published wording: '+r[key])
    }
    const jump=add(body,'nav','','jump')
    for(const s of r.sections || []) {
      const heading=add(body,'h3',s.title)
      if(['Programme overview','Language requirements','Entry qualification','Other requirements','Overview','Programme structure'].includes(s.title)) {
        button(jump,s.title,()=>heading.scrollIntoView())
      }
      for (const [label,value] of s.pairs) {
        const p=add(body,'p')
        add(p,'strong',label+' · ')
        p.append(value)
      }
      if(s.text) add(body,'p',s.text)
      for(const [name,url] of s.links) link(body,(name || url)+' ↗',url)
    }
  }
  if(r.no_certificate_evidence) {
    add(body,'h3','No language certificate required')
    add(body,'p',r.no_certificate_evidence).dir='ltr'
    add(body,'p','Language skills may still be assessed during admission.')
  }
  if(r.average_quote) add(body,'p',r.average_quote)
  translate(body)
  lastFocus=document.activeElement
  $('detail').showModal()
  $('detail').scrollTop=0
}
function navigate(params,scroll=true) {
  history.pushState(null,'','./?'+params)
  render()
  if(scroll) document.querySelector('main').scrollIntoView()
}
function draw() {
  $('cards').replaceChildren()
  $('pages').replaceChildren()
  const total=Math.ceil(show.length/20)
  page=Math.min(total,Math.max(1,parseInt(active.get('page'))||1)) || 1
  for (const r of show.slice((page-1)*20,page*20)) {
    const card=add($('cards'),'article')
    button(add(card,'h3'),r.program_name,()=>{
      const query=new URLSearchParams(active)
      query.set('programme',saveKey(r))
      history.pushState({detail:true},'','./?'+query)
      details(r)
    })
    summary(card,r)
      if(!countryMode) bookmark(card,r)
  }
  function go(p) {
    active.set('page',p)
    navigate(active)
  }
  if(page>1) button($('pages'),'← Previous',()=>go(page-1))
  for(let i=1;i<=total;i++) {
    if(i===1 || i===total || Math.abs(i-page)<=2) {
      const b=button($('pages'),i,()=>go(i),i===page?'current':'')
      if(i===page) b.setAttribute('aria-current','page')
    } else if (Math.abs(i-page)===3) add($('pages'),'span','…')
  }
  if(page<total) button($('pages'),'Next →',()=>go(page+1))
}
function render() {
  active=new URLSearchParams(location.search)
  countryMode=false
  const savedView=active.get('view')==='saved'
  $('savedCount').textContent=saved.size
  $('saved').classList.toggle('active',savedView)
  $('all').classList.toggle('active',!countryMode && !savedView)
  $('countryView').classList.toggle('active',countryMode)
  rows=countryMode ? db.Programs : savedView ? study.filter(r=>saved.has(saveKey(r))) : study
  $('q').value=active.get('q') || ''
  $('sort').parentElement.hidden=countryMode
  $('sort').value=active.get('sort') || 'program_name'
  filters()
  updateResults()
  const id=active.get('programme')
  if(id) {
    const record=rows.find(r=>saveKey(r)===id)
    if(record) details(record)
  } else if($('detail').open) $('detail').close()
}
function updateResults(){
  const key=$('sort').value || 'program_name'
  show=rows.filter(r=>match(r,active)).sort((a,b)=>(a[key]||'').localeCompare(b[key]||'') || a.program_name.localeCompare(b.program_name))
  $('count').textContent=number(show.length)+' programme'+(show.length===1?'':'s')
  updateCounts()
  if(!countryMode) add($('count'),'small',countLabel(distinct(show,'institution').length,'institutions'))
  const m=$('message')
  m.replaceChildren()
  if(study.length) add(m,'p',tr('Apply snapshot')+' · '+study[0].checked_on+' · '+tr('Check current availability on the official portal.'))
  if(countryMode) {
    add(m,'p','Full-degree eligibility is listed by course, not by university. Manual entries use field matches only.')
    const c=db.Countries.find(x=>x.country===active.get('country'))
    if(c) info(m,c)
  } else {
    const missing=study.filter(r=>!r.sections && !r.program_id).length
    if(missing) add(m,'p',missing+' programme details pending. Reload for updated fields and requirements.')
    if(active.has('cert')) add(m,'p','Matches are based on certificate mentions. Check the original requirements for conditions and exemptions.')
    if(active.has('noCert')) {
      add(m,'p','Language skills may still be assessed during admission.')
      if(active.has('cert')) add(m,'p','Results include programmes without a required certificate or matching one of your selected certificates.')
    }
    if(active.has('average')) add(m,'p','Only published overall averages are compared. Percentage conversion is indicative.')
  }
  if(!show.length) add(m,'p',active.get('view')==='saved' && !saved.size?'Save programmes using the bookmark on each card.':'No matches. Try fewer filters or clear your search.')
  draw()
  translate(document.body)
}
function formParams(){
  const p=new URLSearchParams()
  for (const [k,v] of new FormData($('filters'))) if(v && (k!=='scale' || $('filters').elements.average?.value)) p.append(k,v)
  if(active.has('view')) p.set('view',active.get('view'))
  if($('q').value.trim()) p.set('q',$('q').value.trim())
  if(!countryMode) p.set('sort',$('sort').value)
  return p
}
function liveUpdate(){
  if(!$('filters').checkValidity()) return
  active=formParams()
  history.replaceState(null,'','./?'+active)
  updateResults()
}
function submit(event) {
  event.preventDefault()
  if (!$('filters').reportValidity()) return
  const p=formParams()
  if(innerWidth<=900 && !$('filters').hidden) $('toggle').click()
  navigate(p)
}
async function load() {
  const read=async path=>{
    const response=await fetch(path,{cache:'no-store'})
    if(!response.ok) throw Error(path)
    return response.json()
  }
  ;[study,db]=await Promise.all([read('./study.json'),read('./catalog.json')])
  for(const r of db.Programs) {
    r.badges=[]
    const u=db.Universities.find(u=>u.university_id===r.university_id)
    if(u) {
      Object.assign(r,{institution:u.name,city:u.city,university:u,duration:known(r.duration_semesters)?r.duration_semesters+' semesters':''})
      csvExams(r)
      study.push(r)
    }
  }
  for(const r of [...study,...db.Programs]) r.search=norm([r.program_name,r.institution,r.city,r.field,r.official_area,r.level,r.study_language,tr(r.field),tr(r.level),tr(r.study_language)].join(' '))
  for(const v of [...distinct(study,'field').filter(v=>v!=='not specified'),'Summer schools']) {
    button($('popular'),v,()=>navigate(new URLSearchParams(v==='Summer schools'?{badge:scholarships[3]}:{field:v})))
  }
  const more=button($('popular'),'…',()=>{
    const expanded=$('popular').classList.toggle('expanded')
    more.setAttribute('aria-expanded',String(expanded))
    more.textContent=expanded?'−':'…'
  },'more')
  more.setAttribute('aria-label',tr('More searches'))
  more.setAttribute('aria-expanded','false')
  prepareExams()
  $('all').onclick=()=>navigate('')
  $('countryView').onclick=()=>openDirectory()
  $('saved').onclick=()=>navigate('view=saved')
  $('clear').onclick=()=>navigate(active.has('view')?'view='+active.get('view'):'')
  $('close').onclick=()=>$('detail').close()
  $('detail').onclose=()=>{
    if(history.state?.detail) history.back()
    else if(active.has('programme')) {
      active.delete('programme')
      history.replaceState(null,'','./?'+active)
    }
    lastFocus?.focus()
  }
  $('toggle').onclick=()=>{
    $('filters').hidden=!$('filters').hidden
    $('toggle').setAttribute('aria-expanded',String(!$('filters').hidden))
  }
  if(innerWidth<=900) $('toggle').click()
  $('filters').onsubmit=$('search').onsubmit=$('sort').onchange=submit
  $('filters').onchange=liveUpdate
  $('filters').oninput=e=>{
    if(e.target.matches('input[type=number],input:not([type])')) liveUpdate()
  }
  $('q').oninput=liveUpdate
  window.onpopstate=()=>{
    const next=new URLSearchParams(location.search)
    if($('detail').open && !next.has('programme')) {
      active=next
      $('detail').close()
    } else render()
  }
  render()
}
load().catch(error=>{
  console.error(error)
  $('count').textContent='Catalogue unavailable. Please reload.'
  translate(document.body)
})
