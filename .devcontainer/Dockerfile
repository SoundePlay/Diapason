ARG VARIANT=1-1.24-bookworm
FROM mcr.microsoft.com/devcontainers/go:${VARIANT}

RUN rm -f /etc/apt/sources.list.d/yarn.list \
    /usr/share/keyrings/yarn-archive-keyring.gpg \
 && rm -rf /var/lib/apt/lists/*
