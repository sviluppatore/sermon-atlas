#!/bin/bash
# Isolated loopback test only. A test cookie stands in for SSOwat's trusted variable.
set -eu
cd "$(dirname "$0")"
id=atlas-sso-test-$$
config=$(mktemp)
docker build -qt "$id" .
docker volume create "$id"
cleanup(){
    docker stop -t 1 "$id-web" "$id-node" >/dev/null 2>&1 || true
    for attempt in {1..20}; do
        if ! docker inspect "$id-node" >/dev/null 2>&1 && ! docker inspect "$id-web" >/dev/null 2>&1; then break; fi
        sleep 0.3
    done
    docker volume rm "$id" >/dev/null
    unlink "$config"
}
trap cleanup EXIT
docker run -d --rm --name "$id-web" -v "$id:/run/sermonatlas" -p 127.0.0.1::80 nginx:alpine
export ATLAS_TEST_ORIGIN=http://$(docker port "$id-web" 80/tcp)
docker exec "$id-web" chown 1000:101 /run/sermonatlas
docker run -d --rm --name "$id-node" --user 1000:101 -v "$id:/run/sermonatlas" -e ATLAS_ORIGIN="$ATLAS_TEST_ORIGIN" -e ATLAS_SSO_SOCKET=/run/sermonatlas/atlas.sock "$id"
{ echo 'server {listen 80;'; sed -e 's/__APP__/sermonatlas/g' -e 's/\$http_ynh_user/\$cookie_testuser/' conf/nginx.conf; echo '}'; } > "$config"
docker cp "$config" "$id-web":/etc/nginx/conf.d/default.conf
docker exec "$id-web" nginx -t
docker exec "$id-web" nginx -s reload
sleep 1
python3 ynh_test.py
