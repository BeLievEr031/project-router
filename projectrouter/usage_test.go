package projectrouter

import (
	"testing"
	"time"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func periods(buckets []usageBucket) []string {
	out := make([]string, len(buckets))
	for i, bucket := range buckets {
		out[i] = bucket.Period
	}
	return out
}

func TestBuildUsageBuckets(t *testing.T) {
	ist := time.FixedZone("IST", 330*60)

	t.Run("daily buckets cover every day including leap day", func(t *testing.T) {
		start := time.Date(2028, 2, 27, 15, 0, 0, 0, ist)
		end := time.Date(2028, 3, 1, 9, 0, 0, 0, ist)
		buckets := buildUsageBuckets(start, end, "day")
		assert.Equal(t, []string{"2028-02-27", "2028-02-28", "2028-02-29", "2028-03-01"}, periods(buckets))
		assert.Equal(t, time.Date(2028, 2, 27, 0, 0, 0, 0, ist).Unix(), buckets[0].StartTimestamp)
	})

	t.Run("monthly buckets span year end", func(t *testing.T) {
		start := time.Date(2026, 11, 20, 0, 0, 0, 0, ist)
		end := time.Date(2027, 2, 3, 0, 0, 0, 0, ist)
		buckets := buildUsageBuckets(start, end, "month")
		assert.Equal(t, []string{"2026-11", "2026-12", "2027-01", "2027-02"}, periods(buckets))
	})

	t.Run("month starting on the 31st does not skip short months", func(t *testing.T) {
		start := time.Date(2027, 1, 31, 0, 0, 0, 0, ist)
		end := time.Date(2027, 4, 30, 0, 0, 0, 0, ist)
		assert.Equal(t, []string{"2027-01", "2027-02", "2027-03", "2027-04"}, periods(buildUsageBuckets(start, end, "month")))
	})
}

func TestUsagePeriodUsesViewerTimezone(t *testing.T) {
	// 20:00 UTC on 30 Nov is 01:30 on 1 Dec in India.
	utc := time.Date(2026, 11, 30, 20, 0, 0, 0, time.UTC)
	ist := time.FixedZone("IST", 330*60)
	require.Equal(t, "2026-11-30", usagePeriod(utc, "day"))
	assert.Equal(t, "2026-12-01", usagePeriod(utc.In(ist), "day"))
	assert.Equal(t, "2026-12", usagePeriod(utc.In(ist), "month"))
}
