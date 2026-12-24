package audiomanifest

import (
	"path/filepath"
	"testing"
)

func TestRelativePath(t *testing.T) {
	inside := filepath.Join("..", "frontend", "public", "audio", "choir", "a.mp3")
	if got, want := RelativePath(inside), filepath.Join("choir", "a.mp3"); got != want {
		t.Errorf("RelativePath(%q) = %q, want %q", inside, got, want)
	}
	outside := filepath.Join("imports", "a.mp3")
	if got := RelativePath(outside); got != outside {
		t.Errorf("RelativePath(%q) = %q, want it unchanged", outside, got)
	}
}

func TestAppendKeepsEarlierEntries(t *testing.T) {
	path := filepath.Join(t.TempDir(), "SOURCES.json")
	for _, file := range []string{"a.mp3", "b.mp3"} {
		if err := Append(path, Entry{File: file}); err != nil {
			t.Fatal(err)
		}
	}
	entries, err := Load(path)
	if err != nil {
		t.Fatal(err)
	}
	if len(entries) != 2 || entries[0].File != "a.mp3" || entries[1].File != "b.mp3" {
		t.Errorf("entries = %+v", entries)
	}
}
