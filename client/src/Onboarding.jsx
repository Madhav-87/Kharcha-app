import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Bus,
  Check,
  Clapperboard,
  HeartPulse,
  Home,
  Lightbulb,
  MoreHorizontal,
  ShoppingBag,
  Smartphone,
  Utensils,
} from "lucide-react";
import "./Onboarding.css";
import { apiRequest } from "./api";

// Each number represents one screen in the onboarding flow.
const PROFILE_STEP = 0;
const CATEGORIES_STEP = 1;
const COMPLETE_STEP = 2;
const TOTAL_STEPS = 3;
const ICON_BY_CATEGORY_NAME = [
  [["food", "meal", "restaurant"], Utensils],
  [["transport", "travel", "bus"], Bus],
  [["education", "study", "book"], BookOpen],
  [["shopping", "shop"], ShoppingBag],
  [["entertainment", "movie", "game"], Clapperboard],
  [["bill", "utility"], Lightbulb],
  [["rent", "home", "hostel"], Home],
  [["health", "medical"], HeartPulse],
  [["recharge", "phone"], Smartphone],
];

function readSignupUser() {
  try {
    return JSON.parse(
      sessionStorage.getItem("kharcha_user") ||
      localStorage.getItem("kharcha_user") ||
      "{}",
    );
  } catch {
    return {};
  }
}

function cacheDisplayName(displayName) {
  try {
    const storage = sessionStorage.getItem("kharcha_user") ? sessionStorage : localStorage;
    const user = JSON.parse(storage.getItem("kharcha_user") || "{}");
    storage.setItem("kharcha_user", JSON.stringify({ ...user, display_name: displayName }));
  } catch {
    // The backend profile remains authoritative if the local user cache is unreadable.
  }
}

function iconForCategory(category) {
  const text = `${category.name} ${category.effective_icon || category.icon || ""}`.toLowerCase();
  return ICON_BY_CATEGORY_NAME.find(([terms]) => terms.some((term) => text.includes(term)))?.[1]
    || MoreHorizontal;
}

function BirdCompanion({ step }) {
  return (
    <div className={`bird-scene bird-scene-${step}`} aria-label="A small animated blue bird accompanies your setup">
      <div className="bird-soft-shadow" />
      <div className="bird-flight-line" />

      <svg className="bird-illustration" viewBox="0 0 230 190" role="img" aria-label="Blue bird in flight">
        <g className="bird-tail"><path d="M61 105 35 89l10 28-17 9 35 1z" /></g>
        <g className="bird-wing"><path d="M94 87c-13-17-30-24-47-19 7 10 14 18 24 25-13-3-25 0-35 8 17 11 39 13 59 4z" /></g>
        <path className="bird-body" d="M66 102c3-27 24-47 51-48 28-1 50 17 54 43 3 25-14 46-39 51-27 5-58-10-66-34-1-4-1-8 0-12z" />
        <path className="bird-belly" d="M93 117c4-13 15-22 29-22 18 0 29 13 28 28-1 12-11 20-25 22-15 1-30-9-32-21z" />
        <path className="bird-beak" d="m165 85 31 8-29 8z" />
        <circle className="bird-eye" cx="151" cy="78" r="3.5" />
        <path className="bird-brow" d="M146 70c4-3 9-3 13-1" />
        <path className="bird-feet" d="m112 145-2 10m12-11 1 10m-17 0-7 3m7-3 6 3m5-3 7 3m-7-3 1-4" />
        <path className="bird-wing-mark" d="M90 94c9-9 21-12 32-8" />
      </svg>

      {/* The same bird gets a different prop for each question. */}
      {step === PROFILE_STEP && (
        <div className="bird-note welcome-note">
          <span>Hello!</span>
          <small>Nice to meet you.</small>
        </div>
      )}
      {step === CATEGORIES_STEP && (
        <div className="bird-category-notes">
          <span><Utensils size={13} /></span>
          <span><BookOpen size={13} /></span>
          <span><Bus size={13} /></span>
        </div>
      )}
      {step === COMPLETE_STEP && (
        <div className="bird-ready-note">
          <Check size={14} />
          <span>Ready to go</span>
        </div>
      )}

      <span className="bird-caption">Your little money companion</span>
    </div>
  );
}

function Onboarding() {
  const navigate = useNavigate();

  const [name, setName] = useState("");
  const [availableCategories, setAvailableCategories] = useState([]);
  const [categories, setCategories] = useState([]);
  const [step, setStep] = useState(PROFILE_STEP);
  const [nameError, setNameError] = useState("");
  const [categoryError, setCategoryError] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [apiError, setApiError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    Promise.all([
      apiRequest("/onboarding/", { signal: controller.signal }),
      apiRequest("/categories/?include_hidden=false", { signal: controller.signal }),
    ])
      .then(([onboardingResponse, categoryResponse]) => {
        const onboarding = onboardingResponse?.data || {};
        const categoriesResponse = Array.isArray(categoryResponse?.data) ? categoryResponse.data : [];
        const signupUser = readSignupUser();
        const completedStep = Number(onboarding.onboarding_step || 1);

        setName(onboarding.display_name || signupUser.full_name || signupUser.name || "");
        setAvailableCategories(categoriesResponse);
        setCategories(Array.isArray(onboarding.category_public_ids) ? onboarding.category_public_ids : []);
        setStep(completedStep >= 4 ? COMPLETE_STEP : completedStep <= 1 ? PROFILE_STEP : CATEGORIES_STEP);

        if (completedStep >= 4) navigate("/dashboard", { replace: true });
      })
      .catch((error) => {
        if (error.name !== "AbortError") setApiError(error.message || "Couldn't load onboarding data.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });

    return () => controller.abort();
  }, [navigate]);

  function toggleCategory(categoryId) {
    const alreadySelected = categories.includes(categoryId);

    if (alreadySelected) {
      setCategories(categories.filter((category) => category !== categoryId));
    } else {
      setCategories([...categories, categoryId]);
    }

    setCategoryError("");
  }

  async function handleContinue() {
    if (isSaving) return;
    setIsSaving(true);
    setApiError("");

    if (step === PROFILE_STEP) {
      if (!name.trim()) {
        setNameError("Enter your name to continue.");
        document.getElementById("onboarding-name")?.focus();
        setIsSaving(false);
        return;
      }

      setNameError("");
      try {
        await apiRequest("/onboarding/", {
          method: "PATCH",
          body: JSON.stringify({ display_name: name.trim(), onboarding_step: CATEGORIES_STEP + 1 }),
        });
        cacheDisplayName(name.trim());
        setStep(CATEGORIES_STEP);
      } catch (error) {
        setApiError(error.message || "Couldn't save your profile.");
      } finally {
        setIsSaving(false);
      }
      return;
    }

    if (step === CATEGORIES_STEP) {
      if (categories.length === 0) {
        setCategoryError("Choose at least one category.");
        setIsSaving(false);
        return;
      }

      setCategoryError("");
      try {
        await apiRequest("/onboarding/", {
          method: "PATCH",
          body: JSON.stringify({
            display_name: name.trim(),
            category_public_ids: categories,
            onboarding_step: TOTAL_STEPS,
          }),
        });
        setStep(COMPLETE_STEP);
      } catch (error) {
        setApiError(error.message || "Couldn't save your onboarding choices.");
      } finally {
        setIsSaving(false);
      }
    }
  }

  function handleBack() {
    const previousStep = step - 1;
    setStep(previousStep);
    setApiError("");
  }

  async function finishOnboarding() {
    if (isSaving) return;
    setIsSaving(true);
    setApiError("");
    try {
      await apiRequest("/onboarding/complete/", { method: "POST" });
      navigate("/dashboard", { replace: true });
    } catch (error) {
      setApiError(error.message || "Couldn't complete onboarding.");
    } finally {
      setIsSaving(false);
    }
  }

  function renderQuestion() {
    if (step === PROFILE_STEP) {
      return (
        <>
          <span className="question-eyebrow">YOUR PROFILE</span>
          <h1>What should we call you?</h1>
          <p className="question-description">Tell us your name so we can make your Kharcha experience feel a little more personal.</p>

          <div className="onboarding-field">
            <label htmlFor="onboarding-name">Your name</label>
            <input
              id="onboarding-name"
              type="text"
              autoComplete="name"
              placeholder="Enter your name"
              value={name}
              onChange={(event) => {
                setName(event.target.value);
                setNameError("");
              }}
              aria-invalid={Boolean(nameError)}
              aria-describedby={nameError ? "name-error" : undefined}
            />
            {nameError && <p className="onboarding-error" id="name-error" role="alert">{nameError}</p>}
          </div>
        </>
      );
    }

    if (step === CATEGORIES_STEP) {
      return (
        <>
          <span className="question-eyebrow">YOUR SPENDING</span>
          <h1>What do you usually spend on?</h1>
          <p className="question-description">Choose the categories you use most. You can always change them later.</p>

          <div className="onboarding-category-grid" aria-label="Spending categories">
            {availableCategories.length === 0 && <p role="status">No categories are currently available.</p>}
            {availableCategories.map((category) => {
              const CategoryIcon = iconForCategory(category);
              const isSelected = categories.includes(category.public_id);

              return (
                <button
                  type="button"
                  className={`onboarding-category ${isSelected ? "selected" : ""}`}
                  key={category.public_id}
                  aria-pressed={isSelected}
                  onClick={() => toggleCategory(category.public_id)}
                >
                  <CategoryIcon size={17} strokeWidth={1.8} />
                  <span>{category.name}</span>
                  <span className="category-selected-check">{isSelected && <Check size={12} />}</span>
                </button>
              );
            })}
          </div>

          {categoryError && <p className="onboarding-error" role="alert">{categoryError}</p>}
        </>
      );
    }

    return (
      <>
        <span className="completion-check"><Check size={23} /></span>
        <span className="question-eyebrow">PROFILE COMPLETE</span>
        <h1>You're all set!</h1>
        <p className="question-description">Your Kharcha profile is ready. Let's take you to your dashboard.</p>

        <div className="completion-summary">
          <span>Ready for you,</span>
          <strong>{name.trim() || "Student"}</strong>
          <small>{categories.length} spending {categories.length === 1 ? "category" : "categories"} selected</small>
        </div>
      </>
    );
  }

  return (
    <main className="kh-onboarding">
      <div className="kh-onboarding-shell">
        <header className="kh-header">
          <button type="button" className="kh-wordmark" onClick={() => navigate("/")} aria-label="Kharcha home">
            <span className="kh-mark">K</span>
            <span>kharcha</span>
          </button>
          <div className="kh-signin-prompt">
            Already have an account?
            <button type="button" onClick={() => navigate("/")}>Sign in</button>
          </div>
        </header>

        <section className="onboarding-card" aria-label="Kharcha account setup">
          <div className="onboarding-visual">
            <BirdCompanion step={step} />
          </div>

          <div className="onboarding-form-panel">
            <div className="onboarding-progress">
              <span>0{step + 1} <i>/ 0{TOTAL_STEPS}</i></span>
              <div
                className="onboarding-progress-track"
                role="progressbar"
                aria-label="Onboarding progress"
                aria-valuemin="1"
                aria-valuemax={TOTAL_STEPS}
                aria-valuenow={step + 1}
              >
                <span style={{ width: `${((step + 1) / TOTAL_STEPS) * 100}%` }} />
              </div>
            </div>

            {isLoading ? (
              <p role="status">Loading your saved setup…</p>
            ) : apiError && !availableCategories.length ? (
              <div role="alert" className="onboarding-error-state">
                <p>{apiError}</p>
                <button type="button" className="onboarding-continue" onClick={() => window.location.reload()}>
                  Try again
                </button>
              </div>
            ) : (
              <>
                {apiError && <p className="onboarding-error" role="alert">{apiError}</p>}
                <div className="onboarding-question" key={step}>
                  {renderQuestion()}
                </div>

                <div className="onboarding-actions">
                  {step > PROFILE_STEP && step < COMPLETE_STEP && (
                    <button type="button" className="onboarding-back" onClick={handleBack} disabled={isSaving}>
                      <ArrowLeft size={16} /> Back
                    </button>
                  )}

                  {step < COMPLETE_STEP ? (
                    <button type="button" className="onboarding-continue" onClick={handleContinue} disabled={isSaving}>
                      {isSaving ? "Saving…" : <>Continue <ArrowRight size={16} /></>}
                    </button>
                  ) : (
                    <button type="button" className="onboarding-continue" onClick={finishOnboarding} disabled={isSaving}>
                      {isSaving ? "Saving…" : <>Go to Dashboard <ArrowRight size={16} /></>}
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
        </section>

        <p className="onboarding-footer-note">A simple way to stay in control of your student spending.</p>
      </div>
    </main>
  );
}

export default Onboarding;
