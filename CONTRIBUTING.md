# Contributing to Vendiac Solid

Thanks for helping improve Vendiac Solid.

## Before you start

- Open an issue to discuss larger changes before you write code.
- Keep `@vendiac/solid` consistent with the real Vendiac Solid platform: Solid files are standard HTML, CSS and JavaScript, and sections read store data from `window.VendiacStore`. See https://vendiac.github.io/solid/.

## Workflow

1. Fork the repository and create a branch from `main`.
2. Install dependencies with `npm ci`.
3. Make your change in `src/` and add or update tests in `test/`.
4. If the change affects the documentation or playground, update `docs/`.
5. Run `npm test`. Every test must pass.
6. Open a pull request that explains what changed and why.

## Style

- TypeScript with `strict` mode, no runtime dependencies.
- Public functions get a short doc comment.
- Do not add generated icons or brand assets to the documentation.

## Reporting bugs

Open an issue with the Solid file or code that shows the problem, what you expected, and what happened.

## License

By contributing, you agree that your contributions are licensed under the MIT License.
