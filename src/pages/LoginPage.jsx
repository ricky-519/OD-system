import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Sun, Moon, Eye, EyeOff } from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import { useTheme } from '../context/ThemeContext';
import { getDashboardPathByRole, ROLES } from '../utils/roles';

const roleOptions = [
  { label: 'Student', value: ROLES.STUDENT },
  { label: 'Teacher', value: ROLES.TEACHER },
  { label: 'Club Admin', value: ROLES.ADMIN },
];

export default function LoginPage() {
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [role, setRole] = useState(ROLES.STUDENT);
  const [department, setDepartment] = useState('');
  const [year, setYear] = useState('');
  const [section, setSection] = useState('');
  const [registerNumber, setRegisterNumber] = useState('');
  const [inchargeDepartment, setInchargeDepartment] = useState('');
  const [inchargeYear, setInchargeYear] = useState('');
  const [inchargeSection, setInchargeSection] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { login, signup, state } = useAppContext();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  useEffect(() => {
    if (state.auth.isAuthenticated) {
      navigate(getDashboardPathByRole(state.auth.role), { replace: true });
    }
  }, [navigate, state.auth.isAuthenticated, state.auth.role]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (mode === 'signup' && !name.trim()) {
      setError('Name is required.');
      return;
    }
    if (mode === 'signup' && !role) {
      setError('Please select a role.');
      return;
    }
    if (!email.trim()) {
      setError('College email is required.');
      return;
    }
    if (!password) {
      setError('Password is required.');
      return;
    }

    setIsSubmitting(true);
    setError('');

    const signupMetadata =
      role === ROLES.STUDENT
        ? { department, year, section, registerNumber }
        : role === ROLES.TEACHER
        ? {
            handledClasses: [
              {
                department: inchargeDepartment,
                year: inchargeYear,
                section: inchargeSection,
              },
            ],
          }
        : {};

    const result =
      mode === 'signup'
        ? await signup({
            name: name.trim(),
            role,
            email: email.trim(),
            password,
            metadata: signupMetadata,
          })
        : await login({ email: email.trim(), password });
    setIsSubmitting(false);

    if (!result?.success) {
      setError(result?.message || 'Unable to sign in right now.');
      return;
    }

    navigate(getDashboardPathByRole(result.role || state.auth.role || role), { replace: true });
  };

  const switchMode = () => {
    setError('');
    setMode((current) => (current === 'login' ? 'signup' : 'login'));
  };

  return (
    <div className="login-shell">
      <div className="login-intro">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
          <h1>Welcome to SmartOD</h1>
          <button 
            type="button" 
            className="btn icon-btn" 
            onClick={toggleTheme} 
            title={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
            style={{ borderRadius: '50%', width: '48px', height: '48px' }}
          >
            {theme === 'light' ? <Moon size={24} /> : <Sun size={24} />}
          </button>
        </div>
        <p>The intelligent solution for managing On-Duty requests and college events. Please sign in to continue.</p>
      </div>
      <div className="login-panel">
        <h2>{mode === 'login' ? 'Login' : 'Sign Up'}</h2>
        <p>Enter your details to access your dashboard.</p>
        <div style={{ marginBottom: '0.75rem' }}>
          <button
            type="button"
            className="btn"
            onClick={switchMode}
            style={{ width: '100%' }}
          >
            {mode === 'login' ? 'Need an account? Switch to Sign Up' : 'Already have an account? Switch to Login'}
          </button>
        </div>
        <form onSubmit={handleSubmit} className="form-grid">
          {mode === 'signup' && (
            <div>
              <label htmlFor="name">Full Name</label>
              <input
                id="name"
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (error) setError('');
                }}
                placeholder="Enter Full Name"
                aria-invalid={!!error}
                required={mode === 'signup'}
              />
            </div>
          )}
          <div>
            <label htmlFor="email">College Email</label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (error) setError('');
              }}
              placeholder="Enter College Email"
              aria-invalid={!!error}
              required
            />
          </div>
          <div>
            <label htmlFor="password">Password</label>
            <div style={{ position: 'relative' }}>
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (error) setError('');
                }}
                placeholder="Enter Password"
                aria-invalid={!!error}
                minLength={6}
                required
                style={{ paddingRight: '3rem' }}
              />
              <button
                type="button"
                className="btn icon-btn"
                onClick={() => setShowPassword((current) => !current)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                title={showPassword ? 'Hide password' : 'Show password'}
                style={{
                  position: 'absolute',
                  right: '0.35rem',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  width: '2.25rem',
                  height: '2.25rem',
                  padding: 0,
                }}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>
          {mode === 'signup' && (
            <div>
              <label htmlFor="role">Select Your Role</label>
              <select
                id="role"
                value={role}
                onChange={(e) => {
                  setRole(e.target.value);
                  if (error) setError('');
                }}
              >
                {roleOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
          )}
          {mode === 'signup' && role === ROLES.STUDENT && (
            <>
              <div>
                <label htmlFor="department">Department</label>
                <input
                  id="department"
                  type="text"
                  value={department}
                  onChange={(e) => {
                    setDepartment(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder="e.g., CSE"
                  required
                />
              </div>
              <div>
                <label htmlFor="year">Year</label>
                <input
                  id="year"
                  type="text"
                  value={year}
                  onChange={(e) => {
                    setYear(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder="e.g., 2"
                  required
                />
              </div>
              <div>
                <label htmlFor="section">Section</label>
                <input
                  id="section"
                  type="text"
                  value={section}
                  onChange={(e) => {
                    setSection(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder="e.g., A"
                  required
                />
              </div>
              <div>
                <label htmlFor="registerNumber">Register Number</label>
                <input
                  id="registerNumber"
                  type="text"
                  value={registerNumber}
                  onChange={(e) => {
                    setRegisterNumber(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder="e.g., 22CSE1023"
                  required
                />
              </div>
            </>
          )}
          {mode === 'signup' && role === ROLES.TEACHER && (
            <>
              <div>
                <label htmlFor="inchargeDepartment">Class Incharge Department</label>
                <input
                  id="inchargeDepartment"
                  type="text"
                  value={inchargeDepartment}
                  onChange={(e) => {
                    setInchargeDepartment(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder="e.g., CSE"
                  required
                />
              </div>
              <div>
                <label htmlFor="inchargeYear">Class Incharge Year</label>
                <input
                  id="inchargeYear"
                  type="text"
                  value={inchargeYear}
                  onChange={(e) => {
                    setInchargeYear(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder="e.g., 2"
                  required
                />
              </div>
              <div>
                <label htmlFor="inchargeSection">Class Incharge Section</label>
                <input
                  id="inchargeSection"
                  type="text"
                  value={inchargeSection}
                  onChange={(e) => {
                    setInchargeSection(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder="e.g., A"
                  required
                />
              </div>
            </>
          )}
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <button
            type="submit"
            className="btn primary-btn"
            style={{ width: '100%', marginTop: '0.5rem' }}
            disabled={isSubmitting}
          >
            {isSubmitting ? 'Please wait...' : mode === 'login' ? 'Login' : 'Sign Up'}
          </button>
        </form>
      </div>
    </div>
  );
}

