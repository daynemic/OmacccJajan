import { useRef, useState } from 'react';
import { ImagePlus, Upload } from 'lucide-react';
import { ASSET_GALLERY } from '../../data/catalogData';
import type {
  AdminRole,
  ExpenseCategory,
  OrderStatus,
  PaymentStatus,
  SalesChannel,
} from '../../types/store';
import { formatRupiah } from '../../utils/calculations';
import { SafeImage } from '../SafeImage';

export function formatDateTimeId(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatDateOnlyId(isoOrYmd: string): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(isoOrYmd)) {
    const [y, m, d] = isoOrYmd.split('-');
    const date = new Date(Number(y), Number(m) - 1, Number(d));
    return date.toLocaleDateString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  }
  const d = new Date(isoOrYmd);
  if (Number.isNaN(d.getTime())) return isoOrYmd;
  return d.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const cls: Record<OrderStatus, string> = {
    'Menunggu konfirmasi': 'bg-amber-50 text-amber-800 border-amber-200',
    Dikonfirmasi: 'bg-sky-50 text-sky-800 border-sky-200',
    'Sedang diproses': 'bg-indigo-50 text-indigo-800 border-indigo-200',
    'Siap diambil': 'bg-teal-50 text-teal-800 border-teal-200',
    Selesai: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    Dibatalkan: 'bg-red-50 text-[#D90429] border-red-200',
  };
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-[11px] font-bold border whitespace-nowrap ${cls[status]}`}
    >
      {status}
    </span>
  );
}

export function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  const cls: Record<PaymentStatus, string> = {
    'Belum dibayar': 'bg-neutral-100 text-neutral-700 border-neutral-200',
    'Menunggu verifikasi': 'bg-amber-50 text-amber-800 border-amber-200',
    Berhasil: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    Gagal: 'bg-red-50 text-[#D90429] border-red-200',
    Refund: 'bg-purple-50 text-purple-800 border-purple-200',
  };
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-[11px] font-bold border whitespace-nowrap ${cls[status]}`}
    >
      {status}
    </span>
  );
}

export function ChannelBadge({ channel }: { channel: SalesChannel }) {
  const cls: Record<SalesChannel, string> = {
    Website: 'bg-neutral-900 text-white border-neutral-900',
    WhatsApp: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    'Pembelian langsung': 'bg-neutral-100 text-neutral-800 border-neutral-300',
    Maxim: 'bg-amber-50 text-amber-900 border-amber-200',
  };
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold border whitespace-nowrap ${cls[channel]}`}
    >
      {channel}
    </span>
  );
}

export function RoleBadge({ role }: { role: AdminRole }) {
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold border uppercase tracking-wider ${
        role === 'owner'
          ? 'bg-[#D90429]/10 text-[#D90429] border-[#D90429]/25'
          : 'bg-neutral-100 text-neutral-700 border-neutral-200'
      }`}
    >
      {role === 'owner' ? 'Owner' : 'Kasir'}
    </span>
  );
}

export function ExpenseCategoryBadge({ category }: { category: ExpenseCategory }) {
  return (
    <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-[11px] font-bold bg-neutral-100 text-neutral-800 border border-neutral-200 whitespace-nowrap">
      {category}
    </span>
  );
}

export interface ChartDatum {
  label: string;
  revenue: number;
  orders: number;
}

export function InteractiveBarChart({
  data,
  metric,
  title,
  emptyLabel = 'Belum ada data transaksi pada periode ini.',
  barColor = '#D90429',
}: {
  data: ChartDatum[];
  metric: 'revenue' | 'orders';
  title: string;
  emptyLabel?: string;
  barColor?: string;
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (data.length === 0) {
    return (
      <div className="py-12 text-center text-xs text-neutral-500 border border-dashed border-neutral-200 rounded-xl bg-neutral-50/50">
        {emptyLabel}
      </div>
    );
  }

  const values = data.map((d) => (metric === 'revenue' ? d.revenue : d.orders));
  const maxVal = Math.max(1, ...values);
  const svgW = Math.max(520, data.length * 36);
  const svgH = 210;
  const padLeft = 10;
  const padRight = 10;
  const padTop = 20;
  const padBottom = 34;
  const plotW = svgW - padLeft - padRight;
  const plotH = svgH - padTop - padBottom;
  const stepX = plotW / data.length;
  const barW = Math.max(10, Math.min(34, stepX * 0.58));

  const activePoint = hoveredIdx !== null ? data[hoveredIdx] : null;
  const labelStride = data.length > 16 ? Math.ceil(data.length / 10) : 1;

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 min-h-[24px]">
        <p className="text-xs font-bold text-neutral-500">{title}</p>
        {activePoint ? (
          <div className="text-xs font-bold text-[#111116] bg-neutral-100 border border-neutral-200 px-2.5 py-1 rounded-md font-mono-num">
            {activePoint.label}: {formatRupiah(activePoint.revenue)} ({activePoint.orders}{' '}
            pesanan)
          </div>
        ) : (
          <span className="text-[11px] text-neutral-400">
            Arahkan kursor ke grafik untuk detail angka
          </span>
        )}
      </div>

      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${svgW} ${svgH}`}
          className="w-full min-w-[420px] h-52 select-none"
          role="img"
          aria-label={title}
        >
          {[0.25, 0.5, 0.75, 1].map((ratio) => {
            const y = padTop + plotH * (1 - ratio);
            return (
              <line
                key={ratio}
                x1={padLeft}
                x2={svgW - padRight}
                y1={y}
                y2={y}
                stroke="#E5E7EB"
                strokeDasharray="3 3"
                strokeWidth={1}
              />
            );
          })}
          <line
            x1={padLeft}
            x2={svgW - padRight}
            y1={padTop + plotH}
            y2={padTop + plotH}
            stroke="#D1D5DB"
            strokeWidth={1}
          />

          {data.map((pt, idx) => {
            const val = metric === 'revenue' ? pt.revenue : pt.orders;
            const rawH = (val / maxVal) * plotH;
            const h = val > 0 ? Math.max(4, rawH) : 2;
            const x = padLeft + idx * stepX + (stepX - barW) / 2;
            const y = padTop + plotH - h;
            const isHovered = hoveredIdx === idx;
            const showLabel = idx % labelStride === 0 || idx === data.length - 1;

            return (
              <g
                key={`${pt.label}-${idx}`}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                onFocus={() => setHoveredIdx(idx)}
                tabIndex={0}
                className="cursor-pointer focus:outline-none"
              >
                <rect
                  x={padLeft + idx * stepX}
                  y={padTop}
                  width={stepX}
                  height={plotH}
                  fill="transparent"
                />
                <rect
                  x={x}
                  y={y}
                  width={barW}
                  height={h}
                  rx={4}
                  fill={val === 0 ? '#E5E7EB' : isHovered ? '#111116' : barColor}
                  opacity={hoveredIdx === null || isHovered ? 1 : 0.75}
                />
                {showLabel && (
                  <text
                    x={padLeft + idx * stepX + stepX / 2}
                    y={svgH - 12}
                    textAnchor="middle"
                    fill="#6B7280"
                    fontSize={10}
                    fontWeight={isHovered ? 700 : 500}
                  >
                    {pt.label}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}

export function ImagePickerField({
  label,
  value,
  onChange,
  onUploadFile,
  testIdPrefix = 'img-picker',
}: {
  label: string;
  value: string;
  onChange: (nextUrl: string) => void;
  onUploadFile: (file: File) => Promise<{ ok: boolean; imageUrl?: string; error?: string }>;
  testIdPrefix?: string;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadError('');
    setUploading(true);
    const res = await onUploadFile(file);
    setUploading(false);
    if (!res.ok || !res.imageUrl) {
      setUploadError(res.error ?? 'Gagal mengunggah gambar.');
      return;
    }
    onChange(res.imageUrl);
  };

  return (
    <div className="space-y-2.5">
      <label className="block text-xs font-bold text-neutral-700">{label}</label>
      <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-3 flex flex-col sm:flex-row sm:items-center gap-3">
        <div className="w-20 h-20 rounded-xl overflow-hidden bg-white border border-neutral-200 shrink-0 flex items-center justify-center">
          {value ? (
            <SafeImage
              src={value}
              alt={label}
              className="w-full h-full object-cover"
            />
          ) : (
            <ImagePlus className="w-6 h-6 text-neutral-400" />
          )}
        </div>

        <div className="flex-1 min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={inputRef}
              id={`${testIdPrefix}-file`}
              data-testid={`${testIdPrefix}-file-input`}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleFile}
              disabled={uploading}
              className="sr-only"
            />
            <label
              htmlFor={`${testIdPrefix}-file`}
              className={`inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                uploading
                  ? 'bg-neutral-200 text-neutral-500 cursor-wait'
                  : 'bg-[#D90429] hover:bg-[#B80322] text-white cursor-pointer'
              }`}
            >
              <Upload className="w-3.5 h-3.5" />
              <span>{uploading ? 'Mengunggah...' : 'Upload Foto'}</span>
            </label>

            <select
              aria-label={`Pilih galeri ${label}`}
              value={ASSET_GALLERY.some((g) => g.path === value) ? value : ''}
              onChange={(e) => {
                if (e.target.value) {
                  setUploadError('');
                  onChange(e.target.value);
                }
              }}
              className="min-h-[38px] px-2.5 py-1.5 rounded-lg border border-neutral-200 bg-white text-xs text-[#111116] focus:outline-none focus:border-[#D90429]"
            >
              <option value="">-- Pilih Galeri Lokal --</option>
              {ASSET_GALLERY.map((g) => (
                <option key={g.path} value={g.path}>
                  {g.label}
                </option>
              ))}
            </select>
          </div>

          <input
            type="text"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder="/assets/aistudio/... atau URL https://..."
            className="w-full min-h-[38px] px-3 py-1.5 rounded-lg border border-neutral-200 bg-white text-xs text-[#111116] focus:outline-none focus:border-[#D90429]"
          />

          {uploadError && (
            <p role="alert" className="text-xs font-semibold text-[#D90429]">
              {uploadError}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
