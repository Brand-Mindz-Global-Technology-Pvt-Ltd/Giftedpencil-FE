import React, { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { MapPin, Check } from 'lucide-react'
import type { DeliveryAddress } from '../../types/address'

interface PaymentBillingAddressProps {
  selectedAddress?: DeliveryAddress | null
}

const PaymentBillingAddress: React.FC<PaymentBillingAddressProps> = ({ selectedAddress }) => {
  const location = useLocation()
  const navigate = useNavigate()
  const [sameAsShipping, setSameAsShipping] = useState(true)

  // 1. Prefer resolved address passed from Payment.tsx when provided
  // 2. Otherwise check router navigation state and sessionStorage
  const stateAddr = (location.state as { selectedAddress?: DeliveryAddress } | null)?.selectedAddress

  const address = (() => {
    if (selectedAddress !== undefined) {
      if (selectedAddress?.name && selectedAddress?.addressLine) {
        return {
          name: selectedAddress.name,
          addressLine: selectedAddress.addressLine,
        }
      }
      return {
        name: 'No delivery address selected',
        addressLine: 'Please select or add a delivery address before proceeding to payment.',
        missing: true,
      }
    }

    if (stateAddr?.name && stateAddr?.addressLine) {
      return {
        name: stateAddr.name,
        addressLine: stateAddr.addressLine,
      }
    }
    try {
      const saved = sessionStorage.getItem('tgp_selected_address')
      if (saved) {
        const parsed = JSON.parse(saved) as DeliveryAddress
        if (parsed?.name && parsed?.addressLine) {
          return {
            name: parsed.name,
            addressLine: parsed.addressLine,
          }
        }
      }
    } catch {
      // ignore
    }
    return {
      name: 'No delivery address selected',
      addressLine: 'Please select or add a delivery address before proceeding to payment.',
      missing: true,
    }
  })() as { name: string; addressLine: string; missing?: boolean }

  const handleChangeAddress = () => {
    navigate('/address')
  }

  return (
    <div className="payment-billing-block">
      <h3 className="payment-billing-title">Billing Address</h3>

      {/* Checkbox */}
      <label className="payment-checkbox-label">
        <input
          type="checkbox"
          checked={sameAsShipping}
          onChange={(e) => setSameAsShipping(e.target.checked)}
          className="payment-checkbox-input"
        />
        <span className="payment-custom-checkbox" aria-hidden="true">
          {sameAsShipping && <Check size={13} strokeWidth={3} />}
        </span>
        <span className="payment-checkbox-text">Same as shipping address</span>
      </label>

      {/* Address Card Box */}
      <div className="payment-address-card">
        <div className="payment-address-left">
          <div className="payment-address-pin-icon" aria-hidden="true">
            <MapPin size={18} strokeWidth={1.8} />
          </div>
          <div className="payment-address-content">
            <p className="payment-address-name">{address.name}</p>
            <p className="payment-address-text">{address.addressLine}</p>
          </div>
        </div>

        <button
          type="button"
          className="payment-address-change-btn"
          onClick={handleChangeAddress}
          aria-label={address.missing ? 'Select address' : 'Change address'}
        >
          {address.missing ? 'Select' : 'Change'}
        </button>
      </div>
    </div>
  )
}

export default PaymentBillingAddress
