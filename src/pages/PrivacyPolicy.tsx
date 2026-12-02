import React from 'react';
import { ArrowLeft } from 'lucide-react';

interface PrivacyPolicyProps {
  onBack?: () => void;
}

export default function PrivacyPolicy({ onBack }: PrivacyPolicyProps) {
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
          <h1 className="text-3xl font-black text-[#FFD700]">Privacy Policy - KING App</h1>
          <p className="text-sm text-slate-400">Effective Date: December 2, 2026</p>
        </div>

        <section className="space-y-2">
          <h2 className="text-xl font-bold">1. Information We Collect</h2>
          <div className="text-sm text-slate-300 space-y-2">
            <p>
              When you use KING App, we process only the information needed to run the features you use:
            </p>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>
                <strong>Authentication &amp; Profile Data:</strong> When you sign in with Google, Facebook, or Email/Password through Firebase Authentication, we store your user ID, email address, display name, profile photo URL, username/handle, and sign-in provider in Cloud Firestore.
              </li>
              <li>
                <strong>Social &amp; Media Content:</strong> Photos, videos, Status posts, comments, likes, follows, friend connections, notifications, and optional social profile links you choose to publish or save.
              </li>
              <li>
                <strong>Optional Meta Business Integration:</strong> If you explicitly connect a Facebook Page or Instagram Professional account, page/account identifiers and authorization tokens required to publish your selected posts are stored for that integration.
              </li>
              <li>
                <strong>KING PLAY &amp; KING SHOP Activity:</strong> Game progress, leaderboard scores, KING Coin wallet balances, redeemed vouchers, and catalog voucher reservation details when you initiate a WhatsApp order checkout.
              </li>
            </ul>
          </div>
        </section>

        <section className="space-y-2">
          <h2 className="text-xl font-bold">2. How We Use Your Information</h2>
          <div className="text-sm text-slate-300 space-y-2">
            <p>We use this information strictly to operate KING App features:</p>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>Authenticate your account and keep your session signed in across reloads.</li>
              <li>Display your creator channel, videos, posts, and social interactions.</li>
              <li>Run KING PLAY games, leaderboards, and KING SHOP rewards, vouchers, and catalog checkout.</li>
              <li>Publish content to your connected Facebook or Instagram accounts only when triggered by you.</li>
            </ul>
          </div>
        </section>

        <section className="space-y-2">
          <h2 className="text-xl font-bold">3. Third-Party Services &amp; Data Sharing</h2>
          <p className="text-sm text-slate-300">
            KING App uses Google Firebase (Authentication and Cloud Firestore), Cloudinary (media upload and delivery), and optional Meta Graph APIs or WhatsApp links when you initiate those actions. We do not sell or rent your personal data to third parties.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-xl font-bold">4. Data Retention &amp; Deletion</h2>
          <p className="text-sm text-slate-300">
            You can sign out at any time or disconnect optional Meta/social integrations from your profile settings. Automated in-app account deletion is not currently implemented; you may request deletion of your account and associated data at any time by emailing{' '}
            <a href="mailto:waqaahmad1230@gmail.com" className="text-cyan-400 underline">
              waqaahmad1230@gmail.com
            </a>
            .
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-xl font-bold">5. Contact</h2>
          <p className="text-sm text-slate-300">
            For privacy questions or data requests, contact the KING App developer at{' '}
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
