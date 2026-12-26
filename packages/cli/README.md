# @catlabtech/webcvt-cli

Command-line interface for [webcvt](https://github.com/Junhui20/webcvt). It runs in Node.js and converts the formats that need no browser API: subtitles, data files and ZIP/TAR archives.

## Usage

```bash
npx @catlabtech/webcvt-cli --from srt subtitles.srt subtitles.vtt
npx @catlabtech/webcvt-cli --from json data.json data.yaml
npx @catlabtech/webcvt-cli files.zip files.tar
```

Or install it with `npm i -g @catlabtech/webcvt-cli` and run `webcvt`.

- Text formats have no signature to detect, so they always need `--from`.
- Use `-` for stdin or stdout; writing to stdout needs `--to`.
- Converting images, audio or video needs browser APIs, so it does not work here. Use the [browser packages](https://github.com/Junhui20/webcvt#readme) for those.

`webcvt --help` lists every option. See the [CLI guide](https://github.com/Junhui20/webcvt/blob/main/apps/docs/guide/cli-usage.md) for exit codes and supported conversions.

## Implementation references

This package is original work, written against the [Node.js](https://nodejs.org/api/) documentation for files, streams and processes. The argument parser is hand-written, with no CLI framework. Format detection and conversion come from `@catlabtech/webcvt-core` and the backend packages; see their READMEs for the specifications they follow.

## License

MIT
