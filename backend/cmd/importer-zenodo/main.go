// Command importer-zenodo downloads files from a Zenodo record — used for
// MUSDB18 and MedleyDB, both hosted there. Access to those two specific
// datasets is gated: request it on the dataset's Zenodo page first (manual
// approval by the maintainers), then pass the access token this tool needs
// via ZENODO_ACCESS_TOKEN. Public Zenodo records need no token.
//
// MUSDB18 ships tracks as Native Instruments ".stem.mp4" containers with 5
// audio streams muxed together (0=mixture, 1=drums, 2=bass, 3=other,
// 4=vocals — see https://sigsep.github.io/datasets/musdb.html). This tool
// demuxes those with ffmpeg if present; if ffmpeg isn't installed it still
// downloads the .stem.mp4 untouched and tells you what to do.
//
// Usage:
//
//	# MUSDB18 record: https://zenodo.org/records/1117372 (request access there first)
//	export ZENODO_ACCESS_TOKEN=xxxx   # only needed for gated records
//	go run ./cmd/importer-zenodo -record 1117372 -out ./imports/musdb18 -files "track01.stem.mp4"
package main

import (
	"encoding/json"
	"flag"
	"fmt"
	"io"
	"log"
	"net/http"
	"net/url"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"time"

	"github.com/soundeplay/diapason/backend/internal/audiomanifest"
)

// MUSDB18's fixed stream order within a .stem.mp4 container.
var musdb18StemNames = []string{"mixture", "drums", "bass", "other", "vocals"}

type recordResponse struct {
	Metadata struct {
		Title   string `json:"title"`
		License struct {
			ID string `json:"id"`
		} `json:"license"`
	} `json:"metadata"`
	Files []struct {
		Key   string `json:"key"`
		Size  int64  `json:"size"`
		Links struct {
			Self string `json:"self"`
		} `json:"links"`
	} `json:"files"`
}

func main() {
	record := flag.String("record", "", "Zenodo record id (required), e.g. 1117372 for MUSDB18")
	outDir := flag.String("out", "./imports/zenodo", "directory to save downloaded files into")
	onlyFiles := flag.String("files", "", "comma-separated list of file keys to download (default: all files in the record)")
	demux := flag.Bool("demux", true, "demux .stem.mp4 files into separate WAV stems via ffmpeg")
	manifestPath := flag.String("manifest", "../frontend/public/audio/SOURCES.json", "path to the provenance manifest to append to")
	sourceLabel := flag.String("source-label", "zenodo", `manifest "source" label, e.g. "zenodo:musdb18" or "zenodo:medleydb"`)
	flag.Parse()

	if *record == "" {
		fmt.Fprintln(os.Stderr, "error: -record is required")
		flag.Usage()
		os.Exit(2)
	}
	token := os.Getenv("ZENODO_ACCESS_TOKEN")

	if err := os.MkdirAll(*outDir, 0o755); err != nil {
		log.Fatalf("mkdir %s: %v", *outDir, err)
	}

	rec, err := fetchRecord(*record, token)
	if err != nil {
		log.Fatalf("fetch record %s: %v", *record, err)
	}
	fmt.Printf("record %s: %q (%d files, license %s)\n", *record, rec.Metadata.Title, len(rec.Files), rec.Metadata.License.ID)

	wanted := map[string]bool{}
	if *onlyFiles != "" {
		for _, f := range strings.Split(*onlyFiles, ",") {
			wanted[strings.TrimSpace(f)] = true
		}
	}

	ffmpegAvailable := *demux && ffmpegExists()
	if *demux && !ffmpegAvailable {
		fmt.Println("warning: ffmpeg not found on PATH, .stem.mp4 files will be downloaded but not demuxed — install ffmpeg and re-run, or demux manually")
	}

	var entries []audiomanifest.Entry
	for _, f := range rec.Files {
		if len(wanted) > 0 && !wanted[f.Key] {
			continue
		}
		destPath := filepath.Join(*outDir, f.Key)
		downloadURL := directDownloadURL(*record, f.Key)
		if err := downloadFile(downloadURL, token, destPath); err != nil {
			fmt.Printf("  FAILED %s: %v\n", f.Key, err)
			continue
		}
		fmt.Printf("  saved %s (%d bytes)\n", destPath, f.Size)

		if strings.HasSuffix(f.Key, ".stem.mp4") && ffmpegAvailable {
			stems, err := demuxStems(destPath)
			if err != nil {
				fmt.Printf("    demux failed: %v\n", err)
			} else {
				for _, s := range stems {
					entries = append(entries, manifestEntry(*sourceLabel, *record, s, rec.Metadata.License.ID))
					fmt.Printf("    demuxed -> %s\n", s)
				}
				continue // don't also record the raw .stem.mp4 below
			}
		}
		entries = append(entries, manifestEntry(*sourceLabel, *record, destPath, rec.Metadata.License.ID))
	}

	if len(entries) == 0 {
		fmt.Println("nothing downloaded, manifest unchanged")
		return
	}
	if err := audiomanifest.Append(*manifestPath, entries...); err != nil {
		log.Fatalf("append manifest: %v", err)
	}
	fmt.Printf("appended %d entries to %s\n", len(entries), *manifestPath)
	fmt.Println("Next: these are raw stems, not exercises — build known-ground-truth mixes from them (e.g. drums+bass only, or +vocals) and hand-author entries in frontend/src/data/exercises/<module>.json (see docs/METADATA_SCHEMA.md).")
}

func fetchRecord(record, token string) (*recordResponse, error) {
	u := fmt.Sprintf("https://zenodo.org/api/records/%s", url.PathEscape(record))
	res, err := get(u, token)
	if err != nil {
		return nil, err
	}
	defer res.Body.Close()
	if res.StatusCode != http.StatusOK {
		body, _ := io.ReadAll(res.Body)
		return nil, fmt.Errorf("HTTP %d: %s (if this record is access-restricted, request access on its Zenodo page first, then set ZENODO_ACCESS_TOKEN)", res.StatusCode, string(body))
	}
	var rec recordResponse
	if err := json.NewDecoder(res.Body).Decode(&rec); err != nil {
		return nil, err
	}
	return &rec, nil
}

// directDownloadURL uses Zenodo's stable public download URL pattern
// rather than trusting the record API's `links.self`, since that field's
// shape has changed across Zenodo API versions.
// get sends the token as a Bearer header rather than ?access_token=, which
// keeps it out of URLs and logs. Public records need no token.
func get(u, token string) (*http.Response, error) {
	req, err := http.NewRequest(http.MethodGet, u, nil)
	if err != nil {
		return nil, err
	}
	if token != "" {
		req.Header.Set("Authorization", "Bearer "+token)
	}
	return http.DefaultClient.Do(req)
}

func directDownloadURL(record, key string) string {
	u := fmt.Sprintf("https://zenodo.org/records/%s/files/%s?download=1", url.PathEscape(record), url.PathEscape(key))
	return u
}

func downloadFile(rawURL, token, destPath string) error {
	res, err := get(rawURL, token)
	if err != nil {
		return err
	}
	defer res.Body.Close()
	if res.StatusCode != http.StatusOK {
		return fmt.Errorf("HTTP %d", res.StatusCode)
	}
	out, err := os.Create(destPath)
	if err != nil {
		return err
	}
	defer out.Close()
	_, err = io.Copy(out, res.Body)
	return err
}

func ffmpegExists() bool {
	_, err := exec.LookPath("ffmpeg")
	return err == nil
}

// demuxStems splits a MUSDB18 .stem.mp4 into 5 WAV files, one per stream,
// named "<basename>.<stemname>.wav" next to the source file.
func demuxStems(stemMP4Path string) ([]string, error) {
	base := strings.TrimSuffix(stemMP4Path, ".stem.mp4")
	var outputs []string
	for i, name := range musdb18StemNames {
		outPath := fmt.Sprintf("%s.%s.wav", base, name)
		cmd := exec.Command("ffmpeg", "-y", "-i", stemMP4Path, "-map", fmt.Sprintf("0:a:%d", i), outPath)
		if out, err := cmd.CombinedOutput(); err != nil {
			return outputs, fmt.Errorf("ffmpeg stream %d (%s): %w\n%s", i, name, err, out)
		}
		outputs = append(outputs, outPath)
	}
	return outputs, nil
}

func manifestEntry(sourceLabel, record, filePath, license string) audiomanifest.Entry {
	return audiomanifest.Entry{
		File:         relativeToDataAudio(filePath),
		Source:       sourceLabel,
		SourceID:     record,
		SourceURL:    fmt.Sprintf("https://zenodo.org/records/%s", record),
		License:      license,
		DownloadedAt: time.Now().UTC().Format(time.RFC3339),
		Reviewed:     false,
	}
}

func relativeToDataAudio(path string) string {
	marker := "public" + string(filepath.Separator) + "audio" + string(filepath.Separator)
	if idx := strings.Index(path, marker); idx != -1 {
		return path[idx+len(marker):]
	}
	return path
}
