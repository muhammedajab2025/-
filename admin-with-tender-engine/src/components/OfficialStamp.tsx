import type { CountryProfile } from '../data/countries';
import type { CompanyIdentity } from '../types/erp';

interface OfficialStampProps {
  identity: CompanyIdentity;
  country: CountryProfile;
  size?: number;
  className?: string;
}

const ACCENT_HEX = {
  pine: '#12372A',
  terracotta: '#B84A27',
  ink: '#18201C',
} as const;

export function OfficialStamp({
  identity,
  country,
  size = 132,
  className = '',
}: OfficialStampProps) {
  const color = ACCENT_HEX[identity.letterheadAccent] ?? '#12372A';
  const shortAr = identity.companyName.slice(0, 32);
  const shortEn = identity.companyNameEn.slice(0, 30).toUpperCase();

  if (identity.stampShape === 'rectangle') {
    return (
      <svg
        width={size * 1.38}
        height={size * 0.78}
        viewBox="0 0 220 124"
        fill="none"
        aria-label={`ختم ${identity.companyName}`}
        className={`select-none ${className}`}
        style={{ transform: 'rotate(-4deg)' }}
      >
        <rect x="4" y="4" width="212" height="116" rx="10" stroke={color} strokeWidth="3" />
        <rect x="10" y="10" width="200" height="104" rx="6" stroke={color} strokeWidth="1.2" strokeDasharray="3 2" />
        <text x="110" y="34" textAnchor="middle" fill={color} fontSize="13" fontWeight="700">
          {shortAr}
        </text>
        <text x="110" y="54" textAnchor="middle" fill={color} fontSize="9.5" fontWeight="700" letterSpacing="1">
          {shortEn}
        </text>
        <line x1="24" y1="64" x2="196" y2="64" stroke={color} strokeWidth="1" />
        <text x="110" y="82" textAnchor="middle" fill={color} fontSize="10.5" fontWeight="700">
          سجل: {identity.commercialReg} · {country.name}
        </text>
        <text x="110" y="100" textAnchor="middle" fill={color} fontSize="9.5" fontWeight="600">
          الرقم الضريبي: {identity.taxNumber}
        </text>
      </svg>
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 180 180"
      fill="none"
      aria-label={`ختم ${identity.companyName}`}
      className={`select-none ${className}`}
      style={{ transform: 'rotate(-6deg)' }}
    >
      <circle cx="90" cy="90" r="84" stroke={color} strokeWidth="3" />
      <circle cx="90" cy="90" r="76" stroke={color} strokeWidth="1.2" />
      <circle cx="90" cy="90" r="52" stroke={color} strokeWidth="1.2" strokeDasharray="3 2" />

      <text x="90" y="36" textAnchor="middle" fill={color} fontSize="10.5" fontWeight="700">
        {shortAr.slice(0, 24)}
      </text>
      <text x="90" y="154" textAnchor="middle" fill={color} fontSize="8.5" fontWeight="700" letterSpacing="0.8">
        {country.name}
      </text>

      <text x="90" y="79" textAnchor="middle" fill={color} fontSize="11" fontWeight="800">
        ختم رسمي معتمد
      </text>
      <text x="90" y="96" textAnchor="middle" fill={color} fontSize="9.5" fontWeight="700" fontFamily="monospace">
        CR: {identity.commercialReg}
      </text>
      <text x="90" y="112" textAnchor="middle" fill={color} fontSize="8.5" fontWeight="600" fontFamily="monospace">
        VAT: {identity.taxNumber.slice(0, 18)}
      </text>
    </svg>
  );
}
