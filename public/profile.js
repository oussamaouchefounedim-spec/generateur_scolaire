const exams = new Map()
const cefr=['A1','A2','B1','B2','C1','C2']
function csvExams(r) {
  r.exams=Object.create(null)
  for(const name of known(r.other_language_certs).split(';').map(x=>x.trim()).filter(Boolean)) r.exams[name]={score:''}
  if(known(r.min_ielts)) r.exams.IELTS={score:r.min_ielts}
  if(known(r.min_toefl_ibt)) r.exams['TOEFL iBT']={score:r.min_toefl_ibt}
}
function prepareExams(){
  exams.clear()
  for(const r of study) for(const [name,info] of Object.entries(r.exams||{})){
    if(!exams.has(name)) exams.set(name,{count:0,num:false,level:false})
    const meta=exams.get(name)
    meta.count++
    if(cefr.includes(info.score)) meta.level=true
    else if(info.score) meta.num=true
  }
}
function profileControls(){
  const group=add($('options'),'fieldset','','profile')
  add(group,'legend','Language certificates')
  const waiver=add(group,'label','','check')
  const box=add(waiver,'input')
  box.type='checkbox'
  box.name='noCert'
  box.value='1'
  box.checked=active.has('noCert')
  add(waiver,'span','No language certificate required')
  add(waiver,'small')
  add(group,'small','Choose one or more. Any matching certificate counts.')
  const list=add(group,'div')
  const picker=add(group,'select')
  picker.dataset.facet='cert'
  picker.setAttribute('aria-label',tr('Add a certificate'))
  picker.add(new Option(tr('Add a certificate'),''))
  for(const name of [...exams.keys()].sort((a,b)=>a.localeCompare(b))) picker.add(new Option(name+' ('+exams.get(name).count+')',name))
  function choose(name) {
    if(!exams.has(name)) return
    const option=[...picker.options].find(o=>o.value===name)
    if(option.disabled) return
    option.disabled=true
    const meta=exams.get(name)
    const row=add(list,'div','','certrow')
    const h=add(row,'div','','row')
    add(h,'b',name).dir='ltr'
    const hidden=add(row,'input')
    hidden.type='hidden'
    hidden.name='cert'
    hidden.value=name
    button(h,'×',()=>{row.remove();option.disabled=false;liveUpdate()},'link').setAttribute('aria-label',tr('Remove')+' '+name)
    if(meta.num || meta.level) {
      const field=add(row,'label',tr('Your score')+' · '+tr('Optional'))
      const score=add(field,meta.level && !meta.num?'select':'input')
      score.name='score.'+name
      if(score.tagName==='SELECT') {
        score.add(new Option(tr('Any level'),''))
        for(const v of cefr) score.add(new Option(v,v))
      } else if(meta.level) {
        score.placeholder=tr('Number or CEFR level')
        score.pattern='([0-9]+([.,][0-9]+)?|[AaBbCc][12])'
      } else {
        score.type='number'
        score.step='any'
        score.min=0
        if(name.startsWith('IELTS')) score.max=9
      }
      score.value=active.get(score.name) || (active.get('cert')===name?active.get('score'):'') || ''
    } else add(row,'small',tr('No comparable score published'))
    picker.value=''
  }
  picker.onchange=()=>choose(picker.value)
  active.getAll('cert').forEach(choose)
  const g=add($('options'),'fieldset','','profile')
  add(g,'legend','Overall average')
  add(g,'small','Use your cumulative average across all years.')
  const line=add(g,'div','','grade')
  const average=add(line,'input')
  average.name='average'
  average.type='number'
  average.step='any'
  average.min=0
  average.placeholder=tr('Average')
  average.setAttribute('aria-label',tr('Overall average'))
  average.value=active.get('average') || ''
  const scale=add(line,'select')
  scale.name='scale'
  scale.setAttribute('aria-label',tr('Grading scale'))
  for(const n of [20,100,10,5,4]) scale.add(new Option('/ '+n,n))
  scale.value=active.get('scale') || 20
  scale.onchange=()=>{average.max=scale.value}
  scale.onchange()
  const label=add(g,'label','','check')
  const unknown=add(label,'input')
  unknown.type='checkbox'
  unknown.name='unknown'
  unknown.checked=active.has('unknown')
  add(label,'span','Include unpublished averages')
}
function profileMatch(r,p){
  if(p.get('average')){
    const percent=100*Number(p.get('average'))/Number(p.get('scale')||20)
    if(r.average_pct==null?!p.has('unknown'):percent+1e-8<r.average_pct) return false
  }
  const tests=p.getAll('cert')
  if(p.has('noCert') && r.no_certificate_evidence) return true
  if(p.has('noCert') && !tests.length) return false
  return !tests.length || tests.some(name=>{
    if(!Object.hasOwn(r.exams||{},name)) return false
    const need=r.exams[name].score
    const score=(p.get('score.'+name) || (tests.length===1?p.get('score'):'') || '').toUpperCase().replace(',','.')
    if(!score) return true
    if(!need) return false
    if(cefr.includes(need)) return cefr.indexOf(score)>=cefr.indexOf(need)
    return Number(score)>=Number(need)
  })
}
function profileTags(tags,r){
  if(r.no_certificate_evidence) add(tags,'span',tr('No language certificate required'),'b2')
  if(r.average_pct) add(tags,'span',tr('Overall average')+' ≥ '+r.average_pct+'%')
  else if(active.has('average')) add(tags,'span',tr('Average not published'))
  for(const name of active.getAll('cert')){
    const info=r.exams?.[name]
    if(!info) continue
    const tag=add(tags,'span',name+(info.score?' · '+info.score:''))
    tag.dir='ltr'
    tag.title=info.quote||''
  }
}
