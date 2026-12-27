## Summary

<!-- What does this change and why? Link issues with "Fixes #123". -->

## How was this verified?

<!-- Commands you ran and their results; manual checks; screenshots for UI changes. -->

- [ ] `server`: `npm run typecheck && npm run lint && npm test && npm run build`
- [ ] `client`: `npm run typecheck && npm run lint && npm test && npm run build`
- [ ] Added or updated tests for the behavior changed
- [ ] UI changes checked in light and dark themes, on mobile width, and with the keyboard

## Checklist

- [ ] No secrets, tokens or personal/candidate data in code, fixtures, logs or screenshots
- [ ] Business logic is in services; validation happens on the server
- [ ] Documentation and `CHANGELOG.md` (Unreleased) updated if behavior changed
- [ ] No renamed compatibility-sensitive identifiers (cookies, DB names, API routes, socket namespaces, calendar UIDs)
- [ ] New dependencies (if any) are justified and MIT-compatible
