'use strict'
const $ = id => document.getElementById(id)
const scholarships = ['Stipendium Hungaricum','Diaspora Scholarship','State Scholarship','Summer School programme']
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
const saved = new Set(JSON.parse(localStorage.getItem('savedProgrammes') || '[]'))
const saveKey=r=>r.program_id || r.program_url.split('/')[4]
function bookmark(card,r){
  const key=saveKey(r)
  const control=button(card,'',()=>{
    if(saved.has(key)) saved.delete(key)
    else saved.add(key)
    localStorage.setItem('savedProgrammes',JSON.stringify([...saved]))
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
  el.add(new Option('All',''))
  const counts=new Map()
  for (const row of rows) {
    const items=key==='country'?row.eligible || []:[row[key]]
    for (const item of items) counts.set(item,(counts.get(item)||0)+1)
  }
  for (const v of values) el.add(new Option(counts.has(v)?v+' ('+counts.get(v)+')':v,v))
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
    let group
    scholarships.forEach((value,i)=>{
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
      add(label,'small',rows.filter(r=>r.badges.includes(value)).length)
    })
    profileControls()
  }
}
function match(r,params) {
  for (const k of ['institution','city','field','level','study_language']) {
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
    add(body,'p','Source: Study Finder · Checked '+(r.detail_date || r.checked_on))
    if(!r.sections) add(body,'p','Full details are still syncing. Visit the official source above.')
    for (const key of ['min_ielts_evidence','min_toefl_ibt_evidence']) {
      if(r[key]) add(body,'p','Published wording: '+r[key])
    }
    const jump=add(body,'nav','','jump')
    for(const s of r.sections || []) {
      const heading=add(body,'h3',s.title)
      if(['Programme overview','Minimum requirements','Entry requirements','Scholarships','Contacts','How to apply'].includes(s.title)) {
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
  if(r.average_quote) add(body,'p',r.average_quote)
  translate(body)
  lastFocus=document.activeElement
  $('detail').showModal()
  $('detail').scrollTop=0
}
function navigate(params,scroll=true) {
  history.pushState(null,'','/?'+params)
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
      query.set('programme',r.program_id || r.program_url.split('/')[4])
      history.pushState({detail:true},'','/?'+query)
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
  countryMode=active.get('view')==='country'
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
  const key=$('sort').value || 'program_name'
  show=rows.filter(r=>match(r,active)).sort((a,b)=>(a[key]||'').localeCompare(b[key]||'') || a.program_name.localeCompare(b.program_name))
  $('count').textContent=number(show.length)+' programme'+(show.length===1?'':'s')
  const m=$('message')
  m.replaceChildren()
  if(countryMode) {
    add(m,'p','Full-degree eligibility is listed by course, not by university. Manual entries use field matches only.')
    const c=db.Countries.find(x=>x.country===active.get('country'))
    if(c) info(m,c)
  } else {
    const missing=study.filter(r=>!r.sections && !r.program_id).length
    if(missing) add(m,'p',missing+' programme details pending. Reload for updated fields and requirements.')
    if(active.has('cert')) add(m,'p','Matches are based on certificate mentions. Check the original requirements for conditions and exemptions.')
    if(active.has('average')) add(m,'p','Only published overall averages are compared. Percentage conversion is indicative.')
  }
  if(!show.length) add(m,'p',savedView && !saved.size?'Save programmes using the bookmark on each card.':'No matches. Try fewer filters or clear your search.')
  draw()
  translate(document.body)
  const id=active.get('programme')
  if(id) {
    const record=rows.find(r=>(r.program_id || r.program_url.split('/')[4])===id)
    if(record) details(record)
  } else if($('detail').open) $('detail').close()
}
function submit(event) {
  event.preventDefault()
  const p=new URLSearchParams()
  if (!$('filters').reportValidity()) return
  for (const [k,v] of new FormData($('filters'))) if(v && (k!=='scale' || $('filters').elements.average?.value)) p.append(k,v)
  if(active.has('view')) p.set('view',active.get('view'))
  if($('q').value.trim()) p.set('q',$('q').value.trim())
  if(!countryMode) p.set('sort',$('sort').value)
  if(innerWidth<=900 && !$('filters').hidden) $('toggle').click()
  navigate(p)
}
async function load() {
  const read=async path=>{
    const response=await fetch(path,{cache:'no-store'})
    if(!response.ok) throw Error(path)
    return response.json()
  }
  ;[study,db]=await Promise.all([read('/study'),read('/catalog')])
  $('stats').replaceChildren()
  for (const [n,name] of [[study.length,'programmes'],[distinct(study,'institution').length,'institutions'],[distinct(study,'city').length,'cities']]) {
    const stat=add($('stats'),'span')
    add(stat,'b',number(n))
    stat.append(' '+name)
  }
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
  for(const v of ['Engineering Science','Arts and Humanities',scholarships[0],'Summer schools','Economic Science','Natural Science','Arts']) {
    button($('popular'),v,()=>navigate(new URLSearchParams(v==='Summer schools'?{badge:scholarships[3]}:v===scholarships[0]?{badge:v}:{field:v})))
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
  $('countryView').onclick=()=>navigate('view=country')
  $('saved').onclick=()=>navigate('view=saved')
  $('clear').onclick=()=>navigate(active.has('view')?'view='+active.get('view'):'')
  $('close').onclick=()=>$('detail').close()
  $('detail').onclose=()=>{
    if(history.state?.detail) history.back()
    else if(active.has('programme')) {
      active.delete('programme')
      history.replaceState(null,'','/?'+active)
    }
    lastFocus?.focus()
  }
  $('toggle').onclick=()=>{
    $('filters').hidden=!$('filters').hidden
    $('toggle').setAttribute('aria-expanded',String(!$('filters').hidden))
  }
  if(innerWidth<=900) $('toggle').click()
  $('filters').onsubmit=$('search').onsubmit=$('sort').onchange=submit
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
