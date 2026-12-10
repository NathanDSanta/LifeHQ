# syntax=docker/dockerfile:1
# lifehq-server: a small static binary on an empty image, running as a non-root user.

FROM rust:1-alpine AS build
RUN apk add --no-cache musl-dev
WORKDIR /src
# Build the dependencies first, so code changes rebuild in seconds.
COPY Cargo.toml Cargo.lock ./
RUN mkdir src && echo 'fn main() {}' > src/main.rs && touch src/lib.rs \
    && cargo build --release --locked && rm -rf src
COPY src ./src
RUN touch src/main.rs src/lib.rs && cargo build --release --locked \
    && mkdir /data

FROM scratch
COPY --from=build /src/target/release/lifehq-server /lifehq-server
COPY --from=build --chown=10001:10001 /data /data
USER 10001:10001
ENV LIFEHQ_ADDR=0.0.0.0:8787 \
    LIFEHQ_DATA=/data
EXPOSE 8787
VOLUME ["/data"]
HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
    CMD ["/lifehq-server", "healthcheck"]
ENTRYPOINT ["/lifehq-server"]
