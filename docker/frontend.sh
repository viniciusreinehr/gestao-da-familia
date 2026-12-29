#!/bin/sh
set -eu

if [ "$(id -u)" = 0 ]; then
    uid=${LOCAL_UID:-1000}
    gid=${LOCAL_GID:-1000}
    chown -R "$uid:$gid" /workspace/node_modules
    if [ -d /workspace/public/assets ]; then
        chown -R "$uid:$gid" /workspace/public/assets
    fi
    if [ -f /workspace/public/index.html ]; then
        chown "$uid:$gid" /workspace/public/index.html
    fi
    exec su-exec "$uid:$gid" env HOME=/tmp sh /workspace/docker/frontend.sh "$@"
fi

exec "$@"
