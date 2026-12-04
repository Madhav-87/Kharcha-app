import { useEffect, useState } from "react";
import {
  AlertCircle,
  ArrowDownLeft,
  Bus,
  CheckCircle2,
  Clock,
  Download,
  GraduationCap,
  Search,
  Smartphone,
  Train,
  Tv,
  Utensils,
  Plus,
  Pencil,
  Trash2,
  X,
} from "lucide-react";
import Sidebar from "./Sidebar";
import { apiRequest } from "./api";
import { appConfirm } from "./appDialogBus";
import "./Transaction.css";

const PAGE_SIZE = 20;
const statusFilters = [
  { label: "All", value: "" },
  { label: "Paid", value: "paid" },
  { label: "Pending", value: "pending" },
  { label: "Failed", value: "failed" },
];
const statusIcons = { paid: CheckCircle2, pending: Clock, failed: AlertCircle };
const categoryIcons = [
  [["food", "restaurant"], Utensils],
  [["transport", "travel"], Bus],
  [["education", "study"], GraduationCap],
  [["entertainment", "movie"], Tv],
  [["recharge", "phone"], Smartphone],
  [["train", "rail"], Train],
];

function escapeCsv(value) {
  return `"${String(value ?? "").replace(/"/g, '""')}"`;
}

function formatRupees(amountPaise) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
  }).format(amountPaise / 100);
}

function formatDate(value) {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function categoryIcon(category) {
  const name = `${category?.name || ""} ${category?.effective_icon || category?.icon || ""}`.toLowerCase();
  return categoryIcons.find(([terms]) => terms.some((term) => name.includes(term)))?.[1] || ArrowDownLeft;
}

function ExpenseEditor({ expense, categories, onSave, onClose }) {
  const [title, setTitle] = useState(expense?.title || "");
  const [amount, setAmount] = useState(expense ? (expense.amount_paise / 100).toFixed(2) : "");
  const [categoryId, setCategoryId] = useState(expense?.category_public_id || "");
  const [method, setMethod] = useState(expense?.method || "upi");
  const [status, setStatus] = useState(expense?.status || "paid");
  const [note, setNote] = useState(expense?.note || "");
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  async function submit(event) {
    event.preventDefault();
    const amountText = amount.trim();
    const rupeePattern = /^\d+(?:\.\d{1,2})?$/;
    if (!rupeePattern.test(amountText) || !Number.isFinite(Number(amountText)) || Number(amountText) <= 0) {
      setError("Enter a positive amount with no more than two decimal places.");
      return;
    }
    const amountPaise = Math.round(Number(amountText) * 100);
    if (!Number.isSafeInteger(amountPaise) || !categoryId || !title.trim()) {
      setError("Enter a description, amount, and category.");
      return;
    }

    setIsSaving(true);
    setError("");
    try {
      await onSave({
        title: title.trim(),
        amount_paise: amountPaise,
        category_public_id: categoryId,
        method,
        status,
        note: note.trim(),
      });
    } catch (saveError) {
      setError(saveError.message || "Couldn't save this expense.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="expense-editor-overlay" onClick={isSaving ? undefined : onClose}>
      <section
        className="expense-editor"
        role="dialog"
        aria-modal="true"
        aria-labelledby="expense-editor-title"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="expense-editor-header">
          <h2 id="expense-editor-title">{expense ? "Edit expense" : "Add expense"}</h2>
          <button type="button" onClick={onClose} disabled={isSaving} aria-label="Close expense form"><X size={19} /></button>
        </header>
        <form onSubmit={submit}>
          {error && <p className="expense-editor-error" role="alert">{error}</p>}
          <label>
            Description
            <input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={160} required />
          </label>
          <label>
            Amount (₹)
            <input type="number" inputMode="decimal" min="0.01" step="0.01" value={amount} onChange={(event) => setAmount(event.target.value)} required />
          </label>
          <label>
            Category
            <select value={categoryId} onChange={(event) => setCategoryId(event.target.value)} required>
              <option value="">Select category</option>
              {categories.filter((category) => !category.hidden).map((category) => (
                <option key={category.public_id} value={category.public_id}>{category.name}</option>
              ))}
            </select>
          </label>
          <label>
            Payment method
            <select value={method} onChange={(event) => setMethod(event.target.value)}>
              <option value="upi">UPI</option>
              <option value="cash">Cash</option>
              <option value="card">Card</option>
              <option value="netbanking">Net banking</option>
              <option value="other">Other</option>
            </select>
          </label>
          <label>
            Status
            <select value={status} onChange={(event) => setStatus(event.target.value)}>
              <option value="paid">Paid</option>
              <option value="pending">Pending</option>
              <option value="failed">Failed</option>
            </select>
          </label>
          <label>
            Note (optional)
            <textarea value={note} onChange={(event) => setNote(event.target.value)} maxLength={500} rows={3} />
          </label>
          <footer className="expense-editor-actions">
            <button type="button" onClick={onClose} disabled={isSaving}>Cancel</button>
            <button type="submit" disabled={isSaving || categories.length === 0}>{isSaving ? "Saving…" : "Save expense"}</button>
          </footer>
        </form>
      </section>
    </div>
  );
}

function Transaction() {
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [activeStatus, setActiveStatus] = useState("");
  const [activeCategory, setActiveCategory] = useState("");
  const [ordering, setOrdering] = useState("-expense_at");
  const [page, setPage] = useState(1);
  const [expenses, setExpenses] = useState([]);
  const [categories, setCategories] = useState([]);
  const [categoriesError, setCategoriesError] = useState("");
  const [isLoadingCategories, setIsLoadingCategories] = useState(true);
  const [categoriesReloadKey, setCategoriesReloadKey] = useState(0);
  const [pagination, setPagination] = useState({ page: 1, total: 0, total_pages: 1, has_next: false, has_previous: false });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [editorExpense, setEditorExpense] = useState(undefined);
  const [pendingId, setPendingId] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    apiRequest("/categories/?include_hidden=false", { signal: controller.signal })
      .then((response) => setCategories(Array.isArray(response?.data) ? response.data : []))
      .catch((loadError) => {
        if (loadError.name !== "AbortError") setCategoriesError(loadError.message || "Couldn't load categories.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoadingCategories(false);
      });
    return () => controller.abort();
  }, [categoriesReloadKey]);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => setDebouncedSearch(searchQuery.trim()), 250);
    return () => window.clearTimeout(timeoutId);
  }, [searchQuery]);

  useEffect(() => {
    const controller = new AbortController();
    const query = new URLSearchParams({ page: String(page), page_size: String(PAGE_SIZE), ordering });
    if (debouncedSearch) query.set("search", debouncedSearch);
    if (activeStatus) query.set("status", activeStatus);
    if (activeCategory) query.set("category_public_id", activeCategory);

    apiRequest(`/expenses/?${query.toString()}`, { signal: controller.signal })
      .then((response) => {
        const data = response?.data || {};
        setExpenses(Array.isArray(data.results) ? data.results : []);
        setPagination(data.pagination || { page: 1, total: 0, total_pages: 1, has_next: false, has_previous: false });
        setError("");
      })
      .catch((loadError) => {
        if (loadError.name !== "AbortError") setError(loadError.message || "Couldn't load expenses.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });
    return () => controller.abort();
  }, [page, activeStatus, activeCategory, ordering, debouncedSearch, reloadKey]);

  function updateFilter(setter, value) {
    setIsLoading(true);
    setError("");
    setPage(1);
    setter(value);
  }

  async function saveExpense(values) {
    if (editorExpense) {
      await apiRequest(`/expenses/${editorExpense.public_id}/`, {
        method: "PATCH",
        body: JSON.stringify(values),
      });
    } else {
      await apiRequest("/expenses/", { method: "POST", body: JSON.stringify(values) });
      setPage(1);
    }
    setEditorExpense(undefined);
    setIsLoading(true);
    setReloadKey((current) => current + 1);
  }

  async function deleteExpense(expense) {
    if (!(await appConfirm(`Delete “${expense.title}”? This hides the manual expense from your records.`, { title: "Delete expense", confirmLabel: "Delete" }))) return;
    setPendingId(expense.public_id);
    setError("");
    try {
      await apiRequest(`/expenses/${expense.public_id}/`, { method: "DELETE" });
      setIsLoading(true);
      if (expenses.length === 1 && page > 1) setPage((current) => current - 1);
      else setReloadKey((current) => current + 1);
    } catch (deleteError) {
      setError(deleteError.message || "Couldn't delete this expense.");
    } finally {
      setPendingId("");
    }
  }

  function exportExpenses() {
    const columns = ["Description", "Category", "Date", "Method", "Status", "Amount"];
    const rows = expenses.map((expense) => [
      expense.title,
      categories.find((item) => item.public_id === expense.category_public_id)?.name || "",
      formatDate(expense.expense_at),
      expense.method,
      expense.status,
      formatRupees(expense.amount_paise),
    ]);
    const csv = [columns, ...rows].map((row) => row.map(escapeCsv).join(",")).join("\n");
    const downloadUrl = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = downloadUrl;
    link.download = "expenses.csv";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(downloadUrl);
  }

  return (
    <div className="app-container transactions-app-container">
      <Sidebar activePage="transactions" />

      <main className="main-content">
        <div className="dashboard-max-width">
          <section className="transactions-page">
            <header className="transactions-header">
              <div>
                <p className="transactions-eyebrow">Activity</p>
                <h1 className="transactions-title">Transactions</h1>
              </div>
              <div className="transactions-header-actions">
                <button className="transactions-add" type="button" onClick={() => setEditorExpense(null)} disabled={!categories.length || isLoadingCategories} title={categoriesError || (isLoadingCategories ? "Loading categories…" : !categories.length ? "Add or restore a category before creating an expense." : undefined)}>
                  <Plus size={17} /> Add expense
                </button>
                <button className="transactions-export" type="button" onClick={exportExpenses} disabled={expenses.length === 0}>
                  <Download size={17} /><span>Export current page</span>
                </button>
              </div>
            </header>
            {categoriesError && <div className="transactions-api-error" role="alert"><span>{categoriesError} Expense creation needs the category list.</span><button type="button" disabled={isLoadingCategories} onClick={() => { setCategoriesError(""); setIsLoadingCategories(true); setCategoriesReloadKey((current) => current + 1) }}>Try again</button></div>}

            <div className="transactions-controls">
              <label className="transactions-search">
                <Search size={18} aria-hidden="true" />
                <span className="visually-hidden">Search transactions</span>
                <input type="search" placeholder="Search descriptions or notes..." value={searchQuery} onChange={(event) => {
                  setIsLoading(true);
                  setError("");
                  setPage(1);
                  setSearchQuery(event.target.value);
                }} />
              </label>
              <label className="transactions-category-filter">
                <span className="visually-hidden">Filter by category</span>
                <select value={activeCategory} onChange={(event) => updateFilter(setActiveCategory, event.target.value)}>
                  <option value="">All categories</option>
                  {categories.map((category) => <option key={category.public_id} value={category.public_id}>{category.name}</option>)}
                </select>
              </label>
              <label className="transactions-sort-filter">
                <span className="visually-hidden">Sort expenses</span>
                <select value={ordering} onChange={(event) => updateFilter(setOrdering, event.target.value)}>
                  <option value="-expense_at">Newest first</option>
                  <option value="expense_at">Oldest first</option>
                  <option value="-amount_paise">Highest amount</option>
                  <option value="amount_paise">Lowest amount</option>
                  <option value="title">Description</option>
                </select>
              </label>
            </div>

            <div className="transactions-tabs" role="group" aria-label="Filter by status">
              {statusFilters.map((statusFilter) => (
                <button
                  key={statusFilter.label}
                  className={`transactions-tab ${activeStatus === statusFilter.value ? "active" : ""}`}
                  type="button"
                  aria-pressed={activeStatus === statusFilter.value}
                  onClick={() => updateFilter(setActiveStatus, statusFilter.value)}
                >
                  <span>{statusFilter.label}</span>
                </button>
              ))}
            </div>

            {error && <div className="transactions-api-error" role="alert"><span>{error}</span><button type="button" onClick={() => {
              setIsLoading(true)
              setReloadKey((current) => current + 1)
            }}>Try again</button></div>}
            <div className="transactions-table-wrap" aria-busy={isLoading}>
              <table className="transactions-table">
                <thead>
                  <tr>
                    <th scope="col">Transaction</th>
                    <th scope="col" className="transaction-category-column">Category</th>
                    <th scope="col" className="transaction-method-column">Method</th>
                    <th scope="col">Status</th>
                    <th scope="col" className="transaction-amount-heading">Amount</th>
                    <th scope="col"><span className="visually-hidden">Actions</span></th>
                  </tr>
                </thead>
                <tbody>
                  {expenses.map((expense) => {
                    const category = categories.find((item) => item.public_id === expense.category_public_id);
                    const Icon = categoryIcon(category);
                    const StatusIcon = statusIcons[expense.status] || Clock;
                    const canManage = expense.source === "manual";
                    return (
                      <tr key={expense.public_id}>
                        <td>
                          <div className="transaction-description">
                            <span className="transaction-icon" style={{ backgroundColor: category?.effective_color || category?.color || "#e0e7ff" }}>
                              <Icon size={19} />
                            </span>
                            <span className="transaction-description-text">
                              <span className="transaction-name">{expense.title}</span>
                              <span className="transaction-time">{formatDate(expense.expense_at)}</span>
                              <span className="transaction-mobile-category">{category?.name || "Category unavailable"}</span>
                            </span>
                          </div>
                        </td>
                        <td className="transaction-category-column">{category?.name || "—"}</td>
                        <td className="transaction-method-column">{expense.method.replace("netbanking", "net banking")}</td>
                        <td>
                          <span className={`transaction-status status-${expense.status}`}>
                            <StatusIcon size={14} />{expense.status[0].toUpperCase() + expense.status.slice(1)}
                          </span>
                        </td>
                        <td className="transaction-amount">−{formatRupees(expense.amount_paise)}</td>
                        <td className="transaction-row-actions">
                          {canManage && <>
                            <button type="button" aria-label={`Edit ${expense.title}`} title="Edit expense" onClick={() => setEditorExpense(expense)}><Pencil size={15} /></button>
                            <button type="button" aria-label={`Delete ${expense.title}`} title="Delete expense" disabled={pendingId === expense.public_id} onClick={() => deleteExpense(expense)}><Trash2 size={15} /></button>
                          </>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>

              {isLoading ? (
                <p className="transactions-empty-state" role="status">Loading expenses…</p>
              ) : expenses.length === 0 && !error ? (
                <div className="transactions-empty-state">
                  <Search size={25} />
                  <h2>{debouncedSearch || activeStatus || activeCategory ? "No transactions found" : "No expenses yet"}</h2>
                  <p>{debouncedSearch || activeStatus || activeCategory ? "Try changing your search or filters." : "Your expenses will appear here after you add one."}</p>
                  {(debouncedSearch || activeStatus || activeCategory) && <button type="button" onClick={() => {
                    setSearchQuery("");
                    setActiveStatus("");
                    setActiveCategory("");
                    setPage(1);
                    setIsLoading(true);
                  }}>Clear filters</button>}
                </div>
              ) : null}
            </div>

            <footer className="transactions-pagination">
              <p aria-live="polite">Showing {expenses.length} of {pagination.total} expenses</p>
              <div>
                <button type="button" disabled={!pagination.has_previous || isLoading} onClick={() => { setIsLoading(true); setPage((current) => Math.max(1, current - 1)); }}>Previous</button>
                <span>Page {pagination.page || page} of {Math.max(1, pagination.total_pages || 1)}</span>
                <button type="button" disabled={!pagination.has_next || isLoading} onClick={() => { setIsLoading(true); setPage((current) => current + 1); }}>Next</button>
              </div>
            </footer>
          </section>
        </div>
      </main>

      {editorExpense !== undefined && (
        <ExpenseEditor
          expense={editorExpense}
          categories={categories}
          onSave={saveExpense}
          onClose={() => setEditorExpense(undefined)}
        />
      )}
    </div>
  );
}

export default Transaction;
