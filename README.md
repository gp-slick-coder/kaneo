<p align="center">
  <a href="https://kaneo.app">
    <img src="https://assets.kaneo.app/logo-text.png" alt="Kaneo's logo" width="300" />
  </a>
</p>

<div align="center">

[![license](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![AI-friendly contributions](https://img.shields.io/badge/contributions-AI--friendly-brightgreen)](AI_POLICY.md)

</div>

# Kaneo, self-hosted fork

A fork of [Kaneo](https://kaneo.app) ([usekaneo/kaneo](https://github.com/usekaneo/kaneo)) for self-hosting with Docker.

- Upstream `main` is merged into this fork daily. Fork changes sit on top.
- The image is built from this fork's `main`: `ghcr.io/gp-slick-coder/kaneo`.

## Run with Docker Compose

1. Create a directory with a `compose.yml`:

   ```yaml
   services:
     postgres:
       image: postgres:16-alpine
       environment:
         POSTGRES_USER: ${POSTGRES_USER:-kaneo}
         POSTGRES_DB: ${POSTGRES_DB:-kaneo}
         POSTGRES_PASSWORD: ${POSTGRES_PASSWORD:?Set POSTGRES_PASSWORD in .env}
       volumes:
         - postgres_data:/var/lib/postgresql/data
       restart: unless-stopped
       healthcheck:
         test: ["CMD-SHELL", 'pg_isready -U "$${POSTGRES_USER}" -d "$${POSTGRES_DB}"']
         interval: 10s
         timeout: 5s
         retries: 5

     kaneo:
       image: ghcr.io/gp-slick-coder/kaneo:${KANEO_IMAGE_TAG:-latest}
       ports:
         - "127.0.0.1:5173:5173"
       env_file:
         - .env
       depends_on:
         postgres:
           condition: service_healthy
       restart: unless-stopped

   volumes:
     postgres_data:
   ```

2. Create a `.env` beside it. Generate both secrets with `openssl rand -hex 32`:

   ```env
   KANEO_CLIENT_URL=http://localhost:5173
   POSTGRES_DB=kaneo
   POSTGRES_USER=kaneo
   POSTGRES_PASSWORD=replace-with-a-generated-secret
   AUTH_SECRET=replace-with-another-generated-secret
   ```

3. Start it and open http://localhost:5173:

   ```bash
   docker compose up -d
   ```

Image tags: `latest`, `<upstream version>-gp.<build>` and `sha-<commit>`. Pin one of the last two in `KANEO_IMAGE_TAG` to avoid surprise upgrades. The image is `linux/amd64` only.

Reverse proxy, email, SSO, backups and all other settings: see the upstream [installation docs](https://kaneo.app/docs/core/installation). They apply unchanged, only the image differs.

## Contributing

Contributions are welcome, and so is AI. Use any AI tools or agents you like, for code, issues and PR descriptions alike. Fully agent-made PRs are fine. No approved issue or voucher needed.

- How to contribute: [CONTRIBUTING.md](CONTRIBUTING.md)
- AI rules: [AI_POLICY.md](AI_POLICY.md)
- Local setup: [ENVIRONMENT_SETUP.md](ENVIRONMENT_SETUP.md)
- Bugs and ideas: [issues](https://github.com/gp-slick-coder/kaneo/issues)

## License

MIT, see [LICENSE](LICENSE).
