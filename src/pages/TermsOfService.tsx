import React from 'react';
import { ArrowLeft } from 'lucide-react';

interface TermsOfServiceProps {
  onBack?: () => void;
}

export default function TermsOfService({ onBack }: TermsOfServiceProps) {
  const handleBack = () => {
    if (onBack) {
      onBack();
      return;
    }
    if (typeof window !== 'undefined') {
      window.history.pushState({}, '', '/');
      window.dispatchEvent(new PopStateEvent('popstate'));
    }
  };

  return (
    <div className="min-h-screen bg-[#040812] text-white p-6 pb-24">
      <div className="max-w-2xl mx-auto space-y-6">
        <button
          type="button"
          onClick={handleBack}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-400 hover:text-amber-300 transition cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to KING App</span>
        </button>

        <div className="space-y-1">
          <h1 className="text-3xl font-black text-[#FFD700]">Terms of Service - KING App</h1>
          <p className="text-sm text-slate-400">Effective Date: December 2, 2026</p>
        </div>

        <section className="space-y-2">
          <h2 className="text-xl font-bold">1. Acceptance of Terms</h2>
          <p className="text-sm text-slate-300">
            By accessing or using KING App, you agree to comply with these Terms of Service and applicable laws. If you do not agree, please discontinue use of the application.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-xl font-bold">2. User Accounts</h2>
          <p className="text-sm text-slate-300">
            KING App provides authentication via Google, Facebook, and Email/Password. You are responsible for safeguarding access to your login credentials and for activity performed under your account.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-xl font-bold">3. User Content &amp; Acceptable Use</h2>
          <p className="text-sm text-slate-300">
            You are responsible for videos, photos, Status posts, comments, and profile information you upload or publish in KING App. You must not upload unlawful, infringing, fraudulent, or abusive material or attempt to bypass security, rate limits, or reward verification checks.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-xl font-bold">4. KING PLAY &amp; Rewards</h2>
          <p className="text-sm text-slate-300">
            Mini-games, leaderboards, KING Coins, and promotional vouchers are subject to server-side verification, daily caps, and expiration terms shown in the app. KING Coins and vouchers have no cash value outside eligible KING SHOP discounts.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-xl font-bold">5. KING SHOP Orders</h2>
          <p className="text-sm text-slate-300">
            Product listings, prices, specifications, and stock availability in KING SHOP are subject to merchant verification and confirmation via WhatsApp checkout. Any installment (Qist) previews marked Coming Soon are informational only and do not constitute an active financing offer.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-xl font-bold">6. Third-Party Services</h2>
          <p className="text-sm text-slate-300">
            Features connecting to Google, Firebase, Meta (Facebook/Instagram), Cloudinary, or WhatsApp remain subject to the respective terms and policies of those third-party providers.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-xl font-bold">7. Contact</h2>
          <p className="text-sm text-slate-300">
            For support or questions regarding these Terms of Service, contact{' '}
            <a href="mailto:waqaahmad1230@gmail.com" className="text-cyan-400 underline">
              waqaahmad1230@gmail.com
            </a>
            .
          </p>
        </section>
      </div>
    </div>
  );
}
