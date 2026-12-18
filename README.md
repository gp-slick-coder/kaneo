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

> [!IMPORTANT]
> **Images in tasks and comments need S3 storage.** Without it, uploading or pasting images (and other attachments) does not work. Set up [Silo](https://kaneo.app/docs/core/installation/silo) or another S3-compatible store, see [step 4](#run-with-docker-compose).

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
       # .env must contain the S3_* settings (step 4), otherwise
       # image uploads and pasted images in the editor do not work.
       env_file:
         - .env
       depends_on:
         postgres:
           condition: service_healthy
       restart: unless-stopped

     # S3 storage for images and attachments (step 4). Without it,
     # uploading or pasting images into tasks and comments fails.
     silo:
       image: docker.io/pgsty/silo:RELEASE.2026-09-16T00-00-00Z
       command: server /data --console-address ":9001"
       env_file:
         - silo.env
       ports:
         - "127.0.0.1:9000:9000" # S3 API, publish via HTTPS (e.g. files.example.com)
         - "127.0.0.1:9001:9001" # admin console, keep private
       volumes:
         - silo_data:/data
       restart: unless-stopped

   volumes:
     postgres_data:
     silo_data:
   ```

2. Create a `.env` beside it. Generate both secrets with `openssl rand -hex 32`:

   ```env
   KANEO_CLIENT_URL=http://localhost:5173
   POSTGRES_DB=kaneo
   POSTGRES_USER=kaneo
   POSTGRES_PASSWORD=replace-with-a-generated-secret
   AUTH_SECRET=replace-with-another-generated-secret
   ```

3. Create a `silo.env` for the storage admin (secret again from `openssl rand -hex 32`):

   ```env
   MINIO_ROOT_USER=silo-admin
   MINIO_ROOT_PASSWORD=replace-with-a-generated-secret
   MINIO_API_CORS_ALLOW_ORIGIN=http://localhost:5173
   ```

   Set the CORS origin to your exact Kaneo URL.

4. Connect the storage. **Required for images:** without these settings, uploading or pasting images fails.
   1. Publish the S3 API (port 9000) under its own HTTPS hostname, e.g. `files.example.com`. Both the Kaneo container and every user's browser must reach it. `localhost` or `http://silo:9000` do not work.
   2. In the Silo console (port 9001), create a private bucket `kaneo-uploads` and a dedicated user with access to it. Policy and proxy example: [Silo guide](https://kaneo.app/docs/core/installation/silo).
   3. Add to `.env`:

      ```env
      S3_ENDPOINT=https://files.example.com
      S3_BUCKET=kaneo-uploads
      S3_ACCESS_KEY_ID=your-kaneo-user-access-key
      S3_SECRET_ACCESS_KEY=your-kaneo-user-secret
      S3_REGION=us-east-1
      S3_FORCE_PATH_STYLE=true
      ```

5. Start it and open http://localhost:5173:

   ```bash
   docker compose up -d
   ```

   Check uploads: paste an image into a task description and reload the page.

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
