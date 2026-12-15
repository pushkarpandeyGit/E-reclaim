import { useState } from 'react';
import { BrandMark, CloseIcon } from './Icons';

const LEGAL_COPY = {
  privacy: {
    title: 'Privacy Policy',
    body: 'E-Reclaim stores only campus participant names, institutional emails, pickup block coordinates, uploaded hardware photos, verification signatures, and tamper-evident custody audit trails required to validate electronics recovery.',
  },
  terms: {
    title: 'Terms of Service',
    body: 'Students submitting items confirm ownership and agree not to hand over leaking or physically punctured lithium cells. Volunteers verify collection on-site via both the scannable QR token and 6-digit student OTP.',
  },
  cpcb: {
    title: 'CPCB Compliance Standard',
    body: 'Facilities listed in the E-Reclaim corridor are checked against Tamil Nadu Pollution Control Board and CPCB registration statuses, category permissions, and a strict 25 km collection radius.',
  },
};

export default function Footer({ onSelectPage }) {
  const [modalKey, setModalKey] = useState(null);
  const modal = modalKey ? LEGAL_COPY[modalKey] : null;

  return (
    <footer className="border-t border-[#1D3528] bg-[#0A1611] text-[#B7C7BD]">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-8 border-b border-[#1B3327] pb-10 md:grid-cols-12">
          <div className="md:col-span-5">
            <div className="flex items-center gap-2.5 text-[#F4F2EC]">
              <BrandMark className="h-5 w-5 text-[#63A375]" />
              <span className="text-base font-semibold tracking-tight">E-Reclaim</span>
            </div>
            <p className="mt-3 max-w-sm text-xs leading-relaxed text-[#8CA395]">
              Traceable campus electronics recovery platform pairing automated condition triage with verified CPCB collection and custody audits.
            </p>
          </div>

          <div className="md:col-span-3">
            <p className="font-mono text-[10px] uppercase tracking-widest text-[#F4F2EC]">
              Portals
            </p>
            <ul className="mt-3 space-y-2 text-xs">
              <li>
                <button
                  type="button"
                  onClick={() => onSelectPage('overview')}
                  className="hover:text-[#F4F2EC]"
                >
                  Overview
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onSelectPage('student')}
                  className="hover:text-[#F4F2EC]"
                >
                  Student Portal
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onSelectPage('volunteer')}
                  className="hover:text-[#F4F2EC]"
                >
                  Volunteer Console
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onSelectPage('recycler')}
                  className="hover:text-[#F4F2EC]"
                >
                  Recycler &amp; Audit
                </button>
              </li>
            </ul>
          </div>

          <div className="md:col-span-4">
            <p className="font-mono text-[10px] uppercase tracking-widest text-[#F4F2EC]">
              Governance &amp; Policies
            </p>
            <ul className="mt-3 space-y-2 text-xs">
              <li>
                <button
                  type="button"
                  onClick={() => setModalKey('privacy')}
                  className="hover:text-[#F4F2EC]"
                >
                  Privacy Policy
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setModalKey('terms')}
                  className="hover:text-[#F4F2EC]"
                >
                  Terms of Service
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setModalKey('cpcb')}
                  className="hover:text-[#F4F2EC]"
                >
                  CPCB Compliance Standard
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-4 font-mono text-[11px] text-[#789082]">
          <span>E-Reclaim Campus Custody Network</span>
          <span>Authorized CPCB Routing · Tamper-Evident Audit</span>
        </div>
      </div>

      {modal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0A1611]/80 p-4"
        >
          <div className="w-full max-w-lg rounded-md border border-[#244132] bg-[#0F2018] p-6 text-[#F4F2EC]">
            <div className="flex items-center justify-between border-b border-[#1D3528] pb-3">
              <h3 className="text-base font-semibold">{modal.title}</h3>
              <button
                type="button"
                onClick={() => setModalKey(null)}
                className="rounded-sm border border-[#244132] p-1 text-[#9BB0A3] hover:text-[#F4F2EC]"
                aria-label="Close modal"
              >
                <CloseIcon className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-4 text-sm leading-relaxed text-[#C2D0C7]">{modal.body}</p>
          </div>
        </div>
      )}
    </footer>
  );
}
