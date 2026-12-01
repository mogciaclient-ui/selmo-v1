import type { ComponentProps } from 'react';
import { timeOptions } from '@/domain/schedules/time-options';

type Props = Omit<ComponentProps<'select'>, 'defaultValue' | 'children'> & { interval: 15 | 30; defaultValue?: string };

export function TimeSelect({ interval, defaultValue = '', value, ...props }: Props) {
  return <select {...props} value={value} defaultValue={value === undefined ? defaultValue : undefined}>
    <option value="">時刻を選択</option>
    {timeOptions(interval, typeof value === "string" ? value : defaultValue).map(time => <option key={time} value={time}>{time}</option>)}
  </select>;
}
