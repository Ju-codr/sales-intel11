/* ══════════════════════════════════════════
   ENENSYS Sales Intelligence — script.js
   ══════════════════════════════════════════ */

// ── CONFIG ────────────────────────────────
const SUPABASE_URL     = 'https://ufloltyqkumtmvdhlkksx.supabase.co'
const SUPABASE_ANON    = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVmbG9seXFrdW10bXZkaGxra3N4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODA4OTk0MzAsImV4cCI6MjA5NjQ3NTQzMH0.pXBQa3pd5Ek5ciwazGdwYZLDUm_HWNoZpgPh_ad1yjc'
const ANTHROPIC_KEY    = '' // Ajouter ici quand disponible : 'sk-ant-...'
const ADMIN_EMAIL      = 'admin@enensys.com'
const ADMIN_PASSWORD   = 'SalesIntel2024!'

// ── INIT ──────────────────────────────────
const sb = supabase.createClient(SUPABASE_URL, SUPABASE_ANON)
let prospects = []
let currentProspect = null

// Masquer la bannière démo si clé présente
if (ANTHROPIC_KEY) {
  document.getElementById('demo-banner').style.display = 'none'
}

// Auto-login si session active
if (sessionStorage.getItem('si-auth')) {
  showApp()
}

// ── AUTH ──────────────────────────────────
function login () {
  const email    = document.getElementById('login-email').value.trim()
  const password = document.getElementById('login-password').value
  const errEl    = document.getElementById('auth-error')
  errEl.style.display = 'none'

  if (email === ADMIN_EMAIL && password === ADMIN_PASSWORD) {
    sessionStorage.setItem('si-auth', '1')
    showApp()
  } else {
    errEl.textContent = 'Email ou mot de passe incorrect'
    errEl.style.display = 'block'
  }
}

function logout () {
  sessionStorage.removeItem('si-auth')
  location.reload()
}

function showApp () {
  document.getElementById('auth-screen').style.display = 'none'
  document.getElementById('app').style.display = 'block'
  loadProspects()
}

// Enter sur le champ mot de passe
document.getElementById('login-password').addEventListener('keydown', e => {
  if (e.key === 'Enter') login()
})

// ── NAVIGATION ────────────────────────────
function showPage (page) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'))
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'))
  document.getElementById('page-' + page).classList.add('active')
  const nav = document.getElementById('nav-' + page)
  if (nav) nav.classList.add('active')
}

// ── SUPABASE ──────────────────────────────
async function loadProspects () {
  const { data, error } = await sb
    .from('prospects')
    .select('id,created_at,name,role,company,sector,offer,linkedin_url,score')
    .order('created_at', { ascending: false })

  if (error) {
    console.error('Supabase load error:', error.message)
    return
  }
  prospects = data || []
  renderDashboard()
  renderProspectsList()
}

async function createProspect () {
  const name    = document.getElementById('f-name').value.trim()
  const company = document.getElementById('f-company').value.trim()
  if (!name || !company) { alert('Nom et entreprise sont requis'); return }

  const btn = document.getElementById('btn-create')
  btn.disabled = true
  btn.textContent = 'Création...'

  const { data, error } = await sb
    .from('prospects')
    .insert({
      name,
      company,
      role:        document.getElementById('f-role').value,
      sector:      document.getElementById('f-sector').value,
      offer:       document.getElementById('f-offer').value,
      linkedin_url: document.getElementById('f-linkedin').value || null,
      score:       'unanalyzed',
    })
    .select()
    .single()

  btn.disabled = false
  btn.textContent = '+ Créer le prospect'

  if (error) {
    alert('Erreur Supabase : ' + error.message)
    return
  }
  closeModal()
  await loadProspects()
  openDetail(data.id)
}

async function deleteProspect () {
  if (!currentProspect) return
  if (!confirm('Supprimer ' + currentProspect.name + ' ?')) return
  await sb.from('prospects').delete().eq('id', currentProspect.id)
  currentProspect = null
  await loadProspects()
  showPage('dashboard')
}

// ── HELPERS ───────────────────────────────
function initials (name) {
  return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)
}

function scoreBadge (score) {
  const map = {
    high:       ['badge-high',       'Fort potentiel'],
    medium:     ['badge-medium',     'Potentiel moyen'],
    low:        ['badge-low',        'À qualifier'],
    unanalyzed: ['badge-unanalyzed', 'Non analysé'],
  }
  const [cls, label] = map[score] || map.unanalyzed
  return `<span class="badge ${cls}">${label}</span>`
}

// ── RENDER ────────────────────────────────
function renderDashboard () {
  document.getElementById('stat-total').textContent    = prospects.length
  document.getElementById('stat-high').textContent     = prospects.filter(p => p.score === 'high').length
  document.getElementById('stat-analyzed').textContent = prospects.filter(p => p.score !== 'unanalyzed').length
  document.getElementById('stat-recent').textContent   = prospects.filter(p =>
    Date.now() - new Date(p.created_at).getTime() < 7 * 864e5
  ).length
  document.getElementById('dashboard-cards').innerHTML = renderCards()
}

function renderProspectsList () {
  const n = prospects.length
  document.getElementById('prospects-count').textContent = n + ' prospect' + (n !== 1 ? 's' : '')
  document.getElementById('prospects-cards').innerHTML   = renderCards()
}

function renderCards () {
  if (!prospects.length) {
    return `<div class="empty">
      <div class="empty-icon">◉</div>
      <div class="empty-title">Aucun prospect</div>
      <div class="empty-desc">Ajoutez votre premier prospect pour commencer</div>
    </div>`
  }
  return `<div class="cards-grid">
    ${prospects.map(p => `
      <div class="prospect-card" onclick="openDetail('${p.id}')">
        <div class="card-top">
          <div class="avatar">${initials(p.name)}</div>
          <div>
            <div class="card-name">${p.name}</div>
            <div class="card-role">${p.role || ''}</div>
          </div>
        </div>
        <div class="card-company">🏢 <strong>${p.company}</strong>${p.sector ? ' · ' + p.sector : ''}</div>
        <div class="card-footer">
          ${scoreBadge(p.score)}
          ${p.score !== 'unanalyzed' ? '<span class="card-report-badge">✦ Rapport dispo</span>' : ''}
        </div>
      </div>`).join('')}
  </div>`
}

// ── DETAIL ────────────────────────────────
async function openDetail (id) {
  const { data, error } = await sb.from('prospects').select('*').eq('id', id).single()
  if (error || !data) return

  currentProspect = data

  document.getElementById('detail-avatar').textContent = initials(data.name)
  document.getElementById('detail-name').textContent   = data.name
  document.getElementById('detail-role').textContent   = [data.role, data.company].filter(Boolean).join(' · ')
  document.getElementById('detail-meta').innerHTML     =
    scoreBadge(data.score) +
    (data.sector ? `<span class="detail-meta-sector">${data.sector}</span>` : '')

  document.getElementById('detail-error').style.display      = 'none'
  document.getElementById('generating-progress').style.display = 'none'
  document.getElementById('btn-generate').disabled           = false
  document.getElementById('btn-generate').textContent        = data.report ? '↺ Regénérer' : '✦ Générer rapport IA'

  if (data.report) {
    renderReport(data.report)
    document.getElementById('no-report').style.display      = 'none'
    document.getElementById('report-section').style.display = 'block'
    document.getElementById('btn-export').style.display     = 'inline-flex'
    switchTab('overview')
  } else {
    document.getElementById('no-report').style.display      = 'block'
    document.getElementById('report-section').style.display = 'none'
    document.getElementById('btn-export').style.display     = 'none'
  }

  showPage('detail')
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'))
}

// ── GENERATE REPORT ───────────────────────
async function generateReport () {
  if (!currentProspect) return
  const p   = currentProspect
  const btn = document.getElementById('btn-generate')

  btn.disabled    = true
  btn.textContent = '⏳ Analyse...'
  document.getElementById('generating-progress').style.display = 'block'
  document.getElementById('detail-error').style.display        = 'none'

  const steps = [
    `Recherche web sur ${p.company}...`,
    'Analyse des actualités récentes...',
    'Identification des enjeux business...',
    'Construction du framework MEDDIC...',
    'Génération des questions SPIN...',
    'Finalisation du rapport...',
  ]
  let si = 0
  const tick = () => {
    document.getElementById('loading-step').textContent    = '● ' + steps[Math.min(si, steps.length - 1)]
    document.getElementById('progress-fill').style.width  = Math.round((si + 1) / steps.length * 88) + '%'
    si++
  }
  tick()
  const iv = setInterval(tick, 1600)

  try {
    let report
    if (ANTHROPIC_KEY) {
      report = await callAnthropic(p)
    } else {
      await new Promise(r => setTimeout(r, 3000))
      report = buildDemoReport(p)
    }

    const { data: updated, error } = await sb
      .from('prospects')
      .update({ report, score: report.score || 'medium' })
      .eq('id', p.id)
      .select()
      .single()

    if (error) throw new Error(error.message)

    currentProspect = updated
    prospects = prospects.map(x => x.id === updated.id ? { ...x, score: updated.score } : x)
    renderDashboard()
    renderProspectsList()

    clearInterval(iv)
    document.getElementById('generating-progress').style.display = 'none'
    btn.disabled    = false
    btn.textContent = '↺ Regénérer'

    renderReport(report)
    document.getElementById('no-report').style.display      = 'none'
    document.getElementById('report-section').style.display = 'block'
    document.getElementById('btn-export').style.display     = 'inline-flex'
    document.getElementById('detail-meta').innerHTML =
      scoreBadge(updated.score) +
      (p.sector ? `<span class="detail-meta-sector">${p.sector}</span>` : '')
    switchTab('overview')

  } catch (err) {
    clearInterval(iv)
    document.getElementById('generating-progress').style.display = 'none'
    document.getElementById('detail-error').textContent    = 'Erreur : ' + err.message
    document.getElementById('detail-error').style.display  = 'block'
    btn.disabled    = false
    btn.textContent = '✦ Réessayer'
  }
}

// ── ANTHROPIC ─────────────────────────────
async function callAnthropic (p) {
  const prompt = `Tu es expert en vente B2B pour ENENSYS. Analyse ce prospect et génère un rapport sales intelligence.
Prospect: ${p.name}, ${p.role} chez ${p.company} (secteur: ${p.sector})
Offre ENENSYS: ${p.offer}
${p.linkedin_url ? 'LinkedIn: ' + p.linkedin_url : ''}

Recherche des informations sur ${p.company} puis réponds UNIQUEMENT avec un JSON valide (sans markdown, sans backticks):
{"generated_at":"${new Date().toISOString()}","company_summary":"résumé 2-3 phrases","key_metrics":{"employees":"","revenue":"","growth":"","market_position":""},"recent_news":[{"title":"","date":"","impact":""}],"meddic":{"metrics":"","economic_buyer":"","decision_criteria":"","decision_process":"","identify_pain":"","champion":""},"spin":{"situation":["","",""],"problem":["","",""],"implication":["","",""],"need_payoff":["","",""]},"talking_points":["","",""],"risks":["",""],"score":"high"}`

  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type':    'application/json',
      'x-api-key':       ANTHROPIC_KEY,
      'anthropic-version': '2023-06-01',
      'anthropic-beta':  'web-search-2025-03-05',
    },
    body: JSON.stringify({
      model:      'claude-sonnet-4-20250514',
      max_tokens: 2000,
      tools:      [{ type: 'web_search_20250305', name: 'web_search' }],
      messages:   [{ role: 'user', content: prompt }],
    }),
  })

  const data = await res.json()
  let text = ''
  for (const block of data.content || []) {
    if (block.type === 'text') text += block.text
  }

  const clean = text.replace(/```json|```/g, '').trim()
  try {
    return JSON.parse(clean)
  } catch {
    const match = clean.match(/\{[\s\S]*\}/)
    if (!match) throw new Error('Réponse IA invalide')
    return JSON.parse(match[0])
  }
}

// ── DEMO REPORT ───────────────────────────
function buildDemoReport (p) {
  return {
    generated_at:    new Date().toISOString(),
    company_summary: `${p.company} est une organisation du secteur "${p.sector || 'non précisé'}". Ce rapport de démonstration a été généré sans clé API Anthropic. Ajoutez votre clé ANTHROPIC_KEY dans script.js pour obtenir de vraies analyses avec recherche web en temps réel.`,
    key_metrics: {
      employees:       'Mode démo',
      revenue:         'Mode démo',
      growth:          'Mode démo',
      market_position: 'Mode démo',
    },
    recent_news: [{
      title:  '⚠ Mode démonstration actif',
      date:   new Date().toLocaleDateString('fr-FR'),
      impact: `Ajoutez la clé ANTHROPIC_KEY pour générer de vraies analyses sur ${p.company} avec recherche web.`,
    }],
    meddic: {
      metrics:          `KPIs typiques : réduction des coûts, productivité, ROI. (Mode démo)`,
      economic_buyer:   `Le ${p.role || 'dirigeant'} ou son N+1 sont généralement les décideurs budget. (Mode démo)`,
      decision_criteria:`Coût total, intégration, support, références sectorielles. (Mode démo)`,
      decision_process: `Évaluation → validation budget → décision. Durée 3-6 mois. (Mode démo)`,
      identify_pain:    `Inefficacités opérationnelles, coûts élevés, manque de visibilité. (Mode démo)`,
      champion:         `${p.role || 'Responsable opérationnel'} en contact avec les problèmes quotidiens. (Mode démo)`,
    },
    spin: {
      situation:   [`Comment gérez-vous actuellement ce domaine chez ${p.company} ?`, `Quels outils utilisez-vous aujourd'hui ?`, `Combien de personnes sont impliquées ?`],
      problem:     [`Quelles difficultés rencontrez-vous avec votre système actuel ?`, `Y a-t-il des tâches manuelles qui ralentissent votre équipe ?`, `Avez-vous manqué des opportunités par manque de visibilité ?`],
      implication: [`Quel est l'impact sur vos résultats annuels ?`, `Si rien ne change, comment cela affectera vos objectifs ?`, `Combien cela coûte-t-il en temps et ressources chaque mois ?`],
      need_payoff: [`Quel serait le gain si vous résolviez ce problème ?`, `Quelle valeur représenterait une solution qui économise X heures/semaine ?`, `Comment cela changerait votre position face à la concurrence ?`],
    },
    talking_points: [
      `Mettre en avant le ROI rapide des solutions ENENSYS pour ${p.sector || 'ce secteur'}`,
      `Présenter des références clients similaires à ${p.company}`,
      `Proposer un pilote limité pour réduire le risque perçu`,
    ],
    risks: [
      `Budget potentiellement contraint — préparer une offre modulaire`,
      `Processus de décision long — identifier le champion interne tôt`,
    ],
    score: 'medium',
  }
}

// ── RENDER REPORT ─────────────────────────
function renderReport (r) {
  // Overview
  document.getElementById('r-summary').textContent = r.company_summary || ''

  const metricLabels = { employees: 'Effectifs', revenue: 'CA estimé', growth: 'Croissance', market_position: 'Position marché' }
  document.getElementById('r-metrics').innerHTML = Object.entries(r.key_metrics || {})
    .filter(([, v]) => v)
    .map(([k, v]) => `
      <div class="metric-item">
        <div class="metric-label">${metricLabels[k] || k}</div>
        <div class="metric-value">${v}</div>
      </div>`)
    .join('')

  document.getElementById('r-news').innerHTML = (r.recent_news || []).map(n => `
    <div class="news-item">
      <div class="news-title">${n.title}</div>
      <div class="news-date">${n.date}</div>
      <div class="news-impact">${n.impact}</div>
    </div>`).join('')

  // MEDDIC
  const meddicItems = [
    { key: 'metrics',          letter: 'M', label: 'Metrics',          desc: 'KPIs à améliorer',    bg: '#e8f5d0', color: '#5a8a1a' },
    { key: 'economic_buyer',   letter: 'E', label: 'Economic Buyer',   desc: 'Décideur budget',     bg: '#1a1a1a', color: '#8dc63f' },
    { key: 'decision_criteria',letter: 'D', label: 'Decision Criteria',desc: 'Critères de décision',bg: '#f0f0f0', color: '#444' },
    { key: 'decision_process', letter: 'D', label: 'Decision Process', desc: 'Processus',           bg: '#f5f5f5', color: '#555' },
    { key: 'identify_pain',    letter: 'I', label: 'Identify Pain',    desc: 'Douleurs identifiées',bg: '#fee2e2', color: '#dc2626' },
    { key: 'champion',         letter: 'C', label: 'Champion',         desc: 'Champion interne',    bg: '#e8f5d0', color: '#5a8a1a' },
  ]
  document.getElementById('r-meddic').innerHTML = meddicItems.map(item => `
    <div class="meddic-item">
      <div class="meddic-letter" style="background:${item.bg};color:${item.color}">${item.letter}</div>
      <div>
        <div class="meddic-key">${item.label} <span class="meddic-desc-label">— ${item.desc}</span></div>
        <div class="meddic-text">${(r.meddic || {})[item.key] || ''}</div>
      </div>
    </div>`).join('')

  // SPIN
  const spinItems = [
    { key: 'situation',  label: 'Situation',  desc: 'Comprendre le contexte actuel',  border: '#8dc63f' },
    { key: 'problem',    label: 'Problem',    desc: 'Identifier les problèmes',        border: '#f59e0b' },
    { key: 'implication',label: 'Implication',desc: 'Amplifier les conséquences',      border: '#ef4444' },
    { key: 'need_payoff',label: 'Need-Payoff',desc: 'Projeter la valeur de la solution',border: '#1a1a1a' },
  ]
  document.getElementById('r-spin').innerHTML = spinItems.map(item => `
    <div class="spin-item" style="border-left-color:${item.border}">
      <div class="spin-title">${item.label}</div>
      <div class="spin-desc">${item.desc}</div>
      ${((r.spin || {})[item.key] || []).map((q, i) => `
        <div class="spin-q">
          <span class="q-num">Q${i + 1}</span>${q}
        </div>`).join('')}
    </div>`).join('')

  // Brief
  document.getElementById('r-talking').innerHTML = (r.talking_points || []).map((t, i) => `
    <div class="talking-point">
      <div class="tp-num">${i + 1}</div>
      <div class="tp-text">${t}</div>
    </div>`).join('')

  document.getElementById('r-risks').innerHTML = (r.risks || []).map(risk => `
    <div class="risk-item">
      <span class="risk-dot">▲</span>${risk}
    </div>`).join('')
}

// ── TABS ──────────────────────────────────
function switchTab (id) {
  const ids = ['overview', 'meddic', 'spin', 'brief']
  document.querySelectorAll('.tab-btn').forEach((b, i) => b.classList.toggle('active', ids[i] === id))
  document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'))
  document.getElementById('tab-' + id).classList.add('active')
}

// ── MODAL ─────────────────────────────────
function openModal () {
  document.getElementById('modal').classList.add('open')
  setTimeout(() => document.getElementById('f-name').focus(), 100)
}

function closeModal () {
  document.getElementById('modal').classList.remove('open')
  ;['f-name', 'f-role', 'f-company', 'f-offer', 'f-linkedin'].forEach(id => {
    document.getElementById(id).value = ''
  })
  document.getElementById('f-sector').value = ''
}

document.getElementById('modal').addEventListener('click', e => {
  if (e.target === document.getElementById('modal')) closeModal()
})

// ── EXPORT ────────────────────────────────
function exportReport () {
  const p = currentProspect
  if (!p || !p.report) return
  const r = p.report

  const ml = { metrics: 'Metrics', economic_buyer: 'Economic Buyer', decision_criteria: 'Decision Criteria', decision_process: 'Decision Process', identify_pain: 'Identify Pain', champion: 'Champion' }
  const sl = { situation: 'Situation', problem: 'Problem', implication: 'Implication', need_payoff: 'Need-Payoff' }

  const lines = [
    'ENENSYS — RAPPORT SALES INTELLIGENCE',
    '='.repeat(52),
    `Prospect : ${p.name} — ${p.role} @ ${p.company}`,
    `Secteur  : ${p.sector}  |  Offre : ${p.offer}`,
    `Généré   : ${new Date(r.generated_at).toLocaleDateString('fr-FR')}`,
    '',
    '── RÉSUMÉ ──',
    r.company_summary,
    '',
    '── MEDDIC ──',
    ...Object.entries(r.meddic || {}).map(([k, v]) => `${ml[k] || k}:\n${v}`),
    '',
    '── SPIN ──',
    ...Object.entries(r.spin || {}).map(([k, qs]) =>
      `${sl[k] || k}:\n${(qs || []).map((q, i) => `${i + 1}. ${q}`).join('\n')}`
    ),
    '',
    '── POINTS CLÉS ──',
    ...(r.talking_points || []).map((t, i) => `${i + 1}. ${t}`),
    '',
    '── VIGILANCE ──',
    ...(r.risks || []).map(x => `• ${x}`),
  ]

  const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' })
  const a    = document.createElement('a')
  a.href     = URL.createObjectURL(blob)
  a.download = `ENENSYS_brief_${p.company.replace(/\s+/g, '_')}.txt`
  a.click()
}
