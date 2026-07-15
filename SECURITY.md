# Security Policy

## Reporting a vulnerability

Please report security issues responsibly and privately to:

**security@whisper.security**

Include enough detail to reproduce the issue. We will acknowledge your report, work
with you on a fix and disclosure timeline, and credit you if you wish. Please do not open
a public issue for security-sensitive reports.

## What this package is

`whisper-pi` is a thin Pi extension: on start it launches the `whisper` CLI's MCP server
(`whisper mcp`) and registers its tools with Pi. It ships no network service and no
credentials of its own - your Whisper API key is read by the `whisper` CLI (via
`whisper login`, `WHISPER_API_KEY`, or `--key`), never by this extension. If the CLI is
not installed, the extension is a silent no-op.

Verifying the `whisper` binary itself (SHA-256 + PGP signature) is covered by the CLI's
own security policy: <https://github.com/whisper-sec/whisper-cli/blob/main/SECURITY.md>.

## Supported versions

Security fixes target the latest published version. Please upgrade to the most recent
release of both `whisper-pi` and the `whisper` CLI before reporting an issue.
