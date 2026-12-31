#!/bin/bash

atlas_install_files() {
    local file
    for file in server.mjs SermonAtlas.html sw.js manifest.webmanifest icon192.png icon512.png; do
        install -m 0444 "../$file" "$install_dir/$file"
    done
    chmod 700 "$data_dir"
    chown "$app:$app" "$data_dir"
}

atlas_start() {
    ynh_config_add_systemd
    yunohost service add "$app" --description="Sermon Atlas"
    ynh_systemctl --service="$app" --action=start
    for attempt in {1..30}; do
        if [[ -S "/run/$app/atlas.sock" ]]; then return 0; fi
        sleep 1
    done
    ynh_die "Sermon Atlas failed to start. Check the systemd service log."
}
