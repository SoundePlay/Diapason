package freesound

import "testing"

func TestPreviewURLPrefersHighQuality(t *testing.T) {
	cases := map[string]map[string]string{
		"hq": {"preview-hq-mp3": "hq", "preview-lq-mp3": "lq"},
		"lq": {"preview-lq-mp3": "lq"},
		"":   {},
	}
	for want, previews := range cases {
		if got := (Sound{Previews: previews}).PreviewURL(); got != want {
			t.Errorf("PreviewURL(%v) = %q, want %q", previews, got, want)
		}
	}
}
