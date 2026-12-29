FROM rust:1.101.0-alpine AS builder
WORKDIR /src
COPY Cargo.toml Cargo.lock build.rs ./
COPY src/ src/
COPY web/ web/
RUN --mount=type=secret,id=proxy_ca --mount=type=cache,target=/usr/local/cargo/registry \
    --mount=type=cache,target=/src/target \
    if [ -f /run/secrets/proxy_ca ]; then export CARGO_HTTP_CAINFO=/run/secrets/proxy_ca; fi && \
    cargo build --locked --release && \
    cp target/release/staridx /staridx && \
    mkdir -p /data && chown 10001:10001 /data && chmod 700 /data

FROM scratch
COPY --from=builder /staridx /staridx
COPY --from=builder --chown=10001:10001 /data /data
USER 10001:10001
ENV STARIDX_LISTEN=0.0.0.0:18181 STARIDX_DATA=/data
EXPOSE 18181
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 CMD ["/staridx","healthcheck"]
ENTRYPOINT ["/staridx"]
