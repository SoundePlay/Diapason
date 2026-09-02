# L'image de base ajoute le dépôt apt de Yarn (/etc/apt/sources.list.d/yarn.list)
# mais embarque uniquement l'ancienne clé de signature. Yarn ayant resigné son
# dépôt (NO_PUBKEY 62D54FD4003F6525), tout `apt-get update` échoue dans le
# conteneur — ce qui fait planter l'installation des features (docker-in-docker).
# Le binaire yarn est déjà présent dans l'image et le frontend utilise npm
# (package-lock.json) : on supprime simplement le dépôt.
ARG VARIANT=1-1.24-bookworm
FROM mcr.microsoft.com/devcontainers/go:${VARIANT}

RUN rm -f /etc/apt/sources.list.d/yarn.list \
    /usr/share/keyrings/yarn-archive-keyring.gpg \
 && rm -rf /var/lib/apt/lists/*
