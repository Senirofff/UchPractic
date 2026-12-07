import React, { useEffect, useState } from 'react';

export function usePaymentNotice() {
  const [notice, setNotice] = useState(null);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 3000);
    return () => clearTimeout(timer);
  }, [notice]);
  return [notice, setNotice];
}

export default function PaymentNotice({ notice }) {
  if (!notice) return null;
  return <div className={`payment-notice payment-notice--${notice.kind}`} role={notice.kind === 'error' ? 'alert' : 'status'}>{notice.message}</div>;
}
