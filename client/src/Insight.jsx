import { useEffect, useMemo, useState } from 'react'
import {
  ArrowUpRight,
  PiggyBank,
  TrendingUp,
  Wallet,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import Sidebar from './Sidebar'
import { apiRequest } from './api'
import './Insight.css'

const COLORS = ['#4f46e5', '#10b981', '#f97316', '#ec4899', '#0891b2', '#a855f7', '#eab308']
const PERIOD_LABELS = { day: 'Last 7 days', month: 'This month', year: 'Last 12 months' }

function formatRupees(paise) {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format((Number(paise) || 0) / 100)
}

function monthLabel(value) {
  const date = new Date(`${value}T12:00:00`)
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat('en-IN', { month: 'short', year: '2-digit' }).format(date)
}

function Insight() {
  const navigate = useNavigate()
  const [selectedPeriod, setSelectedPeriod] = useState('month')
  const [dashboard, setDashboard] = useState(null)
  const [monthlyTrend, setMonthlyTrend] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    Promise.allSettled([
      apiRequest('/analytics/dashboard/?days=7', { signal: controller.signal }),
      apiRequest('/analytics/trends/?months=12', { signal: controller.signal }),
    ])
      .then(([dashboardResult, trendResult]) => {
        if (controller.signal.aborted) return
        const errors = []
        if (dashboardResult.status === 'fulfilled') setDashboard(dashboardResult.value?.data || null)
        else if (dashboardResult.reason?.name !== 'AbortError') errors.push(dashboardResult.reason?.message || "Couldn't load your spending summary.")
        if (trendResult.status === 'fulfilled') setMonthlyTrend(Array.isArray(trendResult.value?.data) ? trendResult.value.data : [])
        else if (trendResult.reason?.name !== 'AbortError') errors.push(trendResult.reason?.message || "Couldn't load your monthly trend.")
        setError(errors.join(' '))
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false)
      })
    return () => controller.abort()
  }, [])

  const summary = dashboard?.summary
  const categories = useMemo(() => dashboard?.category_breakdown || [], [dashboard])
  const categoryBudgets = dashboard?.category_budgets || []
  const monthlyBudget = dashboard?.monthly_budget

  const selectedData = useMemo(() => {
    if (selectedPeriod === 'day') {
      return (dashboard?.daily_trend || []).map((item) => ({
        label: new Intl.DateTimeFormat('en-IN', { weekday: 'short' }).format(new Date(`${item.day}T12:00:00`)),
        value: item.total_paise,
        color: COLORS[new Date(`${item.day}T12:00:00`).getDay() % COLORS.length],
      }))
    }
    if (selectedPeriod === 'year') {
      return monthlyTrend.map((item, index) => ({ label: monthLabel(item.month), value: item.total_paise, color: COLORS[index % COLORS.length] }))
    }
    return categories.map((item) => ({ label: item.category_name, value: item.total_paise, color: item.color || COLORS[0] }))
  }, [selectedPeriod, dashboard, monthlyTrend, categories])

  const totalSelectedExpense = selectedData.reduce((sum, item) => sum + (Number(item.value) || 0), 0)
  const maxTrend = Math.max(1, ...monthlyTrend.map((item) => Number(item.total_paise) || 0))
  const pieChartStyle = useMemo(() => {
    const total = selectedData.reduce((sum, item) => sum + (Number(item.value) || 0), 0)
    const sections = selectedData.filter((item) => item.value > 0).reduce((result, item) => {
      const end = result.start + (item.value / total) * 100
      return { start: end, parts: [...result.parts, `${item.color} ${result.start}% ${end}%`] }
    }, { start: 0, parts: [] }).parts
    return { background: sections.length ? `conic-gradient(${sections.join(', ')})` : '#e2e8f0' }
  }, [selectedData])

  const largestCategory = categories[0]

  return (
    <div className="app-container insight-app-container">
      <Sidebar activePage="insights" />
      <main className="main-content">
        <div className="dashboard-max-width">
          <section className="insight-section">
            <header className="insight-header">
              <div>
                <p className="section-kicker">Finance overview</p>
                <h1 className="section-title">Insights</h1>
              </div>
              <div className="filter-group" aria-label="Expense time filter">
                {Object.entries(PERIOD_LABELS).map(([period, label]) => (
                  <button
                    key={period}
                    type="button"
                    className={`filter-button ${selectedPeriod === period ? 'active' : ''}`}
                    aria-pressed={selectedPeriod === period}
                    onClick={() => setSelectedPeriod(period)}
                  >
                    <TrendingUp size={16} />{label}
                  </button>
                ))}
              </div>
            </header>

            {error && <div className="insight-api-error" role="alert"><span>{error}</span><button type="button" onClick={() => window.location.reload()}>Try again</button></div>}
            {isLoading ? <p role="status">Loading your insights…</p> : dashboard && <>
              <div className="insight-summary">
                <div className="summary-card">
                  <div className="summary-icon" style={{ backgroundColor: '#fee2e2', color: '#ef4444' }}><ArrowUpRight size={20} /></div>
                  <div className="summary-text"><span>Expenses this month</span><strong>{formatRupees(summary?.month_spent_paise)}</strong><small>{summary?.month_transaction_count || 0} paid transactions</small></div>
                </div>
                <div className="summary-card">
                  <div className="summary-icon" style={{ backgroundColor: '#e0e7ff', color: '#4f46e5' }}><Wallet size={20} /></div>
                  <div className="summary-text"><span>Spent today</span><strong>{formatRupees(summary?.today_spent_paise)}</strong><small>{summary?.today_transaction_count || 0} paid transactions</small></div>
                </div>
                <div className="summary-card">
                  <div className="summary-icon" style={{ backgroundColor: '#dcfce7', color: '#10b981' }}><PiggyBank size={20} /></div>
                  <div className="summary-text"><span>Monthly budget remaining</span><strong>{monthlyBudget ? formatRupees(monthlyBudget.remaining_paise) : 'Not set'}</strong><small>{monthlyBudget ? `${monthlyBudget.pct_used}% used` : 'Set a monthly budget to track this'}</small></div>
                </div>
              </div>

              <div className="insight-grid">
                <div className="panel-card">
                  <div className="panel-header"><h2>Spending by category</h2><span>{formatRupees(summary?.month_spent_paise)}</span></div>
                  {categories.length ? categories.map((item) => {
                    const budget = categoryBudgets.find((candidate) => candidate.category_public_id === item.category_public_id)
                    const percentage = budget ? Math.max(0, Math.min(Number(budget.pct_used) || 0, 100)) : Math.max(0, Math.min(Number(item.share_percent) || 0, 100))
                    return <div key={item.category_public_id} className="category-row">
                      <div className="category-name-row"><span>{item.category_name}</span><strong>{formatRupees(item.total_paise)}</strong></div>
                      <div className="progress-track"><div className="progress-fill" style={{ width: `${percentage}%`, backgroundColor: item.color }} /></div>
                      <div className="category-meta">
                        <small>{budget ? `${budget.pct_used}% of budget` : `${item.share_percent}% of spending`}</small>
                        <small>{budget ? `${formatRupees(budget.remaining_paise)} remaining` : `${item.transaction_count} paid transactions`}</small>
                      </div>
                    </div>
                  }) : <p role="status">No paid category spending has been recorded this month.</p>}
                </div>

                <div className="panel-card">
                  <div className="panel-header"><h2>Monthly trend</h2><span>{monthlyTrend.length} months</span></div>
                  {monthlyTrend.length ? <div className="trend-chart">
                    {monthlyTrend.map((item) => {
                      const height = item.total_paise ? Math.max(3, (item.total_paise / maxTrend) * 100) : 0
                      return <div
                        key={item.month}
                        className="trend-column"
                        tabIndex={0}
                        aria-label={`${monthLabel(item.month)}: ${formatRupees(item.total_paise)} (${item.transaction_count} paid transactions)`}
                      >
                        <div className="trend-tooltip" role="tooltip">
                          <strong>{formatRupees(item.total_paise)}</strong>
                          <span>{monthLabel(item.month)} · {item.transaction_count} {item.transaction_count === 1 ? 'txn' : 'txns'}</span>
                        </div>
                        <div className="trend-bar-wrap"><div className="trend-bar" style={{ height: `${height}%` }} /></div>
                        <span>{monthLabel(item.month)}</span>
                      </div>
                    })}
                  </div> : <p role="status">No monthly trend data available.</p>}
                </div>
              </div>

              <div className="insight-bottom">
                <div className="panel-card">
                  <div className="panel-header"><h2>{PERIOD_LABELS[selectedPeriod]} expense split</h2><span>{formatRupees(totalSelectedExpense)}</span></div>
                  {selectedData.length ? <div className="pie-chart-layout">
                    <div className="pie-chart" style={pieChartStyle} />
                    <div className="legend-list">
                      {selectedData.map((item, index) => <div key={`${item.label}-${index}`} className="legend-item">
                        <div className="legend-color" style={{ backgroundColor: item.color }} />
                        <span>{item.label}</span><strong>{formatRupees(item.value)}</strong>
                      </div>)}
                    </div>
                  </div> : <p role="status">No spending data for this period.</p>}
                </div>

                <div className="panel-card">
                  <div className="panel-header"><h2>Money summary</h2></div>
                  <div className="summary-box">
                    <div className="summary-row"><span>Paid expenses this month</span><strong>{formatRupees(summary?.month_spent_paise)}</strong></div>
                    <div className="summary-row"><span>Paid transactions</span><strong>{summary?.month_transaction_count || 0}</strong></div>
                    {monthlyBudget && <div className="summary-row highlight"><span>Budget remaining</span><strong>{formatRupees(monthlyBudget.remaining_paise)}</strong></div>}
                    {!monthlyBudget && <p>No monthly budget is configured.</p>}
                  </div>
                </div>
              </div>

              <div className="insight-tip-card panel-card">
                <div className="panel-header"><h2>Largest spending category</h2><button className="btn-text" type="button" onClick={() => navigate('/budget')}>Budgets <ArrowUpRight size={16} /></button></div>
                {largestCategory ? <div className="tip-box"><Wallet size={22} /><p>{largestCategory.category_name}: {formatRupees(largestCategory.total_paise)} across {largestCategory.transaction_count} paid transactions this month.</p></div> : <p>No category spending to summarize yet.</p>}
              </div>
            </>}
          </section>
        </div>
      </main>
    </div>
  )
}

export default Insight
