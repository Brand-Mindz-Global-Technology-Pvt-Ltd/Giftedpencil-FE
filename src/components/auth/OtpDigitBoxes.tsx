import React, { useEffect, useRef } from 'react'

interface OtpDigitBoxesProps {
  digits: string[]
  onChange: (nextDigits: string[]) => void
  disabled?: boolean
  hasError?: boolean
  containerClassName: string
  inputClassName: string
  autoFocusFirst?: boolean
}

const OtpDigitBoxes: React.FC<OtpDigitBoxesProps> = ({
  digits,
  onChange,
  disabled = false,
  hasError = false,
  containerClassName,
  inputClassName,
  autoFocusFirst = false,
}) => {
  const inputRefs = useRef<Array<HTMLInputElement | null>>([])

  useEffect(() => {
    if (autoFocusFirst) {
      const timer = setTimeout(() => {
        inputRefs.current[0]?.focus()
      }, 0)
      return () => clearTimeout(timer)
    }
  }, [autoFocusFirst])

  const handleDigitChange = (index: number, rawValue: string) => {
    const clean = rawValue.replace(/\D/g, '')
    if (!clean) {
      const next = [...digits]
      next[index] = ''
      onChange(next)
      return
    }

    // Handle multi-digit mobile autofill or quick typing
    if (clean.length > 1) {
      const next = [...digits]
      for (let offset = 0; offset < clean.length && index + offset < 6; offset++) {
        next[index + offset] = clean[offset]
      }
      onChange(next)
      const nextFocus = Math.min(index + clean.length, 5)
      inputRefs.current[nextFocus]?.focus()
      return
    }

    const next = [...digits]
    next[index] = clean
    onChange(next)

    if (index < 5) {
      inputRefs.current[index + 1]?.focus()
    }
  }

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      if (digits[index]) {
        const next = [...digits]
        next[index] = ''
        onChange(next)
      } else if (index > 0) {
        const next = [...digits]
        next[index - 1] = ''
        onChange(next)
        inputRefs.current[index - 1]?.focus()
      }
    } else if (e.key === 'ArrowLeft' && index > 0) {
      inputRefs.current[index - 1]?.focus()
    } else if (e.key === 'ArrowRight' && index < 5) {
      inputRefs.current[index + 1]?.focus()
    }
  }

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pastedDigits = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6)
    if (!pastedDigits) return
    e.preventDefault()

    const next = ['', '', '', '', '', '']
    for (let i = 0; i < pastedDigits.length; i++) {
      next[i] = pastedDigits[i]
    }
    onChange(next)

    const focusIdx = Math.min(pastedDigits.length, 5)
    inputRefs.current[focusIdx]?.focus()
  }

  return (
    <div className={containerClassName}>
      {digits.map((digit, idx) => (
        <input
          key={idx}
          ref={(el) => {
            inputRefs.current[idx] = el
          }}
          type="text"
          inputMode="numeric"
          autoComplete={idx === 0 ? 'one-time-code' : 'off'}
          maxLength={1}
          value={digit}
          onChange={(e) => handleDigitChange(idx, e.target.value)}
          onKeyDown={(e) => handleKeyDown(idx, e)}
          onPaste={handlePaste}
          className={`${inputClassName}${hasError ? ' has-error' : ''}`}
          aria-label={`Verification digit ${idx + 1} of 6`}
          disabled={disabled}
        />
      ))}
    </div>
  )
}

export default OtpDigitBoxes
