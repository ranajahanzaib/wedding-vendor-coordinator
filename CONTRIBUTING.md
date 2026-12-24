# Contributing

Contributions are welcome. Please follow the [Code of Conduct](CODE_OF_CONDUCT.md).

## Development

See the [local setup guide](README.md#local-setup) to install dependencies and start the application.

Run the checks before opening a pull request.

```bash
pnpm typecheck
pnpm test
pnpm build
pnpm test:e2e
```

Browser tests require a running, seeded local instance and Chromium installed through Playwright. Use a disposable development database.

## Pull requests

- Describe the behavior changed and the reason for the change.
- Include tests for new behavior and bug fixes.
- Update documentation when setup or behavior changes.
- Keep changes focused and use descriptive commit messages.

Report ordinary bugs and feature requests through GitHub Issues. Follow the [security policy](.github/SECURITY.md) for vulnerabilities.
