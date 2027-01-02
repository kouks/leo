# leo-proxy: the one way out of the network that agents and checks are on. `pnpm docker:build` makes it.
FROM alpine:3.25.1@sha256:deacde40308b959536d03736c06b3d40e090189155a25fe244ec5c606cf9dc2e
RUN apk add --no-cache tinyproxy=1.11.3-r0
COPY tinyproxy.conf allowlist /etc/tinyproxy/
USER tinyproxy
CMD ["tinyproxy", "-d", "-c", "/etc/tinyproxy/tinyproxy.conf"]
