package main

import (
	"flag"
	"fmt"
	"log"
	"os"
	"path/filepath"
	"strings"

	"github.com/soundeplay/diapason/backend/internal/audiomanifest"
	"github.com/soundeplay/diapason/backend/internal/demux"
	"github.com/soundeplay/diapason/backend/internal/zenodo"
)

type options struct {
	record, outDir, onlyFiles, manifestPath, sourceLabel string
	demux                                                bool
}

type importer struct {
	options
	client  zenodo.Client
	license string
}

func parseOptions() options {
	var o options
	flag.StringVar(&o.record, "record", "", "Zenodo record id (required), e.g. 1117372 for MUSDB18")
	flag.StringVar(&o.outDir, "out", "./imports/zenodo", "directory to save downloaded files into")
	flag.StringVar(&o.onlyFiles, "files", "", "comma-separated list of file keys to download (default: all files in the record)")
	flag.BoolVar(&o.demux, "demux", true, "demux .stem.mp4 files into separate WAV stems via ffmpeg")
	flag.StringVar(&o.manifestPath, "manifest", "../frontend/public/audio/SOURCES.json", "path to the provenance manifest to append to")
	flag.StringVar(&o.sourceLabel, "source-label", "zenodo", `manifest "source" label, e.g. "zenodo:musdb18" or "zenodo:medleydb"`)
	flag.Parse()
	if o.record == "" {
		fmt.Fprintln(os.Stderr, "error: -record is required")
		flag.Usage()
		os.Exit(2)
	}
	return o
}

func main() {
	if err := run(parseOptions(), zenodo.Client{Token: os.Getenv("ZENODO_ACCESS_TOKEN")}); err != nil {
		log.Fatal(err)
	}
}

func run(o options, client zenodo.Client) error {
	if err := os.MkdirAll(o.outDir, 0o755); err != nil {
		return fmt.Errorf("mkdir %s: %w", o.outDir, err)
	}
	found, err := client.Record(o.record)
	if err != nil {
		return fmt.Errorf("fetch record %s: %w", o.record, err)
	}
	fmt.Printf("record %s: %q (%d files, license %s)\n", o.record, found.Metadata.Title, len(found.Files), found.Metadata.License.ID)
	o.demux = canDemux(o.demux)
	in := importer{options: o, client: client, license: found.Metadata.License.ID}
	return in.record(in.importAll(wantedFiles(found.Files, o.onlyFiles)))
}

func canDemux(requested bool) bool {
	if requested && !demux.Available() {
		fmt.Println("warning: ffmpeg not found on PATH, .stem.mp4 files will be downloaded but not demuxed — install ffmpeg and re-run, or demux manually")
		return false
	}
	return requested
}

func wantedFiles(files []zenodo.File, only string) []zenodo.File {
	if only == "" {
		return files
	}
	wanted := map[string]bool{}
	for _, key := range strings.Split(only, ",") {
		wanted[strings.TrimSpace(key)] = true
	}
	var kept []zenodo.File
	for _, file := range files {
		if wanted[file.Key] {
			kept = append(kept, file)
		}
	}
	return kept
}

func (in importer) importAll(files []zenodo.File) []audiomanifest.Entry {
	var entries []audiomanifest.Entry
	for _, file := range files {
		for _, path := range in.importFile(file) {
			entries = append(entries, zenodo.ManifestEntry(in.sourceLabel, in.options.record, path, in.license))
		}
	}
	return entries
}

func (in importer) importFile(file zenodo.File) []string {
	destPath := filepath.Join(in.outDir, file.Key)
	if err := in.client.Download(in.options.record, file.Key, destPath); err != nil {
		fmt.Printf("  FAILED %s: %v\n", file.Key, err)
		return nil
	}
	fmt.Printf("  saved %s (%d bytes)\n", destPath, file.Size)
	if in.demux && demux.IsStemFile(file.Key) {
		return demuxOrKeep(destPath)
	}
	return []string{destPath}
}

func demuxOrKeep(path string) []string {
	stems, err := demux.Stems(path)
	if err != nil {
		fmt.Printf("    demux failed: %v\n", err)
		return []string{path}
	}
	for _, stem := range stems {
		fmt.Printf("    demuxed -> %s\n", stem)
	}
	return stems
}

func (in importer) record(entries []audiomanifest.Entry) error {
	if len(entries) == 0 {
		fmt.Println("nothing downloaded, manifest unchanged")
		return nil
	}
	if err := audiomanifest.Append(in.manifestPath, entries...); err != nil {
		return fmt.Errorf("append manifest: %w", err)
	}
	fmt.Printf("appended %d entries to %s\n", len(entries), in.manifestPath)
	fmt.Println("Next: these are raw stems, not exercises — build known-ground-truth mixes from them (e.g. drums+bass only, or +vocals) and hand-author entries in frontend/src/data/exercises/<module>.json (see docs/METADATA_SCHEMA.md).")
	return nil
}
