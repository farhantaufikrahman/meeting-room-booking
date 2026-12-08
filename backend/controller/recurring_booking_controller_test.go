package controller

import (
	"testing"
	"time"
)

func TestBuildSeries(t *testing.T) {
	start := time.Date(2030, 1, 28, 9, 0, 0, 0, time.UTC)

	tests := []struct {
		frequency string
		wantLast  time.Time
	}{
		{"daily", time.Date(2030, 1, 30, 9, 0, 0, 0, time.UTC)},
		{"weekly", time.Date(2030, 2, 11, 9, 0, 0, 0, time.UTC)}, // melewati pergantian bulan
	}

	for _, tt := range tests {
		t.Run(tt.frequency, func(t *testing.T) {
			got := buildSeries(recurringBookingRequest{
				StartAt:   start,
				EndAt:     start.Add(time.Hour),
				Frequency: tt.frequency,
				Count:     3,
			}, 1, "series-1")

			if len(got) != 3 {
				t.Fatalf("got %d bookings, want 3", len(got))
			}
			last := got[2]
			if !last.StartAt.Equal(tt.wantLast) {
				t.Errorf("got last start %v, want %v", last.StartAt, tt.wantLast)
			}
			if last.EndAt.Sub(last.StartAt) != time.Hour {
				t.Errorf("got duration %v, want 1h", last.EndAt.Sub(last.StartAt))
			}
		})
	}
}
