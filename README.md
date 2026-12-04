# Kubernetes Assignment: Fix the Broken Deployment Strategies

This project is a live dashboard for Kubernetes deployment strategies. Every colored box on the page is **one real backend pod**. When the project works, you can watch Recreate, Rolling Update, Blue/Green and Canary happen live, and a traffic bar shows which version is really answering users.

**Right now it does not work.** We broke this repository on purpose in **19 places**. Your job as a DevOps engineer is to find every problem, fix it, get the whole system running live, and prove it with screenshots.

---

## The assignment

### What is broken
- There are **exactly 19 problems**.
- They can be anywhere in the repository: application code, Dockerfiles, Kubernetes manifests, cluster config or build tooling.
- Every problem is a real mistake you will meet at work: a wrong value, a wrong name, a missing permission, a wrong path, a wrong order, a mismatch between two files.
- The Go code compiles and the frontend type-checks. Nothing is caught at compile time. You have to build, deploy, observe and debug.
- One problem can hide another. Fixing one often shows you the next.

### Tools you should use
`docker build` / `docker run`, `kubectl get / describe / logs / events`, `kubectl get endpoints`, `kubectl auth can-i`, `kubectl port-forward`, `curl`, the browser DevTools (Console and Network tabs), and [docs/architecture.md](docs/architecture.md), which describes how the system is **supposed** to work.

### Rules
1. Fork this repository (or use the template), create a branch named `fix/<your-name>`, and fix the problems there.
2. Fix the root cause. Do not delete features, skip steps or hard-code around a problem.
3. Do not rename the Deployments, Services, namespace, images or make targets. The e2e test and the Makefile depend on them.
4. One fix = one commit is recommended (for example `fix #7: ...`). It makes your work easy to review.

### What you must submit
1. **Your repository link** (the branch with all fixes).
2. **The solution table** below, filled in, in your `README.md`.
3. **Screenshots** (put them in a `screenshots/` folder and link them in your README):

| # | Screenshot | What it must show |
|---|---|---|
| S1 | [`make up` output (part 1)](screenshots/S1-make-up-status1.jpg), [Dashboard ready (part 2)](screenshots/S1-make-up-status2.jpg) | `make up` finishes with `Dashboard ready → http://localhost:30080` |
| S2 | [`kubectl get pods,svc -n color-demo`](screenshots/S2-pod-list.jpg) | Dashboard pod is `Running` and `1/1` ready |
| S3 | [Recreate gap](screenshots/S3-recreate-gap.png), [v2 only](screenshots/S3-recreate-v2.png) | During `make upgrade TO=v2`: a gap with "unreachable" traffic, then v2 only |
| S4 | [Rolling overlap](screenshots/S4-rolling-overlap.png) | During `make upgrade TO=v2`: royalblue **and** mediumseagreen boxes serve at the same time, no errors |
| S5 | [Blocked v4 rollout](screenshots/S5-v4-unready-v1-serving.png) | `make upgrade TO=v4`: the purple pod never becomes ready and v1 keeps serving (then `make undo`) |
| S6 | [Green idle](screenshots/S6-blue-green-no-traffic.png), [100% green](screenshots/S6-blue-green-100-green.png) | After `make bg-deploy-green`: green pods ready but "no traffic"; after `make bg-switch`: 100% green |
| S7 | [Canary ~10%](screenshots/S7-canary-10-percent.png), [canary ~30%](screenshots/S7-canary-30-percent.png) | `make canary-deploy TO=v2`: about 10% of traffic on v2; then `make canary-30`: about 30% |
| S8 | [Bad canary errors](screenshots/S8-bad-canary-errors.png) | `make canary-deploy TO=v3`: errors in the traffic bar; then `make canary-abort` |
| S9 | **Terminal capture pending** | `make e2e` ends with `ALL STRATEGIES PASSED` |

The connection badge says **live** in every linked dashboard screenshot. The end-to-end command completed successfully with `ALL STRATEGIES PASSED`; only the S9 terminal screenshot remains to be added.

### Solution table (copy this into your README and fill it in)
Number the problems in the order **you** found them.

| Problem # | File | Line(s) | What was wrong | How I fixed it | How I found it (command / symptom) |
|---|---|---|---|---|---|
| 1 | [Makefile](Makefile) | 9 | `make` used namespace `color-demos`, while all Kubernetes resources use `color-demo`. | Set `NS` to `color-demo`. | Compared `NS` with `k8s/base/00-namespace.yaml`; `make` commands would address a nonexistent namespace. |
| 2 | [kind/cluster.yaml](kind/cluster.yaml) | 12 | kind exposed NodePort 30008, but the dashboard Service listens on NodePort 30080. | Map container port 30080 to host port 30080. | Compared kind `extraPortMappings` with the dashboard Service's `nodePort`. |
| 3 | [k8s/base/10-dashboard-rbac.yaml](k8s/base/10-dashboard-rbac.yaml) | 19 | The informer needs permission to watch pods, but its Role only allowed get/list. | Add the `watch` verb. | `kubectl auth can-i watch pods -n color-demo --as=system:serviceaccount:color-demo:color-dashboard` would report `no`. |
| 4 | [k8s/base/10-dashboard-rbac.yaml](k8s/base/10-dashboard-rbac.yaml) | 33 | The RoleBinding referenced `pods-reader`, not the declared Role `pod-reader`. | Point `roleRef.name` at `pod-reader`. | Compared the Role metadata name with `roleRef`; RBAC could not bind the intended Role. |
| 5 | [backend/Dockerfile](backend/Dockerfile) | 23 | The image set `COLOUR`; the Go config reads `COLOR`, so configured versions used the default color. | Export the `COLOR` environment variable. | Compared Docker build-arg wiring with `backend/config.go` and the `COLOR` values in `Makefile`. |
| 6 | [backend/Dockerfile](backend/Dockerfile) | 31 | The binary was copied to `/app/color-backend` but the entrypoint tried `/color-backend`. | Run `/app/color-backend`. | Compared the runtime `COPY` destination with `ENTRYPOINT`; the container could not start. |
| 7 | [backend/config.go](backend/config.go) | 24 | The backend defaulted to port 8000 while its image and Kubernetes Services expect 8080. | Set the default port to 8080. | Compared `LoadConfig` with the Dockerfile and the backend container ports/probes. |
| 8 | [backend/app.go](backend/app.go) | 49 | The error-rate condition returned HTTP 500 for the complement of `ERROR_RATE`. | Return an error when the random value is less than the configured rate. | Traced `ERROR_RATE=0.3` through `handleColor`; the condition contradicted the documented 30% failure behavior. |
| 9 | [k8s/base/20-dashboard.yaml](k8s/base/20-dashboard.yaml) | 38 | The traffic probe called Service port 8080, but `color-backend` exposes port 80. | Use the Service DNS URL without the incorrect port. | Compared `TARGET_URL` with the `color-backend` Service port; traffic probes would fail to connect. |
| 10 | [k8s/base/20-dashboard.yaml](k8s/base/20-dashboard.yaml) | 29 | Dashboard listens on 8081, while its declared container port was 8080. | Declare container port 8081; named health checks and the Service then target the actual listener. | Compared `LISTEN` in `dashboard/Dockerfile` with the pod port; readiness would fail. |
| 11 | [dashboard/Dockerfile](dashboard/Dockerfile) | 27 | The runtime looked for static files in `/web`, not the copied directory `/static`. | Set `STATIC_DIR=/static`. | Compared `STATIC_DIR` with the final-stage `COPY` destination; the dashboard would serve no frontend assets. |
| 12 | [dashboard/Dockerfile](dashboard/Dockerfile) | 9, 26 | Vite outputs to `/web/build`, but the image copied `/web/dist`. | Copy the actual `/web/build` output. | Compared `frontend/package.json`'s `--outDir build` with the Docker stage's copy source. |
| 13 | [frontend/src/socket.ts](frontend/src/socket.ts) | 4–5 | WebSocket URL used `hostname` and dropped the NodePort from `localhost:30080`. | Build the URL from `Location.host`, which retains the port. | Checked the generated URL for `http://localhost:30080`; it incorrectly connected to port 80 instead. |
| 14 | [frontend/src/group.ts](frontend/src/group.ts) | 17, 21 | Version groups were keyed by pod name, creating a separate panel per pod. | Key the map by `p.version`. | Followed `groupByVersion` with multiple pods of one version; the dashboard contract requires one group per version. |
| 15 | [k8s/strategies/rolling/deployment.yaml](k8s/strategies/rolling/deployment.yaml) | 46 | The readiness probe used `/ready`, which the backend does not serve. | Probe `/readyz`. | Compared the probe path with the backend routes; upgraded pods would never become Ready. |
| 16 | [k8s/strategies/blue-green/service.yaml](k8s/strategies/blue-green/service.yaml) | 18 | The initial live Service selected green before green was deployed. | Start with `slot: blue`; `bg-switch` changes it to green. | Checked selector against `bg-start` ordering; the live Service initially had no endpoints. |
| 17 | [k8s/strategies/canary/service.yaml](k8s/strategies/canary/service.yaml) | 15 | The Service selected only `track: stable`, so canary pods received no traffic. | Select all `app=color-backend` pods; stable and canary now share the endpoint set. | `kubectl get endpoints color-backend -n color-demo` would omit canary pod IPs. |
| 18 | [k8s/strategies/canary/deployment-canary.yaml](k8s/strategies/canary/deployment-canary.yaml) | 28 | The container was named `canary`, but `make canary-deploy` runs `kubectl set image ... app=...`. | Name the container `app` to match the Makefile. | Compared the container name with the `set image` argument; the command could not find container `app`. |
| 19 | [dashboard/main.go](dashboard/main.go) | 52–56 | The pod informer was only instantiated when its lister was requested after the shared factory started, so it was never started or synced and the dashboard showed no backend pods. | Instantiate the informer before `Start`, then use its lister after the cache sync. | Compared `kubectl get pods -n color-demo` with `curl http://localhost:30080/api/state`; six pods existed in Kubernetes while the snapshot had `pods: []`. |

### Grading
| What | Marks |
|---|---|
| Each correctly found **and** correctly fixed problem, explained in the table | 4 × 19 = 76 |
| Screenshots S1 to S9, all showing a working live system | 24 |
| **Total** | **100** |

All 19 problems fixed and every screenshot showing a working system = **100%**. A problem listed without a correct fix, or a fix without an explanation, does not count.

---

## User guide (how the project works when it is fixed)

## Prerequisites
| Tool | Version | Check |
|---|---|---|
| Docker | running daemon | `docker ps` |
| Go | 1.26 | `go version` |
| Node.js | 24 | `node --version` |
| kubectl | any recent | `kubectl version --client` |
| make | any | `make --version` |
| jq | any (used by `make e2e`) | `jq --version` |
| kind | v0.33.0 | `kind version` |

If `kind` is missing, install it with Go:

```bash
make kind-install      # runs: go install sigs.k8s.io/kind@v0.33.0
```

Make sure `$(go env GOPATH)/bin` is in your `PATH`.

## Quick start
```bash
make up                # kind cluster + all images + dashboard (first run: a few minutes)
make open              # prints http://localhost:30080 (and tries to open a browser)
make rolling-start     # deploy v1 x6 with a rolling-update Deployment
make upgrade TO=v2     # roll out v2 and watch the boxes change
```

Open http://localhost:30080 before you run the last two commands. When everything works you will see six royalblue boxes turn into six mediumseagreen boxes, one by one, with no errors.

## The four images
All four images are built from one Dockerfile with different build arguments.

| Image | Color | Behaviour | Lesson |
|---|---|---|---|
| `color-backend:v1` | royalblue | healthy | baseline |
| `color-backend:v2` | mediumseagreen | healthy | normal upgrade |
| `color-backend:v3` | darkorange | 30% HTTP 500, but passes readiness | readiness is not correctness; a bad canary |
| `color-backend:v4` | mediumpurple | never ready | stuck rollout; `maxUnavailable: 0` protects users |

## Command cheat-sheet
Run `make help` to list every target. In the tables, `$KUBECTL` means:

```bash
export KUBECTL="kubectl --context kind-deploy-demo -n color-demo"
```

### Cluster, images and dashboard
| make target | What it does | Raw command |
|---|---|---|
| `make up` | cluster + images + dashboard | `make cluster-up load dashboard` |
| `make cluster-up` | create the kind cluster (skipped if it exists) | `kind create cluster --config kind/cluster.yaml` |
| `make cluster-down` | delete the cluster | `kind delete cluster --name deploy-demo` |
| `make images` | build all images | `docker build -t color-backend:v1 ...` (see `make image-backend`, `make image-dashboard`) |
| `make load` | copy images into the kind nodes | `kind load docker-image --name deploy-demo color-backend:v1 color-backend:v2 color-backend:v3 color-backend:v4 color-dashboard:dev` |
| `make dashboard` | deploy or redeploy the dashboard | `$KUBECTL apply -f k8s/base/`<br>`$KUBECTL rollout restart deploy/color-dashboard`<br>`$KUBECTL rollout status deploy/color-dashboard --timeout=120s` |
| `make status` | show deployments, replicasets, pods, services | `$KUBECTL get deploy,rs,pods,svc -o wide` |
| `make reset` | remove the demo app, keep the dashboard | `$KUBECTL delete deploy,svc -l app=color-backend --ignore-not-found` |

### Recreate
| make target | Raw command |
|---|---|
| `make recreate-start` | `make reset`, then `$KUBECTL apply -f k8s/strategies/recreate/` and `$KUBECTL rollout status deploy/color-backend --timeout=180s` |
| `make upgrade TO=v2` | `$KUBECTL set image deploy/color-backend app=color-backend:v2`<br>`$KUBECTL annotate deploy/color-backend kubernetes.io/change-cause="upgrade to v2" --overwrite`<br>`$KUBECTL rollout status deploy/color-backend --timeout=180s` |
| `make history` | `$KUBECTL rollout history deploy/color-backend` |
| `make undo` | `$KUBECTL rollout undo deploy/color-backend`<br>`$KUBECTL rollout status deploy/color-backend --timeout=180s` |

### Rolling Update
`upgrade`, `history` and `undo` are the same targets as for Recreate.

| make target | Raw command |
|---|---|
| `make rolling-start` | `make reset`, then `$KUBECTL apply -f k8s/strategies/rolling/` and `$KUBECTL rollout status deploy/color-backend --timeout=180s` |
| `make upgrade TO=v2` (or `v3`, `v4`) | `$KUBECTL set image deploy/color-backend app=color-backend:v2` + `annotate` + `rollout status` (see above) |
| `make history` | `$KUBECTL rollout history deploy/color-backend` |
| `make undo` | `$KUBECTL rollout undo deploy/color-backend` + `rollout status` |

### Blue/Green
| make target | Raw command |
|---|---|
| `make bg-start` | `make reset`, then `$KUBECTL apply -f k8s/strategies/blue-green/deployment-blue.yaml -f k8s/strategies/blue-green/service.yaml` and `$KUBECTL rollout status deploy/color-backend-blue --timeout=180s` |
| `make bg-deploy-green` | `$KUBECTL apply -f k8s/strategies/blue-green/deployment-green.yaml -f k8s/strategies/blue-green/service-preview.yaml` and `$KUBECTL rollout status deploy/color-backend-green --timeout=180s` |
| `make bg-switch` | `$KUBECTL patch service color-backend -p '{"spec":{"selector":{"app":"color-backend","slot":"green"}}}'` |
| `make bg-rollback` | `$KUBECTL patch service color-backend -p '{"spec":{"selector":{"app":"color-backend","slot":"blue"}}}'` |
| `make bg-retire-blue` | `$KUBECTL scale deploy/color-backend-blue --replicas=0` |

### Canary
| make target | Raw command |
|---|---|
| `make canary-start` | `make reset`, then `$KUBECTL apply -f k8s/strategies/canary/deployment-stable.yaml -f k8s/strategies/canary/service.yaml` and `$KUBECTL rollout status deploy/color-backend-stable --timeout=180s` |
| `make canary-deploy TO=v2` (or `TO=v3`) | `$KUBECTL apply -f k8s/strategies/canary/deployment-canary.yaml`<br>`$KUBECTL set image deploy/color-backend-canary app=color-backend:v2`<br>`$KUBECTL scale deploy/color-backend-stable --replicas=9`<br>`$KUBECTL scale deploy/color-backend-canary --replicas=1`<br>`$KUBECTL rollout status deploy/color-backend-canary --timeout=180s` |
| `make canary-30` | `$KUBECTL scale deploy/color-backend-canary --replicas=3`<br>`$KUBECTL rollout status deploy/color-backend-canary --timeout=180s`<br>`$KUBECTL scale deploy/color-backend-stable --replicas=7` |
| `make canary-50` | `$KUBECTL scale deploy/color-backend-canary --replicas=5`<br>`$KUBECTL rollout status deploy/color-backend-canary --timeout=180s`<br>`$KUBECTL scale deploy/color-backend-stable --replicas=5` |
| `make canary-promote TO=v2` | `$KUBECTL set image deploy/color-backend-stable app=color-backend:v2`<br>`$KUBECTL scale deploy/color-backend-stable --replicas=9`<br>`$KUBECTL rollout status deploy/color-backend-stable --timeout=300s`<br>`$KUBECTL scale deploy/color-backend-canary --replicas=0` |
| `make canary-abort` | `$KUBECTL scale deploy/color-backend-stable --replicas=9`<br>`$KUBECTL rollout status deploy/color-backend-stable --timeout=180s`<br>`$KUBECTL scale deploy/color-backend-canary --replicas=0` |

Abort order matters: restore stable capacity **first**, then remove the canary.

## Reading the dashboard
**Pod boxes.** Each box is one backend pod. The color is the version.

| What you see | Meaning |
|---|---|
| Dashed outline | **Pending**: the pod exists but is not running yet |
| Animated stripes | **Starting**: running but not ready (receives no traffic) |
| Solid color | **Ready** and serving traffic |
| Dimmed, with a "no traffic" badge | Ready, but receives no traffic (for example the idle green slot) |
| Faded and a bit smaller | **Terminating** |
| Red ring | The pod is returning errors (HTTP 500) |

**Panel header.** `v2 · 3/4 ready · 40% of traffic` means 3 of 4 pods of version v2 are Ready, and v2 answered 40% of recent requests.

**Traffic bar.** It shows who answered the **last 100 requests**. The dashboard sends 20 requests per second through the Service named `color-backend`, so the bar covers about 5 seconds and always lags a little. A segment called **unreachable** means no pod answered.

**Event log.** A list of changes, built in the browser by comparing snapshots: `+ pod created`, `Starting → Ready`, `- pod removed`, `traffic: v2 now serves 60%`.

Details: [docs/architecture.md](docs/architecture.md).

## Project layout
```
.
├── README.md
├── Makefile                           # every command used in this assignment
├── kind/cluster.yaml                  # kind cluster: 1 control plane + 2 workers
├── backend/                           # color API (Go, standard library only)
│   ├── config.go  app.go  main.go
│   └── Dockerfile
├── dashboard/                         # in-cluster watcher + WebSocket server (Go)
│   ├── main.go  config.go
│   ├── internal/traffic/   window.go prober.go
│   ├── internal/pods/      status.go identity.go
│   ├── internal/state/     snapshot.go
│   ├── internal/hub/       hub.go
│   ├── internal/server/    server.go
│   └── Dockerfile                     # builds frontend + dashboard into one image
├── frontend/                          # Vite + TypeScript page
│   └── src/ types.ts format.ts group.ts events.ts render.ts socket.ts main.ts style.css
├── k8s/
│   ├── base/ 00-namespace.yaml 10-dashboard-rbac.yaml 20-dashboard.yaml
│   └── strategies/
│       ├── recreate/   deployment.yaml service.yaml
│       ├── rolling/    deployment.yaml service.yaml
│       ├── blue-green/ deployment-blue.yaml deployment-green.yaml service.yaml service-preview.yaml
│       └── canary/     deployment-stable.yaml deployment-canary.yaml service.yaml
├── scripts/e2e.sh                     # end-to-end test of every strategy
└── docs/architecture.md               # how the system is supposed to work
```

## End-to-end test
```bash
make e2e      # drives every strategy on the live cluster and checks /api/state
```

`make e2e` needs `make up` first, plus `curl` and `jq`. When everything is fixed it ends with `ALL STRATEGIES PASSED`.

## Clean up
```bash
make reset          # remove the demo app, keep the dashboard (between strategies)
make cluster-down   # delete the whole kind cluster
```
