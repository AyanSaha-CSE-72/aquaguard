import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Activity, AlertTriangle, ArrowDownRight, ArrowRight, ArrowUpRight, Beaker, Check,
  ChevronDown, CircleHelp, Clock3, Droplets, FlaskConical, Gauge, Globe2, History,
  Info, LayoutDashboard, Moon, Network, Plus, ShieldCheck, Sun, Upload, Waves,
} from 'lucide-react'
import {
  Area, AreaChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer,
  Tooltip, XAxis, YAxis,
} from 'recharts'
import { Background, Controls, ReactFlow, type Edge, type Node } from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import type {
  AssessmentInput, AssessmentResult, DashboardSummary, NetworkResponse, RiskCategory,
} from './types'

const API = import.meta.env.VITE_API_URL || 'http://localhost:8000'
type Page = 'overview' | 'assess' | 'simulation' | 'network' | 'history'
type Language = 'en' | 'bn'

const copy = {
  en: {
    overview: 'Overview', assess: 'Assess water', simulation: 'What-if lab', network: 'Bayesian network', history: 'Assessment history',
    workspace: 'WORKSPACE', decisionSupport: 'DECISION SUPPORT', waterIntelligence: 'Water intelligence',
    preliminary: 'PRELIMINARY RISK SCREENING', title: 'Understand your water,', titleAccent: 'with more certainty.',
    subtitle: 'AquaGuard combines water-quality observations and local context to estimate potential contamination risk — and shows where uncertainty remains.',
    assessNow: 'Start an assessment', exploreModel: 'Explore the model', liveModel: 'LIVE BAYESIAN MODEL',
    totalAssessments: 'Total assessments', avgRisk: 'Average estimated risk', missingData: 'Assessments with gaps', riskDistribution: 'Risk distribution',
    recentActivity: 'Recent assessments', viewHistory: 'View history', noAssessments: 'No assessments yet', startFirst: 'Run your first water assessment to see real results here.',
    latestAssessment: 'Latest assessment', evidence: 'Evidence provided', missing: 'Missing evidence', recommendations: 'Suggested next steps', modelExplanation: 'Why this estimate?',
    assessTitle: 'Water quality assessment', assessIntro: 'Enter the observations you have. Leave anything unknown blank — the model marginalizes missing evidence instead of inventing a value.',
    source: 'Water source type', sourcePlaceholder: 'Choose a source', piped: 'Piped / treated', tube_well: 'Tube well', dug_well: 'Dug well', surface: 'Surface water', unknown: 'Unknown',
    ph: 'pH value', turbidity_ntu: 'Turbidity', conductivity_us_cm: 'Electrical conductivity', tds_mg_l: 'Total dissolved solids',
    ecoli_result: 'E. coli test result', recent_rainfall: 'Recent heavy rainfall', sanitation_risk: 'Nearby sanitation risk', notes: 'Additional observations',
    not_tested: 'Not tested / unknown', positive: 'Positive', negative: 'Negative', yes: 'Yes', no: 'No', unknownChoice: 'Unknown / unavailable',
    runAnalysis: 'Analyze evidence', analyzing: 'Analyzing evidence…', numerical: 'Enter a measurement or leave it blank', optional: 'Optional',
    modelOutcome: 'Model estimate', risk: 'Potential risk', uncertainty: 'Uncertainty', exact: 'Exact inference', approximate: 'Approx. inference',
    missingItems: 'Evidence that could help', noMissing: 'All listed fields provided', modelCaveat: 'Important limitation',
    simulateTitle: 'What-if simulation', simulateIntro: 'Change one observation and compare the Bayesian posterior. Simulations are not saved to your history.',
    baseline: 'Baseline scenario', modify: 'Change one observation', runSimulation: 'Compare scenarios', changedScenario: 'Changed scenario', probabilityChange: 'Probability change',
    networkTitle: 'How the model reasons', networkIntro: 'Observed evidence updates intermediate environmental, physical, chemical, and microbiological concerns before estimating overall potential risk.',
    modelAssumptions: 'Model assumptions', modelAssumptionsText: 'Conditional probabilities are illustrative and uncalibrated. They are surfaced for transparency and should not be used for operational public-health decisions.',
    historyTitle: 'Assessment history', historyIntro: 'Your recent assessments are saved locally in the project database.', noHistory: 'No saved assessments yet.',
    date: 'Date', sourceHeader: 'Source', category: 'Risk category', probability: 'Posterior probability', action: 'Assessment',
    loading: 'Connecting to the AquaGuard API…', apiError: 'The API could not be reached. Start the backend and try again.', retry: 'Retry',
    light: 'Light mode', dark: 'Dark mode', language: 'Language', english: 'English', bangla: 'বাংলা',
    riskLow: 'Low', riskModerate: 'Moderate', riskElevated: 'Elevated', riskHigh: 'High',
    riskDisclaimer: 'AquaGuard is an educational preliminary screening tool, not a certified water test. A low model estimate does not mean water is safe.',
    tool: 'Bayesian decision support', builtBy: 'Built by Ayan Saha', modelSignal: 'MODEL SIGNAL', signalText: 'Evidence updates a probability — it does not certify water safety.',
    csvUpload: 'Import CSV', csvReady: 'CSV imported', error: 'Something went wrong', close: 'Close', notice: 'No saved assessment yet',
    metricNote: 'Calculated from your saved records', noAverage: 'No data yet', missingCoverage: 'With missing evidence',
    recommendationFooter: 'For health decisions, rely on accredited laboratory results and official public-health guidance.',
    exportHint: 'CSV columns use the input field names shown above. Invalid rows are reported without stopping valid rows.',
    sourceObservations: 'Source & field observations',
    sourceObservationsHelp: 'Enter only measurements you actually have.',
    contextTitle: 'Microbiological & local context',
    contextHelp: 'These observations add important environmental context.',
    keepUnknown: 'Unknown values stay unknown.',
    changeField: 'Observation',
    newValue: 'New value (NTU)',
    newObservation: 'New observation',
    baselineHelp: 'Set a baseline and then change one observation.',
    chooseVariation: 'Select what to vary in the simulation.',
    graphHover: 'Hover nodes for details',
    assessed: 'Assessments',
    observedEvidence: 'Observed evidence',
    intermediateVariables: 'Intermediate variables',
    modelOutput: 'Model output',
    recentRainLabel: 'Recent rainfall',
    sanitationLabel: 'Nearby sanitation risk',
    sourceLabel: 'Water source type',
    environmentLabel: 'Environmental risk',
    physicalLabel: 'Physical concern',
    chemicalLabel: 'Chemical concern',
    microbiologyLabel: 'Microbiological risk',
    ecoliLabel: 'E. coli test',
    overallRiskLabel: 'Potential contamination',
    turbidityLabel: 'Turbidity',
    conductivityLabel: 'Conductivity',
    phLabel: 'pH',
  },
  bn: {
    overview: 'সারসংক্ষেপ', assess: 'পানির মূল্যায়ন', simulation: 'সম্ভাব্যতা পরীক্ষা', network: 'বেইজিয়ান নেটওয়ার্ক', history: 'মূল্যায়নের ইতিহাস',
    workspace: 'কর্মক্ষেত্র', decisionSupport: 'সিদ্ধান্ত সহায়তা', waterIntelligence: 'পানির তথ্য',
    preliminary: 'প্রাথমিক ঝুঁকি যাচাই', title: 'আপনার পানি বুঝুন,', titleAccent: 'আরও নিশ্চয়তার সাথে।',
    subtitle: 'AquaGuard পানির গুণমানের পর্যবেক্ষণ ও স্থানীয় তথ্য একত্র করে সম্ভাব্য দূষণের ঝুঁকি অনুমান করে — এবং অনিশ্চয়তাও দেখায়।',
    assessNow: 'মূল্যায়ন শুরু করুন', exploreModel: 'মডেল দেখুন', liveModel: 'সক্রিয় বেইজিয়ান মডেল',
    totalAssessments: 'মোট মূল্যায়ন', avgRisk: 'গড় অনুমিত ঝুঁকি', missingData: 'তথ্য অসম্পূর্ণ', riskDistribution: 'ঝুঁকির বণ্টন',
    recentActivity: 'সাম্প্রতিক মূল্যায়ন', viewHistory: 'ইতিহাস দেখুন', noAssessments: 'এখনও কোনো মূল্যায়ন নেই', startFirst: 'প্রথম মূল্যায়ন করলে এখানে প্রকৃত ফলাফল দেখা যাবে।',
    latestAssessment: 'সর্বশেষ মূল্যায়ন', evidence: 'প্রদত্ত তথ্য', missing: 'অনুপস্থিত তথ্য', recommendations: 'পরবর্তী পদক্ষেপ', modelExplanation: 'এই অনুমানের কারণ',
    assessTitle: 'পানির গুণমান মূল্যায়ন', assessIntro: 'আপনার জানা তথ্য দিন। অজানা তথ্য ফাঁকা রাখুন — মডেল অনুপস্থিত তথ্যকে অনুমান করে পূরণ করে না।',
    source: 'পানির উৎস', sourcePlaceholder: 'উৎস নির্বাচন করুন', piped: 'পাইপ / পরিশোধিত', tube_well: 'নলকূপ', dug_well: 'কুয়া', surface: 'ভূপৃষ্ঠের পানি', unknown: 'অজানা',
    ph: 'pH মান', turbidity_ntu: 'ঘোলাভাব', conductivity_us_cm: 'বৈদ্যুতিক পরিবাহিতা', tds_mg_l: 'মোট দ্রবীভূত কঠিন পদার্থ',
    ecoli_result: 'ই. কোলাই পরীক্ষার ফল', recent_rainfall: 'সাম্প্রতিক ভারী বৃষ্টি', sanitation_risk: 'কাছাকাছি স্যানিটেশন ঝুঁকি', notes: 'অতিরিক্ত পর্যবেক্ষণ',
    not_tested: 'পরীক্ষা হয়নি / অজানা', positive: 'পজিটিভ', negative: 'নেগেটিভ', yes: 'হ্যাঁ', no: 'না', unknownChoice: 'অজানা / নেই',
    runAnalysis: 'তথ্য বিশ্লেষণ করুন', analyzing: 'বিশ্লেষণ চলছে…', numerical: 'মান লিখুন অথবা ফাঁকা রাখুন', optional: 'ঐচ্ছিক',
    modelOutcome: 'মডেলের অনুমান', risk: 'সম্ভাব্য ঝুঁকি', uncertainty: 'অনিশ্চয়তা', exact: 'সুনির্দিষ্ট অনুমান', approximate: 'আনুমানিক অনুমান',
    missingItems: 'যে তথ্য কাজে লাগতে পারে', noMissing: 'সব উল্লেখিত তথ্য দেওয়া হয়েছে', modelCaveat: 'গুরুত্বপূর্ণ সীমাবদ্ধতা',
    simulateTitle: 'সম্ভাব্যতা পরীক্ষা', simulateIntro: 'একটি পর্যবেক্ষণ পরিবর্তন করে বেইজিয়ান সম্ভাবনা তুলনা করুন। পরীক্ষা ইতিহাসে সংরক্ষণ হয় না।',
    baseline: 'প্রাথমিক অবস্থা', modify: 'একটি পর্যবেক্ষণ বদলান', runSimulation: 'অবস্থা তুলনা করুন', changedScenario: 'পরিবর্তিত অবস্থা', probabilityChange: 'সম্ভাবনার পরিবর্তন',
    networkTitle: 'মডেল কীভাবে বিচার করে', networkIntro: 'সামগ্রিক সম্ভাব্য ঝুঁকি অনুমানের আগে প্রমাণ পরিবেশ, ভৌত, রাসায়নিক ও জীবাণুবিষয়ক ঝুঁকি আপডেট করে।',
    modelAssumptions: 'মডেলের অনুমান', modelAssumptionsText: 'শর্তসাপেক্ষ সম্ভাবনাগুলো উদাহরণমূলক, যাচাইকৃত নয়। স্বচ্ছতার জন্য দেখানো হয়েছে, জনস্বাস্থ্য সিদ্ধান্তে ব্যবহার করা উচিত নয়।',
    historyTitle: 'মূল্যায়নের ইতিহাস', historyIntro: 'সাম্প্রতিক মূল্যায়নগুলো প্রকল্পের স্থানীয় ডেটাবেসে সংরক্ষিত।', noHistory: 'কোনো মূল্যায়ন সংরক্ষিত নেই।',
    date: 'তারিখ', sourceHeader: 'উৎস', category: 'ঝুঁকির শ্রেণি', probability: 'সম্ভাব্যতা', action: 'মূল্যায়ন',
    loading: 'AquaGuard API-তে সংযোগ হচ্ছে…', apiError: 'API-তে সংযোগ করা যায়নি। ব্যাকএন্ড চালু করে আবার চেষ্টা করুন।', retry: 'আবার চেষ্টা করুন',
    light: 'লাইট মোড', dark: 'ডার্ক মোড', language: 'ভাষা', english: 'English', bangla: 'বাংলা',
    riskLow: 'কম', riskModerate: 'মাঝারি', riskElevated: 'উচ্চতর', riskHigh: 'উচ্চ',
    riskDisclaimer: 'AquaGuard একটি শিক্ষামূলক প্রাথমিক যাচাই সরঞ্জাম, প্রত্যয়িত পানি পরীক্ষা নয়। কম অনুমান মানেই পানি নিরাপদ নয়।',
    tool: 'বেইজিয়ান সিদ্ধান্ত সহায়তা', builtBy: 'নির্মাতা: আয়ান সাহা', modelSignal: 'মডেলের সংকেত', signalText: 'তথ্য সম্ভাবনা বদলায় — পানির নিরাপত্তা প্রত্যয়িত করে না।',
    csvUpload: 'CSV আমদানি', csvReady: 'CSV আমদানি হয়েছে', error: 'সমস্যা হয়েছে', close: 'বন্ধ', notice: 'এখনও কোনো মূল্যায়ন নেই',
    metricNote: 'সংরক্ষিত রেকর্ড থেকে হিসাব করা', noAverage: 'তথ্য নেই', missingCoverage: 'তথ্য অসম্পূর্ণ',
    recommendationFooter: 'স্বাস্থ্য সংক্রান্ত সিদ্ধান্তে স্বীকৃত পরীক্ষাগার এবং সরকারি জনস্বাস্থ্য নির্দেশনার ওপর নির্ভর করুন।',
    exportHint: 'CSV-তে উপরের ইনপুট ফিল্ডের নাম ব্যবহার করুন। ভুল সারি জানানো হবে, সঠিক সারিগুলো প্রক্রিয়া করা হবে।',
    sourceObservations: 'উৎস ও ক্ষেত্র পর্যবেক্ষণ',
    sourceObservationsHelp: 'আপনার কাছে থাকা পরিমাপগুলোই শুধু লিখুন।',
    contextTitle: 'জীবাণুবিষয়ক ও স্থানীয় প্রেক্ষাপট',
    contextHelp: 'এই পর্যবেক্ষণগুলো পরিবেশগত প্রেক্ষাপট যোগ করে।',
    keepUnknown: 'অজানা মান অজানাই থাকবে।',
    changeField: 'পর্যবেক্ষণ',
    newValue: 'নতুন মান (NTU)',
    newObservation: 'নতুন পর্যবেক্ষণ',
    baselineHelp: 'প্রাথমিক অবস্থা নির্ধারণ করে একটি পর্যবেক্ষণ বদলান।',
    chooseVariation: 'পরীক্ষায় কোন মান বদলাবেন তা নির্বাচন করুন।',
    graphHover: 'বিস্তারিত জানতে নোডের ওপর রাখুন',
    assessed: 'মূল্যায়ন',
    observedEvidence: 'পর্যবেক্ষিত তথ্য',
    intermediateVariables: 'মধ্যবর্তী চলক',
    modelOutput: 'মডেলের ফলাফল',
    recentRainLabel: 'সাম্প্রতিক বৃষ্টি',
    sanitationLabel: 'কাছাকাছি স্যানিটেশন ঝুঁকি',
    sourceLabel: 'পানির উৎস',
    environmentLabel: 'পরিবেশগত ঝুঁকি',
    physicalLabel: 'ভৌত উদ্বেগ',
    chemicalLabel: 'রাসায়নিক উদ্বেগ',
    microbiologyLabel: 'জীবাণুবিষয়ক ঝুঁকি',
    ecoliLabel: 'ই. কোলাই পরীক্ষা',
    overallRiskLabel: 'সম্ভাব্য দূষণ',
    turbidityLabel: 'ঘোলাভাব',
    conductivityLabel: 'পরিবাহিতা',
    phLabel: 'pH',
  },
} as const

type CopyKey = keyof typeof copy.en
const riskLabels: Record<Language, Record<RiskCategory, string>> = {
  en: { low: 'Low', moderate: 'Moderate', elevated: 'Elevated', high: 'High' },
  bn: { low: 'কম', moderate: 'মাঝারি', elevated: 'উচ্চতর', high: 'উচ্চ' },
}
const riskColors: Record<RiskCategory, string> = {
  low: '#29a787', moderate: '#71aab2', elevated: '#e5a944', high: '#dd6b6b',
}
const defaultInput: AssessmentInput = {
  source_type: 'unknown', ph: null, turbidity_ntu: null, conductivity_us_cm: null,
  tds_mg_l: null, ecoli_result: 'not_tested', recent_rainfall: 'unknown',
  sanitation_risk: 'unknown', notes: '',
}
const numberFields = [
  { key: 'ph', unit: 'pH', min: 0, max: 14, step: 0.1 },
  { key: 'turbidity_ntu', unit: 'NTU', min: 0, max: 4000, step: 0.1 },
  { key: 'conductivity_us_cm', unit: 'µS/cm', min: 0, max: 200000, step: 1 },
  { key: 'tds_mg_l', unit: 'mg/L', min: 0, max: 100000, step: 1 },
] as const

async function api<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`${API}${path}`, options)
  if (!response.ok) {
    const body = await response.json().catch(() => null)
    const detail = body?.detail
    const message = typeof detail === 'string'
      ? detail
      : Array.isArray(detail)
        ? detail.map((issue) => `${issue.loc?.at(-1) || 'input'}: ${issue.msg}`).join('; ')
        : detail
          ? JSON.stringify(detail)
          : `Request failed (${response.status})`
    throw new Error(message)
  }
  return response.json() as Promise<T>
}

function App() {
  const [page, setPage] = useState<Page>('overview')
  const [language, setLanguage] = useState<Language>('en')
  const [dark, setDark] = useState(false)
  const [summary, setSummary] = useState<DashboardSummary | null>(null)
  const [network, setNetwork] = useState<NetworkResponse | null>(null)
  const [history, setHistory] = useState<AssessmentResult[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [refresh, setRefresh] = useState(0)
  const t = useCallback((key: CopyKey) => copy[language][key], [language])

  const loadData = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [dashboardData, historyData, networkData] = await Promise.all([
        api<DashboardSummary>('/api/dashboard'),
        api<AssessmentResult[]>('/api/history'),
        api<NetworkResponse>('/api/network'),
      ])
      setSummary(dashboardData)
      setHistory(historyData)
      setNetwork(networkData)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : t('apiError'))
    } finally {
      setLoading(false)
    }
  }, [refresh, t])

  useEffect(() => { void loadData() }, [loadData])
  const refreshData = () => setRefresh((value) => value + 1)

  return (
    <div className={`app-shell ${dark ? 'theme-dark' : ''}`}>
      <aside className="sidebar">
        <button className="brand" onClick={() => setPage('overview')} aria-label="AquaGuard overview">
          <span className="brand-mark"><Droplets size={23} strokeWidth={2.2} /></span>
          <span className="brand-name">aqua<span>guard</span><small>WATER INTELLIGENCE</small></span>
        </button>
        <div className="side-label">{t('workspace')}</div>
        <nav className="nav-list" aria-label="Main navigation">
          <NavButton active={page === 'overview'} icon={<LayoutDashboard size={18} />} label={t('overview')} onClick={() => setPage('overview')} />
          <NavButton active={page === 'assess'} icon={<Beaker size={18} />} label={t('assess')} onClick={() => setPage('assess')} />
          <NavButton active={page === 'simulation'} icon={<Activity size={18} />} label={t('simulation')} onClick={() => setPage('simulation')} />
          <NavButton active={page === 'network'} icon={<Network size={18} />} label={t('network')} onClick={() => setPage('network')} />
          <NavButton active={page === 'history'} icon={<History size={18} />} label={t('history')} onClick={() => setPage('history')} />
        </nav>
        <div className="sidebar-bottom">
          <div className="side-label">{t('decisionSupport')}</div>
          <div className="model-status"><span className="status-dot" /><span><b>Bayesian engine</b><small>Exact + approximate inference</small></span></div>
          <div className="sidebar-disclaimer"><ShieldCheck size={16} /><span>{t('riskDisclaimer')}</span></div>
          <div className="sidebar-footer">{t('builtBy')}<span>v0.1 · research prototype</span></div>
        </div>
      </aside>
      <main className="main-area">
        <header className="topbar">
          <div className="breadcrumb"><span>AquaGuard</span><span className="crumb-slash">/</span><b>{t(page)}</b></div>
          <div className="top-actions">
            <label className="language-picker" title={t('language')}><Globe2 size={16} /><select value={language} onChange={(event) => setLanguage(event.target.value as Language)} aria-label={t('language')}><option value="en">EN</option><option value="bn">বাংলা</option></select><ChevronDown size={13} /></label>
            <button className="icon-button" title={dark ? t('light') : t('dark')} aria-label={dark ? t('light') : t('dark')} onClick={() => setDark(!dark)}>{dark ? <Sun size={18} /> : <Moon size={18} />}</button>
            <div className="avatar">AS</div>
          </div>
        </header>
        <div className="content">
          {loading && !summary ? <div className="loading-state"><div className="spinner" /><p>{t('loading')}</p></div> : null}
          {error && !summary ? <div className="error-card"><AlertTriangle size={20} /><div><b>{t('apiError')}</b><p>{error}</p></div><button className="button button-outline" onClick={() => setRefresh((value) => value + 1)}>{t('retry')}</button></div> : null}
          {!loading && summary && page === 'overview' && <Overview summary={summary} onPage={setPage} t={t} language={language} />}
          {page === 'assess' && <AssessmentPage t={t} onSaved={refreshData} language={language} />}
          {page === 'simulation' && <SimulationPage t={t} />}
          {page === 'network' && <NetworkPage network={network} t={t} language={language} />}
          {page === 'history' && <HistoryPage history={history} t={t} language={language} />}
        </div>
      </main>
    </div>
  )
}

function NavButton({ active, icon, label, onClick }: { active: boolean; icon: React.ReactNode; label: string; onClick: () => void }) {
  return <button className={`nav-item ${active ? 'active' : ''}`} onClick={onClick}>{icon}<span>{label}</span>{active && <span className="nav-active-mark" />}</button>
}

function Overview({ summary, onPage, t, language }: { summary: DashboardSummary; onPage: (page: Page) => void; t: (key: CopyKey) => string; language: Language }) {
  const riskData = (Object.entries(summary.risk_distribution) as [RiskCategory, number][]).map(([name, value]) => ({ name: riskLabels[language][name], value, color: riskColors[name] }))
  const trend = [...summary.recent_assessments].reverse().map((entry, index) => ({
    label: new Intl.DateTimeFormat(language === 'bn' ? 'bn-BD' : 'en', { month: 'short', day: 'numeric' }).format(new Date(entry.created_at)),
    risk: Math.round(entry.risk_probability * 100), index,
  }))
  return (
    <>
      <section className="hero-panel">
        <div className="hero-copy"><div className="eyebrow"><span className="eyebrow-dot" />{t('preliminary')}</div><h1>{t('title')}<br /><span>{t('titleAccent')}</span></h1><p>{t('subtitle')}</p><div className="hero-actions"><button className="button button-primary" onClick={() => onPage('assess')}>{t('assessNow')}<ArrowRight size={16} /></button><button className="button button-text" onClick={() => onPage('network')}>{t('exploreModel')}<ArrowRight size={15} /></button></div></div>
        <div className="hero-graphic" aria-hidden="true"><div className="orbit orbit-one" /><div className="orbit orbit-two" /><div className="hero-water"><Waves size={48} /><span>H₂O</span></div><div className="float-chip chip-a"><span className="chip-dot teal" />Posterior updated</div><div className="float-chip chip-b"><Network size={14} />{t('liveModel')}</div><div className="hero-coordinate">23° 48' N&nbsp; · &nbsp;90° 24' E</div></div>
      </section>
      <div className="section-title-row"><div><div className="eyebrow muted">{t('decisionSupport')}</div><h2>{t('overview')}</h2></div><button className="button button-outline button-small" onClick={() => onPage('assess')}><Plus size={15} />{t('assessNow')}</button></div>
      <div className="stats-grid">
        <StatCard icon={<FlaskConical size={18} />} label={t('totalAssessments')} value={summary.total_assessments.toLocaleString(language === 'bn' ? 'bn-BD' : 'en')} note={t('metricNote')} color="blue" />
        <StatCard icon={<Gauge size={18} />} label={t('avgRisk')} value={summary.average_risk === null ? t('noAverage') : `${(summary.average_risk * 100).toFixed(1)}%`} note={t('metricNote')} color="aqua" />
        <StatCard icon={<CircleHelp size={18} />} label={t('missingData')} value={summary.missing_evidence_rate === null ? '—' : `${(summary.missing_evidence_rate * 100).toFixed(0)}%`} note={t('missingCoverage')} color="amber" />
      </div>
      <div className="dashboard-grid">
        <section className="panel trend-panel"><div className="panel-heading"><div><h3>{t('avgRisk')}</h3><p>{summary.total_assessments ? t('metricNote') : t('startFirst')}</p></div><span className="panel-icon"><Activity size={17} /></span></div>{trend.length ? <div className="chart-wrap"><ResponsiveContainer width="100%" height="100%"><AreaChart data={trend} margin={{ top: 10, right: 12, left: -20, bottom: 0 }}><defs><linearGradient id="riskFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#39b8bc" stopOpacity={0.25} /><stop offset="100%" stopColor="#39b8bc" stopOpacity={0.01} /></linearGradient></defs><CartesianGrid strokeDasharray="3 5" vertical={false} stroke="var(--line)" /><XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fill: 'var(--muted)', fontSize: 11 }} /><YAxis domain={[0, 100]} axisLine={false} tickLine={false} tick={{ fill: 'var(--muted)', fontSize: 11 }} tickFormatter={(value) => `${value}%`} /><Tooltip formatter={(value) => [`${value}%`, t('risk')]} contentStyle={{ background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: 12, color: 'var(--text)' }} /><Area type="monotone" dataKey="risk" stroke="#29aeb3" strokeWidth={2.5} fill="url(#riskFill)" activeDot={{ r: 5, fill: '#29aeb3' }} /></AreaChart></ResponsiveContainer></div> : <EmptyState icon={<Activity size={22} />} title={t('noAssessments')} text={t('startFirst')} action={t('assessNow')} onClick={() => onPage('assess')} />}</section>
        <section className="panel distribution-panel"><div className="panel-heading"><div><h3>{t('riskDistribution')}</h3><p>{t('metricNote')}</p></div><span className="panel-icon"><Gauge size={17} /></span></div>{summary.total_assessments ? <><div className="donut-wrap"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={riskData} dataKey="value" nameKey="name" innerRadius="66%" outerRadius="88%" paddingAngle={4} stroke="none">{riskData.map((item) => <Cell key={item.name} fill={item.color} />)}</Pie><Tooltip contentStyle={{ background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: 12, color: 'var(--text)' }} /></PieChart></ResponsiveContainer><div className="donut-center"><b>{summary.total_assessments}</b><span>{t('totalAssessments')}</span></div></div><div className="legend-list">{riskData.map((item) => <div key={item.name}><span><i style={{ background: item.color }} />{item.name}</span><b>{item.value}</b></div>)}</div></> : <EmptyState icon={<Gauge size={22} />} title={t('noAssessments')} text={t('startFirst')} action={t('assessNow')} onClick={() => onPage('assess')} />}</section>
      </div>
      <section className="panel recent-panel"><div className="panel-heading"><div><h3>{t('recentActivity')}</h3><p>{t('latestAssessment')}</p></div><button className="link-button" onClick={() => onPage('history')}>{t('viewHistory')}<ArrowRight size={14} /></button></div>{summary.recent_assessments.length ? <div className="table-scroll"><table><thead><tr><th>{t('date')}</th><th>{t('sourceHeader')}</th><th>{t('category')}</th><th>{t('probability')}</th><th /></tr></thead><tbody>{summary.recent_assessments.map((entry) => <AssessmentRow key={entry.id} entry={entry} language={language} t={t} />)}</tbody></table></div> : <EmptyState icon={<Clock3 size={22} />} title={t('noAssessments')} text={t('startFirst')} action={t('assessNow')} onClick={() => onPage('assess')} />}</section>
      <div className="disclaimer-strip"><Info size={16} /><span>{t('riskDisclaimer')}</span><button onClick={() => onPage('network')}>{t('modelAssumptions')}<ArrowRight size={13} /></button></div>
    </>
  )
}

function StatCard({ icon, label, value, note, color }: { icon: React.ReactNode; label: string; value: string; note: string; color: string }) {
  return <div className="stat-card"><div className={`stat-icon ${color}`}>{icon}</div><div className="stat-label">{label}</div><div className="stat-value">{value}</div><div className="stat-note">{note}</div><div className={`stat-spark ${color}`}><span /><span /><span /><span /><span /><span /><span /><span /></div></div>
}

function EmptyState({ icon, title, text, action, onClick }: { icon: React.ReactNode; title: string; text: string; action?: string; onClick?: () => void }) {
  return <div className="empty-state"><span className="empty-icon">{icon}</span><b>{title}</b><p>{text}</p>{action && onClick && <button className="button button-outline button-small" onClick={onClick}>{action}<ArrowRight size={14} /></button>}</div>
}

function AssessmentPage({ t, onSaved, language }: { t: (key: CopyKey) => string; onSaved: () => void; language: Language }) {
  const [form, setForm] = useState<AssessmentInput>(defaultInput)
  const [result, setResult] = useState<AssessmentResult | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const update = (key: keyof AssessmentInput, value: string | number | null) => setForm((current) => ({ ...current, [key]: value }))
  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setBusy(true); setError(''); setResult(null)
    try {
      const saved = await api<AssessmentResult>('/api/assess', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) })
      setResult(saved); onSaved()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : t('error'))
    } finally { setBusy(false) }
  }
  return (
    <>
      <PageHeading eyebrow={t('preliminary')} title={t('assessTitle')} description={t('assessIntro')} />
      <div className="assessment-layout">
        <form className="panel assessment-form" onSubmit={submit}>
          <div className="form-section-title"><span className="step-number">01</span><div><h3>{t('sourceObservations')}</h3><p>{t('sourceObservationsHelp')}</p></div></div>
          <label className="field"><span>{t('source')}</span><select value={form.source_type} onChange={(event) => update('source_type', event.target.value)}><option value="unknown">{t('sourcePlaceholder')}</option><option value="piped">{t('piped')}</option><option value="tube_well">{t('tube_well')}</option><option value="dug_well">{t('dug_well')}</option><option value="surface">{t('surface')}</option></select></label>
          <div className="fields-grid">{numberFields.map(({ key, unit, min, max, step }) => <label className="field" key={key}><span>{t(key)} <small>({unit})</small></span><input type="number" min={min} max={max} step={step} value={form[key] ?? ''} placeholder="—" onChange={(event) => update(key, event.target.value === '' ? null : Number(event.target.value))} /><small className="field-hint">{t('numerical')}</small></label>)}</div>
          <div className="form-divider" />
          <div className="form-section-title compact"><span className="step-number">02</span><div><h3>{t('contextTitle')}</h3><p>{t('contextHelp')}</p></div></div>
          <div className="fields-grid">
            <SelectField label={t('ecoli_result')} value={form.ecoli_result} onChange={(value) => update('ecoli_result', value)} options={[['not_tested', t('not_tested')], ['positive', t('positive')], ['negative', t('negative')]]} />
            <SelectField label={t('recent_rainfall')} value={form.recent_rainfall} onChange={(value) => update('recent_rainfall', value)} options={binaryOptions(t)} />
            <SelectField label={t('sanitation_risk')} value={form.sanitation_risk} onChange={(value) => update('sanitation_risk', value)} options={binaryOptions(t)} />
          </div>
          <label className="field"><span>{t('notes')} <small>({t('optional')})</small></span><textarea rows={3} maxLength={1000} value={form.notes} placeholder="Odor, source location, recent changes…" onChange={(event) => update('notes', event.target.value)} /></label>
          <div className="form-footer"><span><Info size={14} />{t('keepUnknown')}</span><button type="submit" className="button button-primary" disabled={busy}>{busy ? <><span className="button-spinner" />{t('analyzing')}</> : <>{t('runAnalysis')}<ArrowRight size={16} /></>}</button></div>
          {error && <div className="inline-error"><AlertTriangle size={16} />{error}</div>}
        </form>
        {result ? <ResultPanel result={result} t={t} language={language} /> : <div className="assessment-aside"><div className="aside-watermark"><Droplets size={37} /></div><div className="eyebrow">{t('modelSignal')}</div><h3>{t('signalText')}</h3><div className="aside-rule" /><div className="aside-mini"><span><ShieldCheck size={16} /></span><p>{t('riskDisclaimer')}</p></div><div className="aside-footer"><span>01</span><span>PROBABILISTIC SCREENING</span><span>02</span></div></div>}
      </div>
      <CsvImport t={t} onImported={onSaved} />
    </>
  )
}

function translateEvidenceLabel(label: string, t: (key: CopyKey) => string): string {
  const keys: Record<string, CopyKey> = {
    Turbidity: 'turbidity_ntu', pH: 'ph', Conductivity: 'conductivity_us_cm',
    TDS: 'tds_mg_l', 'E. coli': 'ecoli_result', 'Recent rainfall': 'recentRainLabel',
    'Nearby sanitation risk': 'sanitationLabel', 'Source type': 'sourceLabel',
    Observation: 'notes',
  }
  const key = keys[label]
  return key ? t(key) : label
}

function translateMissing(label: string, t: (key: CopyKey) => string): string {
  const keys: Record<string, CopyKey> = {
    'Water source type': 'sourceLabel', pH: 'ph', Turbidity: 'turbidity_ntu',
    'Electrical conductivity': 'conductivity_us_cm', 'Total dissolved solids': 'tds_mg_l', 'E. coli test': 'ecoliLabel',
    'Recent rainfall': 'recentRainLabel', 'Nearby sanitation risk': 'sanitationLabel',
  }
  const key = keys[label]
  return key ? t(key) : label
}

function translateResultText(value: string, t: (key: CopyKey) => string, language: Language): string {
  if (language === 'en') return value
  if (value.startsWith('Elevated turbidity')) return 'বেশি ঘোলাভাব মডেলে ভৌত-মানের একটি সংকেত; এটি নিজে কোনো দূষক শনাক্ত করে না।'
  if (value.startsWith('A positive E. coli')) return 'ই. কোলাই পজিটিভ ফল মডেলে শক্তিশালী জীবাণুবিষয়ক প্রমাণ; দ্রুত নিশ্চিত পরীক্ষা ও জনস্বাস্থ্য নির্দেশনা নিন।'
  if (value.startsWith('The reported negative E. coli')) return 'নেগেটিভ ই. কোলাই ফল মডেলের জীবাণুঝুঁকির অনুমান কমায়, তবে পানির নিরাপত্তা নিশ্চিত করে না।'
  if (value.startsWith('Recent rainfall')) return 'সাম্প্রতিক বৃষ্টি এই মডেলে পরিবেশগত ঝুঁকির অনুমান বাড়ায়।'
  if (value.startsWith('The reported pH')) return 'প্রদত্ত pH মডেলের ৬.৫–৮.৫ যাচাইসীমার বাইরে।'
  if (value.startsWith('Elevated conductivity')) return 'বেশি পরিবাহিতা দ্রবীভূত আয়নের উপস্থিতি বোঝাতে পারে, তবে কোন পদার্থ আছে তা জানায় না।'
  if (value.startsWith('Reported nearby sanitation')) return 'কাছাকাছি স্যানিটেশন ঝুঁকির তথ্য পরিবেশগত ঝুঁকির অনুমানে যুক্ত হয়।'
  if (value.startsWith('No strong positive indicator')) return 'কোনো শক্তিশালী ইতিবাচক সংকেত দেওয়া হয়নি; অনুপস্থিত বা পরোক্ষ তথ্যকে নিরাপত্তার নিশ্চয়তা হিসেবে ধরা যাবে না।'
  const posterior = value.match(/^The posterior is ([\d.]+%) under the current illustrative model and the evidence entered\.$/)
  if (posterior) return 'প্রদত্ত তথ্য ও বর্তমান উদাহরণমূলক মডেল অনুযায়ী posterior সম্ভাবনা ' + posterior[1] + '।'
  if (value.includes('within screening range')) return value.replace('within screening range', 'যাচাইসীমার মধ্যে')
  if (value.includes('outside screening range')) return value.replace('outside screening range', 'যাচাইসীমার বাইরে')
  if (value.includes('not elevated')) return value.replace('not elevated', 'বেশি নয়')
  if (value.includes('elevated')) return value.replace('elevated', t('riskElevated').toLowerCase())
  if (value === 'Positive') return t('positive')
  if (value === 'Negative') return t('negative')
  if (value === 'Yes') return t('yes')
  if (value === 'No') return t('no')
  if (value === 'Piped / treated') return t('piped')
  if (value === 'Tube well') return t('tube_well')
  if (value === 'Dug well') return t('dug_well')
  if (value === 'Surface') return t('surface')
  if (value.startsWith('Arrange appropriate laboratory testing')) return 'প্রাসঙ্গিক ক্ষেত্রে জীবাণুবিষয়ক পরীক্ষা সহ যথাযথ পরীক্ষাগারে পানি পরীক্ষা করান।'
  if (value.startsWith('Do not infer safety')) return 'পানির স্বচ্ছতা, pH, ঘোলাভাব, পরিবাহিতা বা TDS দেখে নিরাপত্তা ধরে নেবেন না।'
  if (value.startsWith('Treat the result as a reason')) return 'ফলটিকে দ্রুত অনুসরণের সংকেত হিসেবে নিন; যাচাইকৃত বিকল্প পানির উৎস বিবেচনা করুন এবং স্থানীয় জনস্বাস্থ্য নির্দেশনা মানুন।'
  if (value.startsWith('Collect the missing measurements')) return 'অনিশ্চয়তা কমাতে অনুপস্থিত পরিমাপ বা পরীক্ষার ফল সংগ্রহ করুন; স্বীকৃত জীবাণু পরীক্ষা অগ্রাধিকার দিন।'
  if (value.includes('NTU ·')) return value.replace('NTU ·', 'NTU ·')
  return value
}

function networkLabel(id: string, t: (key: CopyKey) => string): string {
  const keys: Record<string, CopyKey> = {
    Rainfall: 'recentRainLabel', Source: 'sourceLabel', Sanitation: 'sanitationLabel',
    Environment: 'environmentLabel', Turbidity: 'turbidityLabel', Physical: 'physicalLabel',
    PH: 'phLabel', Conductivity: 'conductivityLabel', Chemical: 'chemicalLabel',
    Microbiology: 'microbiologyLabel', EcoliTest: 'ecoliLabel', Risk: 'overallRiskLabel',
  }
  return keys[id] ? t(keys[id]) : id
}

function networkDescription(id: string, t: (key: CopyKey) => string): string {
  const descriptions: Record<string, string> = {
    Rainfall: 'সাম্প্রতিক বৃষ্টির পর্যবেক্ষণ',
    Source: 'পানির উৎসের ধরনভিত্তিক পূর্বসম্ভাবনা',
    Sanitation: 'কাছাকাছি স্যানিটেশন ঝুঁকি',
    Environment: 'সমন্বিত পরিবেশগত প্রেক্ষাপট',
    Turbidity: 'পরিমাপ করা ঘোলাভাবের শ্রেণি',
    Physical: 'ভৌত সূচকের সংকেত',
    PH: '৬.৫–৮.৫ সীমার বাইরে pH',
    Conductivity: 'পরিবাহিতার উঁচু শ্রেণি',
    Chemical: 'সমন্বিত রাসায়নিক যাচাই সূচক',
    Microbiology: 'অন্তর্নিহিত জীবাণুবিষয়ক উদ্বেগ',
    EcoliTest: 'পর্যবেক্ষিত পরীক্ষার ফল',
    Risk: 'সামগ্রিক মডেল ফলাফল',
  }
  return descriptions[id] || t('networkIntro')
}

function binaryOptions(t: (key: CopyKey) => string): [string, string][] {
  return [['unknown', t('unknownChoice')], ['yes', t('yes')], ['no', t('no')]]
}

function SelectField({ label, value, onChange, options }: { label: string; value: string; onChange: (value: string) => void; options: [string, string][] }) {
  return <label className="field"><span>{label}</span><select value={value} onChange={(event) => onChange(event.target.value)}>{options.map(([option, label]) => <option key={option} value={option}>{label}</option>)}</select></label>
}

function ResultPanel({ result, t, language }: { result: AssessmentResult; t: (key: CopyKey) => string; language: Language }) {
  const translate = (value: string) => translateResultText(value, t, language)
  const uncertainty = result.uncertainty.startsWith('High')
    ? (language === 'en' ? 'High — few independent observations are available.' : 'উচ্চ — অল্প কিছু স্বাধীন পর্যবেক্ষণ পাওয়া গেছে।')
    : result.uncertainty.startsWith('Moderate')
      ? (language === 'en' ? 'Moderate — the estimate still depends on uncalibrated model assumptions.' : 'মাঝারি — অনুমানটি এখনও যাচাই না করা মডেল-অনুমানের ওপর নির্ভরশীল।')
      : result.uncertainty
  return <section className="panel result-panel">
    <div className="result-heading"><div><div className="eyebrow">{t('modelOutcome')}</div><h3>{t('risk')}</h3></div><span className={`risk-badge risk-${result.risk_category}`}>{t(`risk${result.risk_category[0].toUpperCase()}${result.risk_category.slice(1)}` as CopyKey)}</span></div>
    <div className={`risk-meter risk-${result.risk_category}`}><div className="risk-meter-value">{(result.risk_probability * 100).toFixed(1)}<small>%</small></div><div className="risk-meter-label">{t('probability')}</div><div className="meter-track"><span style={{ width: `${result.risk_probability * 100}%` }} /></div><div className="meter-scale"><span>0%</span><span>100%</span></div></div>
    <div className="uncertainty-box"><CircleHelp size={17} /><div><b>{t('uncertainty')}</b><span>{uncertainty}</span></div></div>
    <div className="result-section"><h4><Activity size={15} />{t('modelExplanation')}</h4>{result.explanations.map((item, index) => <p className="bullet-row" key={index}><span className="bullet-dot" />{translate(item)}</p>)}</div>
    <div className="result-section"><h4><Waves size={15} />{t('evidence')}</h4>{result.evidence_summary.length ? <div className="evidence-chips">{result.evidence_summary.map((item) => <span key={item.label}><b>{translateEvidenceLabel(item.label, t)}</b>{translate(item.value)}</span>)}</div> : <p className="quiet">{t('noAssessments')}</p>}</div>
    <div className="result-section"><h4><CircleHelp size={15} />{t('missingItems')}</h4><div className="missing-pills">{result.missing_evidence.length ? result.missing_evidence.map((item) => <span key={item}>{translateMissing(item, t)}</span>) : <span className="complete-pill"><Check size={12} />{t('noMissing')}</span>}</div></div>
    <div className="result-section"><h4><ShieldCheck size={15} />{t('recommendations')}</h4>{result.recommendations.map((item, index) => <p className="recommendation-row" key={index}><Check size={14} />{translate(item)}</p>)}</div>
    <div className="inference-compare"><span>{t('exact')} <b>{(result.exact_probability * 100).toFixed(2)}%</b></span><span>{t('approximate')} <b>{(result.approximate_probability * 100).toFixed(2)}%</b></span><small>n = {result.approximate_samples.toLocaleString()}</small></div>
    <div className="result-caveat"><AlertTriangle size={15} /><span>{t('riskDisclaimer')}</span></div>
  </section>
}

function CsvImport({ t, onImported }: { t: (key: CopyKey) => string; onImported: () => void }) {
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const upload = async (file?: File) => {
    if (!file) return
    setBusy(true); setMessage('')
    const data = new FormData(); data.append('file', file)
    try {
      const result = await api<{ imported_count: number; errors: { row: number }[] }>('/api/import-csv', { method: 'POST', body: data })
      setMessage(`${t('csvReady')}: ${result.imported_count} · ${result.errors.length} errors`)
      onImported()
    } catch (reason) { setMessage(reason instanceof Error ? reason.message : t('error')) } finally { setBusy(false) }
  }
  return <div className="csv-import panel"><div className="csv-icon"><Upload size={19} /></div><div><b>{t('csvUpload')}</b><p>{t('exportHint')}</p>{message && <small className="csv-message">{message}</small>}</div><label className="button button-outline button-small upload-label">{busy ? 'Importing…' : t('csvUpload')}<input type="file" accept=".csv,text/csv" disabled={busy} onChange={(event) => { void upload(event.target.files?.[0]); event.currentTarget.value = '' }} /></label></div>
}

function SimulationPage({ t }: { t: (key: CopyKey) => string }) {
  const [baseline, setBaseline] = useState<AssessmentInput>({ ...defaultInput, source_type: 'tube_well', ph: 7.2, turbidity_ntu: 2, conductivity_us_cm: 500 })
  const [field, setField] = useState<'turbidity_ntu' | 'ecoli_result' | 'recent_rainfall'>('turbidity_ntu')
  const [value, setValue] = useState('15')
  const [result, setResult] = useState<{ baseline_probability: number; changed_probability: number; delta: number } | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const run = async () => {
    setBusy(true); setError('')
    const changes: Record<string, string | number> = { [field]: field === 'turbidity_ntu' ? Number(value) : value }
    try { setResult(await api('/api/simulate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ baseline, changes }) })) }
    catch (reason) { setError(reason instanceof Error ? reason.message : t('error')) } finally { setBusy(false) }
  }
  return <>
    <PageHeading eyebrow={t('decisionSupport')} title={t('simulateTitle')} description={t('simulateIntro')} />
    <div className="simulation-grid"><section className="panel simulation-form"><div className="form-section-title"><span className="step-number">01</span><div><h3>{t('baseline')}</h3><p>{t('baselineHelp')}</p></div></div>
      <label className="field"><span>{t('source')}</span><select value={baseline.source_type} onChange={(event) => setBaseline({ ...baseline, source_type: event.target.value as AssessmentInput['source_type'] })}><option value="tube_well">{t('tube_well')}</option><option value="dug_well">{t('dug_well')}</option><option value="surface">{t('surface')}</option><option value="piped">{t('piped')}</option><option value="unknown">{t('unknown')}</option></select></label>
      <div className="fields-grid"><label className="field"><span>{t('ph')}</span><input type="number" min={0} max={14} step={0.1} value={baseline.ph ?? ''} onChange={(event) => setBaseline({ ...baseline, ph: event.target.value ? Number(event.target.value) : null })} /></label><label className="field"><span>{t('turbidity_ntu')}</span><input type="number" min={0} max={4000} value={baseline.turbidity_ntu ?? ''} onChange={(event) => setBaseline({ ...baseline, turbidity_ntu: event.target.value ? Number(event.target.value) : null })} /></label></div>
      <div className="form-divider" /><div className="form-section-title compact"><span className="step-number">02</span><div><h3>{t('modify')}</h3><p>{t('chooseVariation')}</p></div></div>
      <label className="field"><span>{t('changeField')}</span><select value={field} onChange={(event) => { const selected = event.target.value as typeof field; setField(selected); setValue(selected === 'turbidity_ntu' ? '15' : selected === 'ecoli_result' ? 'positive' : 'yes') }}><option value="turbidity_ntu">{t('turbidity_ntu')}</option><option value="ecoli_result">{t('ecoli_result')}</option><option value="recent_rainfall">{t('recent_rainfall')}</option></select></label>
      {field === 'turbidity_ntu' ? <label className="field"><span>{t('newValue')}</span><input type="number" min={0} max={4000} value={value} onChange={(event) => setValue(event.target.value)} /></label> : <label className="field"><span>{t('newObservation')}</span><select value={value} onChange={(event) => setValue(event.target.value)}>{(field === 'ecoli_result' ? [['positive', t('positive')], ['negative', t('negative')], ['not_tested', t('not_tested')]] : [['yes', t('yes')], ['no', t('no')], ['unknown', t('unknownChoice')]]).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>}
      {error && <div className="inline-error"><AlertTriangle size={16} />{error}</div>}<div className="form-footer"><span><Info size={14} />Simulations are not saved.</span><button className="button button-primary" onClick={() => void run()} disabled={busy}>{busy ? 'Calculating…' : t('runSimulation')}<ArrowRight size={16} /></button></div>
    </section>
    <section className="panel simulation-result">{result ? <><div className="eyebrow">{t('changedScenario')}</div><h3>{t('probabilityChange')}</h3><div className="simulation-values"><div><small>{t('baseline')}</small><strong>{(result.baseline_probability * 100).toFixed(1)}%</strong></div><ArrowRight size={21} /><div><small>{t('changedScenario')}</small><strong>{(result.changed_probability * 100).toFixed(1)}%</strong></div></div><div className={`delta-pill ${result.delta >= 0 ? 'delta-up' : 'delta-down'}`}>{result.delta >= 0 ? <ArrowUpRight size={17} /> : <ArrowDownRight size={17} />}{result.delta >= 0 ? '+' : ''}{(result.delta * 100).toFixed(1)} percentage points</div><div className="simulation-rail"><span style={{ left: `${result.baseline_probability * 100}%` }} /><i style={{ left: `${result.changed_probability * 100}%` }} /></div><div className="meter-scale"><span>0%</span><span>100%</span></div><p className="simulation-note">{t('riskDisclaimer')}</p></> : <EmptyState icon={<Activity size={24} />} title={t('modelOutcome')} text={t('simulateIntro')} />}</section></div>
  </>
}

function NetworkPage({ network, t, language }: { network: NetworkResponse | null; t: (key: CopyKey) => string; language: Language }) {
  const graph = useMemo(() => {
    if (!network) return { nodes: [] as Node[], edges: [] as Edge[] }
    const groupPositions: Record<string, { x: number; start: number }> = { evidence: { x: 25, start: 20 }, environment: { x: 405, start: 75 }, output: { x: 790, start: 250 } }
    const counts: Record<string, number> = {}
    const nodes = network.nodes.map((item) => {
      const position = groupPositions[item.group] || groupPositions.environment
      const index = counts[item.group] || 0
      counts[item.group] = index + 1
      return {
        id: item.id, position: { x: position.x, y: position.start + index * (item.group === 'evidence' ? 89 : 112) },
        data: { label: <div className={`graph-node graph-${item.group}`} title={language === 'bn' ? networkDescription(item.id, t) : item.description}><span>{networkLabel(item.id, t)}</span><small>{language === 'bn' ? networkDescription(item.id, t) : item.description}</small></div> },
        style: { background: 'transparent', border: 'none', width: item.group === 'output' ? 210 : 190, padding: 0 },
      }
    })
    const edges = network.edges.map((item, index) => ({ id: `${item.source}-${item.target}-${index}`, source: item.source, target: item.target, animated: item.target === 'Risk', style: { stroke: 'var(--edge)', strokeWidth: 1.5 }, type: 'smoothstep' as const }))
    return { nodes, edges }
  }, [network, language, t])
  return <>
    <PageHeading eyebrow={t('liveModel')} title={t('networkTitle')} description={t('networkIntro')} />
    <section className="panel graph-panel"><div className="graph-legend"><span><i className="legend-evidence" />{t('observedEvidence')}</span><span><i className="legend-environment" />{t('intermediateVariables')}</span><span><i className="legend-output" />{t('modelOutput')}</span><span className="graph-tip"><Info size={14} />{t('graphHover')}</span></div><div className="graph-canvas">{network ? <ReactFlow nodes={graph.nodes} edges={graph.edges} fitView fitViewOptions={{ padding: 0.12 }} minZoom={0.35} maxZoom={1.5} nodesDraggable={false} nodesConnectable={false} elementsSelectable={false}><Background color="var(--line)" gap={24} size={1} /><Controls showInteractive={false} /></ReactFlow> : <div className="loading-state"><div className="spinner" /></div>}</div><div className="graph-model-note"><Info size={15} /><span>{language === 'bn' ? t('modelAssumptionsText') : network?.model_note || t('modelAssumptionsText')}</span></div></section>
    <div className="assumptions-panel"><span className="assumptions-icon"><AlertTriangle size={18} /></span><div><b>{t('modelAssumptions')}</b><p>{t('modelAssumptionsText')}</p></div></div>
  </>
}

function HistoryPage({ history, t, language }: { history: AssessmentResult[]; t: (key: CopyKey) => string; language: Language }) {
  return <>
    <PageHeading eyebrow={t('decisionSupport')} title={t('historyTitle')} description={t('historyIntro')} />
    <section className="panel history-panel">{history.length ? <div className="table-scroll"><table><thead><tr><th>{t('date')}</th><th>{t('sourceHeader')}</th><th>{t('category')}</th><th>{t('probability')}</th><th>{t('missing')}</th></tr></thead><tbody>{history.map((item) => <AssessmentRow key={item.id} entry={item} language={language} t={t} showMissing />)}</tbody></table></div> : <EmptyState icon={<History size={24} />} title={t('noHistory')} text={t('startFirst')} />}</section>
    <div className="disclaimer-strip"><Info size={16} /><span>{t('recommendationFooter')}</span></div>
  </>
}

function AssessmentRow({ entry, language, t, showMissing = false }: { entry: AssessmentResult; language: Language; t: (key: CopyKey) => string; showMissing?: boolean }) {
  const date = new Intl.DateTimeFormat(language === 'bn' ? 'bn-BD' : 'en', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(entry.created_at))
  const source = entry.source_type === 'unknown' ? t('unknown') : t(entry.source_type as CopyKey)
  return <tr><td><span className="date-cell"><Clock3 size={14} />{date}</span></td><td>{source}</td><td><span className={`risk-badge risk-${entry.risk_category}`}>{riskLabels[language][entry.risk_category]}</span></td><td><b>{(entry.risk_probability * 100).toFixed(1)}%</b></td>{showMissing && <td><span className="missing-count">{entry.missing_evidence.length || <Check size={13} />}</span></td>}<td><span className="row-arrow"><ArrowRight size={15} /></span></td></tr>
}

function PageHeading({ eyebrow, title, description }: { eyebrow: string; title: string; description: string }) {
  return <div className="page-heading"><div className="eyebrow muted">{eyebrow}</div><h1>{title}</h1><p>{description}</p></div>
}

export default App
