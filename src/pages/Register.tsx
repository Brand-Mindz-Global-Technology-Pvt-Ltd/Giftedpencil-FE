import React, { useState, useEffect, useCallback } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { User, Mail, Phone, Lock, Eye, EyeOff, ArrowRight, CheckCircle2 } from 'lucide-react'
import logoImg from '../assets/logo-1-transparent.png'
import authBg from '../assets/auth/auth-bg.png'
import { useAuth } from '../context/AuthContext'
import { authApi, ApiError } from '../services/api'
import OtpDigitBoxes from '../components/auth/OtpDigitBoxes'
import { extractOtpApiError, formatCountdownMmSs } from '../utils/otpHelpers'

type GenderOption = 'female' | 'male' | 'prefer_not_to_say'

const Register: React.FC = () => {
  const { completeVerifiedRegistration, loginWithGoogle } = useAuth()
  const navigate = useNavigate()

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [gender, setGender] = useState<GenderOption>('female')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Step 1 Email OTP & verified-token state backed by /api/auth/register/email/*
  const [showOtpBoxes, setShowOtpBoxes] = useState(false)
  const [otpDigits, setOtpDigits] = useState<string[]>(['', '', '', '', '', ''])
  const [otpError, setOtpError] = useState<string | null>(null)
  const [isEmailVerified, setIsEmailVerified] = useState(false)
  const [verificationToken, setVerificationToken] = useState<string | null>(null)
  const [verifiedEmail, setVerifiedEmail] = useState<string | null>(null)
  const [isSendingOtp, setIsSendingOtp] = useState(false)
  const [isVerifyingOtp, setIsVerifyingOtp] = useState(false)
  const [resendCooldown, setResendCooldown] = useState(0)
  const [otpExpiresIn, setOtpExpiresIn] = useState(0)

  const [errors, setErrors] = useState<{
    name?: string
    email?: string
    phone?: string
    gender?: string
    password?: string
    confirmPassword?: string
  }>({})
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error'
    text: string
  } | null>(null)

  const isBusy = isSubmitting || isSendingOtp || isVerifyingOtp
  const isStepTwoUnlocked = isEmailVerified && !!verificationToken

  useEffect(() => {
    if (resendCooldown <= 0) return
    const timer = setInterval(() => {
      setResendCooldown((prev) => (prev > 1 ? prev - 1 : 0))
    }, 1000)
    return () => clearInterval(timer)
  }, [resendCooldown])

  useEffect(() => {
    if (!showOtpBoxes || isEmailVerified || otpExpiresIn <= 0) return
    const timer = setInterval(() => {
      setOtpExpiresIn((prev) => (prev > 1 ? prev - 1 : 0))
    }, 1000)
    return () => clearInterval(timer)
  }, [showOtpBoxes, isEmailVerified, otpExpiresIn])

  const resetEmailVerificationState = (clearCooldown = false) => {
    setIsEmailVerified(false)
    setVerificationToken(null)
    setVerifiedEmail(null)
    setShowOtpBoxes(false)
    setOtpDigits(['', '', '', '', '', ''])
    setOtpError(null)
    setOtpExpiresIn(0)
    if (clearCooldown) {
      setResendCooldown(0)
    }
  }

  const handleDetailChangeBeforeVerify = (isEmailField: boolean) => {
    if (isEmailVerified || verificationToken || verifiedEmail) {
      resetEmailVerificationState(isEmailField)
    } else if (showOtpBoxes) {
      setShowOtpBoxes(false)
      setOtpDigits(['', '', '', '', '', ''])
      setOtpError(null)
      setOtpExpiresIn(0)
      setStatusMessage({
        type: 'error',
        text: isEmailField
          ? 'Email changed. Please click Verify Email to receive a new code.'
          : 'Name changed. Please click Verify Email to receive a new code.',
      })
    }
    if (isEmailField) {
      setResendCooldown(0)
    }
  }

  const handleChangeVerifiedEmail = () => {
    if (isBusy) return
    resetEmailVerificationState(true)
    setErrors({})
    setStatusMessage(null)
  }

  const collectStepOneErrors = () => {
    const stepErrors: { name?: string; email?: string } = {}
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

    if (!name.trim()) {
      stepErrors.name = 'Please enter your full name.'
    } else if (name.trim().length < 2) {
      stepErrors.name = 'Full name must be at least 2 characters long.'
    }

    if (!email.trim()) {
      stepErrors.email = 'Please enter your email address.'
    } else if (!emailRegex.test(email.trim())) {
      stepErrors.email = 'Please enter a valid email address.'
    }

    return stepErrors
  }

  const validateStepOne = () => {
    const stepErrors = collectStepOneErrors()
    setErrors((prev) => ({
      ...prev,
      name: stepErrors.name,
      email: stepErrors.email,
    }))
    return Object.keys(stepErrors).length === 0
  }

  const validateStepTwo = () => {
    const newErrors: {
      name?: string
      email?: string
      phone?: string
      gender?: string
      password?: string
      confirmPassword?: string
    } = { ...collectStepOneErrors() }

    const indianMobileRegex = /^(\+91|91|0)?[6-9]\d{9}$/

    const cleanPhone = phone.trim().replace(/[\s-]/g, '')
    if (!cleanPhone) {
      newErrors.phone = 'Please enter your mobile number.'
    } else if (!indianMobileRegex.test(cleanPhone)) {
      newErrors.phone =
        'Please enter a valid 10-digit Indian mobile number starting with 6, 7, 8, or 9.'
    }

    if (!gender) {
      newErrors.gender = 'Please select a gender option.'
    }

    if (!password) {
      newErrors.password = 'Please create a password.'
    } else if (password.length < 8) {
      newErrors.password = 'Password must be at least 8 characters long.'
    } else if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
      newErrors.password =
        'Password must contain at least one letter and at least one number.'
    }

    if (!confirmPassword) {
      newErrors.confirmPassword = 'Please re-enter your password.'
    } else if (password !== confirmPassword) {
      newErrors.confirmPassword = 'Passwords do not match.'
    }

    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  /**
   * Step 1A: Validate Name & Email only and initiate email OTP via POST /api/auth/register/email/initiate.
   */
  const handleInitiateOtp = async () => {
    if (isBusy || isStepTwoUnlocked) return
    setStatusMessage(null)
    setOtpError(null)

    if (!validateStepOne()) {
      setStatusMessage({
        type: 'error',
        text: 'Please enter a valid full name and email address to verify your email.',
      })
      return
    }

    setIsSendingOtp(true)

    try {
      const res = await authApi.initiateEmailVerification({
        name: name.trim(),
        email: email.trim().toLowerCase(),
      })

      setOtpDigits(['', '', '', '', '', ''])
      setShowOtpBoxes(true)
      setResendCooldown(res.resendCooldownSeconds || 60)
      setOtpExpiresIn(res.expiresInSeconds || 300)
      setStatusMessage({
        type: 'success',
        text:
          res.message ||
          'Verification code sent to your email. Enter the 6-digit code below.',
      })
    } catch (err: unknown) {
      const parsed = extractOtpApiError(err, 'Failed to send verification code. Please try again.')
      if (parsed.fieldErrors && parsed.fieldErrors.length > 0) {
        const fieldMap: Record<string, string> = {}
        parsed.fieldErrors.forEach((e) => {
          fieldMap[e.field] = e.message
        })
        setErrors((prev) => ({ ...prev, ...fieldMap }))
      } else if (parsed.field === 'email' || parsed.field === 'name') {
        setErrors((prev) => ({ ...prev, [parsed.field!]: parsed.message }))
      }

      if (parsed.code === 'OTP_COOLDOWN_ACTIVE' && parsed.retryAfterSeconds) {
        setResendCooldown(parsed.retryAfterSeconds)
      }

      setStatusMessage({
        type: 'error',
        text: parsed.message,
      })
    } finally {
      setIsSendingOtp(false)
    }
  }

  /**
   * Step 1B: Resend Email Verification OTP via POST /api/auth/register/email/resend-otp.
   */
  const handleResendOtp = async () => {
    if (isBusy || resendCooldown > 0 || isStepTwoUnlocked) return
    setOtpError(null)
    setStatusMessage(null)
    setIsSendingOtp(true)

    try {
      const res = await authApi.resendEmailVerificationOtp(email.trim().toLowerCase())
      setOtpDigits(['', '', '', '', '', ''])
      setResendCooldown(res.resendCooldownSeconds || 60)
      setOtpExpiresIn(res.expiresInSeconds || 300)
      setStatusMessage({
        type: 'success',
        text: res.message || 'A new verification code has been sent to your email.',
      })
    } catch (err: unknown) {
      const parsed = extractOtpApiError(err, 'Failed to resend verification code.')
      if (parsed.code === 'OTP_COOLDOWN_ACTIVE' && parsed.retryAfterSeconds) {
        setResendCooldown(parsed.retryAfterSeconds)
      } else if (parsed.code === 'PENDING_REGISTRATION_NOT_FOUND') {
        setShowOtpBoxes(false)
        setStatusMessage({ type: 'error', text: parsed.message })
        return
      }
      setOtpError(parsed.message)
    } finally {
      setIsSendingOtp(false)
    }
  }

  /**
   * Step 1C: Verify 6-digit OTP via POST /api/auth/register/email/verify-otp.
   * Issues a short-lived single-use verificationToken WITHOUT creating a user or redirecting.
   */
  const handleVerifyOtp = async () => {
    if (isBusy || isStepTwoUnlocked) return
    const enteredCode = otpDigits.join('')
    if (enteredCode.length !== 6 || !/^\d{6}$/.test(enteredCode)) {
      setOtpError('Please enter all 6 digits from your verification email.')
      return
    }

    setOtpError(null)
    setStatusMessage(null)
    setIsVerifyingOtp(true)

    try {
      const normalizedEmail = email.trim().toLowerCase()
      const result = await authApi.verifyEmailVerificationOtp({
        email: normalizedEmail,
        otp: enteredCode,
      })

      setVerificationToken(result.verificationToken)
      setVerifiedEmail(result.email || normalizedEmail)
      setIsEmailVerified(true)
      setShowOtpBoxes(false)
      setOtpDigits(['', '', '', '', '', ''])
      setOtpExpiresIn(0)
      setResendCooldown(0)
      setErrors({})
      setStatusMessage({
        type: 'success',
        text:
          result.message ||
          'Email verified! Please complete the remaining details below to create your account.',
      })
    } catch (err: unknown) {
      const parsed = extractOtpApiError(err, 'Verification failed. Please check the code and try again.')
      if (parsed.code === 'OTP_EXPIRED') {
        setOtpExpiresIn(0)
        setOtpDigits(['', '', '', '', '', ''])
        setOtpError(parsed.message)
      } else if (parsed.code === 'OTP_MAX_ATTEMPTS_EXCEEDED') {
        setOtpDigits(['', '', '', '', '', ''])
        setOtpError(parsed.message)
      } else if (parsed.code === 'PENDING_REGISTRATION_NOT_FOUND') {
        setShowOtpBoxes(false)
        setOtpDigits(['', '', '', '', '', ''])
        setStatusMessage({ type: 'error', text: parsed.message })
      } else if (parsed.code === 'DUPLICATE_EMAIL') {
        setShowOtpBoxes(false)
        setOtpDigits(['', '', '', '', '', ''])
        setErrors((prev) => ({ ...prev, email: parsed.message }))
        setStatusMessage({ type: 'error', text: parsed.message })
      } else {
        setOtpError(parsed.message)
      }
    } finally {
      setIsVerifyingOtp(false)
    }
  }

  /**
   * Step 2D: Validate remaining details + verificationToken and complete account creation.
   */
  const handleCompleteRegistration = async () => {
    if (isBusy) return
    setStatusMessage(null)

    const cleanEmail = email.trim().toLowerCase()
    if (!isStepTwoUnlocked || !verificationToken || verifiedEmail !== cleanEmail) {
      resetEmailVerificationState(true)
      setStatusMessage({
        type: 'error',
        text: 'Please verify your email address before completing registration.',
      })
      return
    }

    if (!validateStepTwo()) {
      setStatusMessage({
        type: 'error',
        text: 'Please review the highlighted fields and fix any validation errors.',
      })
      return
    }

    setIsSubmitting(true)

    try {
      const cleanPhone = phone.trim().replace(/[\s-]/g, '')
      const normalizedPhone =
        cleanPhone.length === 10 ? cleanPhone : cleanPhone.slice(-10)

      const result = await completeVerifiedRegistration({
        name: name.trim(),
        email: cleanEmail,
        verificationToken,
        phone: normalizedPhone,
        gender,
        password,
        confirmPassword,
      })

      setStatusMessage({
        type: 'success',
        text: `${result.message || 'Account registered successfully!'} Redirecting...`,
      })

      setTimeout(() => {
        navigate('/profile', { replace: true })
      }, 900)
    } catch (err: unknown) {
      const parsed = extractOtpApiError(err, 'Failed to create account. Please try again.')
      if (parsed.fieldErrors && parsed.fieldErrors.length > 0) {
        const fieldMap: Record<string, string> = {}
        parsed.fieldErrors.forEach((e) => {
          fieldMap[e.field] = e.message
        })
        setErrors((prev) => ({ ...prev, ...fieldMap }))
      } else if (parsed.field === 'phone' || parsed.field === 'email' || parsed.field === 'name') {
        setErrors((prev) => ({ ...prev, [parsed.field!]: parsed.message }))
      }

      if (
        parsed.code === 'INVALID_VERIFICATION_TOKEN' ||
        parsed.code === 'VERIFICATION_TOKEN_USED' ||
        parsed.code === 'VERIFICATION_TOKEN_EXPIRED' ||
        parsed.code === 'VERIFICATION_EMAIL_MISMATCH' ||
        parsed.code === 'VERIFICATION_NAME_MISMATCH' ||
        parsed.code === 'DUPLICATE_EMAIL'
      ) {
        resetEmailVerificationState(true)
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
    if (isBusy) return

    if (isStepTwoUnlocked) {
      await handleCompleteRegistration()
    } else if (showOtpBoxes) {
      await handleVerifyOtp()
    } else {
      await handleInitiateOtp()
    }
  }

  const handleGoogleCredentialResponse = useCallback(
    async (response: { credential?: string }) => {
      if (!response?.credential) {
        setStatusMessage({
          type: 'error',
          text: 'Failed to obtain Google credential token. Please try again.',
        })
        return
      }

      setIsSubmitting(true)
      setStatusMessage(null)

      try {
        await loginWithGoogle(response.credential)
        setStatusMessage({
          type: 'success',
          text: 'Google authentication successful! Redirecting...',
        })
        setTimeout(() => {
          navigate('/profile', { replace: true })
        }, 400)
      } catch (err: any) {
        if (err instanceof ApiError) {
          setStatusMessage({
            type: 'error',
            text: err.message || 'Google authentication failed.',
          })
        } else {
          setStatusMessage({
            type: 'error',
            text: err?.message || 'Google authentication failed. Please try again.',
          })
        }
      } finally {
        setIsSubmitting(false)
      }
    },
    [loginWithGoogle, navigate]
  )

  useEffect(() => {
    const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID
    if (!googleClientId) return

    const initGis = () => {
      if (window.google?.accounts?.id) {
        window.google.accounts.id.initialize({
          client_id: googleClientId,
          callback: handleGoogleCredentialResponse,
          auto_select: false,
        })
      }
    }

    if (window.google?.accounts?.id) {
      initGis()
    } else {
      const interval = setInterval(() => {
        if (window.google?.accounts?.id) {
          initGis()
          clearInterval(interval)
        }
      }, 300)
      return () => clearInterval(interval)
    }
  }, [handleGoogleCredentialResponse])

  const handleGoogleClick = () => {
    const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID
    if (!googleClientId) {
      setStatusMessage({
        type: 'error',
        text: 'Google Sign-Up is not configured yet (missing VITE_GOOGLE_CLIENT_ID).',
      })
      return
    }

    if (!window.google?.accounts?.id) {
      setStatusMessage({
        type: 'error',
        text: 'Google Identity Services is loading. Please check your internet connection and try again.',
      })
      return
    }

    // Ensure client is initialized
    window.google.accounts.id.initialize({
      client_id: googleClientId,
      callback: handleGoogleCredentialResponse,
      auto_select: false,
    })

    // Prompt the Google One Tap / sign-in interface
    window.google.accounts.id.prompt((notification: any) => {
      if (notification?.isNotDisplayed?.() || notification?.isSkippedMoment?.()) {
        const reason = notification?.getNotDisplayedReason?.() || notification?.getSkippedReason?.()
        if (reason === 'suppressed_by_user' || reason === 'opt_out_or_no_session') {
          setStatusMessage({
            type: 'error',
            text: 'Google prompt was closed or suppressed by browser privacy settings.',
          })
        }
      }
    })
  }

  return (
    <div
      className="register-page"
      style={{ backgroundImage: `url(${authBg})` }}
      aria-label="Create Account on The Gifted Pencil"
    >
      <div className="register-container">
        {/* Left Section: Welcome & Branding Content positioned toward top */}
        <section className="register-welcome-section" aria-label="Welcome">
          {/* Top-Left Logo using authentic transparent project logo asset */}
          <Link
            to="/"
            className="register-logo-link"
            aria-label="The Gifted Pencil Home"
          >
            <img
              src={logoImg}
              alt="The Gifted Pencil"
              className="register-logo-img"
            />
          </Link>

          {/* Heading & Subtitle Wrapper (Moved 20px right on desktop) */}
          <div className="register-welcome-content">
            <div className="register-heading-wrap">
              <h1 className="register-heading">
                <span className="register-heading-line1">Create</span>
                <span className="register-heading-line2">
                  <span>Your Account</span>
                  <span className="register-heart-flourish-wrap" aria-hidden="true">
                    <svg
                      className="register-heart-flourish"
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

            <p className="register-subtitle">
              Begin your mindful journaling journey with The Gifted Pencil.
            </p>
          </div>
        </section>

        {/* Right Section: Register Form Card */}
        <section className="register-form-section" aria-label="Register Form">
          <div className="register-card">
            {/* Top-Right Decorative Corner with Project Primary Color (#7E3540) */}
            <div className="register-card-corner" aria-hidden="true">
              <svg
                viewBox="0 0 120 120"
                className="register-corner-svg"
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
            <h2 className="register-card-title">
              Create <span className="register-title-italic">Your Account</span>
            </h2>
            <p className="register-card-subtitle">
              Join The Gifted Pencil and start your mindful journaling journey.
            </p>

            {/* Status / Feedback message */}
            {statusMessage && (
              <div
                className={`register-status-banner ${statusMessage.type === 'error' ? 'is-error' : 'is-success'}`}
                role="status"
              >
                {statusMessage.text}
              </div>
            )}

            {/* Register Form */}
            <form onSubmit={handleSubmit} className="register-form" noValidate>
              {/* 1. Full Name Input */}
              <div className="register-input-group">
                <div className={`register-input-wrapper ${errors.name ? 'has-error' : ''}`}>
                  <User className="register-input-icon" size={17} aria-hidden="true" />
                  <input
                    type="text"
                    id="register-name"
                    name="name"
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value)
                      handleDetailChangeBeforeVerify(false)
                      if (errors.name) setErrors((prev) => ({ ...prev, name: undefined }))
                    }}
                    placeholder="Full name"
                    className="register-input"
                    autoComplete="name"
                    aria-describedby={errors.name ? 'register-name-error' : undefined}
                    aria-invalid={!!errors.name}
                    readOnly={isStepTwoUnlocked}
                    disabled={isBusy || isStepTwoUnlocked}
                  />
                </div>
                {errors.name && (
                  <p id="register-name-error" className="register-field-error" role="alert">
                    {errors.name}
                  </p>
                )}
              </div>

              {/* 2. Email Address Input */}
              <div className="register-input-group">
                <div className="register-email-row">
                  <div className={`register-input-wrapper ${errors.email ? 'has-error' : ''}`}>
                    <Mail className="register-input-icon" size={17} aria-hidden="true" />
                    <input
                      type="email"
                      id="register-email"
                      name="email"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value)
                        handleDetailChangeBeforeVerify(true)
                        if (errors.email) setErrors((prev) => ({ ...prev, email: undefined }))
                      }}
                      placeholder="Email address"
                      className="register-input"
                      autoComplete="email"
                      aria-describedby={errors.email ? 'register-email-error' : undefined}
                      aria-invalid={!!errors.email}
                      readOnly={isStepTwoUnlocked}
                      disabled={isBusy || isStepTwoUnlocked}
                    />
                  </div>
                  {isStepTwoUnlocked ? (
                    <span className="register-verified-actions">
                      <span
                        className="register-verified-badge"
                        role="status"
                        aria-label="Email verified"
                      >
                        <CheckCircle2 size={15} aria-hidden="true" />
                        <span>Verified</span>
                      </span>
                      <button
                        type="button"
                        onClick={handleChangeVerifiedEmail}
                        className="register-change-email-btn"
                        disabled={isBusy}
                      >
                        Change
                      </button>
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={handleInitiateOtp}
                      className="register-verify-btn"
                      disabled={isBusy || showOtpBoxes || resendCooldown > 0}
                    >
                      {isSendingOtp && !showOtpBoxes
                        ? 'Sending...'
                        : showOtpBoxes
                          ? 'Sent'
                          : 'Verify Email'}
                    </button>
                  )}
                </div>
                {errors.email && (
                  <p id="register-email-error" className="register-field-error" role="alert">
                    {errors.email}
                  </p>
                )}

                {/* Inline 6-digit OTP inputs directly below Email */}
                {showOtpBoxes && !isStepTwoUnlocked && (
                  <div className="register-otp-inline" aria-label="Email verification code">
                    <div className="register-otp-header">
                      <span className="register-otp-label">
                        {otpExpiresIn > 0
                          ? `Enter 6-digit code (${formatCountdownMmSs(otpExpiresIn)})`
                          : 'Code expired — please resend'}
                      </span>
                      <button
                        type="button"
                        onClick={handleResendOtp}
                        className="register-otp-resend-btn"
                        disabled={isBusy || resendCooldown > 0}
                      >
                        {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend Code'}
                      </button>
                    </div>
                    <div className="register-otp-controls">
                      <OtpDigitBoxes
                        digits={otpDigits}
                        onChange={(next) => {
                          setOtpDigits(next)
                          if (otpError) setOtpError(null)
                        }}
                        disabled={isBusy}
                        hasError={!!otpError}
                        containerClassName="register-otp-boxes"
                        inputClassName="register-otp-digit"
                        autoFocusFirst={true}
                      />
                      <button
                        type="button"
                        onClick={handleVerifyOtp}
                        className="register-otp-confirm-btn"
                        disabled={isBusy || otpDigits.join('').length !== 6}
                      >
                        {isVerifyingOtp ? 'Verifying...' : 'Verify OTP'}
                      </button>
                    </div>
                    {otpError && (
                      <p className="register-field-error" role="alert">
                        {otpError}
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* Step 2 Fields: Revealed inside the same card ONLY after Email OTP succeeds */}
              {isStepTwoUnlocked && (
                <>
                  {/* 3. Phone Number Input */}
                  <div className="register-input-group">
                    <div className={`register-input-wrapper ${errors.phone ? 'has-error' : ''}`}>
                      <Phone className="register-input-icon" size={17} aria-hidden="true" />
                      <input
                        type="tel"
                        id="register-phone"
                        name="phone"
                        value={phone}
                        onChange={(e) => {
                          setPhone(e.target.value)
                          if (errors.phone) setErrors((prev) => ({ ...prev, phone: undefined }))
                        }}
                        placeholder="Phone number"
                        className="register-input"
                        autoComplete="tel"
                        aria-describedby={errors.phone ? 'register-phone-error' : undefined}
                        aria-invalid={!!errors.phone}
                        disabled={isBusy}
                      />
                    </div>
                    {errors.phone && (
                      <p id="register-phone-error" className="register-field-error" role="alert">
                        {errors.phone}
                      </p>
                    )}
                  </div>

                  {/* 4. Gender Selection (Horizontal Pill Radios) */}
                  <div className="register-gender-group">
                    <span className="register-gender-label">Gender</span>
                    <div
                      className="register-gender-options"
                      role="radiogroup"
                      aria-label="Gender"
                    >
                      {/* Female */}
                      <label
                        className={`register-gender-pill ${gender === 'female' ? 'is-selected' : ''}`}
                      >
                        <input
                          type="radio"
                          name="gender"
                          value="female"
                          checked={gender === 'female'}
                          onChange={() => setGender('female')}
                          className="register-gender-native-radio"
                          disabled={isBusy}
                        />
                        <span className="register-gender-radio" aria-hidden="true">
                          {gender === 'female' && <span className="register-gender-radio-dot" />}
                        </span>
                        <span className="register-gender-text">Female</span>
                      </label>

                      {/* Male */}
                      <label
                        className={`register-gender-pill ${gender === 'male' ? 'is-selected' : ''}`}
                      >
                        <input
                          type="radio"
                          name="gender"
                          value="male"
                          checked={gender === 'male'}
                          onChange={() => setGender('male')}
                          className="register-gender-native-radio"
                          disabled={isBusy}
                        />
                        <span className="register-gender-radio" aria-hidden="true">
                          {gender === 'male' && <span className="register-gender-radio-dot" />}
                        </span>
                        <span className="register-gender-text">Male</span>
                      </label>

                      {/* Prefer not to say */}
                      <label
                        className={`register-gender-pill ${gender === 'prefer_not_to_say' ? 'is-selected' : ''}`}
                      >
                        <input
                          type="radio"
                          name="gender"
                          value="prefer_not_to_say"
                          checked={gender === 'prefer_not_to_say'}
                          onChange={() => setGender('prefer_not_to_say')}
                          className="register-gender-native-radio"
                          disabled={isBusy}
                        />
                        <span className="register-gender-radio" aria-hidden="true">
                          {gender === 'prefer_not_to_say' && (
                            <span className="register-gender-radio-dot" />
                          )}
                        </span>
                        <span className="register-gender-text">Prefer not to say</span>
                      </label>
                    </div>
                    {errors.gender && (
                      <p className="register-field-error" role="alert">
                        {errors.gender}
                      </p>
                    )}
                  </div>

                  {/* 5. Password Input */}
                  <div className="register-input-group">
                    <div className={`register-input-wrapper ${errors.password ? 'has-error' : ''}`}>
                      <Lock className="register-input-icon" size={17} aria-hidden="true" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        id="register-password"
                        name="password"
                        value={password}
                        onChange={(e) => {
                          setPassword(e.target.value)
                          if (errors.password) setErrors((prev) => ({ ...prev, password: undefined }))
                        }}
                        placeholder="Password (min 8 chars, letter & number)"
                        className="register-input register-input-password"
                        autoComplete="new-password"
                        aria-describedby={errors.password ? 'register-password-error' : undefined}
                        aria-invalid={!!errors.password}
                        disabled={isBusy}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="register-password-toggle"
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        disabled={isBusy}
                      >
                        {showPassword ? (
                          <EyeOff size={17} aria-hidden="true" />
                        ) : (
                          <Eye size={17} aria-hidden="true" />
                        )}
                      </button>
                    </div>
                    {errors.password && (
                      <p id="register-password-error" className="register-field-error" role="alert">
                        {errors.password}
                      </p>
                    )}
                  </div>

                  {/* 6. Confirm Password Input */}
                  <div className="register-input-group">
                    <div
                      className={`register-input-wrapper ${errors.confirmPassword ? 'has-error' : ''}`}
                    >
                      <Lock className="register-input-icon" size={17} aria-hidden="true" />
                      <input
                        type={showConfirmPassword ? 'text' : 'password'}
                        id="register-confirm-password"
                        name="confirmPassword"
                        value={confirmPassword}
                        onChange={(e) => {
                          setConfirmPassword(e.target.value)
                          if (errors.confirmPassword) {
                            setErrors((prev) => ({ ...prev, confirmPassword: undefined }))
                          }
                        }}
                        placeholder="Confirm password"
                        className="register-input register-input-password"
                        autoComplete="new-password"
                        aria-describedby={
                          errors.confirmPassword ? 'register-confirm-error' : undefined
                        }
                        aria-invalid={!!errors.confirmPassword}
                        disabled={isBusy}
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                        className="register-password-toggle"
                        aria-label={
                          showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'
                        }
                        disabled={isBusy}
                      >
                        {showConfirmPassword ? (
                          <EyeOff size={17} aria-hidden="true" />
                        ) : (
                          <Eye size={17} aria-hidden="true" />
                        )}
                      </button>
                    </div>
                    {errors.confirmPassword && (
                      <p id="register-confirm-error" className="register-field-error" role="alert">
                        {errors.confirmPassword}
                      </p>
                    )}
                  </div>

                  {/* Submit Button: Sign Up -> */}
                  <button
                    type="submit"
                    className="register-btn-primary"
                    disabled={isBusy}
                  >
                    <span>
                      {isSubmitting ? 'Creating Account...' : 'Sign Up'}
                    </span>
                    <ArrowRight size={18} strokeWidth={2.2} aria-hidden="true" />
                  </button>
                </>
              )}
            </form>

            {/* Divider */}
            <div className="register-divider" aria-hidden="true">
              <span className="register-divider-line" />
              <span className="register-divider-text">or continue with</span>
              <span className="register-divider-line" />
            </div>

            {/* Continue with Google */}
            <button
              type="button"
              onClick={handleGoogleClick}
              className="register-btn-google"
            >
              <svg
                className="register-google-icon"
                width="18"
                height="18"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                />
              </svg>
              <span>Continue with Google</span>
            </button>

            {/* Bottom Log In Navigation Link */}
            <div className="register-bottom-text">
              <span>Already have an account? </span>
              <Link to="/login" className="register-login-link">
                Log In
              </Link>
            </div>
          </div>
        </section>
      </div>
    </div>
  )
}

export default Register
