import React from 'react';
import type { CompanyProfile, WageSlip } from '../types';
import { formatPlain, formatRate } from '../api';

interface WageSlipCardProps {
  slip: WageSlip;
  company: Pick<CompanyProfile, 'name' | 'address' | 'logoUrl' | 'footerNote'>;
  siteName: string;
  siteAddress: string;
  monthLabel: string;
  compact?: boolean;
  roundToInteger?: boolean;
}

function showVal(val: number, showZero = false, roundToInteger = true): string {
  const n = Number(val || 0);
  const effective = roundToInteger ? Math.round(n) : n;
  if (effective === 0 && !showZero) return '';
  return formatPlain(effective, roundToInteger);
}

function showRate(val: number, showZero = false): string {
  const n = Number(val || 0);
  const rounded = Math.round((n + Number.EPSILON) * 100) / 100;
  if (rounded === 0 && !showZero) return '';
  return formatRate(rounded);
}

export const WageSlipCard: React.FC<WageSlipCardProps> = ({
  slip,
  company,
  siteName,
  siteAddress,
  monthLabel,
  compact = false,
  roundToInteger = true,
}) => {
  const companyName = company.name || 'COMPANY NAME';
  const companyAddress = company.address || 'Registered Office Address';
  const footerNote =
    company.footerNote ||
    'This is a computer generated slip and does not require stamp & Signature';

  const cellPad = compact ? 'px-2 py-1 text-[11px]' : 'px-2.5 py-1.5 text-[12px]';
  const headPad = compact ? 'px-2 py-1 text-[11px]' : 'px-2.5 py-1.5 text-[12px]';

  return (
    <div
      className={`wage-slip-sheet bg-white text-slate-950 border-[1.5px] border-slate-900 shadow-sm mx-auto w-full max-w-[780px] ${
        compact ? 'text-[11px]' : 'text-[12px]'
      }`}
    >
      {/* Top Header: Logo (Left) & Centered WAGE SLIP title */}
      <div className="grid grid-cols-3 items-center px-3.5 pt-3 pb-2 border-b border-slate-900 min-h-[68px] bg-white">
        <div className="flex items-center justify-start">
          {company.logoUrl ? (
            <img
              src={company.logoUrl}
              alt={companyName}
              className="max-h-12 max-w-[190px] object-contain"
            />
          ) : (
            <div className="flex items-center gap-2">
              <div className="h-9 w-9 rounded bg-slate-900 text-white font-bold flex items-center justify-center text-sm tracking-tight">
                {companyName.slice(0, 2).toUpperCase()}
              </div>
              <div>
                <div className="font-bold text-base tracking-wide uppercase leading-none text-slate-900">
                  {companyName}
                </div>
                <div className="text-[10px] tracking-[0.2em] uppercase text-slate-500 mt-0.5">
                  Manpower Services
                </div>
              </div>
            </div>
          )}
        </div>
        <div className="text-center font-bold tracking-wider uppercase text-sm text-slate-900">
          WAGE SLIP
        </div>
        <div />
      </div>

      {/* Main Structured Table */}
      <table className="w-full border-collapse table-fixed">
        <colgroup>
          <col className="w-[20%]" />
          <col className="w-[14%]" />
          <col className="w-[16%]" />
          <col className="w-[22%]" />
          <col className="w-[28%]" />
        </colgroup>
        <tbody>
          {/* Contractor & Site Info */}
          <tr className="border-b border-slate-900">
            <td className={`${cellPad} font-semibold border-r border-slate-900 align-top`}>
              Name of Contractor
            </td>
            <td
              colSpan={2}
              className={`${cellPad} font-bold uppercase border-r border-slate-900 align-top`}
            >
              {companyName}
            </td>
            <td className={`${cellPad} font-semibold border-r border-slate-900 align-top`}>
              Site Name
            </td>
            <td className={`${cellPad} font-bold uppercase align-top`}>
              {siteName || '—'}
            </td>
          </tr>

          <tr className="border-b border-slate-900">
            <td className={`${cellPad} font-semibold border-r border-slate-900 align-top`}>
              Address
            </td>
            <td
              colSpan={2}
              className={`${cellPad} uppercase border-r border-slate-900 align-top leading-snug`}
            >
              {companyAddress}
            </td>
            <td className={`${cellPad} font-semibold border-r border-slate-900 align-top`}>
              Site Address
            </td>
            <td className={`${cellPad} uppercase align-top leading-snug`}>
              {siteAddress || '—'}
            </td>
          </tr>

          {/* Month Row */}
          <tr className="border-b border-slate-900 bg-white">
            <td colSpan={5} className={`${cellPad} font-bold uppercase`}>
              Month :- {monthLabel}
            </td>
          </tr>

          {/* Employee Identification */}
          <tr className="border-b border-slate-900">
            <td className={`${cellPad} font-semibold border-r border-slate-900`}>
              Emp. Code.
            </td>
            <td colSpan={2} className={`${cellPad} font-bold border-r border-slate-900 tabular-nums`}>
              {slip.empCode || '—'}
            </td>
            <td className={`${cellPad} font-semibold border-r border-slate-900`}>
              Date of Joining
            </td>
            <td className={`${cellPad} font-bold tabular-nums`}>
              {slip.joinDate || '—'}
            </td>
          </tr>

          <tr className="border-b border-slate-900">
            <td className={`${cellPad} font-semibold border-r border-slate-900`}>
              Name of Employee
            </td>
            <td colSpan={2} className={`${cellPad} font-medium border-r border-slate-900`}>
              {slip.name || '—'}
            </td>
            <td className={`${cellPad} font-semibold border-r border-slate-900`}>
              Designation
            </td>
            <td className={`${cellPad} font-bold uppercase`}>
              {slip.designation || '—'}
            </td>
          </tr>

          {/* Attendance Summary Row (6-part split via nested flex/grid or exact cells) */}
          <tr className="border-b border-slate-900">
            <td colSpan={5} className="p-0">
              <div className="grid grid-cols-6 w-full">
                <div className={`${cellPad} font-semibold border-r border-slate-900`}>
                  Present Days
                </div>
                <div className={`${cellPad} font-bold border-r border-slate-900 tabular-nums`}>
                  {slip.presentDays}
                </div>
                <div className={`${cellPad} font-semibold border-r border-slate-900`}>
                  Paid Holiday
                </div>
                <div className={`${cellPad} font-bold border-r border-slate-900 tabular-nums`}>
                  {slip.paidHoliday}
                </div>
                <div className={`${cellPad} font-semibold border-r border-slate-900`}>
                  Total Days
                </div>
                <div className={`${cellPad} font-bold tabular-nums`}>
                  {slip.totalDays}
                </div>
              </div>
            </td>
          </tr>

          {/* Section Titles: WAGES EARNED | DEDUCTION */}
          <tr className="border-b border-slate-900 bg-white">
            <td
              colSpan={3}
              className={`${headPad} font-bold text-center uppercase tracking-wide border-r-[1.5px] border-slate-900`}
            >
              WAGES EARNED
            </td>
            <td
              colSpan={2}
              className={`${headPad} font-bold text-center uppercase tracking-wide`}
            >
              DEDUCTION
            </td>
          </tr>

          {/* Subheaders */}
          <tr className="border-b border-slate-900 font-semibold bg-white">
            <td className={`${cellPad} border-r border-slate-900`}>Head</td>
            <td className={`${cellPad} border-r border-slate-900`}>Rate</td>
            <td className={`${cellPad} border-r-[1.5px] border-slate-900`}>Payable AMT</td>
            <td className={`${cellPad} border-r border-slate-900`}>Head</td>
            <td className={`${cellPad}`}>Total Deduction</td>
          </tr>

          {/* Row 1: BASIC || PF */}
          <tr className="border-b border-slate-900">
            <td className={`${cellPad} font-semibold border-r border-slate-900`}>BASIC</td>
            <td className={`${cellPad} font-bold border-r border-slate-900 tabular-nums`}>
              {showRate(slip.earnings.basicRate, true)}
            </td>
            <td className={`${cellPad} border-r-[1.5px] border-slate-900 tabular-nums`}>
              {showVal(slip.earnings.basicPayable, true, roundToInteger)}
            </td>
            <td className={`${cellPad} font-semibold border-r border-slate-900`}>PF</td>
            <td className={`${cellPad} tabular-nums`}>
              {showVal(slip.deductions.pf, false, roundToInteger)}
            </td>
          </tr>

          {/* Row 2: HRA Payable || PT */}
          <tr className="border-b border-slate-900">
            <td className={`${cellPad} font-semibold border-r border-slate-900`}>
              HRA Payable
            </td>
            <td className={`${cellPad} font-bold border-r border-slate-900 tabular-nums`}>
              {showRate(slip.earnings.hraRate, true)}
            </td>
            <td className={`${cellPad} border-r-[1.5px] border-slate-900 tabular-nums`}>
              {Math.round(slip.earnings.hraPayable) === 0 && roundToInteger
                ? '0'
                : slip.earnings.hraPayable === 0
                  ? '0'
                  : showVal(slip.earnings.hraPayable, false, roundToInteger)}
            </td>
            <td className={`${cellPad} font-semibold border-r border-slate-900`}>PT</td>
            <td className={`${cellPad} tabular-nums`}>
              {showVal(slip.deductions.pt, false, roundToInteger)}
            </td>
          </tr>

          {/* Row 3: BONUS ALLOWANCE || ROOM RENT */}
          <tr className="border-b border-slate-900">
            <td className={`${cellPad} font-semibold border-r border-slate-900`}>
              BONUS ALLOWANCE
            </td>
            <td className={`${cellPad} border-r border-slate-900`}></td>
            <td className={`${cellPad} border-r-[1.5px] border-slate-900 tabular-nums`}>
              {showVal(slip.earnings.bonusPayable, false, roundToInteger)}
            </td>
            <td className={`${cellPad} font-semibold border-r border-slate-900`}>
              ROOM RENT
            </td>
            <td className={`${cellPad} tabular-nums`}>
              {showVal(slip.deductions.roomRent, false, roundToInteger)}
            </td>
          </tr>

          {/* Row 4: Performance Incentive || ADVANCE */}
          <tr className="border-b border-slate-900">
            <td className={`${cellPad} font-semibold border-r border-slate-900`}>
              Performance Incentive
            </td>
            <td className={`${cellPad} border-r border-slate-900`}></td>
            <td className={`${cellPad} border-r-[1.5px] border-slate-900 tabular-nums`}>
              {showVal(slip.earnings.performanceIncentive, false, roundToInteger)}
            </td>
            <td className={`${cellPad} font-semibold border-r border-slate-900`}>
              ADVANCE
            </td>
            <td className={`${cellPad} tabular-nums`}>
              {showVal(slip.deductions.advance, false, roundToInteger)}
            </td>
          </tr>

          {/* Row 5: Att. Allowance || ESIC */}
          <tr className="border-b border-slate-900">
            <td className={`${cellPad} font-semibold border-r border-slate-900`}>
              Att. Allowance
            </td>
            <td className={`${cellPad} border-r border-slate-900`}></td>
            <td className={`${cellPad} border-r-[1.5px] border-slate-900 tabular-nums`}>
              {showVal(slip.earnings.attAllowance, false, roundToInteger)}
            </td>
            <td className={`${cellPad} font-semibold border-r border-slate-900`}>ESIC</td>
            <td className={`${cellPad} tabular-nums`}>
              {showVal(slip.deductions.esic, false, roundToInteger)}
            </td>
          </tr>

          {/* Row 6: Other Allowance / Blank || CANTEEN */}
          <tr className="border-b border-slate-900">
            <td className={`${cellPad} font-semibold border-r border-slate-900`}>
              {slip.earnings.otherAllowance > 0 ? 'Other Allowance' : '\u00A0'}
            </td>
            <td className={`${cellPad} border-r border-slate-900`}></td>
            <td className={`${cellPad} border-r-[1.5px] border-slate-900 tabular-nums`}>
              {showVal(slip.earnings.otherAllowance, false, roundToInteger)}
            </td>
            <td className={`${cellPad} font-semibold border-r border-slate-900`}>CANTEEN</td>
            <td className={`${cellPad} tabular-nums`}>
              {showVal(slip.deductions.canteen ?? slip.deductions.shoes ?? 0, false, roundToInteger)}
            </td>
          </tr>

          {/* Row 7: Leave Allowance || Other Deduction */}
          <tr className="border-b border-slate-900">
            <td className={`${cellPad} font-semibold border-r border-slate-900`}>
              Leave Allowance
            </td>
            <td className={`${cellPad} font-bold border-r border-slate-900 tabular-nums`}>
              {showRate(slip.earnings.leaveRate, false)}
            </td>
            <td className={`${cellPad} border-r-[1.5px] border-slate-900 tabular-nums`}>
              {showVal(slip.earnings.leavePayable, false, roundToInteger)}
            </td>
            <td className={`${cellPad} font-semibold border-r border-slate-900`}>
              Other Deduction
            </td>
            <td className={`${cellPad} tabular-nums`}>
              {showVal(slip.deductions.otherDeduction, false, roundToInteger)}
            </td>
          </tr>

          {/* Row 8: Totals */}
          <tr className="border-b border-slate-900 bg-white font-bold">
            <td className={`${cellPad} border-r border-slate-900`}>Total</td>
            <td className={`${cellPad} border-r border-slate-900`}></td>
            <td className={`${cellPad} border-r-[1.5px] border-slate-900 tabular-nums`}>
              {formatPlain(slip.earnings.total, roundToInteger)}
            </td>
            <td className={`${cellPad} border-r border-slate-900`}>Total</td>
            <td className={`${cellPad} tabular-nums`}>
              {formatPlain(slip.deductions.total, roundToInteger)}
            </td>
          </tr>

          {/* Statutory IDs */}
          <tr className="border-b border-slate-900">
            <td className={`${cellPad} font-semibold border-r border-slate-900`}>
              ESIC. No.
            </td>
            <td colSpan={2} className={`${cellPad} font-bold border-r border-slate-900 tabular-nums`}>
              {slip.esicNo || '\u00A0'}
            </td>
            <td className={`${cellPad} font-semibold border-r border-slate-900`}>
              UAN No.
            </td>
            <td className={`${cellPad} font-bold tabular-nums`}>
              {slip.uanNo || '\u00A0'}
            </td>
          </tr>

          {/* Payment Mode & Net Payable */}
          <tr className="border-b border-slate-900">
            <td className={`${cellPad} font-semibold border-r border-slate-900`}>
              Mode of Payment
            </td>
            <td colSpan={2} className={`${cellPad} font-bold uppercase border-r border-slate-900`}>
              {slip.paymentMode || 'NEFT'}
            </td>
            <td className={`${cellPad} font-semibold border-r border-slate-900`}>
              Net Payable Amt.
            </td>
            <td className={`${cellPad} font-bold text-[13px] tabular-nums bg-white`}>
              {formatPlain(slip.netPayable, roundToInteger)}
            </td>
          </tr>

          {/* Bank Details */}
          <tr className="border-b border-slate-900">
            <td className={`${cellPad} font-semibold border-r border-slate-900`}>
              Bank A/c No.
            </td>
            <td colSpan={2} className={`${cellPad} border-r border-slate-900 tabular-nums`}>
              {slip.bankAccount || '\u00A0'}
            </td>
            <td className={`${cellPad} font-semibold border-r border-slate-900`}>
              IFSC CODE.
            </td>
            <td className={`${cellPad} uppercase tabular-nums`}>
              {slip.ifscCode || '\u00A0'}
            </td>
          </tr>

          {/* Signatory */}
          <tr className="border-b border-slate-900">
            <td colSpan={5} className={`${cellPad} font-bold`}>
              For, {companyName}
            </td>
          </tr>

          {/* Disclaimer */}
          <tr>
            <td colSpan={5} className={`${cellPad} text-slate-700`}>
              {footerNote}
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  );
};
