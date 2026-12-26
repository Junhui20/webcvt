# CLI Usage

`@catlabtech/webcvt-cli` provides a command-line interface for one-off file conversions without writing any code. It runs in Node.js, so it covers the formats that need no browser API: subtitles, data files and ZIP/TAR archives. For images and for audio/video transcoding, use webcvt [in the browser](/guide/browser-usage).

## Installation

```bash
# Run directly without installing
npx @catlabtech/webcvt-cli [options] <input> <output>

# Or install globally
npm i -g @catlabtech/webcvt-cli
webcvt [options] <input> <output>
```

## Basic usage

```bash
# Convert a subtitle file
npx @catlabtech/webcvt-cli --from srt subtitles.srt subtitles.vtt

# Convert a data file
npx @catlabtech/webcvt-cli --from json data.json data.yaml

# Repackage an archive
npx @catlabtech/webcvt-cli files.zip files.tar
```

The output format is taken from the output file extension, or from `--to`.

The input format is detected from the file's content, never from its name. Text formats (subtitles, JSON, CSV, YAML, …) have no signature to detect, so they always need `--from`.

## Piped usage

Use `-` as the input path to read from stdin, and `-` as the output path to write to stdout. Writing to stdout needs `--to`:

```bash
# Read from stdin, write to a file
cat subtitles.srt | npx @catlabtech/webcvt-cli --from srt - subtitles.vtt

# Pipe between tools
cat data.json | npx @catlabtech/webcvt-cli --from json --to yaml - -
```

## Options

| Option | Description |
|---|---|
| `--from <hint>` | Input format, as an extension or MIME type (overrides detection) |
| `--to <hint>` | Output format, as an extension or MIME type (overrides the output extension) |
| `--list-formats` | List the installed backends |
| `-v`, `--verbose` | Print the chosen formats, backend and progress to stderr |
| `-h`, `--help` | Show help |
| `-V`, `--version` | Print version |

## Supported conversions

| Input | Output | Needs `--from` |
|---|---|---|
| `srt`, `vtt`, `ass`, `ssa`, `sub`, `mpl` | any of the same | yes |
| `json`, `yaml`, `toml`, `csv`, `tsv`, … | any of the same, if the data fits | yes |
| `zip`, `tar` | `tar`, `zip` | no |

Not every document fits every data format: a nested JSON object has no CSV form, for example, and is refused with `CROSS_FORMAT_SHAPE_ERROR`.

These do **not** work in the CLI, because Node.js lacks the browser APIs they need:

- Converting images, such as JPEG → WebP or SVG → PNG
- Converting audio or video, such as WAV → MP3 or MP4 → WebM

## Error handling

The CLI prints errors to stderr and exits with:

| Code | Meaning |
|---|---|
| `0` | Success |
| `1` | webcvt refused the conversion, for example an unknown format or no backend for the pair |
| `2` | Bad usage, or an unexpected error such as a missing file or a missing browser API |

```bash
npx @catlabtech/webcvt-cli subtitles.srt subtitles.vtt
# stderr: webcvt: UNSUPPORTED_FORMAT: Unsupported input format: "(unknown)". …
# exit code: 1 — add --from srt
```

Set `WEBCVT_DEBUG=1` to get a stack trace for unexpected errors.
