# Sermon Atlas on YunoHost

This third-party package targets YunoHost 12.1.17 or newer, amd64 or arm64, on a dedicated HTTPS subdomain. Install on YunoHost itself. It provisions Node.js 24, an app user, a systemd service, a protected Unix socket, Nginx routing and a SQLite data directory. Docker, port 8787 and separate Atlas access keys are unnecessary.

## Install

1. Back up any existing library with Backup JSON. Use a staging YunoHost instance for the first trial. Add the intended subdomain in YunoHost, point DNS at YunoHost and install a trusted certificate. The app uses the whole hostname. Retire any conflicting reverse proxy route before switching DNS.
2. Copy the release tarball to the server and run the following in its directory. Alternatively clone the existing source repository and pass the absolute checkout directory to the same command. YunoHost treats this as a third-party installation.

```sh
sudo yunohost app install "$PWD/sermonatlas_ynh.tar.gz"
```

3. Select the dedicated domain and the pastor's existing YunoHost username for initial access. In the YunoHost administration interface, use **Users → Manage groups and permissions** or the application's permissions page to grant **Sermon Atlas** to additional church users or a small dedicated group. Avoid Visitors and All users. To grant an individual from the CLI, substitute their username below.

```sh
sudo yunohost user permission add sermonatlas.main otherusername
```

4. Open the app through the user portal. New browser libraries and previously linked accounts sync automatically on opening. After local saves, leave the tab open, exit the editor and wait for **Synced as** before switching devices. The active page also checks every minute and after reconnecting. Signing in does not enable offline reopening.
5. A pre-existing local library that has never synced requires **Church sync → Sync now** before connecting. Download a backup first. Review prompts carefully if both copies contain work. For a new archive, restoring a backup pauses automatic sync. Check the contents, sync manually and re-enable automatic sync. A conflict also pauses automatic syncing. Save a local backup before deciding which copy to keep.

## Independent pastors on one server

Install this package once per independent archive on a different dedicated subdomain. Repeat the install command above for each new pastor and choose only that pastor's account. For pastors intentionally working together on one archive, grant access to the same installation. Each installation has its own app ID, service, socket, database and permission group. Use the actual app ID in administrative commands, for example `sermonatlas__2` for a second installation. Back up and upgrade each separately. Administrators with server access can read all installations.

Before adding real data, check each hostname in a separate browser profile. Import a test message on a staging installation, verify it stays there and confirm that an account with permission only on the other installation cannot open it. Never grant Visitors access.

For congregants, choose **Share sermon** on a sermon card. Review the cleaned text, remove private details, and download the file to send yourself. Only the selected reading source is included. The file can be forwarded. There is no public website or read-only congregant login. **Library files → Share JSON** exports the entire archive with original transcripts, including rows hidden by cleanup.

## Access and privacy

All allowed users can edit shared transcripts, grouping and sermon metadata. Notes, bookmarks, illustrations, tags, drafts and reviews are scoped to the YunoHost username. Account names are persistent identifiers. Do not reassign an old username to another person. Server administrators and anyone with backup access can read the database.

The browser checks the portal identity before opening the corresponding local library. If login expires, sign in again and reload. Use separate browser profiles on shared devices. Closing a tab or revoking server permission does not erase downloaded files, already-open pages or local storage. **Allow offline reopening** is disabled by default. Enable it only on a locked personal device. It allows reopening local data without checking a live session when the browser reports it is offline. Disable it before handing off a device and clear site data after backing up.

## Check the installation

- Verify that an anonymous browser is directed to sign in and an unauthorized account cannot open the archive. After login, /api/session should return the current username. The access-key field should be absent.
- In staging, sync one synthetic transcript and a personal note. Verify a second authorized account can read the transcript but cannot see the note. Do not seed fake sermons in production. Existing synced sources are immutable.
- Check the service if needed with `sudo systemctl status sermonatlas` and `sudo journalctl -u sermonatlas -n 60`. Never post cookies or private data in logs or support requests.
- Create an app backup and rehearse recovery on a separate YunoHost staging instance before using real transcripts. Protect the backups as private material.

## Backups and updates

Use YunoHost's Backup screen or the first command below. The backup hook creates a consistent SQLite snapshot including every user's private data. A browser export supplements the server backup because unsynced edits reside on individual devices. For each local-package upgrade, obtain the new release archive and run the second command.

```sh
sudo yunohost backup create --apps sermonatlas
sudo yunohost app upgrade sermonatlas --file "$PWD/sermonatlas_ynh.tar.gz"
```

After an upgrade, close all app windows and reopen online. Restore backups through YunoHost's Backup screen. Preserve existing portal usernames. After recovery, use a fresh browser profile to verify restored data before resuming sync on other devices.

## Validation scope

The repository includes a Docker-based test fixture (`bash ynh_test.sh`) using Nginx and simulated SSO identities. The fixture is for isolated testing only. Production uses the SSOwat-supplied identity and the service listens only on its local socket. The package is outside the official catalog. Live YunoHost lifecycle and SSOwat verification remain field checks.
