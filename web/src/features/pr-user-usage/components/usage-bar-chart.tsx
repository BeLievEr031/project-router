import { VChart } from '@visactor/react-vchart'
import { useEffect, useMemo, useState } from 'react'

import { Skeleton } from '@/components/ui/skeleton'
import { useTheme } from '@/context/theme-provider'
import { VCHART_OPTION } from '@/lib/vchart'

let themeManagerPromise: Promise<
  (typeof import('@visactor/vchart'))['ThemeManager']
> | null = null

export type UsageBarDatum = {
  period: string
  value: number
}

type UsageBarChartProps = {
  data: UsageBarDatum[]
  loading: boolean
  metricLabel: string
  formatValue: (value: number) => string
}

/** Single-series bar chart in the Credex brand green. */
export function UsageBarChart(props: UsageBarChartProps) {
  const { resolvedTheme } = useTheme()
  const [themeReady, setThemeReady] = useState(false)
  const isDark = resolvedTheme === 'dark'

  // Same theme handling as the upstream dashboard charts.
  useEffect(() => {
    let cancelled = false
    setThemeReady(false)
    themeManagerPromise ??= import('@visactor/vchart').then(
      (m) => m.ThemeManager
    )
    themeManagerPromise
      .then((ThemeManager) => {
        ThemeManager.setCurrentTheme(isDark ? 'dark' : 'light')
        if (!cancelled) setThemeReady(true)
      })
      .catch(() => {
        // Theme switching is cosmetic; draw the chart with the default theme.
        themeManagerPromise = null
        if (!cancelled) setThemeReady(true)
      })
    return () => {
      cancelled = true
    }
  }, [isDark])

  const formatValue = props.formatValue
  const spec = useMemo(
    () => ({
      type: 'bar' as const,
      data: [{ id: 'usage', values: props.data }],
      xField: 'period',
      yField: 'value',
      color: [isDark ? '#0FF395' : '#086841'],
      bar: { style: { cornerRadius: [4, 4, 0, 0] } },
      barMaxWidth: 48,
      axes: [
        {
          orient: 'bottom' as const,
          label: { autoHide: true, autoRotate: true },
        },
        {
          orient: 'left' as const,
          label: {
            formatMethod: (value: unknown) => formatValue(Number(value) || 0),
          },
        },
      ],
      tooltip: {
        mark: {
          title: {
            value: (datum: Record<string, unknown>) =>
              String(datum?.period ?? ''),
          },
          content: [
            {
              key: props.metricLabel,
              value: (datum: Record<string, unknown>) =>
                formatValue(Number(datum?.value) || 0),
            },
          ],
        },
        dimension: {
          title: {
            value: (datum: Record<string, unknown>) =>
              String(datum?.period ?? ''),
          },
          content: [
            {
              key: props.metricLabel,
              value: (datum: Record<string, unknown>) =>
                formatValue(Number(datum?.value) || 0),
            },
          ],
        },
      },
      background: { fill: 'transparent' },
      animation: true,
    }),
    [props.data, props.metricLabel, formatValue, isDark]
  )

  if (props.loading || !themeReady) {
    return <Skeleton className='h-full w-full' />
  }
  return (
    <VChart
      key={isDark ? 'dark' : 'light'}
      spec={spec}
      option={VCHART_OPTION}
    />
  )
}
