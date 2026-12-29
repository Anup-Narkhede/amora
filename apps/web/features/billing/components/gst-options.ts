import { GST_RATES } from '@/lib/gstRates';

export const GST_OPTIONS = GST_RATES.map((rate) => ({ value: String(rate), label: rate === 0 ? 'Exempt (0%)' : `${rate}%` }));
