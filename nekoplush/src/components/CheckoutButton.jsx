import React, { useEffect, useRef, useState } from 'react';

export default function CheckoutButton() {
  const audioRef = useRef(null);
  const [attempted, setAttempted] = useState(false);
  const [soundError, setSoundError] = useState(false);

  useEffect(() => {
    const audio = audioRef.current;
    return () => audio.pause();
  }, []);

  function pay() {
    setAttempted(true);
    setSoundError(false);
    const audio = audioRef.current;
    audio.currentTime = 0;
    audio.play().catch(() => setSoundError(true));
  }

  return <div className="checkout">
    <button onClick={pay}>Оплатить</button>
    {attempted && <p className="error" role="alert">Недостаточно средств, нищета!</p>}
    {soundError && <p className="muted small">Не удалось воспроизвести звук.</p>}
    <audio ref={audioRef} src="/audio/insufficient-funds.mp3" preload="none" />
  </div>;
}
