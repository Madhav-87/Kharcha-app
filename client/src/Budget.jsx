import { useEffect, useState } from 'react'
import {
  BanknoteArrowDown,
  BanknoteArrowUp,
  Bus,
  Gamepad2,
  Home,
  Plus,
  ShoppingBag,
  Sparkles,
  Utensils,
  GraduationCap,
  Lightbulb,
  HeartPulse,
  Smartphone,
  MoreHorizontal,
  Pencil,
  Trash2,
} from 'lucide-react'
import Sidebar from './Sidebar'
import { apiRequest } from './api'
import { appConfirm } from './appDialogBus'
import './Budget.css'

const ICONS_BY_NAME = [
  [['food', 'restaurant'], Utensils],
  [['transport', 'travel'], Bus],
  [['education', 'study'], GraduationCap],
  [['rent', 'home', 'hostel'], Home],
  [['shopping'], ShoppingBag],
  [['entertainment', 'fun', 'game'], Gamepad2],
  [['bill'], Lightbulb],
  [['health'], HeartPulse],
  [['recharge', 'phone'], Smartphone],
]

function currentPeriodMonth() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
  }).formatToParts(new Date())
  const year = parts.find((part) => part.type === 'year')?.value
  const month = parts.find((part) => part.type === 'month')?.value
  return `${year}-${month}-01`
}

function toPaise(amount) {
  const input = String(amount).trim()
  if (!/^\d+(?:\.\d{1,2})?$/.test(input) || !Number.isFinite(Number(input)) || Number(input) <= 0) return null
  const paise = Math.round(Number(input) * 100)
  return Number.isSafeInteger(paise) && paise > 0 ? paise : null
}

function rupees(paise) {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format((paise || 0) / 100)
}

function iconFor(name) {
  const normalized = String(name || '').toLowerCase()
  return ICONS_BY_NAME.find(([terms]) => terms.some((term) => normalized.includes(term)))?.[1] || MoreHorizontal
}

function Budget() {
  const periodMonth = currentPeriodMonth()
  const [budgets, setBudgets] = useState([])
  const [monthlyBudget, setMonthlyBudget] = useState(null)
  const [categories, setCategories] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [hasLoadedData, setHasLoadedData] = useState(false)
  const [error, setError] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [showMonthlyForm, setShowMonthlyForm] = useState(false)
  const [selectedCategory, setSelectedCategory] = useState('')
  const [limitAmount, setLimitAmount] = useState('')
  const [editingBudget, setEditingBudget] = useState(null)
  const [isSaving, setIsSaving] = useState(false)
  const [successMessage, setSuccessMessage] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    Promise.all([
      apiRequest(`/budgets/monthly/?period_month=${periodMonth}`, { signal: controller.signal }),
      apiRequest(`/budgets/categories/?period_month=${periodMonth}`, { signal: controller.signal }),
      apiRequest('/categories/?include_hidden=false', { signal: controller.signal }),
    ])
      .then(([monthlyResponse, categoryBudgetResponse, categoriesResponse]) => {
        setMonthlyBudget(monthlyResponse?.data || null)
        setBudgets(Array.isArray(categoryBudgetResponse?.data) ? categoryBudgetResponse.data : [])
        setCategories(Array.isArray(categoriesResponse?.data) ? categoriesResponse.data : [])
        setHasLoadedData(true)
      })
      .catch((loadError) => {
        if (loadError.name !== 'AbortError') setError(loadError.message || "Couldn't load budgets.")
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false)
      })
    return () => controller.abort()
  }, [periodMonth])

  const availableCategories = categories.filter((category) => !category.hidden && !budgets.some((item) => item.category_public_id === category.public_id))
  const categoryLimits = budgets.reduce((sum, item) => sum + item.limit_paise, 0)
  const categorySpend = budgets.reduce((sum, item) => sum + item.spent_paise, 0)
  const categoryRemaining = budgets.reduce((sum, item) => sum + item.remaining_paise, 0)
  const totalBudget = monthlyBudget?.limit_paise ?? (budgets.length ? categoryLimits : null)
  const totalSpent = monthlyBudget?.limit_paise != null ? monthlyBudget.spent_paise : budgets.length ? categorySpend : null
  const remaining = monthlyBudget?.limit_paise != null ? monthlyBudget.remaining_paise : budgets.length ? categoryRemaining : null

  function resetCategoryForm() {
    setShowForm(false)
    setSelectedCategory('')
    setLimitAmount('')
    setEditingBudget(null)
  }

  async function saveCategoryBudget(event) {
    event.preventDefault()
    const limitPaise = toPaise(limitAmount)
    if (!limitPaise || (!editingBudget && !selectedCategory)) {
      setError('Enter a positive amount with at most two decimal places and select a category.')
      return
    }
    setIsSaving(true)
    setError('')
    setSuccessMessage('')
    try {
      if (editingBudget) {
        const response = await apiRequest(`/budgets/categories/${editingBudget.public_id}/`, {
          method: 'PATCH',
          body: JSON.stringify({ limit_paise: limitPaise }),
        })
        setBudgets((current) => current.map((item) => item.public_id === editingBudget.public_id ? response.data : item))
        setSuccessMessage('Category budget updated.')
      } else {
        const response = await apiRequest('/budgets/categories/', {
          method: 'POST',
          body: JSON.stringify({ category_public_id: selectedCategory, period_month: periodMonth, limit_paise: limitPaise }),
        })
        setBudgets((current) => [...current, response.data])
        setSuccessMessage('Category budget saved.')
      }
      resetCategoryForm()
    } catch (saveError) {
      setError(saveError.message || "Couldn't save this category budget.")
    } finally {
      setIsSaving(false)
    }
  }

  async function saveMonthlyBudget(event) {
    event.preventDefault()
    const limitPaise = toPaise(limitAmount)
    if (!limitPaise) {
      setError('Enter a positive monthly limit with at most two decimal places.')
      return
    }
    setIsSaving(true)
    setError('')
    setSuccessMessage('')
    try {
      const response = await apiRequest('/budgets/monthly/', {
        method: 'PUT',
        body: JSON.stringify({ period_month: periodMonth, limit_paise: limitPaise }),
      })
      setMonthlyBudget(response.data)
      setShowMonthlyForm(false)
      setLimitAmount('')
      setSuccessMessage('Monthly budget saved.')
    } catch (saveError) {
      setError(saveError.message || "Couldn't save the monthly budget.")
    } finally {
      setIsSaving(false)
    }
  }

  async function deleteMonthlyBudget() {
    if (!(await appConfirm('Remove the monthly budget for this month?', { title: 'Remove monthly budget', confirmLabel: 'Remove' }))) return
    setIsSaving(true)
    setError('')
    setSuccessMessage('')
    try {
      await apiRequest(`/budgets/monthly/?period_month=${periodMonth}`, { method: 'DELETE' })
      setMonthlyBudget((current) => ({ ...current, limit_paise: null, remaining_paise: null, pct_used: null, is_recurring: null }))
      setShowMonthlyForm(false)
      setSuccessMessage('Monthly budget removed.')
    } catch (deleteError) {
      setError(deleteError.message || "Couldn't remove the monthly budget.")
    } finally {
      setIsSaving(false)
    }
  }

  async function deleteCategoryBudget(budget) {
    if (!(await appConfirm(`Remove the ${budget.category_name} budget for this month?`, { title: 'Remove category budget', confirmLabel: 'Remove' }))) return
    setIsSaving(true)
    setError('')
    setSuccessMessage('')
    try {
      await apiRequest(`/budgets/categories/${budget.public_id}/`, { method: 'DELETE' })
      setBudgets((current) => current.filter((item) => item.public_id !== budget.public_id))
      setSuccessMessage('Category budget removed.')
    } catch (deleteError) {
      setError(deleteError.message || "Couldn't remove this category budget.")
    } finally {
      setIsSaving(false)
    }
  }

  function beginEdit(budget) {
    setEditingBudget(budget)
    setSelectedCategory(budget.category_public_id)
    setLimitAmount((budget.limit_paise / 100).toFixed(2))
    setShowForm(true)
    setShowMonthlyForm(false)
  }

  return (
    <div className="app-container budget-app-container">
      <Sidebar activePage="budgets" />

      <main className="main-content">
        <div className="dashboard-max-width">
          <section className="budget-section">
            <header className="budget-header">
              <div>
                <p className="section-label">Monthly planning · {periodMonth.slice(0, 7)}</p>
                <h1 className="section-title">Budget</h1>
              </div>
              <div className="budget-header-actions">
                <button type="button" className="add-budget-btn" disabled={isSaving || (hasLoadedData && availableCategories.length === 0 && !showForm)} title={hasLoadedData && availableCategories.length === 0 && !showForm ? 'No unbudgeted categories are available.' : undefined} onClick={() => {
                  if (showForm) {
                    resetCategoryForm()
                  } else {
                    setShowForm(true)
                  }
                  setShowMonthlyForm(false)
                }}>
                  <Plus size={18} />{showForm ? 'Close' : 'Add category budget'}
                </button>
                <button type="button" className="add-budget-btn" disabled={isSaving} onClick={() => {
                  setLimitAmount(monthlyBudget?.limit_paise ? (monthlyBudget.limit_paise / 100).toFixed(2) : '')
                  setShowMonthlyForm((current) => !current)
                  setShowForm(false)
                }}>
                  {monthlyBudget?.limit_paise ? 'Edit monthly limit' : 'Set monthly limit'}
                </button>
              </div>
            </header>

            {error && <div className="budget-api-error" role="alert"><span>{error}</span>{!hasLoadedData && <button type="button" onClick={() => window.location.reload()}>Try again</button>}</div>}
            {successMessage && <div className="budget-api-success" role="status"><span>{successMessage}</span><button type="button" onClick={() => setSuccessMessage('')} aria-label="Dismiss message">Dismiss</button></div>}
            {showForm && (
              <form className="budget-form" onSubmit={saveCategoryBudget}>
                {!editingBudget && <div className="input-group">
                  <label htmlFor="budget-category">Category</label>
                  <select id="budget-category" value={selectedCategory} onChange={(event) => setSelectedCategory(event.target.value)} required>
                    <option value="">Choose category</option>
                    {availableCategories.map((category) => <option key={category.public_id} value={category.public_id}>{category.name}</option>)}
                  </select>
                </div>}
                {editingBudget && <div className="input-group"><label>Category</label><input value={editingBudget.category_name} readOnly /></div>}
                <div className="input-group">
                  <label htmlFor="limitAmount">Budget limit (₹)</label>
                  <input id="limitAmount" type="number" inputMode="decimal" value={limitAmount} onChange={(event) => setLimitAmount(event.target.value)} placeholder="5000.00" min="0.01" step="0.01" required />
                </div>
                <div className="budget-form-actions">
                  <button type="button" onClick={resetCategoryForm} disabled={isSaving}>Cancel</button>
                  <button type="submit" className="save-budget-btn" disabled={isSaving}>{isSaving ? 'Saving…' : editingBudget ? 'Save changes' : 'Save budget'}</button>
                </div>
              </form>
            )}

            {showMonthlyForm && <form className="budget-form" onSubmit={saveMonthlyBudget}>
              <div className="input-group">
                <label htmlFor="monthlyLimit">Monthly limit (₹)</label>
                <input id="monthlyLimit" type="number" inputMode="decimal" value={limitAmount} onChange={(event) => setLimitAmount(event.target.value)} placeholder="10000.00" min="0.01" step="0.01" required />
              </div>
              <div className="budget-form-actions">
                {monthlyBudget?.limit_paise != null && <button type="button" onClick={deleteMonthlyBudget} disabled={isSaving}>Remove limit</button>}
                <button type="button" onClick={() => setShowMonthlyForm(false)} disabled={isSaving}>Cancel</button>
                <button type="submit" className="save-budget-btn" disabled={isSaving}>{isSaving ? 'Saving…' : 'Save monthly limit'}</button>
              </div>
            </form>}

            {isLoading ? <p role="status">Loading budgets…</p> : !hasLoadedData ? null : <>
              <div className="budget-summary">
                <div className="summary-card">
                  <div className="summary-icon budget-income"><BanknoteArrowUp size={22} /></div>
                  <div><span>{monthlyBudget?.limit_paise != null ? 'Monthly budget' : 'Category limits'}</span><strong>{totalBudget == null ? 'Not set' : rupees(totalBudget)}</strong></div>
                </div>
                <div className="summary-card">
                  <div className="summary-icon budget-spent"><BanknoteArrowDown size={22} /></div>
                  <div><span>Spent against budgets</span><strong>{totalSpent == null ? '—' : rupees(totalSpent)}</strong></div>
                </div>
                <div className="summary-card">
                  <div className="summary-icon budget-left"><Sparkles size={22} /></div>
                  <div><span>Remaining</span><strong>{remaining == null ? '—' : rupees(remaining)}</strong></div>
                </div>
              </div>

              <div className="budget-grid">
                <div className="budget-list-card">
                  <h2>Budget categories</h2>
                  {budgets.length === 0 ? <p role="status">No category budgets for this month yet.</p> : budgets.map((budget) => {
                    const Icon = iconFor(budget.category_name)
                    const spent = Number(budget.spent_paise) || 0
                    const limit = Number(budget.limit_paise) || 0
                    const progress = Math.min(Number(budget.pct_used) || 0, 100)
                    const color = categories.find((category) => category.public_id === budget.category_public_id)?.effective_color || '#4f46e5'
                    const isNearLimit = progress >= 80

                    return (
                      <div key={budget.public_id} className="budget-item">
                        <div className="budget-item-header">
                          <div className="budget-name-wrap">
                            <div className="budget-icon" style={{ backgroundColor: `${color}22`, color }}><Icon size={18} /></div>
                            <div><h3>{budget.category_name}</h3><p>{rupees(spent)} of {rupees(limit)}</p></div>
                          </div>
                          <div className="budget-item-actions">
                            <span className={`status-badge ${isNearLimit ? 'warning' : 'good'}`}>{isNearLimit ? 'Near limit' : 'On track'}</span>
                            <button type="button" title="Edit budget" aria-label={`Edit ${budget.category_name} budget`} onClick={() => beginEdit(budget)}><Pencil size={15} /></button>
                            <button type="button" title="Delete budget" aria-label={`Delete ${budget.category_name} budget`} disabled={isSaving} onClick={() => deleteCategoryBudget(budget)}><Trash2 size={15} /></button>
                          </div>
                        </div>
                        <div className="progress-track"><div className="progress-fill" style={{ width: `${progress}%`, backgroundColor: color }} /></div>
                        <div className="budget-amounts"><span>{rupees(budget.remaining_paise)} left</span><span>{progress.toFixed(1)}%</span></div>
                      </div>
                    )
                  })}
                </div>

                <div className="budget-tips-card">
                  <h2>Smart tips</h2>
                  <ul className="tips-list">
                    <li>Set category limits that match your own plans.</li>
                    <li>Adjust your limits when your spending needs change.</li>
                    <li>Review paid expenses against your budgets regularly.</li>
                  </ul>
                </div>
              </div>
            </>}
          </section>
        </div>
      </main>
    </div>
  )
}

export default Budget
