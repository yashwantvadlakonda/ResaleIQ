import { Fragment, useEffect, useState } from 'react'
import {
  Activity, ArrowDownRight, ArrowRight, BarChart3, Battery, BookOpen,
  Check, ChevronDown, ChevronLeft, ChevronRight, CircleHelp, Cpu, Database,
  Download, Gauge, Layers3, Menu, Moon, Search, ShieldCheck, Smartphone,
  Sun, X,
} from 'lucide-react'
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, ComposedChart,
  Line, ReferenceLine, ResponsiveContainer, Scatter, ScatterChart, Tooltip,
  XAxis, YAxis,
} from 'recharts'

const API = `${import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000'}/api`
const navItems = [
  { id: 'overview', label: 'Overview', icon: BarChart3 },
  { id: 'estimate', label: 'Price estimator', icon: Gauge },
  { id: 'analytics', label: 'Analytics', icon: Activity },
  { id: 'model', label: 'Model performance', icon: Layers3 },
  { id: 'explorer', label: 'Dataset explorer', icon: Database },
  { id: 'about', label: 'About the project', icon: BookOpen },
]
const labels = {
  device_brand: 'Brand', os: 'Operating system', screen_size: 'Screen size',
  '4g': '4G support', '5g': '5G support', rear_camera_mp: 'Rear camera (MP)',
  front_camera_mp: 'Front camera (MP)', internal_memory: 'Internal memory',
  ram: 'RAM', battery: 'Battery capacity', weight: 'Weight',
  release_year: 'Release year', days_used: 'Days used',
}
const numericFields = new Set([
  'screen_size', 'rear_camera_mp', 'front_camera_mp', 'internal_memory',
  'ram', 'battery', 'weight', 'release_year', 'days_used',
])
const chartColors = ['#148477', '#e77b57', '#5b7c8a', '#d2a349', '#7b8d72']

async function request(path, options = {}) {
  const response = await fetch(`${API}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  })
  const body = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(body.detail || `Request failed (${response.status})`)
  return body
}

function useRemote(path, refresh = 0) {
  const [state, setState] = useState({ data: null, error: '', loading: true })
  useEffect(() => {
    let active = true
    setState(current => ({ ...current, loading: true, error: '' }))
    request(path)
      .then(data => active && setState({ data, error: '', loading: false }))
      .catch(error => active && setState({ data: null, error: error.message, loading: false }))
    return () => { active = false }
  }, [path, refresh])
  return state
}

function formatNumber(value, digits = 2) {
  return Number.isFinite(Number(value)) ? Number(value).toLocaleString(undefined, { maximumFractionDigits: digits }) : '—'
}

function PageTitle({ eyebrow, title, detail, action }) {
  return <div className="page-title"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1>{detail && <p>{detail}</p>}</div>{action}</div>
}

function Metric({ label, value, note, icon: Icon }) {
  return <article className="metric"><div className="metric-top"><span>{label}</span><Icon size={17} strokeWidth={1.8} /></div><strong>{value}</strong><small>{note}</small></article>
}

function Panel({ title, note, children, className = '' }) {
  return <section className={`panel ${className}`}><div className="panel-heading"><div><h2>{title}</h2>{note && <p>{note}</p>}</div></div>{children}</section>
}

function Loading({ label = 'Loading live dataset…' }) {
  return <div className="loading"><span className="loader" />{label}</div>
}

function ErrorState({ message }) {
  return <div className="error-state"><CircleHelp size={18} /><span>{message}</span></div>
}

function CorrelationHeatmap({ data }) {
  if (!data?.features?.length) return <Loading />
  const features = data.features
  const headers = features.map(feature => <span className="heatmap-heading" key={feature} title={feature}>{feature.replaceAll('_', ' ')}</span>)
  const rows = features.map((row, rowIndex) => <Fragment key={row}>
    <span className="heatmap-heading row-heading">{row.replaceAll('_', ' ')}</span>
    {features.map((column, columnIndex) => {
      const value = data.values[rowIndex][columnIndex]
      const strength = Math.min(0.58, 0.1 + Math.abs(value) * 0.48)
      const background = value >= 0 ? `rgba(20, 132, 119, ${strength})` : `rgba(231, 123, 87, ${strength})`
      return <span className="heatmap-cell" key={`${row}-${column}`} style={{ backgroundColor: background }} title={`${row} by ${column}: ${formatNumber(value, 3)}`}>{formatNumber(value, 2)}</span>
    })}
  </Fragment>)
  return <div className="heatmap-scroll"><div className="heatmap-grid" style={{ gridTemplateColumns: `repeat(${features.length + 1}, minmax(42px, 1fr))` }}><span className="heatmap-corner" />{headers}{rows}</div></div>
}

function Overview({ openPage }) {
  const [refresh, setRefresh] = useState(0)
  const { data: summary, error: summaryError, loading } = useRemote('/analytics', refresh)
  const { data: brands } = useRemote('/analytics/brands?min_records=20', refresh)
  const { data: distribution } = useRemote('/analytics/distributions?bins=18', refresh)
  const bestBrands = (brands?.brands || []).slice(0, 7)
  return <>
    <PageTitle eyebrow="RESALEIQ / RESEARCH WORKSPACE" title="Used phone pricing, in focus." detail="A transparent look at normalized resale-price patterns from the supplied device dataset." action={<button className="icon-button" title="Refresh dataset" onClick={() => setRefresh(value => value + 1)}><Activity size={17} /></button>} />
    {summaryError && <ErrorState message={summaryError} />}
    <div className="metric-grid">
      <Metric label="Used-device records" value={summary ? formatNumber(summary.total_records, 0) : '—'} note="Primary dataset · cleaned rows" icon={Database} />
      <Metric label="Average target" value={summary ? formatNumber(summary.average_price, 3) : '—'} note="Normalized units, not INR" icon={Gauge} />
      <Metric label="Median target" value={summary ? formatNumber(summary.median_price, 3) : '—'} note="Less sensitive to extremes" icon={Activity} />
      <Metric label="Brand labels" value={summary ? formatNumber(summary.brand_count, 0) : '—'} note="In the used-device dataset" icon={Smartphone} />
    </div>
    <div className="chart-grid overview-charts">
      <Panel title="Brand comparison" note="Highest average target · brands with 20+ observations">
        {loading ? <Loading /> : <div className="chart-wrap"><ResponsiveContainer width="100%" height="100%"><BarChart data={bestBrands} layout="vertical" margin={{ left: 8, right: 12, top: 5, bottom: 5 }}><CartesianGrid strokeDasharray="3 4" horizontal={false} /><XAxis type="number" tick={{ fontSize: 11 }} /><YAxis type="category" dataKey="device_brand" width={74} tick={{ fontSize: 11 }} /><Tooltip formatter={value => [formatNumber(value, 3), 'Mean normalized price']} /><Bar dataKey="average" fill="#148477" radius={[0, 3, 3, 0]} barSize={17} /></BarChart></ResponsiveContainer></div>}
      </Panel>
      <Panel title="Price distribution" note="Observed target frequency in source units">
        {loading ? <Loading /> : <div className="chart-wrap"><ResponsiveContainer width="100%" height="100%"><AreaChart data={distribution?.distribution || []} margin={{ left: 0, right: 8, top: 8, bottom: 0 }}><CartesianGrid strokeDasharray="3 4" /><XAxis dataKey="lower" tickFormatter={value => formatNumber(value, 1)} tick={{ fontSize: 10 }} /><YAxis tick={{ fontSize: 10 }} /><Tooltip labelFormatter={value => `From ${formatNumber(value, 2)} units`} /><Area type="monotone" dataKey="count" stroke="#e77b57" fill="#f2c8b8" strokeWidth={2} /></AreaChart></ResponsiveContainer></div>}
      </Panel>
    </div>
    <section className="research-strip"><div className="strip-mark"><Smartphone size={22} /></div><div><span className="eyebrow">A NOTE ON PRICE UNITS</span><p>The resale dataset reports normalized prices, not rupees. ResaleIQ keeps those values in their source scale; the separate INR catalog is not treated as a conversion table.</p></div><button className="text-button" onClick={() => openPage('about')}>Read methodology <ArrowRight size={16} /></button></section>
    <div className="quick-links"><button onClick={() => openPage('estimate')}><span><Gauge size={17} />Run an estimate</span><ArrowRight size={16} /></button><button onClick={() => openPage('analytics')}><span><BarChart3 size={17} />Explore actual patterns</span><ArrowRight size={16} /></button><button onClick={() => openPage('model')}><span><Layers3 size={17} />Review model validation</span><ArrowRight size={16} /></button></div>
  </>
}

function Estimator({ modelInfo, brands, modelError, modelLoading }) {
  const [values, setValues] = useState({})
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const features = modelInfo?.features || []
  const payloadNames = { '4g': 'four_g', '5g': 'five_g' }
  const submit = async event => {
    event.preventDefault()
    setError('')
    setResult(null)
    const payload = {}
    for (const [feature, raw] of Object.entries(values)) {
      if (raw === '' || raw === undefined) continue
      const key = payloadNames[feature] || feature
      payload[key] = numericFields.has(feature) ? Number(raw) : raw
    }
    if (!Object.keys(payload).length) {
      setError('Enter at least one supported specification.')
      return
    }
    setLoading(true)
    try { setResult(await request('/predict', { method: 'POST', body: JSON.stringify(payload) })) }
    catch (requestError) { setError(requestError.message) }
    finally { setLoading(false) }
  }
  const field = feature => {
    const common = { id: feature, name: feature, value: values[feature] ?? '', onChange: event => setValues(current => ({ ...current, [feature]: event.target.value })) }
    if (feature === 'device_brand') return <select {...common}><option value="">Choose a brand</option>{(brands || []).map(brand => <option key={brand} value={brand}>{brand}</option>)}</select>
    if (feature === '4g' || feature === '5g') return <select {...common}><option value="">Not provided</option><option value="yes">Supported</option><option value="no">Not supported</option></select>
    if (feature === 'os') return <input {...common} placeholder="e.g. Android" maxLength={30} />
    return <input {...common} type="number" step={feature === 'release_year' || feature === 'days_used' ? '1' : 'any'} min="0" placeholder="Not required" />
  }
  return <>
    <PageTitle eyebrow="ESTIMATE / LOCAL MODEL" title="Estimate on the source scale." detail="Provide the specifications you know. Missing values are imputed by the saved scikit-learn pipeline." />
    {modelLoading && <Loading label="Loading supported model inputs…" />}
    {modelError && <ErrorState message={modelError} />}
    <div className="estimate-layout">
      <form className="panel estimate-form" onSubmit={submit}>
        <div className="form-intro"><div className="step-number">01</div><div><h2>Device specifications</h2><p>Only fields used by the trained model are shown.</p></div></div>
        <div className="field-grid">{features.map(feature => <label className="field" key={feature} htmlFor={feature}><span>{labels[feature] || feature}</span>{field(feature)}</label>)}</div>
        {error && <ErrorState message={error} />}
        <button className="primary-button submit-button" disabled={loading || !features.length}>{loading ? 'Estimating…' : 'Estimate normalized value'}<ArrowRight size={16} /></button>
      </form>
      <aside className="result-column">
        <section className={`result-panel ${result ? 'has-result' : ''}`}>
          <div className="eyebrow">MODEL OUTPUT</div>
          {result ? <><div className="result-value">{formatNumber(result.predicted_value, 4)}</div><div className="result-unit">{result.unit}</div><div className="result-rule" /><div className="result-caption"><Check size={16} />Estimate generated by {result.model_name}</div></> : <><div className="result-placeholder"><Gauge size={28} /></div><h2>Your estimate will appear here</h2><p>Values are predictions on the dataset's normalized target scale.</p></>}
        </section>
        {result && <section className="panel limitation-panel"><div className="panel-heading"><div><h2>Read before using</h2><p>Important context for this estimate</p></div><ShieldCheck size={17} /></div><ul>{result.limitations.map(item => <li key={item}>{item}</li>)}</ul></section>}
        {!result && <div className="unit-note"><CircleHelp size={17} /><span>The model estimates normalized dataset units, not rupees. A valid INR resale estimate needs a documented conversion or matched INR resale records; neither source provides one.</span></div>}
      </aside>
    </div>
  </>
}

function Analytics() {
  const [filters, setFilters] = useState({ brand: '', min_price: '', max_price: '', min_ram: '', max_ram: '', min_storage: '', max_storage: '' })
  const [applied, setApplied] = useState({})
  const [refresh, setRefresh] = useState(0)
  const params = new URLSearchParams(Object.entries(applied).filter(([, value]) => value !== ''))
  const suffix = params.toString() ? `?${params}` : ''
  const { data: summary, loading, error } = useRemote(`/analytics${suffix}`, refresh)
  const { data: brands } = useRemote('/analytics/brands?min_records=1', refresh)
  const { data: distribution } = useRemote('/analytics/distributions?bins=20', refresh)
  const { data: correlation } = useRemote('/analytics/correlation', refresh)
  const { data: modelInfo } = useRemote('/model-info', refresh)
  const datasetParams = new URLSearchParams({ limit: '300' })
  for (const key of ['brand', 'min_price', 'max_price', 'min_ram', 'max_ram', 'min_storage', 'max_storage']) if (applied[key]) datasetParams.set(key, applied[key])
  const { data: rows } = useRemote(`/dataset?${datasetParams}`, refresh)
  const top = (brands?.brands || []).filter(item => !applied.brand || item.device_brand === applied.brand).slice(0, 12)
  const modelComparison = (modelInfo?.model_comparison || []).map(item => ({
    ...item,
    chart_name: item.model.replace(' (days used baseline)', ' baseline').replace(' Regression', '').replace(' Regressor', ''),
  })).sort((left, right) => left.validation_rmse - right.validation_rmse)
  const submit = event => { event.preventDefault(); setApplied({ ...filters }); setRefresh(value => value + 1) }
  return <>
    <PageTitle eyebrow="ANALYTICS / DESCRIPTIVE" title="Patterns in the observed data." detail="Filter and compare real records from the cleaned used-device dataset." />
    <form className="filter-bar" onSubmit={submit}>
      <label><span>Brand</span><select value={filters.brand} onChange={event => setFilters({ ...filters, brand: event.target.value })}><option value="">All brands</option>{(brands?.brands || []).map(item => <option key={item.device_brand} value={item.device_brand}>{item.device_brand}</option>)}</select></label>
      <label><span>Min target</span><input type="number" step="0.01" value={filters.min_price} onChange={event => setFilters({ ...filters, min_price: event.target.value })} placeholder="Any" /></label>
      <label><span>Max target</span><input type="number" step="0.01" value={filters.max_price} onChange={event => setFilters({ ...filters, max_price: event.target.value })} placeholder="Any" /></label>
      <label><span>Min RAM</span><input type="number" step="0.1" value={filters.min_ram} onChange={event => setFilters({ ...filters, min_ram: event.target.value })} placeholder="Any" /></label>
      <label><span>Max RAM</span><input type="number" step="0.1" value={filters.max_ram} onChange={event => setFilters({ ...filters, max_ram: event.target.value })} placeholder="Any" /></label>
      <label><span>Min storage</span><input type="number" step="1" value={filters.min_storage} onChange={event => setFilters({ ...filters, min_storage: event.target.value })} placeholder="Any" /></label>
      <label><span>Max storage</span><input type="number" step="1" value={filters.max_storage} onChange={event => setFilters({ ...filters, max_storage: event.target.value })} placeholder="Any" /></label>
      <button className="primary-button filter-submit" type="submit">Apply filters <ChevronDown size={15} /></button>
    </form>
    {error && <ErrorState message={error} />}
    <div className="metric-grid compact-grid"><Metric label="Matching records" value={summary ? formatNumber(summary.total_records, 0) : '—'} note="After active filters" icon={Database} /><Metric label="Average target" value={summary ? formatNumber(summary.average_price, 3) : '—'} note="Normalized units" icon={Gauge} /><Metric label="Median target" value={summary ? formatNumber(summary.median_price, 3) : '—'} note="Normalized units" icon={Activity} /><Metric label="Brands represented" value={summary ? formatNumber(summary.brand_count, 0) : '—'} note="In filtered records" icon={Smartphone} /></div>
    <div className="chart-grid">
      <Panel title="Brand averages" note="Observed target mean by brand"><div className="chart-wrap tall"><ResponsiveContainer width="100%" height="100%"><BarChart data={top} margin={{ left: 0, right: 8, top: 8, bottom: 50 }}><CartesianGrid strokeDasharray="3 4" vertical={false} /><XAxis dataKey="device_brand" angle={-35} textAnchor="end" interval={0} tick={{ fontSize: 10 }} /><YAxis tick={{ fontSize: 10 }} /><Tooltip formatter={value => [formatNumber(value, 3), 'Average normalized price']} /><Bar dataKey="average" radius={[3, 3, 0, 0]}>{top.map((entry, index) => <Cell key={entry.device_brand} fill={chartColors[index % chartColors.length]} />)}</Bar></BarChart></ResponsiveContainer></div></Panel>
      <Panel title="Target distribution" note="Frequency across normalized price bins"><div className="chart-wrap tall"><ResponsiveContainer width="100%" height="100%"><AreaChart data={distribution?.distribution || []}><CartesianGrid strokeDasharray="3 4" /><XAxis dataKey="lower" tickFormatter={value => formatNumber(value, 1)} tick={{ fontSize: 10 }} /><YAxis tick={{ fontSize: 10 }} /><Tooltip /><Area dataKey="count" stroke="#e77b57" fill="#f2c8b8" /></AreaChart></ResponsiveContainer></div></Panel>
      <Panel title="RAM and target" note="Each mark is one returned record"><div className="chart-wrap tall"><ResponsiveContainer width="100%" height="100%"><ScatterChart><CartesianGrid strokeDasharray="3 4" /><XAxis dataKey="ram" name="RAM" type="number" tick={{ fontSize: 10 }} /><YAxis dataKey="normalized_used_price" name="Target" type="number" tick={{ fontSize: 10 }} /><Tooltip cursor={{ strokeDasharray: '3 3' }} /><Scatter data={rows?.records || []} fill="#148477" fillOpacity={0.45} /></ScatterChart></ResponsiveContainer></div></Panel>
      <Panel title="Storage and target" note="Internal memory in source units"><div className="chart-wrap tall"><ResponsiveContainer width="100%" height="100%"><ScatterChart><CartesianGrid strokeDasharray="3 4" /><XAxis dataKey="internal_memory" name="Internal memory" type="number" tick={{ fontSize: 10 }} /><YAxis dataKey="normalized_used_price" name="Target" type="number" tick={{ fontSize: 10 }} /><Tooltip cursor={{ strokeDasharray: '3 3' }} /><Scatter data={rows?.records || []} fill="#d2a349" fillOpacity={0.48} /></ScatterChart></ResponsiveContainer></div></Panel>
      <Panel title="Release year and target" note="Release year is shown directly; exact phone age is not inferred"><div className="chart-wrap tall"><ResponsiveContainer width="100%" height="100%"><ScatterChart><CartesianGrid strokeDasharray="3 4" /><XAxis dataKey="release_year" name="Release year" type="number" tick={{ fontSize: 10 }} /><YAxis dataKey="normalized_used_price" name="Target" type="number" tick={{ fontSize: 10 }} /><Tooltip cursor={{ strokeDasharray: '3 3' }} /><Scatter data={rows?.records || []} fill="#5b7c8a" fillOpacity={0.48} /></ScatterChart></ResponsiveContainer></div></Panel>
      <Panel title="Use duration and target" note="Observed days used; no device age is assumed"><div className="chart-wrap tall"><ResponsiveContainer width="100%" height="100%"><ScatterChart><CartesianGrid strokeDasharray="3 4" /><XAxis dataKey="days_used" name="Days used" type="number" tick={{ fontSize: 10 }} /><YAxis dataKey="normalized_used_price" name="Target" type="number" tick={{ fontSize: 10 }} /><Tooltip cursor={{ strokeDasharray: '3 3' }} /><Scatter data={rows?.records || []} fill="#e77b57" fillOpacity={0.5} /></ScatterChart></ResponsiveContainer></div></Panel>
      <Panel title="Numeric correlation" note="Pearson r from the cleaned source data"><CorrelationHeatmap data={correlation} /></Panel>
      <Panel title="Model comparison" note="Validation RMSE · lower is better" className="analytics-model-panel"><div className="chart-wrap tall"><ResponsiveContainer width="100%" height="100%"><BarChart data={modelComparison} layout="vertical" margin={{ left: 4, right: 6, top: 5, bottom: 5 }}><CartesianGrid strokeDasharray="3 4" horizontal={false} /><XAxis type="number" tick={{ fontSize: 10 }} /><YAxis type="category" dataKey="chart_name" width={112} tick={{ fontSize: 9 }} /><Tooltip formatter={value => [formatNumber(value, 4), 'Validation RMSE']} /><Bar dataKey="validation_rmse" fill="#5b7c8a" radius={[0, 3, 3, 0]} /></BarChart></ResponsiveContainer></div></Panel>
    </div>
    <div className="unit-footnote"><CircleHelp size={15} />Charts use the source's normalized used-price target; none are INR quotes.</div>
  </>
}

function ModelPerformance({ modelInfo, error, loading }) {
  const comparison = modelInfo?.model_comparison || []
  const points = modelInfo?.evaluation_points || []
  const importance = modelInfo?.feature_importance || []
  return <>
    <PageTitle eyebrow="MODEL / GENERALIZATION" title="Validation before claims." detail="Candidates are compared on a validation split; the held-out test partition is evaluated after selecting the winner." />
    {error && <ErrorState message={error} />}
    {loading ? <Loading /> : <>
      <div className="selected-model"><div className="selected-model-icon"><Cpu size={21} /></div><div><span className="eyebrow">SELECTED MODEL</span><h2>{modelInfo?.model_name || 'Model unavailable'}</h2><p>Selected by validation RMSE · {modelInfo?.cross_validation_folds || 5}-fold training CV</p></div><span className="model-target">Normalized target</span></div>
      <div className="metric-grid compact-grid model-metrics"><Metric label="Test MAE" value={formatNumber(modelInfo?.test_metrics?.mae, 4)} note="Normalized units" icon={Gauge} /><Metric label="Test RMSE" value={formatNumber(modelInfo?.test_metrics?.rmse, 4)} note="Normalized units" icon={Activity} /><Metric label="Test R²" value={formatNumber(modelInfo?.test_metrics?.r2, 4)} note="Held-out partition" icon={BarChart3} /><Metric label="Validation RMSE" value={formatNumber(modelInfo?.validation_rmse, 4)} note="Selection criterion" icon={Check} /></div>
      <div className="chart-grid">
        <Panel title="Candidate model comparison" note="Validation RMSE; lower is better"><div className="chart-wrap tall"><ResponsiveContainer width="100%" height="100%"><BarChart data={[...comparison].sort((a, b) => a.validation_rmse - b.validation_rmse)} layout="vertical" margin={{ left: 10, right: 12, top: 8, bottom: 8 }}><CartesianGrid strokeDasharray="3 4" horizontal={false} /><XAxis type="number" tick={{ fontSize: 10 }} /><YAxis type="category" dataKey="model" width={185} tick={{ fontSize: 10 }} /><Tooltip formatter={value => [formatNumber(value, 4), 'Validation RMSE']} /><Bar dataKey="validation_rmse" fill="#148477" radius={[0, 3, 3, 0]} /></BarChart></ResponsiveContainer></div></Panel>
        <Panel title="Actual versus predicted" note="Held-out test examples · normalized units"><div className="chart-wrap tall"><ResponsiveContainer width="100%" height="100%"><ScatterChart margin={{ left: 5, right: 12, top: 12, bottom: 5 }}><CartesianGrid strokeDasharray="3 4" /><XAxis type="number" dataKey="actual" name="Actual" tick={{ fontSize: 10 }} /><YAxis type="number" dataKey="predicted" name="Predicted" tick={{ fontSize: 10 }} /><Tooltip /><ReferenceLine segment={[{ x: 1.5, y: 1.5 }, { x: 6.7, y: 6.7 }]} stroke="#e77b57" strokeDasharray="4 4" /><Scatter data={points} fill="#148477" fillOpacity={0.55} /></ScatterChart></ResponsiveContainer></div></Panel>
        <Panel title="Feature importance" note="Signals used by the selected estimator"><div className="chart-wrap tall"><ResponsiveContainer width="100%" height="100%"><BarChart data={importance.slice(0, 10)} layout="vertical" margin={{ left: 5, right: 12, top: 6, bottom: 6 }}><CartesianGrid strokeDasharray="3 4" horizontal={false} /><XAxis type="number" tick={{ fontSize: 10 }} /><YAxis type="category" dataKey="feature" width={150} tick={{ fontSize: 9 }} /><Tooltip formatter={value => [formatNumber(value, 4), 'Importance']} /><Bar dataKey="importance" fill="#d2a349" radius={[0, 3, 3, 0]} /></BarChart></ResponsiveContainer></div></Panel>
      </div>
      <Panel title="Cross-validation and fit gap" note="Training and validation error help flag generalization issues"><div className="table-scroll"><table><thead><tr><th>Algorithm</th><th>CV RMSE</th><th>Train RMSE</th><th>Validation RMSE</th><th>Validation R²</th></tr></thead><tbody>{comparison.map(row => <tr key={row.model}><td>{row.model}</td><td>{formatNumber(row.cv_rmse, 4)}</td><td>{formatNumber(row.train_rmse, 4)}</td><td>{formatNumber(row.validation_rmse, 4)}</td><td>{formatNumber(row.validation_r2, 4)}</td></tr>)}</tbody></table></div></Panel>
      <div className="limitation-banner"><ShieldCheck size={19} /><div><strong>Interpretation limits</strong><p>{(modelInfo?.limitations || []).join(' ')}</p></div></div>
    </>}
  </>
}

function DatasetExplorer({ brands }) {
  const [filters, setFilters] = useState({ search: '', brand: '', sort: 'normalized_used_price', order: 'desc', min_price: '', max_price: '', min_ram: '', max_ram: '', min_storage: '', max_storage: '' })
  const [applied, setApplied] = useState({ ...filters })
  const [offset, setOffset] = useState(0)
  const query = new URLSearchParams({ limit: '25', offset: String(offset), sort: applied.sort, order: applied.order })
  for (const key of ['search', 'brand']) if (applied[key]) query.set(key, applied[key])
  for (const key of ['min_price', 'max_price', 'min_ram', 'max_ram', 'min_storage', 'max_storage']) if (applied[key]) query.set(key, applied[key])
  const { data, error, loading } = useRemote(`/dataset?${query}`)
  const apply = event => { event.preventDefault(); setOffset(0); setApplied({ ...filters }) }
  return <>
    <PageTitle eyebrow="DATA / PRIMARY SOURCE" title="Browse the observed records." detail="Search and sort the processed used-device table. Catalog entries remain separate from resale observations." />
    <form className="filter-bar explorer-filters" onSubmit={apply}>
      <label className="search-field"><span>Search brand or OS</span><div><Search size={16} /><input value={filters.search} onChange={event => setFilters({ ...filters, search: event.target.value })} placeholder="Search records" /></div></label>
      <label><span>Brand</span><select value={filters.brand} onChange={event => setFilters({ ...filters, brand: event.target.value })}><option value="">All brands</option>{(brands || []).map(brand => <option key={brand} value={brand}>{brand}</option>)}</select></label>
      <label><span>Sort by</span><select value={filters.sort} onChange={event => setFilters({ ...filters, sort: event.target.value })}><option value="normalized_used_price">Normalized price</option><option value="days_used">Days used</option><option value="ram">RAM</option><option value="internal_memory">Internal memory</option><option value="release_year">Release year</option></select></label>
      <label><span>Order</span><select value={filters.order} onChange={event => setFilters({ ...filters, order: event.target.value })}><option value="desc">High to low</option><option value="asc">Low to high</option></select></label>
      <label><span>Min target</span><input type="number" step="0.01" value={filters.min_price} onChange={event => setFilters({ ...filters, min_price: event.target.value })} placeholder="Any" /></label>
      <label><span>Max target</span><input type="number" step="0.01" value={filters.max_price} onChange={event => setFilters({ ...filters, max_price: event.target.value })} placeholder="Any" /></label>
      <label><span>Min RAM</span><input type="number" value={filters.min_ram} onChange={event => setFilters({ ...filters, min_ram: event.target.value })} placeholder="Any" /></label>
      <label><span>Max RAM</span><input type="number" value={filters.max_ram} onChange={event => setFilters({ ...filters, max_ram: event.target.value })} placeholder="Any" /></label>
      <label><span>Min storage</span><input type="number" value={filters.min_storage} onChange={event => setFilters({ ...filters, min_storage: event.target.value })} placeholder="Any" /></label>
      <label><span>Max storage</span><input type="number" value={filters.max_storage} onChange={event => setFilters({ ...filters, max_storage: event.target.value })} placeholder="Any" /></label>
      <button className="primary-button filter-submit" type="submit">Search <ArrowRight size={15} /></button>
    </form>
    <Panel title="Used-device records" note={data ? `${formatNumber(data.total, 0)} matching records · showing ${data.records.length} per page` : 'Live rows from the processed primary dataset'}>
      {error && <ErrorState message={error} />}{loading ? <Loading /> : <div className="table-scroll"><table><thead><tr>{(data?.columns || []).map(column => <th key={column}>{labels[column] || column.replaceAll('_', ' ')}</th>)}</tr></thead><tbody>{(data?.records || []).map((row, index) => <tr key={`${row.device_brand}-${row.release_year}-${offset}-${index}`}>{(data?.columns || []).map(column => <td key={column}>{typeof row[column] === 'number' ? formatNumber(row[column], 2) : row[column] ?? '—'}</td>)}</tr>)}</tbody></table>{!data?.records?.length && <div className="empty-state">No records match these filters.</div>}</div>}
      <div className="pagination"><span>Rows {data?.total ? offset + 1 : 0}–{Math.min(offset + 25, data?.total || 0)} of {formatNumber(data?.total, 0)}</span><div><button className="icon-button" title="Previous page" disabled={offset === 0} onClick={() => setOffset(value => Math.max(0, value - 25))}><ChevronLeft size={17} /></button><button className="icon-button" title="Next page" disabled={offset + 25 >= (data?.total || 0)} onClick={() => setOffset(value => value + 25)}><ChevronRight size={17} /></button></div></div>
    </Panel>
    <div className="unit-footnote"><CircleHelp size={15} />The source contains no personal user data or device model names in the used-device table.</div>
  </>
}

function About() {
  return <>
    <PageTitle eyebrow="PROJECT / METHODS & ETHICS" title="A careful estimate, not a promise." detail="ResaleIQ is an academic regression project built around the limits as well as the signal in its datasets." />
    <section className="about-lead"><div className="about-symbol"><Smartphone size={30} /></div><div><span className="eyebrow">B.TECH · YEAR 2 · PYTHON FOR DATA ANALYSIS</span><h2>Fairer reasoning about used-device prices.</h2><p>ResaleIQ studies relationships between listed used-device prices and reported specifications, then exposes the trained scikit-learn pipeline through a local API and interactive dashboard.</p></div></section>
    <div className="about-grid">
      <Panel title="Problem and method" note="Supervised regression workflow"><p className="prose">The primary dataset contains 3,454 used-device records, 15 columns, and a normalized used-price target. Missing numeric and categorical features are imputed within a fitted preprocessing pipeline; categorical variables are one-hot encoded. Six regression approaches are compared using training-fold cross-validation and a validation split before one held-out test evaluation.</p><div className="tag-row"><span>NumPy + Pandas</span><span>Matplotlib + Seaborn</span><span>Scikit-learn</span><span>FastAPI</span><span>React + Recharts</span></div></Panel>
      <Panel title="Two datasets, two roles" note="No unsupported row-level joins"><p className="prose">The 758-row supporting catalog has explicit `price_inr` values and device model names. The used-device data has no model-name column. Shared brand labels are not enough to establish a valid match, and there is no documented formula connecting catalog INR prices to normalized target values. The sources therefore remain separate.</p></Panel>
      <Panel title="Course mapping" note="Concepts demonstrated in the notebooks"><div className="course-list"><div><span>I–II</span><p>NumPy fundamentals, Pandas filtering, sorting, aggregation, reshaping, and preprocessing.</p></div><div><span>III–IV</span><p>Descriptive, diagnostic, and predictive analysis; correlation; selection, transformation, PCA, and t-SNE.</p></div><div><span>V–VI</span><p>Linear, Ridge, Lasso, tree, and forest regression; validation, cross-validation, and fit-gap analysis.</p></div><div><span>VIII–IX</span><p>Matplotlib/Seaborn visualizations and interactive React/Recharts model analytics.</p></div><div><span>X</span><p>Dataset provenance, uncertainty, limitations, and responsible presentation.</p></div></div></Panel>
      <Panel title="Academic ethics" note="Transparency is part of the deliverable"><ul className="ethics-list"><li><strong>Ownership and licensing.</strong> The supplied CSVs are reused as provided. Their upstream ownership and license are not established by the files; verify source attribution and permitted reuse before public distribution.</li><li><strong>Data quality.</strong> Missing camera and catalog attributes are disclosed. IQR flags are diagnostic only; uncertain outliers are not silently removed.</li><li><strong>Privacy.</strong> The provided tables contain device specifications and prices, not personal identifiers. The app does not collect or persist user-submitted estimate inputs.</li><li><strong>Bias and representativeness.</strong> Brand mix and price ranges may be uneven. Group sizes and price-scale limitations should accompany brand comparisons.</li><li><strong>Responsible use.</strong> Predictions are not guaranteed transaction values, appraisals, or financial advice. Inspect a device and consult current local market evidence before a purchase.</li><li><strong>Price provenance.</strong> The primary target is a normalized dataset value. It is not labeled INR, and the separate INR catalog is not used as a conversion source.</li></ul></Panel>
    </div>
  </>
}

export default function App() {
  const [page, setPage] = useState('overview')
  const [theme, setTheme] = useState('light')
  const [mobileOpen, setMobileOpen] = useState(false)
  const { data: health } = useRemote('/health')
  const { data: brandData } = useRemote('/brands')
  const { data: modelInfo, error: modelError, loading: modelLoading } = useRemote('/model-info')
  useEffect(() => { document.documentElement.dataset.theme = theme }, [theme])
  useEffect(() => { setMobileOpen(false) }, [page])
  const current = navItems.find(item => item.id === page) || navItems[0]
  const openPage = next => setPage(next)
  return <div className="app-shell">
    <aside className={`sidebar ${mobileOpen ? 'sidebar-open' : ''}`}>
      <div className="brand-lockup"><div className="brand-icon"><Smartphone size={19} strokeWidth={2.2} /></div><div><strong>resaleiq</strong><span>DATA RESEARCH</span></div><button className="mobile-close icon-button" title="Close navigation" onClick={() => setMobileOpen(false)}><X size={18} /></button></div>
      <div className="workspace-label">WORKSPACE</div>
      <nav>{navItems.map(item => { const Icon = item.icon; return <button key={item.id} className={`nav-link ${page === item.id ? 'active' : ''}`} onClick={() => openPage(item.id)}><Icon size={17} strokeWidth={1.8} /><span>{item.label}</span>{item.id === 'estimate' && <ArrowDownRight className="nav-hint" size={14} />}</button> })}</nav>
      <div className="sidebar-bottom"><div className="source-status"><span className={`status-dot ${health?.status === 'ok' ? 'online' : ''}`} /><div><strong>{health?.status === 'ok' ? 'Local API connected' : 'Connecting to API'}</strong><small>Dataset-backed workspace</small></div></div><div className="sidebar-project"><span>PROJECT</span><strong>Fair price estimation</strong><small>Python for Data Analysis</small></div></div>
    </aside>
    {mobileOpen && <button className="scrim" aria-label="Close navigation" onClick={() => setMobileOpen(false)} />}
    <main className="main-area">
      <header className="topbar"><button className="mobile-menu icon-button" title="Open navigation" onClick={() => setMobileOpen(true)}><Menu size={19} /></button><div className="breadcrumb"><span>ResaleIQ</span><span>/</span><strong>{current.label}</strong></div><div className="topbar-actions"><div className="api-pill"><span className={`status-dot ${health?.status === 'ok' ? 'online' : ''}`} />{health?.status === 'ok' ? 'API live' : 'API offline'}</div><button className="icon-button theme-toggle" title={theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme'} onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}>{theme === 'light' ? <Moon size={17} /> : <Sun size={17} />}</button></div></header>
      <div className="page-content">
        {page === 'overview' && <Overview openPage={openPage} />}
        {page === 'estimate' && <Estimator modelInfo={modelInfo} brands={brandData?.brands || []} modelError={modelError} modelLoading={modelLoading} />}
        {page === 'analytics' && <Analytics />}
        {page === 'model' && <ModelPerformance modelInfo={modelInfo} error={modelError} loading={modelLoading} />}
        {page === 'explorer' && <DatasetExplorer brands={brandData?.brands || []} />}
        {page === 'about' && <About />}
        <footer className="app-footer"><span>RESALEIQ · LOCAL ACADEMIC PROJECT</span><span>Normalized target · Not a currency quote</span></footer>
      </div>
    </main>
  </div>
}