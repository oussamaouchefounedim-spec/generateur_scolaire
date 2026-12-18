function universityContacts(parent,entry,data){
  link(parent,'Stipendium Hungaricum Apply',entry.url)
  if(entry.profile) link(parent,tr('Website'),entry.profile)
  add(parent,'small',data.checked_at)
  if(entry.campus?.links){
    add(parent,'h3',tr('University links'))
    for(const [label,url] of Object.entries(entry.campus.links)) link(parent,label,url)
    add(parent,'p',new Date(entry.campus.checked_at).toLocaleString(ar?'ar':'en-GB'))
  }
  add(parent,'p',entry.text).dir='auto'
}

async function openDirectory(){
  const body=$('directoryBody')
  body.replaceChildren()
  add(body,'p',tr('Loading…'))
  $('directory').showModal()
  try{
    const response=await fetch('./universities.json',{cache:'no-store'})
    if(!response.ok) throw Error(response.status)
    const data=await response.json()
    body.replaceChildren()
    const input=add(body,'input')
    input.type='search'
    input.placeholder=tr('University or city')
    input.setAttribute('aria-label',input.placeholder)
    const total=add(body,'p')
    const list=add(body,'div')
    for(const entry of data.institutions.sort((a,b)=>a.name.localeCompare(b.name,'en'))){
      const panel=add(list,'details')
      panel.dataset.query=norm([entry.name,entry.catalogue_name,...entry.city||[]].join(' '))
      add(panel,'summary',entry.name)
      if(entry.catalogue_name){
        for(const field of ['city','study_language','level','field']){
          if(entry[field].length) add(panel,'p',entry[field].map(tr).join(' · '))
        }
        const url='./?'+new URLSearchParams({institution:entry.catalogue_name})
        const view=add(panel,'a',countLabel(entry.programmes.length,'programmes')+' →')
        view.href=url+'#results'
        add(panel,'br')
      }
      if(!entry.catalogue_name) add(panel,'p',tr('No programmes in this search.'))
      universityContacts(panel,entry,data)
    }
    input.oninput=()=>{
      const query=norm(input.value.trim())
      let n=0
      for(const panel of list.children){
        panel.hidden=!panel.dataset.query.includes(query)
        if(!panel.hidden) n++
      }
      total.textContent=countLabel(n,'institutions')
    }
    input.oninput()
    input.focus()
  }catch{
    body.textContent=tr('Catalogue unavailable. Please reload.')
  }
}
$('directoryClose').onclick=()=>$('directory').close()
if(location.hash==='#universities') openDirectory()