# Security Policy

## Supported Versions

| Version | Supported          |
| ------- | ------------------ |
| 0.x.x   | :white_check_mark: |

## Reporting Security Vulnerabilities

If you discover a security vulnerability in AgileGamifAI, please report it responsibly:

### How to Report

- **Email**: Create an issue in this repository and tag it as `security`
- **Private Disclosure**: For sensitive issues, contact the maintainers directly through GitHub
- **Include**: Clear description, steps to reproduce, and potential impact

### What to Expect

- **Acknowledgment**: Within 48 hours
- **Initial Assessment**: Within 5 business days
- **Resolution Timeline**: Varies by severity, but we aim for prompt fixes
- **Credit**: Security researchers will be credited unless they prefer to remain anonymous

### Security Best Practices

**For Users:**

- Use the latest version of AgileGamifAI
- Keep your environment variables secure
- Report suspicious behavior immediately

**For Developers:**

- Never commit `.env` files or real credentials
- Store `HF_ACCESS_TOKEN` and `DATABASE_URL` in Netlify as server-side environment variables
- Never put secrets in `VITE_*` variables; Vite exposes them to the browser

### Credential History

The affected legacy credentials were rotated or are no longer used. A previously tracked
`.env` file may remain in repository history and the shared history has not been rewritten;
that residual exposure is accepted, and the values from old revisions must not be reused.

## Security Updates

Security updates will be released as patch versions and documented in the changelog.
