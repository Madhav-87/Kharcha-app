import { useEffect, useState } from "react";
import {
  Plus,
  Utensils,
  Bus,
  GraduationCap,
  ShoppingBag,
  Gamepad2,
  Lightbulb,
  Home,
  HeartPulse,
  Smartphone,
  MoreHorizontal,
  Pencil,
  Trash2,
  Eye,
  EyeOff,
} from "lucide-react";
import AddCategory from "./AddCategory";
import Sidebar from "./Sidebar";
import { apiRequest } from "./api";
import { appConfirm } from "./appDialogBus";
import "./Category.css";

const ICONS = {
  Utensils,
  Bus,
  GraduationCap,
  ShoppingBag,
  Gamepad2,
  Lightbulb,
  Home,
  HeartPulse,
  Smartphone,
  MoreHorizontal,
};

const COLOR_BACKGROUNDS = {
  "#4338ca": "#e0e7ff",
  "#047857": "#d1fae5",
  "#ca8a04": "#fef9c3",
  "#e11d48": "#ffe4e6",
  "#7e22ce": "#f3e8ff",
  "#0369a1": "#e0f2fe",
  "#ea580c": "#ffedd5",
  "#475569": "#f1f5f9",
};

function Category() {
  const [categories, setCategories] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [pageError, setPageError] = useState("");
  const [isAddCategoryOpen, setIsAddCategoryOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState(null);
  const [pendingId, setPendingId] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    apiRequest("/categories/?include_hidden=true", { signal: controller.signal })
      .then((response) => setCategories(Array.isArray(response?.data) ? response.data : []))
      .catch((error) => {
        if (error.name !== "AbortError") setPageError(error.message || "Couldn't load categories.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });
    return () => controller.abort();
  }, []);

  async function handleSaveCategory(values) {
    const isEditing = Boolean(editingCategory);
    const response = isEditing
      ? await apiRequest(`/categories/${editingCategory.public_id}/`, {
        method: "PATCH",
        body: JSON.stringify(values),
      })
      : await apiRequest("/categories/", {
        method: "POST",
        body: JSON.stringify(values),
      });

    const savedCategory = response?.data;
    setCategories((current) => isEditing
      ? current.map((category) => category.public_id === savedCategory.public_id ? savedCategory : category)
      : [...current, savedCategory]);
    setEditingCategory(null);
    setIsAddCategoryOpen(false);
  }

  async function handleDelete(category) {
    if (!(await appConfirm(`Archive the custom category “${category.name}”? Existing transactions will keep their category.`, { title: "Archive category", confirmLabel: "Archive" }))) return;
    setPendingId(category.public_id);
    setPageError("");
    try {
      await apiRequest(`/categories/${category.public_id}/`, { method: "DELETE" });
      setCategories((current) => current.filter((item) => item.public_id !== category.public_id));
    } catch (error) {
      setPageError(error.message || "Couldn't archive this category.");
    } finally {
      setPendingId("");
    }
  }

  async function handleHiddenToggle(category) {
    setPendingId(category.public_id);
    setPageError("");
    try {
      const response = await apiRequest("/categories/preferences/", {
        method: "PATCH",
        body: JSON.stringify({ preferences: [{
          category_public_id: category.public_id,
          hidden: !category.hidden,
        }] }),
      });
      const updated = response?.data?.[0];
      if (updated) {
        setCategories((current) => current.map((item) => item.public_id === updated.public_id ? updated : item));
      }
    } catch (error) {
      setPageError(error.message || "Couldn't update this category preference.");
    } finally {
      setPendingId("");
    }
  }

  return (
    <div className="app-container category-app-container">
      <Sidebar activePage="categories" />

      <main className="main-content">
        <div className="dashboard-max-width">
          <section className="categories-page">
            <header className="categories-header">
              <div>
                <p className="categories-subtitle">Customize your tracking</p>
                <h1 className="categories-title">Categories</h1>
              </div>

              <button
                type="button"
                className="add-category-btn"
                onClick={() => {
                  setEditingCategory(null);
                  setIsAddCategoryOpen(true);
                }}
              >
                <Plus size={18} />
                Add Category
              </button>
            </header>

            {pageError && categories.length > 0 && <p className="onboarding-error" role="alert">{pageError}</p>}
            {isLoading ? (
              <p role="status">Loading categories…</p>
            ) : pageError && categories.length === 0 ? (
              <div role="alert">
                <p>{pageError}</p>
                <button type="button" onClick={() => window.location.reload()}>Try again</button>
              </div>
            ) : categories.length === 0 ? (
              <p role="status">No categories found. Add a custom category to get started.</p>
            ) : (
              <div className="category-grid">
                {categories.map((category) => {
                  const iconName = category.effective_icon || category.icon;
                  const Icon = ICONS[iconName] || ICONS[iconName?.[0]?.toUpperCase() + iconName?.slice(1)] || MoreHorizontal;
                  const color = category.effective_color || category.color || "#475569";

                  return (
                    <article key={category.public_id} className="category-card">
                      <div className="category-actions">
                        <button
                          className="action-btn"
                          title={category.hidden ? "Show category" : "Hide category"}
                          aria-label={`${category.hidden ? "Show" : "Hide"} ${category.name} category`}
                          onClick={() => handleHiddenToggle(category)}
                          disabled={pendingId === category.public_id}
                        >
                          {category.hidden ? <Eye size={16} /> : <EyeOff size={16} />}
                        </button>
                        {category.is_custom && (
                          <>
                            <button
                              className="action-btn"
                              title="Edit category"
                              aria-label={`Edit ${category.name} category`}
                              onClick={() => {
                                setEditingCategory(category);
                                setIsAddCategoryOpen(true);
                              }}
                            >
                              <Pencil size={16} />
                            </button>
                            <button
                              className="action-btn delete"
                              title="Archive category"
                              aria-label={`Archive ${category.name} category`}
                              onClick={() => handleDelete(category)}
                              disabled={pendingId === category.public_id}
                            >
                              <Trash2 size={16} />
                            </button>
                          </>
                        )}
                      </div>

                      <div
                        className="category-icon"
                        style={{ backgroundColor: COLOR_BACKGROUNDS[color.toLowerCase()] || "#f1f5f9", color }}
                      >
                        <Icon size={26} />
                      </div>
                      <h2 className="category-name">{category.name}</h2>
                      <span className="category-type">
                        {category.is_custom ? "Custom" : "Default"}{category.hidden ? " · Hidden" : ""}
                      </span>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </main>

      {isAddCategoryOpen && (
        <AddCategory
          category={editingCategory}
          onSave={handleSaveCategory}
          onClose={() => {
            setIsAddCategoryOpen(false);
            setEditingCategory(null);
          }}
        />
      )}
    </div>
  );
}

export default Category;
