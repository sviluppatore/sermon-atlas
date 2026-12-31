# Church deployment on an existing Docker host

Using **Nginx Proxy Manager**? Start with the [NPM setup guide](NGINX-PROXY-MANAGER.md) for steps 1 and 2, then return here for account provisioning.
Use the Docker guest already running under Proxmox. No changes to the hypervisor are needed. The Node 24 service serves the installable app and a SQLite database. It expects a dedicated HTTPS hostname at the root path. It has no third-party API or external database dependency.

## 1. Launch the service

From the Docker host, use a stable directory and Compose project name. Substitute the real hostname.

```sh
git clone https://github.com/sviluppatore/sermon-atlas.git
cd sermon-atlas
printf '%s\n' 'ATLAS_ORIGIN=https://atlas.example.org' > .env
docker compose -p sermon-atlas up -d --build
docker compose -p sermon-atlas ps
```

The deployment ZIP contains the same runtime files. If using it, extract it in a dedicated directory and run the commands starting with the .env step. The prebuilt HTML must be the empty release from this repository. Never deploy a populated offline copy.

## 2. Configure the existing HTTPS reverse proxy

Use a valid certificate trusted by the phones and tablets. Set ATLAS_ORIGIN to exactly the browser-facing origin without a trailing slash. Route the entire hostname to the service. Preserve the browser Origin and Authorization headers. Disable proxy caching, HTML modification and request body logging. Allow up to 64 MiB per request. Restrict access to the church network or VPN where possible.

- **Proxy process on the same host** — the default upstream is http://127.0.0.1:8787.
- **Proxy container** — join the existing proxy network using the optional override below. Use http://atlas:8080 as upstream and retain the loopback-only host binding.
- **Separate proxy machine** — add ATLAS_BIND with the Docker host’s private address to .env and recreate the service. Limit access to that port to the proxy using Docker-aware firewall rules. Use a trusted private network or encrypted tunnel between machines.

Example for an existing Docker proxy network. Replace proxy-network with the real external network name in compose.override.yaml.

```yaml
services:
  atlas:
    networks: [default, proxy]
networks:
  proxy:
    external: true
    name: proxy-network
```

Example Nginx location inside the existing HTTPS virtual host. Adjust the upstream as described above.

```nginx
location / {
    client_max_body_size 64m;
    proxy_cache off;
    proxy_set_header Host $host;
    proxy_set_header Authorization $http_authorization;
    proxy_set_header X-Forwarded-Proto https;
    proxy_pass http://127.0.0.1:8787;
}
```

The public shell contains no sermons. An unauthenticated GET to /api/library must return 401. Do not expose Docker, SQLite, Proxmox or an unauthenticated data volume through the proxy.

## 3. Provision one key per person

```sh
docker compose -p sermon-atlas exec -T atlas node server.mjs issue pastor
docker compose -p sermon-atlas exec -T atlas node server.mjs issue assistant
```

Each command prints a new random access key once. Deliver it privately and keep it in a password manager. Reissuing a name invalidates its previous key. Revocation blocks future server access and retains account data.

```sh
docker compose -p sermon-atlas exec -T atlas node server.mjs revoke assistant
```

Every account can edit all shared sermons. Personal data is separated by account at the API, with no end-to-end encryption. Administrators with database access can read it. Protect the volume and backups. Use a separate OS account or browser profile per person. Offline data remains readable on that device after disconnect or revocation. Use device locks. After backing up, clear site data on a retired device. Never share a browser profile between users.

## 4. First sync and installation

1. Back up the current offline library using **Backup JSON**. Choose one person to seed the archive. Open the HTTPS address and restore that backup on their new installation before the first sync.
2. Expand **Church sync**, paste that person's key and choose **Sync now**. Read the sharing prompt. Only import material approved for the entire archive. Transcripts can themselves contain sensitive information.
3. Other devices should start with an empty library. Use each person's own key to pull the existing archive. If prompted to replace local work, cancel and back it up first. A new device does not automatically merge two independent libraries.
4. In iOS Safari choose Share → Add to Home Screen. In Android Chrome choose Install app or Add to Home screen. Launch the installed app online once and sync there if its storage is separate. Wait for “App available offline”, then test in airplane mode before preaching.
5. Open **Outlines**, select a draft and choose **Preach**. Use the font controls, Back and Next or arrow keys. Screen wake lock depends on browser support and power policies. Verify the device timeout before use.

## How sync works

- Shared data includes transcript rows, filenames, titles, speakers, dates, series, services, primary passages and source grouping.
- Personal data includes notes, bookmarks, illustrations, tags, reviews, dismissed matches, original raw text and outlines. A complete private backup contains both types of data. Share JSON remains a separate export.
- The key stays in the open tab. Re-enter it after reopening. Sync now performs a two-way revision check. Optional automatic sync runs every minute while the connected tab is visible and idle. It does not run in the background after closing the app. Sync before switching devices.
- Offline work stays in IndexedDB. Conflicting edits to the same document pause automatic sync. Back up **before** choosing the server version. Manually reapply any needed changes from your backup. Shared and personal records have separate revisions. This version transfers whole documents, with a 64 MiB upload limit including raw text. It is designed for a small trusted group.
- Existing source IDs and rows are immutable on the server to protect citations. Import revised texts as new sources. Restore replaces local state. A restore on a linked device can publish changed metadata at the next sync, so disconnect before testing backups.

## Backup, recovery and upgrades

The named volume is sermon-atlas_archive. Take regular encrypted backups, including before upgrades. The following commands briefly stop the service and copy a consistent SQLite file. Keep the backup outside the repository.

```sh
umask 077
docker compose -p sermon-atlas stop atlas
docker compose -p sermon-atlas cp atlas:/data/atlas.sqlite "../atlas-$(date +%Y%m%d-%H%M%S).sqlite"
docker compose -p sermon-atlas start atlas
```

Test recovery in an isolated deployment with a fresh volume. Stop its service, copy the backup into /data/atlas.sqlite, and ensure ownership matches the container’s node user before starting it. Check account access, source counts and personal drafts on a clean browser profile. A restored server may have earlier revisions. Preserve device backups and reconnect using a fresh profile. Avoid deleting the volume with compose down -v.

For updates, pull the reviewed release and run docker compose -p sermon-atlas up -d --build. Close all installed windows and tabs after an online visit to let the updated worker activate, then reopen. Keep the same project name and origin.

## Test

Run python3 mobile_test.py with Node 24, Playwright and Chromium. It uses a temporary database, fake accounts and phone/tablet viewports. The TEST_CONTAINER and TEST_URL overrides are **only for a disposable test deployment**. They provision synthetic keys and write test sermons. Never run these tests against the church database.
