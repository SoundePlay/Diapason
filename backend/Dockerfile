# --- build stage ---
FROM golang:1.24-alpine AS build
WORKDIR /src

COPY go.mod ./
RUN go mod download 2>/dev/null || true
COPY . .
RUN CGO_ENABLED=0 go build -o /out/server ./cmd/server

# --- runtime stage ---
FROM alpine:3.20
RUN apk add --no-cache ca-certificates && \
    adduser -D -u 10001 diapason
WORKDIR /app

COPY --from=build /out/server ./server
COPY --from=build /src/data ./data
RUN chown -R diapason:diapason /app
USER diapason

ENV DIAPASON_ADDR=:8080
ENV DIAPASON_DATA_DIR=/app/data
# Set to your deployed frontend origin in Coolify, e.g. https://diapason.example.com
ENV DIAPASON_ALLOWED_ORIGIN=*

EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s \
  CMD wget -qO- http://127.0.0.1:8080/healthz || exit 1

ENTRYPOINT ["./server"]
