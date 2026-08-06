podman compose \
  -f compose.yml \
  -f ./searXNG/compose.yml \
  up -d

---

distrobox create \
  --name kiis-webapp \
  --image node:26-slim

distrobox enter kiis-webapp -- bash -c "cd webapp && npm i && npm run dev; exec bash"