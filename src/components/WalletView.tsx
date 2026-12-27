import { useState, type FormEvent } from 'react';
import {
  Plus,
  ArrowDownLeft,
  ArrowUpRight,
  Trash2,
  X,
  Loader2,
  Clock,
  CheckCircle2,
  XCircle,
  CreditCard,
  ShieldCheck,
  Star,
} from 'lucide-react';
import { formatCurrency } from '../lib/validation';
import {
  PaymentMethodItem,
  PaymentMethodType,
  WalletRequestItem,
  WalletSummary,
} from '../types';

interface WalletViewProps {
  wallet: WalletSummary;
  paymentMethods: PaymentMethodItem[];
  requests: WalletRequestItem[];
  loading: boolean;
  onAddPaymentMethod: (payload: {
    methodType: PaymentMethodType;
    accountHolder: string;
    accountValue: string;
    bankCode?: string;
    isDefault: boolean;
  }) => Promise<void>;
  onSetDefaultMethod: (method: PaymentMethodItem) => Promise<void>;
  onDeletePaymentMethod: (methodId: string) => Promise<void>;
  onCreateDeposit: (payload: {
    amount: number;
    methodType: PaymentMethodType;
    accountHolder: string;
    accountValue: string;
    referenceId: string;
  }) => Promise<void>;
  onCreateWithdrawal: (payload: {
    amount: number;
    method: PaymentMethodItem;
  }) => Promise<void>;
  onCancelRequest: (req: WalletRequestItem) => Promise<void>;
}

const METHOD_TYPES: { key: PaymentMethodType; label: string; placeholder: string; hint: string }[] = [
  { key: 'UPI', label: 'UPI (GPay / PhonePe / Paytm)', placeholder: 'name@upi', hint: 'Example: rohan@okaxis' },
  { key: 'bKash', label: 'bKash', placeholder: '017XXXXXXXX', hint: 'Personal bKash mobile number' },
  { key: 'Nagad', label: 'Nagad', placeholder: '018XXXXXXXX', hint: 'Personal Nagad mobile number' },
  { key: 'Bank', label: 'Bank Transfer', placeholder: 'Account number', hint: 'Add IFSC / routing code below' },
];

const QUICK_AMOUNTS = [100, 250, 500, 1000];

function maskAccount(value: string, type: PaymentMethodType): string {
  const clean = value.trim();
  if (type === 'UPI' && clean.includes('@')) {
    const [name, handle] = clean.split('@');
    const visible = name.length <= 3 ? name : `${name.slice(0, 2)}•••${name.slice(-1)}`;
    return `${visible}@${handle}`;
  }
  if (clean.length <= 4) return clean;
  return `••••${clean.slice(-4)}`;
}

function StatusLabel({ status }: { status: WalletRequestItem['status'] }) {
  if (status === 'approved') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400">
        <CheckCircle2 className="w-3.5 h-3.5" />
        Approved
      </span>
    );
  }
  if (status === 'rejected') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-rose-400">
        <XCircle className="w-3.5 h-3.5" />
        Rejected
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-xs font-medium text-[#FB923C]">
      <Clock className="w-3.5 h-3.5" />
      Pending
    </span>
  );
}

export function WalletView({
  wallet,
  paymentMethods,
  requests,
  loading,
  onAddPaymentMethod,
  onSetDefaultMethod,
  onDeletePaymentMethod,
  onCreateDeposit,
  onCreateWithdrawal,
  onCancelRequest,
}: WalletViewProps) {
  const [txFilter, setTxFilter] = useState<'all' | 'deposit' | 'withdrawal'>('all');
  const [showAddMethod, setShowAddMethod] = useState(false);
  const [showDeposit, setShowDeposit] = useState(false);
  const [showWithdraw, setShowWithdraw] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const filteredRequests = requests.filter((r) => txFilter === 'all' || r.type === txFilter);
  const pendingWithdrawalsTotal = requests
    .filter((r) => r.type === 'withdrawal' && r.status === 'pending')
    .reduce((sum, r) => sum + r.amount, 0);

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#F5F6F8]">
            Wallet & Payouts
          </h1>
          <p className="text-sm text-[#9AA1AC] mt-1">
            Manage saved payment methods, add entry funds, and withdraw tournament winnings.
          </p>
        </div>
      </div>

      {/* Balance Card */}
      <section className="bg-[#14161A] border border-white/[0.08] rounded-2xl p-5 sm:p-7 space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-[#9AA1AC]">Available Balance</p>
            <p className="font-mono-num text-4xl sm:text-5xl font-semibold tracking-tight text-[#F5F6F8]">
              {formatCurrency(wallet.availableBalance) === 'Free'
                ? '₹0'
                : formatCurrency(wallet.availableBalance)}
            </p>
            {pendingWithdrawalsTotal > 0 && (
              <p className="text-xs text-[#FB923C] font-mono-num">
                ₹{pendingWithdrawalsTotal.toLocaleString('en-IN')} in pending withdrawal review
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setShowDeposit(true)}
              className="min-h-[46px] px-5 rounded-xl bg-[#F97316] hover:bg-[#FB923C] text-[#0B0C0E] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
            >
              <ArrowDownLeft className="w-4 h-4" />
              Add Funds
            </button>
            <button
              type="button"
              onClick={() => {
                if (paymentMethods.length === 0) {
                  setShowAddMethod(true);
                } else {
                  setShowWithdraw(true);
                }
              }}
              className="min-h-[46px] px-5 rounded-xl bg-[#1C1F25] hover:bg-[#242830] border border-white/10 text-[#F5F6F8] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
            >
              <ArrowUpRight className="w-4 h-4 text-[#F97316]" />
              Withdraw
            </button>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-4 pt-5 border-t border-white/[0.08]">
          <div>
            <p className="text-xs text-[#9AA1AC]">Deposited</p>
            <p className="font-mono-num text-lg font-semibold text-[#F5F6F8] mt-0.5">
              ₹{wallet.totalDeposited.toLocaleString('en-IN')}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#9AA1AC]">Winnings</p>
            <p className="font-mono-num text-lg font-semibold text-[#F5F6F8] mt-0.5">
              ₹{wallet.totalWinnings.toLocaleString('en-IN')}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#9AA1AC]">Withdrawn</p>
            <p className="font-mono-num text-lg font-semibold text-[#F5F6F8] mt-0.5">
              ₹{wallet.totalWithdrawn.toLocaleString('en-IN')}
            </p>
          </div>
        </div>
      </section>

      {/* Saved Payment Methods */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-[#F5F6F8]">
              Payment Methods
            </h2>
            <p className="text-xs text-[#9AA1AC] mt-0.5">
              Save UPI, bKash, Nagad, or Bank accounts for fast prize withdrawals.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowAddMethod(true)}
            className="min-h-[42px] px-4 rounded-xl bg-[#14161A] hover:bg-[#1C1F25] border border-white/10 text-xs font-semibold text-[#F5F6F8] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4 text-[#F97316]" />
            Add Method
          </button>
        </div>

        {loading ? (
          <div className="p-8 rounded-2xl bg-[#14161A] border border-white/[0.08] flex items-center justify-center gap-2 text-sm text-[#9AA1AC]">
            <Loader2 className="w-4 h-4 animate-spin text-[#F97316]" />
            Loading payment methods...
          </div>
        ) : paymentMethods.length === 0 ? (
          <div className="p-8 rounded-2xl bg-[#14161A] border border-white/[0.08] text-center space-y-3">
            <CreditCard className="w-6 h-6 text-[#F97316] mx-auto" />
            <p className="text-sm text-[#9AA1AC]">
              No payout methods saved yet. Add one before requesting a withdrawal.
            </p>
            <button
              type="button"
              onClick={() => setShowAddMethod(true)}
              className="min-h-[42px] px-4 rounded-xl bg-[#1C1F25] border border-white/10 text-xs font-semibold text-[#F5F6F8] hover:bg-[#242830] transition-colors"
            >
              Add Payment Method
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {paymentMethods.map((method) => (
              <div
                key={method.id}
                className="bg-[#14161A] border border-white/[0.08] rounded-2xl p-5 flex items-start justify-between gap-4"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 text-xs text-[#9AA1AC]">
                    <span className="font-semibold text-[#F5F6F8]">{method.methodType}</span>
                    {method.isDefault && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#FB923C] font-medium">Default</span>
                      </>
                    )}
                    {method.bankCode && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-num">{method.bankCode}</span>
                      </>
                    )}
                  </div>
                  <p className="text-sm font-medium text-[#F5F6F8] truncate">
                    {method.accountHolder}
                  </p>
                  <p className="font-mono-num text-xs text-[#9AA1AC]">
                    {maskAccount(method.accountValue, method.methodType)}
                  </p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {!method.isDefault && (
                    <button
                      type="button"
                      disabled={busyId === method.id}
                      onClick={async () => {
                        setBusyId(method.id);
                        try {
                          await onSetDefaultMethod(method);
                        } finally {
                          setBusyId(null);
                        }
                      }}
                      aria-label={`Set ${method.methodType} as default`}
                      className="min-w-[36px] min-h-[36px] rounded-lg hover:bg-white/10 text-[#9AA1AC] hover:text-[#FB923C] flex items-center justify-center transition-colors"
                    >
                      <Star className="w-4 h-4" />
                    </button>
                  )}

                  {confirmDeleteId === method.id ? (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={busyId === method.id}
                        onClick={async () => {
                          setBusyId(method.id);
                          try {
                            await onDeletePaymentMethod(method.id);
                            setConfirmDeleteId(null);
                          } finally {
                            setBusyId(null);
                          }
                        }}
                        className="min-h-[34px] px-2.5 rounded-lg bg-rose-500/20 border border-rose-500/40 text-xs font-semibold text-rose-200"
                      >
                        Remove
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="min-h-[34px] px-2 rounded-lg bg-[#1C1F25] text-xs text-[#9AA1AC]"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(method.id)}
                      aria-label={`Delete ${method.methodType} method`}
                      className="min-w-[36px] min-h-[36px] rounded-lg hover:bg-rose-500/15 text-[#9AA1AC] hover:text-rose-300 flex items-center justify-center transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Transaction History */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="font-display text-2xl font-bold tracking-tight text-[#F5F6F8]">
            Transactions & Requests
          </h2>

          <div className="flex items-center gap-1 p-1 rounded-xl bg-[#14161A] border border-white/[0.08] self-start">
            {(['all', 'deposit', 'withdrawal'] as const).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setTxFilter(key)}
                className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold capitalize transition-colors ${
                  txFilter === key
                    ? 'bg-[#F97316] text-[#0B0C0E]'
                    : 'text-[#9AA1AC] hover:text-[#F5F6F8]'
                }`}
              >
                {key === 'all' ? 'All' : `${key}s`}
              </button>
            ))}
          </div>
        </div>

        <div className="bg-[#14161A] border border-white/[0.08] rounded-2xl divide-y divide-white/[0.06]">
          {filteredRequests.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#9AA1AC]">
              No deposit or withdrawal requests yet.
            </div>
          ) : (
            filteredRequests.map((req) => (
              <div
                key={req.id}
                className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                    <span className="text-sm font-semibold text-[#F5F6F8] capitalize">
                      {req.type}
                    </span>
                    <StatusLabel status={req.status} />
                  </div>
                  <p className="text-xs text-[#9AA1AC]">
                    {req.methodType} <span aria-hidden="true">·</span>{' '}
                    <span className="font-mono-num">
                      {maskAccount(req.accountValue, req.methodType)}
                    </span>
                    {req.referenceId && (
                      <>
                        {' '}
                        <span aria-hidden="true">·</span>{' '}
                        <span className="font-mono-num">Ref {req.referenceId}</span>
                      </>
                    )}
                  </p>
                  {req.adminNote && (
                    <p className="text-xs text-[#D1D5DB]">Note: {req.adminNote}</p>
                  )}
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
                  <span
                    className={`font-mono-num text-base font-semibold ${
                      req.type === 'deposit' ? 'text-emerald-400' : 'text-[#F5F6F8]'
                    }`}
                  >
                    {req.type === 'deposit' ? '+' : '-'}₹{req.amount.toLocaleString('en-IN')}
                  </span>

                  {req.status === 'pending' && (
                    <button
                      type="button"
                      disabled={busyId === req.id}
                      onClick={async () => {
                        setBusyId(req.id);
                        try {
                          await onCancelRequest(req);
                        } finally {
                          setBusyId(null);
                        }
                      }}
                      className="min-h-[34px] px-3 rounded-lg bg-[#1C1F25] hover:bg-rose-500/15 border border-white/10 text-xs font-medium text-[#D1D5DB] hover:text-rose-200 transition-colors"
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      <p className="flex items-center gap-2 text-xs text-[#9AA1AC]">
        <ShieldCheck className="w-4 h-4 text-[#F97316] shrink-0" />
        <span>
          Deposits and withdrawals are manually verified by the tournament organizer. Never enter card CVVs, PINs, or banking passwords.
        </span>
      </p>

      {/* Modals */}
      {showAddMethod && (
        <AddPaymentMethodModal
          isFirst={paymentMethods.length === 0}
          onClose={() => setShowAddMethod(false)}
          onSubmit={async (payload) => {
            await onAddPaymentMethod(payload);
            setShowAddMethod(false);
          }}
        />
      )}

      {showDeposit && (
        <DepositModal
          onClose={() => setShowDeposit(false)}
          onSubmit={async (payload) => {
            await onCreateDeposit(payload);
            setShowDeposit(false);
          }}
        />
      )}

      {showWithdraw && (
        <WithdrawModal
          availableBalance={wallet.availableBalance}
          methods={paymentMethods}
          onClose={() => setShowWithdraw(false)}
          onAddMethod={() => {
            setShowWithdraw(false);
            setShowAddMethod(true);
          }}
          onSubmit={async (payload) => {
            await onCreateWithdrawal(payload);
            setShowWithdraw(false);
          }}
        />
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Add Payment Method Modal                                           */
/* ------------------------------------------------------------------ */
function AddPaymentMethodModal({
  isFirst,
  onClose,
  onSubmit,
}: {
  isFirst: boolean;
  onClose: () => void;
  onSubmit: (payload: {
    methodType: PaymentMethodType;
    accountHolder: string;
    accountValue: string;
    bankCode?: string;
    isDefault: boolean;
  }) => Promise<void>;
}) {
  const [methodType, setMethodType] = useState<PaymentMethodType>('UPI');
  const [accountHolder, setAccountHolder] = useState('');
  const [accountValue, setAccountValue] = useState('');
  const [bankCode, setBankCode] = useState('');
  const [isDefault, setIsDefault] = useState(isFirst);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const selectedMeta = METHOD_TYPES.find((m) => m.key === methodType) || METHOD_TYPES[0];

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (accountHolder.trim().length < 2) {
      setError('Enter the account holder name.');
      return;
    }
    if (accountValue.trim().length < 4) {
      setError(`Enter a valid ${methodType} ID or account number.`);
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await onSubmit({
        methodType,
        accountHolder: accountHolder.trim(),
        accountValue: accountValue.trim(),
        bankCode: methodType === 'Bank' ? bankCode.trim() || undefined : undefined,
        isDefault,
      });
    } finally {
      setSaving(false);
    }
  }

  const inputCls =
    'w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[#0B0C0E] border border-white/10 text-sm text-[#F5F6F8] focus:outline-none focus-visible:border-[#F97316]';

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-[#14161A] border border-white/10 rounded-t-3xl sm:rounded-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between">
          <h2 className="font-display text-2xl font-bold text-[#F5F6F8]">Add Payment Method</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="min-w-[38px] min-h-[38px] rounded-lg hover:bg-white/10 text-[#9AA1AC] flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && (
            <p className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-200">
              {error}
            </p>
          )}

          <div className="space-y-1.5">
            <label htmlFor="pm-type" className="block text-xs font-medium text-[#D1D5DB]">
              Method Type
            </label>
            <select
              id="pm-type"
              value={methodType}
              onChange={(e) => setMethodType(e.target.value as PaymentMethodType)}
              className={inputCls}
            >
              {METHOD_TYPES.map((m) => (
                <option key={m.key} value={m.key}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="pm-holder" className="block text-xs font-medium text-[#D1D5DB]">
              Account Holder Name
            </label>
            <input
              id="pm-holder"
              type="text"
              value={accountHolder}
              onChange={(e) => setAccountHolder(e.target.value)}
              placeholder="e.g. Rohan Sharma"
              className={inputCls}
              maxLength={50}
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="pm-val" className="block text-xs font-medium text-[#D1D5DB]">
              {selectedMeta.label}
            </label>
            <input
              id="pm-val"
              type="text"
              value={accountValue}
              onChange={(e) => setAccountValue(e.target.value)}
              placeholder={selectedMeta.placeholder}
              className={`${inputCls} font-mono-num`}
              maxLength={64}
            />
            <p className="text-[11px] text-[#9AA1AC]">{selectedMeta.hint}</p>
          </div>

          {methodType === 'Bank' && (
            <div className="space-y-1.5">
              <label htmlFor="pm-code" className="block text-xs font-medium text-[#D1D5DB]">
                IFSC / Routing Code
              </label>
              <input
                id="pm-code"
                type="text"
                value={bankCode}
                onChange={(e) => setBankCode(e.target.value)}
                placeholder="e.g. HDFC0001234"
                className={`${inputCls} font-mono-num`}
                maxLength={24}
              />
            </div>
          )}

          <label className="flex items-center gap-2.5 text-xs text-[#D1D5DB] cursor-pointer">
            <input
              type="checkbox"
              checked={isDefault}
              onChange={(e) => setIsDefault(e.target.checked)}
              className="w-4 h-4 accent-[#F97316]"
            />
            Set as default withdrawal method
          </label>

          <div className="pt-2 flex justify-end gap-2.5 border-t border-white/[0.08]">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 rounded-xl bg-[#1C1F25] text-sm font-medium text-[#D1D5DB]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] px-5 rounded-xl bg-[#F97316] hover:bg-[#FB923C] disabled:opacity-60 text-[#0B0C0E] text-sm font-semibold inline-flex items-center gap-2"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              Save Method
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Add Funds / Deposit Request Modal                                  */
/* ------------------------------------------------------------------ */
function DepositModal({
  onClose,
  onSubmit,
}: {
  onClose: () => void;
  onSubmit: (payload: {
    amount: number;
    methodType: PaymentMethodType;
    accountHolder: string;
    accountValue: string;
    referenceId: string;
  }) => Promise<void>;
}) {
  const [amount, setAmount] = useState('250');
  const [methodType, setMethodType] = useState<PaymentMethodType>('UPI');
  const [accountHolder, setAccountHolder] = useState('');
  const [accountValue, setAccountValue] = useState('');
  const [referenceId, setReferenceId] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const parsed = Math.floor(Number(amount));
    if (!Number.isFinite(parsed) || parsed < 10 || parsed > 100000) {
      setError('Enter an amount between ₹10 and ₹1,00,000.');
      return;
    }
    if (accountHolder.trim().length < 2) {
      setError('Enter the sender name.');
      return;
    }
    if (accountValue.trim().length < 4) {
      setError('Enter your sender UPI ID or wallet number.');
      return;
    }
    if (referenceId.trim().length < 4) {
      setError('Enter the transaction / UTR reference ID.');
      return;
    }

    setError(null);
    setSaving(true);
    try {
      await onSubmit({
        amount: parsed,
        methodType,
        accountHolder: accountHolder.trim(),
        accountValue: accountValue.trim(),
        referenceId: referenceId.trim(),
      });
    } finally {
      setSaving(false);
    }
  }

  const inputCls =
    'w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[#0B0C0E] border border-white/10 text-sm text-[#F5F6F8] focus:outline-none focus-visible:border-[#F97316]';

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-[#14161A] border border-white/10 rounded-t-3xl sm:rounded-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between">
          <div>
            <h2 className="font-display text-2xl font-bold text-[#F5F6F8]">Add Funds</h2>
            <p className="text-xs text-[#9AA1AC]">Submit a transfer reference for organizer credit.</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="min-w-[38px] min-h-[38px] rounded-lg hover:bg-white/10 text-[#9AA1AC] flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && (
            <p className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-200">
              {error}
            </p>
          )}

          <div className="space-y-2">
            <label htmlFor="dep-amount" className="block text-xs font-medium text-[#D1D5DB]">
              Amount (₹)
            </label>
            <div className="grid grid-cols-4 gap-2">
              {QUICK_AMOUNTS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setAmount(String(preset))}
                  className={`min-h-[38px] rounded-lg text-xs font-mono-num font-semibold border transition-colors ${
                    Number(amount) === preset
                      ? 'bg-[#F97316] border-[#F97316] text-[#0B0C0E]'
                      : 'bg-[#0B0C0E] border-white/10 text-[#D1D5DB]'
                  }`}
                >
                  ₹{preset}
                </button>
              ))}
            </div>
            <input
              id="dep-amount"
              type="number"
              min={10}
              max={100000}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className={`${inputCls} font-mono-num`}
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="dep-method" className="block text-xs font-medium text-[#D1D5DB]">
              Payment Method
            </label>
            <select
              id="dep-method"
              value={methodType}
              onChange={(e) => setMethodType(e.target.value as PaymentMethodType)}
              className={inputCls}
            >
              {METHOD_TYPES.map((m) => (
                <option key={m.key} value={m.key}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="dep-holder" className="block text-xs font-medium text-[#D1D5DB]">
                Sender Name
              </label>
              <input
                id="dep-holder"
                type="text"
                value={accountHolder}
                onChange={(e) => setAccountHolder(e.target.value)}
                placeholder="Your name"
                className={inputCls}
                maxLength={50}
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="dep-val" className="block text-xs font-medium text-[#D1D5DB]">
                Sender ID / Number
              </label>
              <input
                id="dep-val"
                type="text"
                value={accountValue}
                onChange={(e) => setAccountValue(e.target.value)}
                placeholder="UPI ID or phone"
                className={`${inputCls} font-mono-num`}
                maxLength={64}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="dep-ref" className="block text-xs font-medium text-[#D1D5DB]">
              Transaction / UTR Reference ID
            </label>
            <input
              id="dep-ref"
              type="text"
              value={referenceId}
              onChange={(e) => setReferenceId(e.target.value)}
              placeholder="e.g. 429183746502"
              className={`${inputCls} font-mono-num`}
              maxLength={64}
            />
          </div>

          <div className="pt-2 flex justify-end gap-2.5 border-t border-white/[0.08]">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 rounded-xl bg-[#1C1F25] text-sm font-medium text-[#D1D5DB]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] px-5 rounded-xl bg-[#F97316] hover:bg-[#FB923C] disabled:opacity-60 text-[#0B0C0E] text-sm font-semibold inline-flex items-center gap-2"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              Submit Request
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Withdraw Balance Modal                                             */
/* ------------------------------------------------------------------ */
function WithdrawModal({
  availableBalance,
  methods,
  onClose,
  onAddMethod,
  onSubmit,
}: {
  availableBalance: number;
  methods: PaymentMethodItem[];
  onClose: () => void;
  onAddMethod: () => void;
  onSubmit: (payload: { amount: number; method: PaymentMethodItem }) => Promise<void>;
}) {
  const defaultMethod = methods.find((m) => m.isDefault) || methods[0];
  const [selectedId, setSelectedId] = useState(defaultMethod?.id || '');
  const [amount, setAmount] = useState(availableBalance >= 50 ? String(Math.min(500, availableBalance)) : '50');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const chosen = methods.find((m) => m.id === selectedId);
    if (!chosen) {
      setError('Select a saved payout method.');
      return;
    }
    const parsed = Math.floor(Number(amount));
    if (!Number.isFinite(parsed) || parsed < 50) {
      setError('Minimum withdrawal amount is ₹50.');
      return;
    }
    if (parsed > availableBalance) {
      setError(`Amount exceeds your available balance of ₹${availableBalance.toLocaleString('en-IN')}.`);
      return;
    }

    setError(null);
    setSaving(true);
    try {
      await onSubmit({ amount: parsed, method: chosen });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-[#14161A] border border-white/10 rounded-t-3xl sm:rounded-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between">
          <div>
            <h2 className="font-display text-2xl font-bold text-[#F5F6F8]">Withdraw Balance</h2>
            <p className="text-xs text-[#9AA1AC] font-mono-num">
              Available: ₹{availableBalance.toLocaleString('en-IN')} · Minimum ₹50
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="min-w-[38px] min-h-[38px] rounded-lg hover:bg-white/10 text-[#9AA1AC] flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && (
            <p className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-200">
              {error}
            </p>
          )}

          {availableBalance < 50 && (
            <p className="p-3 rounded-xl bg-[#F97316]/10 border border-[#F97316]/30 text-xs text-[#FDBA74]">
              You need at least ₹50 available balance to submit a withdrawal request.
            </p>
          )}

          <div className="space-y-1.5">
            <label htmlFor="wd-amount" className="block text-xs font-medium text-[#D1D5DB]">
              Withdrawal Amount (₹)
            </label>
            <input
              id="wd-amount"
              type="number"
              min={50}
              max={Math.max(50, availableBalance)}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full min-h-[46px] px-3.5 py-2 rounded-xl bg-[#0B0C0E] border border-white/10 text-sm text-[#F5F6F8] font-mono-num focus:outline-none focus-visible:border-[#F97316]"
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#D1D5DB]">Payout Destination</span>
              <button
                type="button"
                onClick={onAddMethod}
                className="text-xs font-medium text-[#FB923C] hover:underline"
              >
                + Add new
              </button>
            </div>

            <div className="space-y-2 max-h-44 overflow-y-auto">
              {methods.map((m) => (
                <label
                  key={m.id}
                  className={`flex items-center justify-between gap-3 p-3 rounded-xl border cursor-pointer transition-colors ${
                    selectedId === m.id
                      ? 'bg-[#F97316]/10 border-[#F97316]/50'
                      : 'bg-[#0B0C0E] border-white/[0.08]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <input
                      type="radio"
                      name="payout-method"
                      checked={selectedId === m.id}
                      onChange={() => setSelectedId(m.id)}
                      className="accent-[#F97316]"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#F5F6F8]">
                        {m.methodType} · {m.accountHolder}
                      </p>
                      <p className="font-mono-num text-[11px] text-[#9AA1AC] truncate">
                        {maskAccount(m.accountValue, m.methodType)}
                      </p>
                    </div>
                  </div>
                </label>
              ))}
            </div>
          </div>

          <div className="pt-2 flex justify-end gap-2.5 border-t border-white/[0.08]">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 rounded-xl bg-[#1C1F25] text-sm font-medium text-[#D1D5DB]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || availableBalance < 50}
              className="min-h-[44px] px-5 rounded-xl bg-[#F97316] hover:bg-[#FB923C] disabled:opacity-50 text-[#0B0C0E] text-sm font-semibold inline-flex items-center gap-2"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              Request Withdrawal
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
