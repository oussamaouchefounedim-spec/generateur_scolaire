const language=document.getElementById('lang')
language.value=localStorage.getItem('finderLanguage')==='ar'?'ar':'en'
const ar=language.value==='ar'
language.onchange=()=>{
  localStorage.setItem('finderLanguage',language.value)
  if(document.querySelector('#options select') && document.getElementById('filters').checkValidity()){
    const p=new URLSearchParams()
    for (const [k,v] of new FormData(document.getElementById('filters'))) if(v) p.append(k,v)
    if(active.has('view')) p.set('view',active.get('view'))
    if($('q').value.trim()) p.set('q',$('q').value.trim())
    if(!countryMode) p.set('sort',$('sort').value)
    history.replaceState(null,'','./?'+p)
  }
  location.reload()
}
const words={
  'Study mode':'نمط الدراسة','full degree studies':'دراسة للحصول على درجة كاملة','partial/exchange studies':'دراسة جزئية أو تبادل','summer courses':'دورات صيفية','University links':'روابط الجامعة',
  'Not available for applying at the moment':'التقديم غير متاح حاليًا','Application period has ended':'انتهت فترة التقديم','No programmes in this search.':'لا توجد برامج في نتائج هذا البحث.',
  'Apply snapshot':'بيانات بوابة التقديم','Check current availability on the official portal.':'تحقق من توفر التقديم على البوابة الرسمية.',
  'Language requirements':'متطلبات اللغة','Entry qualification':'المؤهل المطلوب','Programme structure':'هيكل البرنامج','Other requirements':'متطلبات أخرى','Overview':'نظرة عامة','Study location':'مكان الدراسة','Area of study':'مجال الدراسة','Study language':'لغة الدراسة','Nominal duration':'المدة المقررة','Career opportunities':'فرص العمل','Short Course':'دورة قصيرة','One Tier Master':'ماجستير متكامل',
  'University directory':'دليل الجامعات','University or city':'الجامعة أو المدينة','Close':'إغلاق','Scholarship coordinators':'منسقو المنحة','Official directory':'الدليل الرسمي',
  'Counts show programmes and distinct institutions.':'الأرقام تعرض عدد البرامج ثم عدد الجامعات دون تكرار.',
  'Counts show programmes.':'الأرقام تعرض عدد البرامج.',
  'No language certificate required':'لا تُشترط شهادة لغة',
  'Language skills may still be assessed during admission.':'قد تُقيَّم مهاراتك اللغوية أثناء إجراءات القبول.',
  'Results include programmes without a required certificate or matching one of your selected certificates.':'تشمل النتائج البرامج التي لا تشترط شهادة لغة أو التي تطابق إحدى الشهادات المختارة.',
  'Name (A–Z)':'اسم البرنامج','More searches':'بحث إضافي',
  'Find your study':'ابحث عن برنامجك','programme in':'الدراسي في','Hungary':'المجر','Popular':'الأكثر بحثًا','Saved':'المحفوظات','Filters':'الفلاتر','Save programme':'حفظ البرنامج','Remove bookmark':'إزالة من المحفوظات','Save programmes using the bookmark on each card.':'احفظ البرامج باستخدام رمز الحفظ على كل بطاقة.',
'Study Finder':'دليل الدراسة','Hungarian higher education':'التعليم العالي في المجر','Official application ↗':'التقديم الرسمي ↖',
'Find your study programme in Hungary':'ابحث عن برنامجك الدراسي في المجر',
'Explore degrees, scholarships and entry requirements at Hungarian universities and colleges.':'تعرّف على البرامج الدراسية والمنح وشروط القبول في الجامعات والكليات المجرية.',
'Loading the catalogue…':'جارٍ تحميل الدليل…','Search':'بحث','Skip to results':'انتقل إلى النتائج',
'programmes':'برنامجًا','institutions':'مؤسسة تعليمية','cities':'مدينة',
'Study programmes':'البرامج الدراسية','Eligibility by country':'الأهلية حسب البلد','Clear all':'مسح الكل','Apply filters':'تطبيق الفلاتر',
'Sort by':'الترتيب حسب','Programme name (A–Z)':'اسم البرنامج (أ–ي)','Institution':'المؤسسة التعليمية','Location':'المدينة','All':'الكل',
'Level of studies':'المستوى الدراسي','Study field':'مجال الدراسة','Language of instruction':'لغة التدريس','Scholarship programmes':'برامج المنح','Programme type':'نوع البرنامج',
'Sending country or option':'البلد أو الجهة المرسلة','Summer School programme':'برنامج المدرسة الصيفية','Summer schools':'المدارس الصيفية','State Scholarship':'المنحة الحكومية','Diaspora Scholarship':'منحة الشتات المجري',
'Language certificates':'شهادات اللغة','Choose one or more. Any matching certificate counts.':'اختر شهادة واحدة أو أكثر. تكفي مطابقة إحداها.',
'Add a certificate':'إضافة شهادة','Remove':'حذف','Optional':'اختياري','Your score':'نتيجتك','Any level':'جميع المستويات','Number or CEFR level':'درجة أو مستوى CEFR',
'No comparable score published':'لا توجد درجة منشورة قابلة للمقارنة','Overall average':'المعدل العام','Average':'المعدل','Grading scale':'سلم التنقيط',
'Use your cumulative average across all years.':'أدخل المعدل التراكمي لجميع سنوات الدراسة.','Include unpublished averages':'إظهار البرامج التي لم تنشر الحد الأدنى أيضًا','Average not published':'المعدل المطلوب غير منشور',
'Matches are based on certificate mentions. Check the original requirements for conditions and exemptions.':'تعتمد النتائج على الشهادات المذكورة. راجع الشروط الأصلية للتحقق من الاستثناءات.',
'Only published overall averages are compared. Percentage conversion is indicative.':'تقتصر المقارنة على المعدلات العامة المنشورة. التحويل إلى نسبة مئوية تقريبي.',
'No matches. Try fewer filters or clear your search.':'لا توجد نتائج مطابقة. جرّب تقليل الفلاتر أو مسح البحث.',
'Full-degree eligibility is listed by course, not by university. Manual entries use field matches only.':'تُعرض أهلية المنحة حسب البرنامج دون تحديد الجامعة. تعتمد السجلات اليدوية على مجال الدراسة فقط.',
'← Previous':'السابق →','Next →':'← التالي','← Back to results':'العودة إلى النتائج →','Official source ↗':'المصدر الرسمي ↖',
'Programme overview':'نظرة عامة على البرنامج','Description':'الوصف','Entry requirements':'شروط القبول','Minimum requirements':'الحد الأدنى للمتطلبات','Contacts':'جهات الاتصال','Scholarships':'المنح الدراسية',
'Selection and entrance examination process':'آلية الاختيار وامتحان القبول','General contact (self-financed studies)':'التواصل العام للدراسة على النفقة الخاصة','Stipendium Hungaricum contact':'التواصل بشأن المنحة المجرية','Diaspora Scholarship Programme contact':'التواصل بشأن منحة الشتات',
'Summer school details':'تفاصيل المدرسة الصيفية','How to apply':'كيفية التقديم','Who can apply':'من يمكنه التقديم','The scholarship covers':'ما تغطيه المنحة',
'Faculty':'الكلية','Qualification':'المؤهل','Duration':'المدة','Links':'الروابط','Name':'الاسم','Position':'المنصب','E-mail':'البريد الإلكتروني','Website':'الموقع الإلكتروني','Entrance examination':'امتحان القبول','Type of entrance examination':'نوع امتحان القبول','Place of examination':'مكان الامتحان',
'Minimum language proficiency (oral)':'المستوى اللغوي المطلوب شفهيًا','Minimum language proficiency (written)':'المستوى اللغوي المطلوب كتابيًا',
'Preparatory year':'سنة تحضيرية','Specialisation year':'سنة التخصص','Minimum number of students':'الحد الأدنى لعدد الطلاب','Maximum number of students':'الحد الأقصى لعدد الطلاب',
'English':'الإنجليزية','German':'الألمانية','Hungarian':'المجرية','French':'الفرنسية','Spanish':'الإسبانية','Italian':'الإيطالية','Russian':'الروسية',
'Doctoral':'دكتوراه','PhD':'دكتوراه','Bachelor':'بكالوريوس','Master':'ماجستير','One-tier Master':'ماجستير متكامل','Certificate':'شهادة','Non-degree':'دون درجة علمية','Postgraduate':'دراسات عليا',
'Arts and Humanities':'الآداب والعلوم الإنسانية','Engineering Science':'العلوم الهندسية','Economic Science':'العلوم الاقتصادية','Natural Science':'العلوم الطبيعية','Arts':'الفنون','Computer Science and Information Technology':'علوم الحاسوب وتكنولوجيا المعلومات','Agricultural Science':'العلوم الزراعية','Legal Science':'العلوم القانونية','Social Science':'العلوم الاجتماعية','Medical and Health Science':'العلوم الطبية والصحية','Health Science':'العلوم الصحية','Informatics':'المعلوماتية','Summer School':'المدرسة الصيفية','University Preparatory':'التحضير الجامعي','Teacher Training':'تكوين المعلمين','Sport Science':'علوم الرياضة','Religion and Theology':'الدين واللاهوت','Art Education':'التربية الفنية','Political Science and Public Governance':'العلوم السياسية والإدارة العامة',
'Business & Economics':'الأعمال والاقتصاد','Engineering':'الهندسة','Medicine':'الطب','Law':'القانون','Agriculture':'الزراعة','Computer Science':'علوم الحاسوب','Humanities':'العلوم الإنسانية','Natural Sciences':'العلوم الطبيعية','Social Sciences':'العلوم الاجتماعية','Education':'التربية','Health Sciences':'العلوم الصحية','Arts & Design':'الفنون والتصميم','Other':'أخرى',
'Yes':'نعم','No':'لا','Online':'عن بُعد','Oral':'شفهي','Written':'كتابي','Loading…':'جارٍ التحميل…','Catalogue unavailable. Please reload.':'الدليل غير متاح. أعد تحميل الصفحة.',
'country':'البلد','country_page_url':'صفحة البلد','checked_on':'تاريخ التحقق','sending_org_name':'الجهة المرسلة','org_email':'البريد الإلكتروني','org_phone':'الهاتف','org_address':'العنوان','org_website':'الموقع','program_name':'اسم البرنامج','field':'المجال','official_area':'المجال الرسمي','level':'المستوى',
'Unofficial, independent search tool · Data from':'محرك بحث مستقل وغير رسمي · البيانات من','and':'و','. Confirm requirements with the institution.':'تحقّق من الشروط لدى المؤسسة التعليمية.'
}
Object.assign(words,{
  'Educational Science':'علوم التربية','Fine Art':'الفنون الجميلة','Food Science':'علوم الأغذية','Theology':'اللاهوت','Political Science and Military Science':'العلوم السياسية والعسكرية','Language program (intensive course)':'برنامج لغوي مكثف','Language program (preparatory)':'برنامج لغوي تحضيري',
  'Bulgarian':'البلغارية','Slovenian':'السلوفينية','Romanian':'الرومانية','Portuguese':'البرتغالية','Danish':'الدنماركية','Swedish':'السويدية','Norwegian':'النرويجية','Ukrainian':'الأوكرانية','Polish':'البولندية','Dutch':'الهولندية','Serbian':'الصربية','Slovak':'السلوفاكية','Czech':'التشيكية','Croatian':'الكرواتية','Chinese':'الصينية'
})
function tr(v){return ar && Object.hasOwn(words,v)?words[v]:v}
if(ar){
  const enNames=new Intl.DisplayNames(['en'],{type:'region',fallback:'none'})
  const arNames=new Intl.DisplayNames(['ar'],{type:'region',fallback:'none'})
  for(const a of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') for(const b of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'){
    const name=enNames.of(a+b)
    if(name && arNames.of(a+b)) words[name]=arNames.of(a+b)
  }
}
function translate(root){
  if(!ar) return
  const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT)
  let node
  while((node=walker.nextNode())){
    const key=node.data.trim()
    if(!key || node.parentElement.closest('#lang,script,svg')) continue
    let translated=tr(key)
    if(key.startsWith('☷')) translated='☷ الفلاتر'
    else if(/^([0-9,]+) programmes?$/.test(key)) translated=key.split(' ')[0]+' برنامجًا'
    else if(/^Showing /.test(key)) translated=key.replace('Showing','عرض').replace(' of ',' من ')
    else if(/^\d+ semesters?$/.test(key)) translated=key.split(' ')[0]+' فصول دراسية'
    else if(key.startsWith('Source: Study Finder')) translated=key.replace('Source: Study Finder · Checked','المصدر: Study Finder · تاريخ التحقق')
    else if(key.startsWith('Sending options:')) translated=key.replace('Sending options:','جهات الإرسال:')
    else if(key.startsWith('Published wording:')) translated=key.replace('Published wording:','النص الرسمي:')
    else if(key.endsWith(' ·') || key.endsWith(':')) translated=tr(key.slice(0,-1).trim())+' '+key.slice(-1)
    else if(node.parentElement.tagName==='OPTION') translated=key.replace(/^(.+) (\(\d+\))$/,(_,label,n)=>tr(label)+' '+n)
    if(/^(English|French|Hungarian|Romanian|Dutch)(?:,|\/| and )/.test(key) && !node.parentElement.closest('h2,h3,[name=institution]')) translated=key.replace(/\b[A-Za-z]+\b/g,tr)
    if(translated!==key) node.data=node.data.replace(key,translated)
  }
}
if(ar){
  document.documentElement.lang='ar'
  document.documentElement.dir='rtl'
  document.title='دليل الدراسة في المجر'
  document.getElementById('q').placeholder='البرنامج أو المجال أو المدينة…'
  document.getElementById('q').setAttribute('aria-label','بحث بالكلمات المفتاحية')
  document.getElementById('pages').setAttribute('aria-label','صفحات النتائج')
  translate(document.body)
}
