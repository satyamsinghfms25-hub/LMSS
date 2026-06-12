const storageKey = 'leads_v1'
let editingId = null
let firebaseEnabled = false
let currentUser = null

function qs(id){return document.getElementById(id)}

function normalizeInstagramUrl(value){
  if(!value) return ''
  value = value.trim()
  if(value.includes('instagram.com')){
    return value.startsWith('http') ? value : 'https://'+value.replace(/^https?:\/\//,'')
  }
  return 'https://instagram.com/'+value.replace(/^@/,'')
}

// Firestore-backed functions: when firebase is enabled these will be used
async function fbLoadLeads(){
  const db = firebase.firestore()
  const snapshot = await db.collection('leads').where('uid','==', currentUser.uid).orderBy('createdAt','desc').get()
  return snapshot.docs.map(d=> ({id:d.id, ...d.data()}))
}

async function fbSaveLead(lead){
  const db = firebase.firestore()
  const id = lead.id || Date.now().toString()
  await db.collection('leads').doc(id).set({...lead, uid: currentUser.uid, createdAt: firebase.firestore.FieldValue.serverTimestamp()})
}

async function fbDeleteLead(id){
  const db = firebase.firestore()
  await db.collection('leads').doc(id).delete()
}

function loadLeadsLocal(){
  const raw = localStorage.getItem(storageKey)
  return raw ? JSON.parse(raw) : []
}

function saveLeadsLocal(list){
  localStorage.setItem(storageKey, JSON.stringify(list))
}

function renderFromList(list){
  const ul = qs('leadsList')
  ul.innerHTML = ''
  if(!list || list.length===0){
    ul.innerHTML = '<li class="lead-item">No leads yet.</li>'
    return
  }
  list.forEach(lead=>{
    const li = document.createElement('li')
    li.className = 'lead-item'
    const meta = document.createElement('div')
    meta.className = 'lead-meta'
    const h = document.createElement('h3')
    h.textContent = lead.name || '(no name)'
    const p = document.createElement('p')
    const insta = normalizeInstagramUrl(lead.instagram)
    p.innerHTML = `Source: ${lead.source || 'Unknown'} • <a href="${insta}" target="_blank" rel="noopener">Open Instagram</a>`
    meta.appendChild(h)
    meta.appendChild(p)

    if(lead.custom && Object.keys(lead.custom).length){
      const dl = document.createElement('div')
      dl.style.marginTop='8px'
      for(const k of Object.keys(lead.custom)){
        const el = document.createElement('div')
        el.textContent = `${k}: ${lead.custom[k]}`
        el.style.color = '#374151'
        el.style.fontSize = '13px'
        dl.appendChild(el)
      }
      meta.appendChild(dl)
    }

    const actions = document.createElement('div')
    actions.className = 'lead-actions'
    const editBtn = document.createElement('button')
    editBtn.textContent = 'Edit'
    editBtn.onclick = ()=> startEdit(lead.id)
    const delBtn = document.createElement('button')
    delBtn.textContent = 'Delete'
    delBtn.onclick = ()=> deleteLead(lead.id)
    actions.appendChild(editBtn)
    actions.appendChild(delBtn)

    li.appendChild(meta)
    li.appendChild(actions)
    ul.appendChild(li)
  })
}

function addCustomField(label='',value=''){
  const div = document.createElement('div')
  div.className = 'custom-row'
  const labelInput = document.createElement('input')
  labelInput.placeholder = 'Question (e.g., Budget)'
  labelInput.value = label
  const valueInput = document.createElement('input')
  valueInput.placeholder = 'Answer'
  valueInput.value = value
  const rem = document.createElement('button')
  rem.type = 'button'
  rem.textContent = 'Remove'
  rem.onclick = ()=> div.remove()
  div.appendChild(labelInput)
  div.appendChild(valueInput)
  div.appendChild(rem)
  qs('customList').appendChild(div)
}

function collectCustom(){
  const rows = qs('customList').querySelectorAll('.custom-row')
  const out = {}
  rows.forEach(r=>{
    const inputs = r.querySelectorAll('input')
    const k = inputs[0].value.trim()
    const v = inputs[1].value.trim()
    if(k) out[k]=v
  })
  return out
}

function clearForm(){
  qs('name').value = ''
  qs('instagram').value = ''
  qs('sourceSelect').value = 'Instagram'
  qs('newSource').value = ''
  qs('newSource').classList.add('hidden')
  qs('customList').innerHTML = ''
  editingId = null
  qs('saveBtn').textContent = 'Save Lead'
}

async function startEdit(id){
  let lead = null
  if(firebaseEnabled){
    const list = await fbLoadLeads()
    lead = list.find(l=>l.id===id)
  } else {
    lead = loadLeadsLocal().find(l=>l.id===id)
  }
  if(!lead) return
  qs('name').value = lead.name||''
  qs('instagram').value = lead.instagram||''
  if([...qs('sourceSelect').options].some(o=>o.value===lead.source)){
    qs('sourceSelect').value = lead.source
    qs('newSource').classList.add('hidden')
  } else {
    qs('sourceSelect').value = '__add_new__'
    qs('newSource').classList.remove('hidden')
    qs('newSource').value = lead.source
  }
  qs('customList').innerHTML = ''
  if(lead.custom) for(const k of Object.keys(lead.custom)) addCustomField(k, lead.custom[k])
  editingId = id
  qs('saveBtn').textContent = 'Update Lead'
  window.scrollTo({top:0,behavior:'smooth'})
}

async function deleteLead(id){
  if(!confirm('Delete this lead?')) return
  if(firebaseEnabled){
    await fbDeleteLead(id)
    const list = await fbLoadLeads()
    renderFromList(list)
  } else {
    const list = loadLeadsLocal().filter(l=>l.id!==id)
    saveLeadsLocal(list)
    renderFromList(list)
  }
}

async function refreshAndRender(){
  if(firebaseEnabled && currentUser){
    const list = await fbLoadLeads()
    renderFromList(list)
  } else {
    renderFromList(loadLeadsLocal())
  }
}

document.addEventListener('DOMContentLoaded', ()=>{
  // initialize firebase if config provided
  if(window.FIREBASE_CONFIG){
    try{
      firebase.initializeApp(window.FIREBASE_CONFIG)
      firebaseEnabled = true
    }catch(e){
      console.warn('Firebase init failed', e)
      firebaseEnabled = false
    }
  }

  if(firebaseEnabled){
    const auth = firebase.auth()
    auth.onAuthStateChanged(async user=>{
      currentUser = user
      if(user){
        qs('userLabel').textContent = `Signed in: ${user.email}`
        qs('signInBtn').classList.add('hidden')
        qs('signOutBtn').classList.remove('hidden')
        await refreshAndRender()
      } else {
        qs('userLabel').textContent = 'Not signed in'
        qs('signInBtn').classList.remove('hidden')
        qs('signOutBtn').classList.add('hidden')
        renderFromList(loadLeadsLocal())
      }
    })

    qs('signInBtn').addEventListener('click', ()=>{
      const provider = new firebase.auth.GoogleAuthProvider()
      auth.signInWithPopup(provider).catch(err=>alert(err.message))
    })
    qs('signOutBtn').addEventListener('click', ()=> firebase.auth().signOut())
  } else {
    // hide sign out button if firebase not enabled
    qs('signOutBtn').classList.add('hidden')
  }

  // wire UI
  qs('addCustom').addEventListener('click', ()=> addCustomField())

  qs('sourceSelect').addEventListener('change', e=>{
    if(e.target.value==='__add_new__') qs('newSource').classList.remove('hidden')
    else qs('newSource').classList.add('hidden')
  })

  qs('leadForm').addEventListener('submit', async e=>{
    e.preventDefault()
    const name = qs('name').value.trim()
    const instagram = qs('instagram').value.trim()
    let source = qs('sourceSelect').value
    if(source==='__add_new__') source = qs('newSource').value.trim() || 'Other'
    const custom = collectCustom()

    if(firebaseEnabled && currentUser){
      const lead = {id: editingId || Date.now().toString(), name, instagram, source, custom}
      await fbSaveLead(lead)
      clearForm()
      const list = await fbLoadLeads()
      renderFromList(list)
    } else {
      const leads = loadLeadsLocal()
      if(editingId){
        const idx = leads.findIndex(l=>l.id===editingId)
        if(idx>-1) leads[idx] = {...leads[idx], name, instagram, source, custom}
      } else {
        leads.unshift({id: Date.now().toString(), name, instagram, source, custom})
      }
      saveLeadsLocal(leads)
      clearForm()
      renderFromList(leads)
    }
  })

  qs('clearBtn').addEventListener('click', ()=> clearForm())

  qs('exportBtn').addEventListener('click', async ()=>{
    if(firebaseEnabled && currentUser){
      const leads = await fbLoadLeads()
      const data = JSON.stringify(leads, null, 2)
      const blob = new Blob([data], {type:'application/json'})
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = 'leads.json'
      a.click()
      URL.revokeObjectURL(url)
    } else {
      const data = localStorage.getItem(storageKey) || '[]'
      const blob = new Blob([data], {type:'application/json'})
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = 'leads.json'
      a.click()
      URL.revokeObjectURL(url)
    }
  })

  qs('importFile').addEventListener('change', async e=>{
    const f = e.target.files[0]
    if(!f) return
    try{
      const text = await f.text()
      const parsed = JSON.parse(text)
      if(!Array.isArray(parsed)) throw new Error('Invalid format')
      if(firebaseEnabled && currentUser){
        // save each lead to firestore
        for(const l of parsed){
          const lead = {id: l.id || Date.now().toString(), name: l.name||'', instagram: l.instagram||'', source: l.source||'Other', custom: l.custom||{}}
          await fbSaveLead(lead)
        }
        const list = await fbLoadLeads()
        renderFromList(list)
      } else {
        const existing = loadLeadsLocal()
        const merged = [...parsed, ...existing]
        saveLeadsLocal(merged)
        renderFromList(merged)
      }
      e.target.value = ''
    }catch(err){
      alert('Failed to import: '+err.message)
    }
  })

  qs('clearAll').addEventListener('click', async ()=>{
    if(!confirm('Clear all leads? This cannot be undone.')) return
    if(firebaseEnabled && currentUser){
      const list = await fbLoadLeads()
      for(const l of list) await fbDeleteLead(l.id)
      renderFromList([])
    } else {
      localStorage.removeItem(storageKey)
      renderFromList([])
    }
  })

  // initial render
  refreshAndRender()
})
