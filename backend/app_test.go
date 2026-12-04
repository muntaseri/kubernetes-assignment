package main

import (
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestHandleColorRespectsErrorRate(t *testing.T) {
	tests := []struct {
		name       string
		random     float64
		wantStatus int
	}{
		{name: "inside failure rate", random: 0.2, wantStatus: http.StatusInternalServerError},
		{name: "outside failure rate", random: 0.8, wantStatus: http.StatusOK},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			app := NewApp(Config{Version: "v3", Color: "darkorange", ErrorRate: 0.3}, "pod", func() float64 {
				return tt.random
			})
			recorder := httptest.NewRecorder()
			app.Routes().ServeHTTP(recorder, httptest.NewRequest(http.MethodGet, "/api/color", nil))

			if recorder.Code != tt.wantStatus {
				t.Fatalf("status = %d, want %d", recorder.Code, tt.wantStatus)
			}
		})
	}
}
