import { useEffect, useState } from 'react'
import {
  ArrowUpRight,
  Utensils,
  Bus,
  Tv,
  Home,
  ShoppingBag,
  Smartphone,
  Train,
  Plus,
  Sparkles,
  HelpCircle,
  GraduationCap,
  Lightbulb,
  HeartPulse,
  MoreHorizontal,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import Sidebar from './Sidebar'
import { apiRequest } from './api'
import './Dashboard.css'

const ICONS_BY_NAME = [
  [['food', 'restaurant'], Utensils],
  [['transport', 'travel', 'bus'], Bus],
  [['education', 'study'], GraduationCap],
  [['entertainment', 'movie', 'game'], Tv],
  [['rent', 'home', 'hostel'], Home],
  [['shopping'], ShoppingBag],
  [['recharge', 'phone'], Smartphone],
  [['train', 'rail'], Train],
  [['bill'], Lightbulb],
  [['health'], HeartPulse],
]

function formatRupees(paise) {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format((Number(paise) || 0) / 100)
}

function categoryIcon(name) {
  const normalized = String(name || '').toLowerCase()
  return ICONS_BY_NAME.find(([terms]) => terms.some((term) => normalized.includes(term)))?.[1] || MoreHorizontal
}

function formatDate(date) {
  const parsed = new Date(`${date}T12:00:00`)
  return Number.isNaN(parsed.getTime()) ? '' : new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: 'numeric', month: 'long' }).format(parsed)
}

function formatExpenseDate(value) {
  const parsed = new Date(value)
  return Number.isNaN(parsed.getTime()) ? '' : new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(parsed)
}

const ProgressBar = ({ progress, color }) => (
  <div className="progress-track">
    <div className="progress-fill" style={{ width: `${Math.max(0, Math.min(progress, 100))}%`, backgroundColor: color }} />
  </div>
)

export default function Dashboard() {
  const navigate = useNavigate()
  const [dashboard, setDashboard] = useState(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  const [displayName] = useState(() => {
    try {
      const savedUser = sessionStorage.getItem('kharcha_user') || localStorage.getItem('kharcha_user') || '{}'
      const user = JSON.parse(savedUser)
      return user.display_name || user.full_name || ''
    } catch {
      return ''
    }
  })

  useEffect(() => {
    const controller = new AbortController()
    apiRequest('/analytics/dashboard/?days=7', { signal: controller.signal })
      .then((response) => setDashboard(response?.data || null))
      .catch((loadError) => {
        if (loadError.name !== 'AbortError') setError(loadError.message || "Couldn't load your dashboard.")
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false)
      })
    return () => controller.abort()
  }, [])

  const summary = dashboard?.summary
  const categories = dashboard?.category_breakdown || []
  const budgets = dashboard?.category_budgets || []
  const trend = dashboard?.daily_trend || []
  const recentExpenses = dashboard?.recent_expenses || []
  const monthlyBudget = dashboard?.monthly_budget
  const maxDailySpend = Math.max(1, ...trend.map((day) => day.total_paise))
  const initials = displayName.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0].toUpperCase()).join('')
  const overBudget = budgets.filter((budget) => Number(budget.pct_used) >= 100)

  return (
    <div className="app-container dashboard-page">
      <Sidebar activePage="dashboard" />
      <main className="main-content">
        <div className="dashboard-max-width">
          <header className="header">
            <div>
              <p className="header-date">{dashboard?.date ? formatDate(dashboard.date) : 'Your spending overview'}</p>
              <h2 className="header-greeting">Hi{displayName ? `, ${displayName.split(/\s+/)[0]}` : ''}</h2>
            </div>
            <div className="header-actions">
              <div className="profile-circle" aria-label={displayName ? `Profile for ${displayName}` : 'Profile'}>{initials || 'K'}</div>
            </div>
          </header>

          {error && <div className="dashboard-api-error" role="alert"><span>{error}</span>{!dashboard && <button type="button" onClick={() => window.location.reload()}>Try again</button>}</div>}
          {isLoading ? <p role="status">Loading your financial summary…</p> : dashboard && <>
            <div className="grid-top">
              <div className="balance-card">
                <div className="balance-circle-1" />
                <div className="balance-circle-2" />
                <p className="balance-label">Spent this month</p>
                <h1 className="balance-amount">{formatRupees(summary?.month_spent_paise)}</h1>
                <div className="balance-pills">
                  <div className="pill">Today {formatRupees(summary?.today_spent_paise)}</div>
                  <div className="pill">{summary?.month_transaction_count || 0} paid transactions</div>
                </div>
              </div>

              <div className="card dashboard-quick-action" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                <p className="quick-action-label">Quick action</p>
                <div>
                  <button className="btn-primary" type="button" onClick={() => navigate('/upi-pay')}>
                    <ArrowUpRight size={18} /> Pay with UPI
                  </button>
                  <button className="btn-secondary" type="button" onClick={() => navigate('/transactions')}>
                    <Plus size={18} /> Add expense
                  </button>
                </div>
              </div>
            </div>

            <div className="grid-middle">
              <div className="card dashboard-chart-card" style={{ display: 'flex', flexDirection: 'column' }}>
                <div className="chart-header">
                  <div>
                    <h3 className="card-title" style={{ marginBottom: 0 }}>Daily spending</h3>
                    <p className="chart-subtitle">Last {trend.length} days · paid expenses</p>
                  </div>
                </div>
                {trend.length ? <div className="chart-area">
                  {trend.map((day) => {
                    const height = day.total_paise === 0 ? '0%' : `${Math.max(4, (day.total_paise / maxDailySpend) * 100)}%`
                    const dayLabel = new Intl.DateTimeFormat('en-IN', { weekday: 'short' }).format(new Date(`${day.day}T12:00:00`))
                    return (
                      <div
                        key={day.day}
                        className="bar-group"
                        tabIndex={0}
                        aria-label={`${day.day}: ${formatRupees(day.total_paise)} (${day.txn_count} paid transactions)`}
                      >
                        <div className="bar-tooltip" role="tooltip">
                          <strong>{formatRupees(day.total_paise)}</strong>
                          <span>{day.day} · {day.txn_count} {day.txn_count === 1 ? 'txn' : 'txns'}</span>
                        </div>
                        <div className="bar-track"><div className={`bar-fill ${day.total_paise > 0 ? 'active' : ''}`} style={{ height }} /></div>
                        <span className="bar-label">{dayLabel}</span>
                      </div>
                    )
                  })}
                </div> : <p role="status">No daily trend data available.</p>}
              </div>

              <div className="card">
                <h3 className="card-title">By category</h3>
                {categories.length ? categories.map((item) => {
                  const Icon = categoryIcon(item.category_name)
                  return <div key={item.category_public_id} className="list-item">
                    <div className="list-header">
                      <div className="list-name"><Icon size={16} className="list-icon" />{item.category_name}</div>
                      <span className="list-amount">{formatRupees(item.total_paise)}</span>
                    </div>
                    <ProgressBar progress={item.share_percent} color={item.color} />
                    <small>{item.share_percent}% of monthly spend · {item.transaction_count} transactions</small>
                  </div>
                }) : <p role="status">No paid expenses in this month yet.</p>}
              </div>
            </div>

            <div className="grid-bottom">
              <div className="card">
                <div className="tx-header">
                  <h3 className="card-title" style={{ marginBottom: 0 }}>Budget progress</h3>
                  <button className="btn-text" type="button" onClick={() => navigate('/budget')}>Manage <ArrowUpRight size={16} /></button>
                </div>
                {monthlyBudget ? <div className="list-item">
                  <div className="list-header"><span className="list-name">Monthly budget</span><span className="list-amount">{formatRupees(monthlyBudget.spent_paise)} / {formatRupees(monthlyBudget.limit_paise)}</span></div>
                  <ProgressBar progress={monthlyBudget.pct_used} color="#4338ca" />
                  <small>{formatRupees(monthlyBudget.remaining_paise)} remaining</small>
                </div> : <p role="status">No monthly budget is set.</p>}
                {budgets.slice(0, 3).map((budget) => <div key={budget.category_public_id} className="list-item">
                  <div className="list-header"><span className="list-name">{budget.category_name}</span><span className="list-amount">{formatRupees(budget.spent_paise)} / {formatRupees(budget.limit_paise)}</span></div>
                  <ProgressBar progress={budget.pct_used} color={budget.color} />
                </div>)}
              </div>

              <div className="card">
                <div className="tx-header">
                  <h3 className="card-title" style={{ marginBottom: 0 }}>Recent expenses</h3>
                  <button className="btn-text" type="button" onClick={() => navigate('/transactions')}>View all <ArrowUpRight size={16} /></button>
                </div>
                {recentExpenses.length ? <div className="dashboard-recent-list">
                  {recentExpenses.map((expense) => {
                    const Icon = categoryIcon(expense.category_name)
                    return <div key={expense.public_id} className="tx-item">
                      <div className="tx-left">
                        <div className="tx-icon-box" style={{ backgroundColor: `${expense.category_color}22`, color: expense.category_color }}><Icon size={18} /></div>
                        <div><p className="tx-title">{expense.title}</p><p className="tx-time">{expense.category_name} · {formatExpenseDate(expense.expense_at)}</p></div>
                      </div>
                      <span className="tx-amount">{expense.status === 'paid' ? '−' : `${expense.status} · `}{formatRupees(expense.amount_paise)}</span>
                    </div>
                  })}
                </div> : <p role="status">No expenses recorded yet.</p>}
              </div>
            </div>

            {overBudget.length > 0 && <div className="grid-alerts">
              <div className="alert-box alert-orange">
                <div className="alert-icon-box"><HelpCircle size={16} /></div>
                <div><h4 className="alert-title">Category budget exceeded</h4><p className="alert-text">{overBudget.map((budget) => budget.category_name).join(', ')} {overBudget.length === 1 ? 'is' : 'are'} at or over the configured limit.</p></div>
              </div>
            </div>}
            <div className="dashboard-data-note"><Sparkles size={16} /> Totals reflect paid, non-deleted expenses reported by the backend.</div>
          </>}
        </div>
      </main>
    </div>
  )
}
