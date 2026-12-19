# Security policy

## Supported versions

Security fixes are provided for the latest release. ClyTrade is currently pre-1.0 (0.x); older releases are not supported. Once 1.0 ships, support will follow the latest stable line.

## Reporting a vulnerability

Please report suspected vulnerabilities privately using GitHub's private vulnerability reporting for this repository (Security → Report a vulnerability). Include the affected version, steps to reproduce, impact, and any relevant logs or files. Do not include real trading data, backups, or API keys in a report.

Please do not open a public issue for a security report. You can expect an initial acknowledgement within a few days; fixes are handled in a private advisory when appropriate and documented in the changelog after release.

## Scope

ClyTrade stores all journal, portfolio and settings data locally in the browser or app webview. The optional CoinGecko Demo key is stored on the device, excluded from backups, and only sent to CoinGecko; public price requests contact Binance and CoinGecko when price fetching is enabled. The Windows installer is unsigned; verify downloads against the official GitHub release and its `SHA256SUMS` file.
