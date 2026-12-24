package demux

import (
	"fmt"
	"os/exec"
	"strings"
)

var stemNames = []string{"mixture", "drums", "bass", "other", "vocals"}

func Available() bool {
	_, err := exec.LookPath("ffmpeg")
	return err == nil
}

func IsStemFile(name string) bool {
	return strings.HasSuffix(name, ".stem.mp4")
}

func Stems(path string) ([]string, error) {
	base := strings.TrimSuffix(path, ".stem.mp4")
	var outputs []string
	for i, name := range stemNames {
		output := fmt.Sprintf("%s.%s.wav", base, name)
		if err := extract(path, i, output); err != nil {
			return outputs, fmt.Errorf("ffmpeg stream %d (%s): %w", i, name, err)
		}
		outputs = append(outputs, output)
	}
	return outputs, nil
}

func extract(input string, stream int, output string) error {
	cmd := exec.Command("ffmpeg", "-y", "-i", input, "-map", fmt.Sprintf("0:a:%d", stream), output)
	if out, err := cmd.CombinedOutput(); err != nil {
		return fmt.Errorf("%w\n%s", err, out)
	}
	return nil
}
