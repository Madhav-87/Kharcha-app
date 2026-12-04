import { useState } from "react";
import "./Login.css";
import { useNavigate } from "react-router-dom";
import { apiRequest, saveSession } from "./api";
import GoogleSignInButton from "./GoogleSignInButton";
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MOBILE_RE = /^[6-9]\d{9}$/;
function validate({ identifier, password }) {
    const errors = {};
    const id = identifier.trim();

    if (!id) {
        errors.identifier = "Enter your email or mobile number.";
    } else if (!EMAIL_RE.test(id) && !MOBILE_RE.test(id.replace(/\s/g, ""))) {
        errors.identifier = "Enter a valid email or 10-digit mobile number.";
    }

    if (!password) {
        errors.password = "Enter your password.";
    }

    return errors;
}

function EyeIcon({ off }) {
    return (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
                d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinejoin="round"
            />
            <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.8" />
            {off && (
                <path d="M4 4l16 16" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            )}
        </svg>
    );
}

function Login() {

    const navigate = useNavigate();
    const [showPassword, setShowPassword] = useState(false);
    const [formData, setFormData] = useState({ identifier: "", password: "" });
    const [remember, setRemember] = useState(false);
    const [touched, setTouched] = useState({});
    const [submitting, setSubmitting] = useState(false);
    const [formError, setFormError] = useState("");

    const errors = validate(formData);

    const handleChange = (e) => {
        setFormError("");
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    const handleBlur = (e) => {
        setTouched({ ...touched, [e.target.name]: true });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setTouched({ identifier: true, password: true });
        if (Object.keys(errors).length > 0) return;

        setSubmitting(true);
        setFormError("");
        try {
            const response = await apiRequest('/auth/login/', {
                method: 'POST',
                body: JSON.stringify({
                    identifier: MOBILE_RE.test(formData.identifier.replace(/\s/g, ''))
                        ? `+91${formData.identifier.replace(/\s/g, '')}`
                        : formData.identifier.trim(),
                    password: formData.password,
                }),
            });
            saveSession(response?.data, remember);
            navigate('/onboarding');
        } catch (error) {
            setFormError(error.message || "We couldn't sign you in. Check your details and try again.");
        } finally {
            setSubmitting(false);
        }
    };

    const showError = (field) => touched[field] && errors[field];

    return (
        <main className="login-page">
            <div className="login-container">
                {/* ============ LEFT: PRODUCT PREVIEW ============ */}
                <aside className="login-info" aria-label="About Kharcha">
                    <div className="brand">
                        <span className="brand-icon" aria-hidden="true">₹</span>
                        <span>Kharcha</span>
                    </div>

                    <div className="info-content">
                        <h1>Know where your money goes.</h1>
                        <p>
                            Track expenses, set a monthly budget and pay with UPI, all in one place.
                        </p>
                    </div>

                    <div className="preview" aria-label="Kharcha features">
                        <p className="preview-title">A clearer view of your money</p>
                        <ul className="preview-list">
                            <li><span className="dot dot-0" /><span className="preview-label">Track your expenses</span></li>
                            <li><span className="dot dot-1" /><span className="preview-label">Set budgets that fit you</span></li>
                            <li><span className="dot dot-2" /><span className="preview-label">Review your spending trends</span></li>
                        </ul>
                    </div>
                </aside>

                {/* ============ RIGHT: FORM ============ */}
                <section className="login-form-section">
                    <div className="mobile-brand">
                        <span className="brand-icon" aria-hidden="true">₹</span>
                        <span>Kharcha</span>
                    </div>

                    <header className="form-header">
                        <h2>Welcome back</h2>
                        <p>Sign in to see your spending.</p>
                    </header>

                    {formError && (
                        <div className="form-alert" role="alert">
                            {formError}
                        </div>
                    )}

                    <form onSubmit={handleSubmit} noValidate>
                        <div className="form-group">
                            <label htmlFor="identifier">Email or mobile number</label>
                            <input
                                id="identifier"
                                type="text"
                                name="identifier"
                                inputMode="email"
                                autoComplete="username"
                                value={formData.identifier}
                                onChange={handleChange}
                                onBlur={handleBlur}
                                placeholder="you@example.com"
                                aria-invalid={Boolean(showError("identifier"))}
                                aria-describedby={showError("identifier") ? "identifier-error" : undefined}
                            />
                            {showError("identifier") && (
                                <p className="field-error" id="identifier-error">
                                    {errors.identifier}
                                </p>
                            )}
                        </div>

                        <div className="form-group">
                            <div className="password-label">
                                <label htmlFor="password">Password</label>
                                <button
                                    type="button"
                                    className="link-button"
                                    onClick={() => navigate("/forgot-password")}
                                >
                                    Forgot password?
                                </button>
                            </div>

                            <div className="password-input">
                                <input
                                    id="password"
                                    type={showPassword ? "text" : "password"}
                                    name="password"
                                    autoComplete="current-password"
                                    value={formData.password}
                                    onChange={handleChange}
                                    onBlur={handleBlur}
                                    placeholder="Enter your password"
                                    aria-invalid={Boolean(showError("password"))}
                                    aria-describedby={showError("password") ? "password-error" : undefined}
                                />
                                <button
                                    type="button"
                                    className="toggle-visibility"
                                    onClick={() => setShowPassword(!showPassword)}
                                    aria-label={showPassword ? "Hide password" : "Show password"}
                                    aria-pressed={showPassword}
                                >
                                    <EyeIcon off={showPassword} />
                                </button>
                            </div>
                            {showError("password") && (
                                <p className="field-error" id="password-error">
                                    {errors.password}
                                </p>
                            )}
                        </div>

                        <div className="remember">
                            <input
                                type="checkbox"
                                id="remember"
                                checked={remember}
                                onChange={(e) => setRemember(e.target.checked)}
                            />
                            <label htmlFor="remember">Keep me signed in on this device</label>
                        </div>

                        <button type="submit" className="login-button" disabled={submitting}>
                            {submitting ? (
                                <>
                                    <span className="spinner" aria-hidden="true" />
                                    Signing in…
                                </>
                            ) : (
                                "Sign in"
                            )}
                        </button>
                    </form>

                    <div className="auth-divider"><span>or</span></div>
                    <GoogleSignInButton remember={remember} onSignedIn={() => navigate('/onboarding')} />

                    <p className="signup-text">
                        New to Kharcha?
                        <button type="button" className="link-button" onClick={() => navigate("/signup")}>
                            Create an account
                        </button>
                    </p>
                </section>
            </div>
        </main>
    );
}

export default Login;
