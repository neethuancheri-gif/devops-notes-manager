# Notes Management System

[![Build, publish and deploy](https://github.com/neethuancheri-gif/devops-notes-manager/actions/workflows/ci-cd.yml/badge.svg)](https://github.com/neethuancheri-gif/devops-notes-manager/actions/workflows/ci-cd.yml)

A lightweight notes application used to demonstrate an end-to-end DevOps workflow: containerised services, an automated CI/CD pipeline, a container registry and cloud hosting on AWS EC2.

Users can create notes with a title, category and content, and browse them in a live list.

## Table of contents

- [Features](#features)
- [Architecture](#architecture)
- [Tech stack](#tech-stack)
- [Project structure](#project-structure)
- [API reference](#api-reference)
- [Run locally](#run-locally)
- [CI/CD pipeline](#cicd-pipeline)
- [Deploying to AWS EC2](#deploying-to-aws-ec2)
- [Verification](#verification)
- [Troubleshooting](#troubleshooting)
- [Limitations](#limitations)
- [Cleanup](#cleanup)

## Features

- Create notes with a title, category and content, with validation on the server.
- Live notes list, newest first, with a refresh button.
- Separate frontend and backend services, each in its own Docker image.
- Nginx reverse proxy: the backend is never exposed to the internet.
- Fully automated build, publish and deploy on every push to `main`.
- No database and no runtime dependencies: the backend uses only Node.js built-ins.

## Architecture

Only port 80 is exposed publicly. The backend listens on port 3000 inside the internal Docker network.

```
 Browser
    |  HTTP :80
    v
 AWS EC2 (Ubuntu 24.04)
    |
    v
 Nginx (frontend container, :80)
    |-- /       -> static files (index.html, style.css, script.js)
    |-- /api/*  -> proxy_pass http://backend:3000
                        |
                        v
                 Node.js backend (container, :3000, internal only)
                 in-memory notes array
```

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | HTML5, CSS3, vanilla JavaScript (`fetch`) |
| Backend | Node.js 22 native `http` module |
| Web server / proxy | Nginx (Alpine) |
| Containers | Docker, Docker Compose |
| Registry | GitHub Container Registry (GHCR) |
| CI/CD | GitHub Actions |
| Hosting | AWS EC2, Ubuntu Server 24.04 LTS |

## Project structure

```
devops-notes-manager/
├── .github/workflows/ci-cd.yml   # Build, publish and deploy pipeline
├── backend/
│   ├── Dockerfile
│   └── server.js                 # HTTP API with in-memory storage
├── frontend/
│   ├── Dockerfile
│   ├── index.html
│   ├── nginx.conf                # Static files + /api reverse proxy
│   ├── script.js
│   └── style.css
├── docker-compose.yml            # Local build and run
├── docker-compose.prod.yml       # Production: pulls images from GHCR
└── .gitignore
```

## API reference

All endpoints are reached through Nginx under `/api/`.

| Method | Path | Description |
|---|---|---|
| `GET` | `/api/health` | Health check. Returns `{"status":"ok","message":"Backend is healthy"}` |
| `GET` | `/api/notes` | Returns all notes as a JSON array |
| `POST` | `/api/notes` | Creates a note. Body must include `title`, `category` and `content` |

Example:

```bash
curl -X POST http://localhost:8080/api/notes \
  -H "Content-Type: application/json" \
  -d '{"title":"Standup","category":"Work","content":"Share blockers."}'
```

A successful request returns `201` with the created note. Missing fields or malformed JSON return `400` with an `error` message. Unknown routes return `404`.

## Run locally

Requires Docker with Docker Compose.

```bash
docker compose up --build
```

Open <http://localhost:8080>. Stop with `docker compose down`.

To run the backend alone without Docker (Node.js 18+):

```bash
node backend/server.js
curl http://localhost:3000/api/health
```

## CI/CD pipeline

The workflow in [`.github/workflows/ci-cd.yml`](.github/workflows/ci-cd.yml) runs on every push to `main` and can also be started manually. It:

1. Checks out the code.
2. Signs in to GHCR with the built-in `GITHUB_TOKEN`.
3. Builds and pushes `devops-notes-backend` and `devops-notes-frontend` images to `ghcr.io/<owner>/`.
4. Loads the SSH key and copies `docker-compose.prod.yml` to the EC2 instance.
5. Runs `docker compose pull` and `docker compose up -d` on the server, then prunes old images.

### Required repository secrets

Add these under **Settings → Secrets and variables → Actions**:

| Secret | Value |
|---|---|
| `EC2_HOST` | Public IPv4 address of the EC2 instance (no `http://`) |
| `EC2_USER` | `ubuntu` |
| `EC2_SSH_KEY` | Full contents of the private SSH key authorised on the instance |

## Deploying to AWS EC2

1. **Launch an instance:** Ubuntu Server 24.04 LTS, `t3.micro` or `t2.micro`.
2. **Security group inbound rules:**
   - TCP 22 from `0.0.0.0/0` (lets GitHub-hosted runners deploy over SSH)
   - TCP 80 from `0.0.0.0/0` (public web access)
   - Do not open port 3000.
3. **Install Docker Engine and the Compose plugin** using Docker's official apt repository, then run `sudo usermod -aG docker ubuntu` and reconnect.
4. **Authorise an SSH key:** add the public key to `~/.ssh/authorized_keys` on the instance and store the matching private key as the `EC2_SSH_KEY` secret.
5. **Make the GHCR packages public** (GitHub profile → Packages → package settings → Change visibility) if the server cannot pull them.
6. **Push to `main`** to trigger the pipeline.

## Verification

Replace `<EC2_PUBLIC_IP>` with your instance address:

| Check | URL |
|---|---|
| Frontend | `http://<EC2_PUBLIC_IP>/` |
| Health | `http://<EC2_PUBLIC_IP>/api/health` |
| Notes API | `http://<EC2_PUBLIC_IP>/api/notes` |

On the server:

```bash
docker compose -f ~/devops-notes-project/docker-compose.yml ps
docker compose -f ~/devops-notes-project/docker-compose.yml logs -f --tail=50
```

## Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| Website times out | Port 80 blocked, or browser forced HTTPS | Allow TCP 80 in the security group and use `http://` explicitly |
| Deploy step fails at copy | Wrong `EC2_HOST` or port 22 closed | Check the secret matches the current public IP and port 22 is open |
| `docker compose pull` denied | GHCR images are private | Set both packages to Public |
| `permission denied` on `docker.sock` | User not yet in the `docker` group | Run `sudo usermod -aG docker ubuntu`, log out and back in |
| EC2 IP changed | Instance was stopped and started | Update the `EC2_HOST` secret |

## Limitations

- Notes are stored in memory and are lost when the backend container restarts.
- There is no authentication, editing or deleting of notes.
- Traffic is plain HTTP; there is no TLS.
- Images are tagged `latest` only, so there is no versioned rollback.
- SSH is open to the world so hosted runners can reach the server. For production, restrict access and add a TLS-terminating proxy.

## Cleanup

When finished, terminate the EC2 instance (**EC2 → Instances → Instance state → Terminate**) to avoid ongoing charges for storage and public IPv4 addresses.
