import React, { useEffect, useRef, useState } from 'react';

let gsiScriptPromise = null;
function loadGoogleGsiScript() {
  if (typeof window === 'undefined') return Promise.resolve();
  if (window.google?.accounts?.id) return Promise.resolve();
  if (!gsiScriptPromise) {
    gsiScriptPromise = new Promise((resolve) => {
      const s = document.createElement('script');
      s.src = 'https://accounts.google.com/gsi/client';
      s.async = true;
      s.defer = true;
      s.onload = () => resolve();
      s.onerror = () => resolve();
      document.head.appendChild(s);
    });
  }
  return gsiScriptPromise;
}

export default function GoogleSignInButton({ clientId, label = 'Continue with Google', onCredential, onError }) {
  const btnRef = useRef(null);
  const [gsiReady, setGsiReady] = useState(false);

  useEffect(() => {
    if (!clientId) return;
    let active = true;
    loadGoogleGsiScript().then(() => {
      if (!active || !btnRef.current || !window.google?.accounts?.id) return;
      window.google.accounts.id.initialize({
        client_id: clientId,
        callback: (resp) => {
          if (resp?.credential) onCredential?.(resp.credential);
          else onError?.('Google login cancelled or returned empty token.');
        }
      });
      btnRef.current.innerHTML = '';
      window.google.accounts.id.renderButton(btnRef.current, {
        theme: 'outline',
        size: 'large',
        shape: 'pill',
        width: 320,
        text: 'continue_with'
      });
      setGsiReady(true);
    });
    return () => { active = false; };
  }, [clientId]);

  if (!clientId) {
    return (
      <button
        type="button"
        disabled
        title="Configure GOOGLE_WEB_CLIENT_ID in backend to activate Google Sign-In"
        className="w-full min-h-[48px] px-4 rounded-xl border-2 border-slate-200 bg-slate-50 text-slate-500 font-bold text-sm flex items-center justify-center gap-2 cursor-not-allowed"
      >
        <span className="font-black text-base text-slate-400">G</span>
        <span>{label} (Setup Pending)</span>
      </button>
    );
  }

  return (
    <div className="space-y-1">
      <div ref={btnRef} className="flex justify-center min-h-[44px]" />
      {!gsiReady && (
        <div className="text-center text-xs text-slate-500 font-semibold">Loading Google Sign-In...</div>
      )}
    </div>
  );
}
