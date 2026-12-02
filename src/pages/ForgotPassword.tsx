import React, { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Mail, Lock, Eye, EyeOff, ArrowRight, CheckCircle2 } from 'lucide-react'
import logoImg from '../assets/logo-1-transparent.png'
import authBg from '../assets/auth/auth-bg.png'
import { authApi } from '../services/api'
import OtpDigitBoxes from '../components/auth/OtpDigitBoxes'
import { extractOtpApiError, formatCountdownMmSs } from '../utils/otpHelpers'

type ForgotStep = 'email' | 'otp' | 'reset'

const ForgotPassword: React.FC = () => {
  const navigate = useNavigate()

  const [step, setStep] = useState<ForgotStep>('email')
  const [email, setEmail] = useState('')
  const [otpDigits, setOtpDigits] = useState<string[]>(['', '', '', '', '', ''])
  const [resetToken, setResetToken] = useState<string>('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)

  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isResending, setIsResending] = useState(false)
  const [isResetSuccess, setIsResetSuccess] = useState(false)
  const [resendCooldown, setResendCooldown] = useState(0)
  const [otpExpiresIn, setOtpExpiresIn] = useState(0)

  const [errors, setErrors] = useState<{
    email?: string
    otp?: string
    password?: string
    confirmPassword?: string
  }>({})
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error'
    text: string
  } | null>(null)

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
  const isBusy = isSubmitting || isResending || isResetSuccess

  useEffect(() => {
    if (resendCooldown <= 0) return
    const timer = setInterval(() => {
      setResendCooldown((prev) => (prev > 1 ? prev - 1 : 0))
    }, 1000)
    return () => clearInterval(timer)
  }, [resendCooldown])

  useEffect(() => {
    if (step !== 'otp' || otpExpiresIn <= 0) return
    const timer = setInterval(() => {
      setOtpExpiresIn((prev) => (prev > 1 ? prev - 1 : 0))
    }, 1000)
    return () => clearInterval(timer)
  }, [step, otpExpiresIn])

  const resetToEmailStep = () => {
    setStep('email')
    setOtpDigits(['', '', '', '', '', ''])
    setResetToken('')
    setPassword('')
    setConfirmPassword('')
    setOtpExpiresIn(0)
    setResendCooldown(0)
    setErrors({})
    setStatusMessage(null)
  }

  const validateEmail = (): boolean => {
    const cleanEmail = email.trim()
    if (!cleanEmail) {
      setErrors({ email: 'Please enter your registered email address.' })
      return false
    }
    if (!emailRegex.test(cleanEmail)) {
      setErrors({ email: 'Please enter a valid email address.' })
      return false
    }
    setErrors({})
    return true
  }

  const validateResetPasswords = (): boolean => {
    const nextErrors: { password?: string; confirmPassword?: string } = {}

    if (!password) {
      nextErrors.password = 'Please enter your new password.'
    } else if (password.length < 8) {
      nextErrors.password = 'Password must be at least 8 characters long.'
    } else if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
      nextErrors.password =
        'Password must contain at least one letter and at least one number.'
    }

    if (!confirmPassword) {
      nextErrors.confirmPassword = 'Please re-enter your new password.'
    } else if (password !== confirmPassword) {
      nextErrors.confirmPassword = 'Passwords do not match.'
    }

    setErrors(nextErrors)
    return Object.keys(nextErrors).length === 0
  }

  const handleSendOtp = async (isResendAction = false) => {
    if (isBusy) return
    if (isResendAction && resendCooldown > 0) return
    if (!validateEmail()) return

    setStatusMessage(null)
    setErrors({})
    if (isResendAction) {
      setIsResending(true)
    } else {
      setIsSubmitting(true)
    }

    try {
      const res = await authApi.sendForgotPasswordOtp(email.trim().toLowerCase())
      setOtpDigits(['', '', '', '', '', ''])
      setResetToken('')
      setStep('otp')
      setResendCooldown(res.resendCooldownSeconds || 60)
      setOtpExpiresIn(res.expiresInSeconds || 300)
      setStatusMessage({
        type: 'success',
        text:
          res.message ||
          'If an account exists with this email address, a verification code has been sent.',
      })
    } catch (err: unknown) {
      const parsed = extractOtpApiError(
        err,
        'Unable to send verification code. Please try again.'
      )
      if (parsed.code === 'OTP_COOLDOWN_ACTIVE' && parsed.retryAfterSeconds) {
        setResendCooldown(parsed.retryAfterSeconds)
      }
      if (parsed.fieldErrors && parsed.fieldErrors.length > 0) {
        const fieldMap: Record<string, string> = {}
        parsed.fieldErrors.forEach((fe) => {
          fieldMap[fe.field] = fe.message
        })
        setErrors((prev) => ({ ...prev, ...fieldMap }))
      }
      setStatusMessage({
        type: 'error',
        text: parsed.message,
      })
    } finally {
      setIsSubmitting(false)
      setIsResending(false)
    }
  }

  const handleVerifyOtp = async () => {
    if (isBusy) return
    const enteredCode = otpDigits.join('')
    if (enteredCode.length !== 6 || !/^\d{6}$/.test(enteredCode)) {
      setErrors({ otp: 'Please enter all 6 verification digits.' })
      return
    }

    setStatusMessage(null)
    setErrors({})
    setIsSubmitting(true)

    try {
      const res = await authApi.verifyForgotPasswordOtp({
        email: email.trim().toLowerCase(),
        otp: enteredCode,
      })

      if (!res?.resetToken) {
        throw new Error('Verification succeeded, but password reset credential was missing.')
      }

      // Hold resetToken strictly in component state (never exposed in UI, logs, or URL)
      setResetToken(res.resetToken)
      setOtpDigits(['', '', '', '', '', ''])
      setOtpExpiresIn(0)
      setStep('reset')
      setStatusMessage({
        type: 'success',
        text: res.message || 'Email verified. Please choose your new password below.',
      })
    } catch (err: unknown) {
      const parsed = extractOtpApiError(
        err,
        'Invalid or expired verification code. Please try again.'
      )
      if (parsed.code === 'OTP_EXPIRED') {
        setOtpExpiresIn(0)
        setOtpDigits(['', '', '', '', '', ''])
      } else if (parsed.code === 'OTP_MAX_ATTEMPTS_EXCEEDED') {
        setOtpDigits(['', '', '', '', '', ''])
      }
      setErrors({ otp: parsed.message })
      setStatusMessage({
        type: 'error',
        text: parsed.message,
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleResetPassword = async () => {
    if (isBusy) return
    if (!resetToken) {
      resetToEmailStep()
      setStatusMessage({
        type: 'error',
        text: 'Your verification session expired. Please verify your email again.',
      })
      return
    }
    if (!validateResetPasswords()) return

    setStatusMessage(null)
    setIsSubmitting(true)

    try {
      const res = await authApi.resetPassword({
        token: resetToken,
        password,
        confirmPassword,
      })

      setResetToken('')
      setPassword('')
      setConfirmPassword('')
      setIsResetSuccess(true)
      setStatusMessage({
        type: 'success',
        text:
          res.message ||
          'Your password has been reset successfully! Redirecting to login...',
      })

      setTimeout(() => {
        navigate('/login', { replace: true })
      }, 1800)
    } catch (err: unknown) {
      const parsed = extractOtpApiError(
        err,
        'Password reset failed. Please verify your email again.'
      )
      if (parsed.fieldErrors && parsed.fieldErrors.length > 0) {
        const fieldMap: Record<string, string> = {}
        parsed.fieldErrors.forEach((fe) => {
          fieldMap[fe.field] = fe.message
        })
        setErrors((prev) => ({ ...prev, ...fieldMap }))
      }
      setStatusMessage({
        type: 'error',
        text: parsed.message,
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (step === 'email') {
      await handleSendOtp(false)
    } else if (step === 'otp') {
      await handleVerifyOtp()
    } else {
      await handleResetPassword()
    }
  }

  return (
    <div
      className="forgot-page"
      style={{ backgroundImage: `url(${authBg})` }}
      aria-label="Forgot Password - The Gifted Pencil"
    >
      <div className="forgot-container">
        {/* Left Section: Branding & Heading Content */}
        <section className="forgot-welcome-section" aria-label="Forgot Password Information">
          {/* Top-Left Logo */}
          <Link
            to="/"
            className="forgot-logo-link"
            aria-label="The Gifted Pencil Home"
          >
            <img
              src={logoImg}
              alt="The Gifted Pencil"
              className="forgot-logo-img"
            />
          </Link>

          {/* Heading & Subtitle Wrapper (Shifted 20px right on desktop) */}
          <div className="forgot-welcome-content">
            <div className="forgot-heading-wrap">
              <h1 className="forgot-heading">
                <span className="forgot-heading-line1">Forgot</span>
                <span className="forgot-heading-line2">
                  <span>Your Password?</span>
                  <span className="forgot-heart-flourish-wrap" aria-hidden="true">
                    <svg
                      className="forgot-heart-flourish"
                      viewBox="0 0 110 50"
                      fill="none"
                      xmlns="http://www.w3.org/2000/svg"
                    >
                      {/* Tilted outline heart with curved swoosh underline tail */}
                      <path
                        d="M 28 35 C 16 25, 6 15, 12 7 C 18 -1, 26 3, 30 11 C 34 3, 42 -1, 48 7 C 54 15, 42 25, 30 35 C 36 39, 50 41, 68 37 C 86 33, 98 35, 108 38"
                        stroke="#ffffff"
                        strokeWidth="2.4"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </span>
                </span>
              </h1>
            </div>

            <p className="forgot-subtitle">
              Don't worry! It happens. Let's help you get back to your mindful journaling journey.
            </p>
          </div>
        </section>

        {/* Right Section: Forgot Password Form Card */}
        <section className="forgot-form-section" aria-label="Password Reset Form">
          <div className="forgot-card">
            {/* Top-Right Decorative Corner with Project Primary Burgundy (#7E3540) */}
            <div className="forgot-card-corner" aria-hidden="true">
              <svg
                viewBox="0 0 120 120"
                className="forgot-corner-svg"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                {/* Curved corner fill using primary project color */}
                <path
                  d="M 16 0 C 42 12, 75 44, 120 86 L 120 0 Z"
                  fill="#7E3540"
                />
                {/* Outline Heart rotated inside corner */}
                <path
                  d="M 88 28 C 84 22, 76 22, 73 27 C 70 32, 76 38, 88 46 C 100 38, 106 32, 103 27 C 100 22, 92 22, 88 28 Z"
                  stroke="#ffffff"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  transform="rotate(-15 88 34)"
                />
              </svg>
            </div>

            {/* Form Title & Subtitle */}
            <h2 className="forgot-card-title">
              Reset <span className="forgot-title-italic">Password</span>
            </h2>

            {/* Decorative Heart Flourish Line */}
            <div className="forgot-card-flourish" aria-hidden="true">
              <span className="forgot-flourish-line" />
              <svg
                className="forgot-flourish-heart"
                viewBox="0 0 24 24"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path
                  d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"
                  stroke="#7E3540"
                  strokeWidth="1.8"
                  fill="none"
                />
              </svg>
              <span className="forgot-flourish-line" />
            </div>

            <p className="forgot-card-subtitle">
              {step === 'email' &&
                "Enter your registered email address and we'll send you a verification code."}
              {step === 'otp' &&
                'Enter the 6-digit verification code sent to your email address.'}
              {step === 'reset' &&
                'Create a strong new password for your The Gifted Pencil account.'}
            </p>

            {/* Feedback / Status banner */}
            {statusMessage && (
              <div
                className={`forgot-status-banner ${statusMessage.type === 'error' ? 'is-error' : 'is-success'}`}
                role="status"
              >
                {statusMessage.text}
              </div>
            )}

            {/* Form */}
            <form onSubmit={handleSubmit} className="forgot-form" noValidate>
              {/* Email Input */}
              <div className="forgot-input-group">
                <div className="forgot-label-row">
                  <label htmlFor="forgot-email" className="forgot-input-label">
                    Email Address
                  </label>
                  {step !== 'email' && !isResetSuccess && (
                    <button
                      type="button"
                      onClick={resetToEmailStep}
                      className="forgot-change-email-btn"
                      disabled={isBusy}
                    >
                      Change email
                    </button>
                  )}
                </div>
                <div className={`forgot-input-wrapper ${errors.email ? 'has-error' : ''}`}>
                  <Mail className="forgot-input-icon" size={18} aria-hidden="true" />
                  <input
                    type="email"
                    id="forgot-email"
                    name="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value)
                      if (step !== 'email') {
                        setStep('email')
                        setOtpDigits(['', '', '', '', '', ''])
                        setResetToken('')
                        setOtpExpiresIn(0)
                        setResendCooldown(0)
                      }
                      if (errors.email) setErrors((prev) => ({ ...prev, email: undefined }))
                    }}
                    placeholder="Enter your registered email address"
                    className={`forgot-input${step === 'reset' ? ' forgot-input-verified' : ''}`}
                    autoComplete="email"
                    aria-describedby={errors.email ? 'forgot-email-error' : undefined}
                    aria-invalid={!!errors.email}
                    disabled={isBusy || step === 'reset'}
                  />
                  {step === 'reset' && (
                    <span className="forgot-verified-tick" aria-label="Email verified">
                      <CheckCircle2 size={17} aria-hidden="true" />
                    </span>
                  )}
                </div>
                {errors.email && (
                  <p id="forgot-email-error" className="forgot-field-error" role="alert">
                    {errors.email}
                  </p>
                )}
              </div>

              {/* Step 2: Inline 6-Digit OTP Input & Resend Control */}
              {step === 'otp' && (
                <div className="forgot-otp-section" aria-label="Verification code">
                  <div className="forgot-otp-header">
                    <span className="forgot-otp-label">
                      {otpExpiresIn > 0
                        ? `Code expires in ${formatCountdownMmSs(otpExpiresIn)}`
                        : 'Code expired — request a new one'}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleSendOtp(true)}
                      className="forgot-otp-resend-btn"
                      disabled={isBusy || resendCooldown > 0}
                    >
                      {isResending
                        ? 'Sending...'
                        : resendCooldown > 0
                          ? `Resend in ${resendCooldown}s`
                          : 'Resend Code'}
                    </button>
                  </div>

                  <OtpDigitBoxes
                    digits={otpDigits}
                    onChange={(next) => {
                      setOtpDigits(next)
                      if (errors.otp) setErrors((prev) => ({ ...prev, otp: undefined }))
                    }}
                    disabled={isBusy}
                    hasError={!!errors.otp}
                    containerClassName="forgot-otp-boxes"
                    inputClassName="forgot-otp-digit"
                    autoFocusFirst={true}
                  />

                  {errors.otp && (
                    <p className="forgot-field-error" role="alert">
                      {errors.otp}
                    </p>
                  )}
                </div>
              )}

              {/* Step 3: New Password & Confirm Password (Only after backend OTP verification) */}
              {step === 'reset' && (
                <>
                  <div className="forgot-input-group">
                    <label htmlFor="forgot-new-password" className="forgot-input-label">
                      New Password
                    </label>
                    <div className={`forgot-input-wrapper ${errors.password ? 'has-error' : ''}`}>
                      <Lock className="forgot-input-icon" size={18} aria-hidden="true" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        id="forgot-new-password"
                        name="password"
                        value={password}
                        onChange={(e) => {
                          setPassword(e.target.value)
                          if (errors.password) setErrors((prev) => ({ ...prev, password: undefined }))
                        }}
                        placeholder="Min 8 chars, letter & number"
                        className="forgot-input forgot-input-password"
                        autoComplete="new-password"
                        aria-describedby={errors.password ? 'forgot-password-error' : undefined}
                        aria-invalid={!!errors.password}
                        disabled={isBusy}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="forgot-password-toggle"
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        disabled={isBusy}
                      >
                        {showPassword ? (
                          <EyeOff size={18} aria-hidden="true" />
                        ) : (
                          <Eye size={18} aria-hidden="true" />
                        )}
                      </button>
                    </div>
                    {errors.password && (
                      <p id="forgot-password-error" className="forgot-field-error" role="alert">
                        {errors.password}
                      </p>
                    )}
                  </div>

                  <div className="forgot-input-group">
                    <label htmlFor="forgot-confirm-password" className="forgot-input-label">
                      Confirm New Password
                    </label>
                    <div className={`forgot-input-wrapper ${errors.confirmPassword ? 'has-error' : ''}`}>
                      <Lock className="forgot-input-icon" size={18} aria-hidden="true" />
                      <input
                        type={showConfirmPassword ? 'text' : 'password'}
                        id="forgot-confirm-password"
                        name="confirmPassword"
                        value={confirmPassword}
                        onChange={(e) => {
                          setConfirmPassword(e.target.value)
                          if (errors.confirmPassword) {
                            setErrors((prev) => ({ ...prev, confirmPassword: undefined }))
                          }
                        }}
                        placeholder="Re-enter new password"
                        className="forgot-input forgot-input-password"
                        autoComplete="new-password"
                        aria-describedby={errors.confirmPassword ? 'forgot-confirm-error' : undefined}
                        aria-invalid={!!errors.confirmPassword}
                        disabled={isBusy}
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                        className="forgot-password-toggle"
                        aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                        disabled={isBusy}
                      >
                        {showConfirmPassword ? (
                          <EyeOff size={18} aria-hidden="true" />
                        ) : (
                          <Eye size={18} aria-hidden="true" />
                        )}
                      </button>
                    </div>
                    {errors.confirmPassword && (
                      <p id="forgot-confirm-error" className="forgot-field-error" role="alert">
                        {errors.confirmPassword}
                      </p>
                    )}
                  </div>
                </>
              )}

              {/* Submit Button */}
              <button
                type="submit"
                className="forgot-btn-primary"
                disabled={
                  isBusy ||
                  (step === 'otp' && otpDigits.join('').length !== 6)
                }
              >
                <span>
                  {step === 'email' && (isSubmitting ? 'Sending Code...' : 'Send Verification Code')}
                  {step === 'otp' && (isSubmitting ? 'Verifying Code...' : 'Verify Code')}
                  {step === 'reset' &&
                    (isResetSuccess
                      ? 'Password Reset Complete'
                      : isSubmitting
                        ? 'Resetting Password...'
                        : 'Reset Password')}
                </span>
                <ArrowRight size={18} strokeWidth={2.2} aria-hidden="true" />
              </button>
            </form>

            {/* Divider */}
            <div className="forgot-divider" aria-hidden="true">
              <span className="forgot-divider-line" />
            </div>

            {/* Bottom Navigation */}
            <div className="forgot-bottom-links">
              <p className="forgot-bottom-text">
                <span>Remember your password? </span>
                <Link to="/login" className="forgot-link-primary">
                  Log In
                </Link>
              </p>

              <div className="forgot-back-signup-wrap">
                <Link to="/register" className="forgot-link-secondary">
                  Back to Sign Up
                </Link>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  )
}

export default ForgotPassword
