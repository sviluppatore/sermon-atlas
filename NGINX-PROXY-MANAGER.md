# Sermon Atlas with Nginx Proxy Manager

Use a dedicated hostname such as `atlas.example.org`. Replace it throughout with your church's DNS name. Point DNS at Nginx Proxy Manager (NPM). For private access, use internal DNS or your VPN and a certificate trusted by the devices. A DNS challenge can issue a certificate without opening the site to the internet.

## 1. Choose the upstream

**Same Docker host, NPM in a container.** Find the NPM application container's network. Select a user-defined network intended for upstream services. Avoid the database-only network.

```sh
docker ps --format 'table {{.Names}}\t{{.Networks}}'
```

In the extracted deployment directory, set these entries in `.env`. Use the real external network name and no trailing slash on the origin.

```dotenv
ATLAS_ORIGIN=https://atlas.example.org
NPM_NETWORK=proxy-network
```

On a fresh installation, copy the included override so future Compose commands pick it up automatically. If you already have an override, merge the network settings into it instead.

```sh
cp -n compose.npm.yaml compose.override.yaml
docker compose -p sermon-atlas up -d --build
```

**Different Docker host, VM or LXC.** Skip the override. Set `ATLAS_ORIGIN` as above and `ATLAS_BIND` to the Docker host's private IP in `.env`. Run the same Compose up command. Allow TCP 8787 only from the proxy on a trusted network. Use a private tunnel if traffic crosses an untrusted network. Never forward port 8787 from the internet.

## 2. Configure Hosts → Proxy Hosts → Add Proxy Host

| Details | Same Docker network | Separate host |
|---|---|---|
| Domain Names | atlas.example.org | atlas.example.org |
| Scheme | http | http |
| Forward Hostname / IP | sermon-atlas | Docker host private IP |
| Forward Port | 8080 | 8787 |
| Cache Assets | Off | Off |
| Websockets Support | Off | Off |

Inside NPM, 127.0.0.1 refers to NPM itself. Use the upstream above. Restrict access to church or VPN addresses when possible. Avoid NPM Basic Auth on this hostname because Atlas uses the Authorization header for its own bearer key.

Under **SSL**, select a valid certificate or request one from Let's Encrypt. Enable **Force SSL** and **HTTP/2 Support**. In **Advanced**, add only this directive, keeping NPM's generated proxy location intact.

```nginx
client_max_body_size 64m;
```

Save the host. Preserve Origin and Authorization headers. Do not enable access logging of credentials or request bodies.

## 3. Verify before loading private data

```sh
curl -sS -o /dev/null -w '%{http_code}\n' https://atlas.example.org/
curl -sS -o /dev/null -w '%{http_code}\n' https://atlas.example.org/api/library
```

Expect 200 for the app and 401 for the unauthenticated API from an allowed device. A 502 usually means a network, port or upstream name mismatch. For a 403 during sync, check the exact origin and access list. A 413 means the upload exceeded a proxy or application limit.

Continue with [account provisioning and first sync](DEPLOY.md#3-provision-one-key-per-person). Use a separate disposable installation for synthetic data because shared sources are immutable.
